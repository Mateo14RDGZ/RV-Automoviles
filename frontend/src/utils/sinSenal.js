import { useSyncExternalStore } from 'react';
import api from '../services/api';
import { estaEnLinea, esErrorDeRed } from './conexion';
import { modoPruebaActivo } from './modoPrueba';

// Carga sin señal del servicio de auxilio: lo que se carga sin conexion queda guardado en el telefono y se envia solo cuando vuelve.
// Cada carga lleva una clave unica: si el envio se repite (por ejemplo, se corto la señal justo al responder el servidor),
// el servidor reconoce la clave y no la carga dos veces.

const CLAVE_COLA = 'auxilio-cola-v1';
const RUTAS = { trabajo: '/auxilio/trabajos', gasto: '/auxilio/gastos' };

export const nuevaClave = () => {
  const base = (globalThis.crypto && globalThis.crypto.randomUUID)
    ? globalThis.crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 12)}`;
  return base.replace(/[^A-Za-z0-9_-]/g, '');
};

export const usuarioActual = () => {
  try {
    const crudo = localStorage.getItem('user') || sessionStorage.getItem('user');
    return crudo ? JSON.parse(crudo) : null;
  } catch { return null; }
};

const leerCola = () => {
  try {
    const crudo = localStorage.getItem(CLAVE_COLA);
    const lista = crudo ? JSON.parse(crudo) : [];
    return Array.isArray(lista) ? lista : [];
  } catch { return []; }
};

let cola = leerCola();
const oyentes = new Set();
const suscribirCola = (f) => { oyentes.add(f); return () => oyentes.delete(f); };
const guardarCola = (nueva) => {
  cola = nueva;
  try { localStorage.setItem(CLAVE_COLA, JSON.stringify(nueva)); } catch { /* sin lugar: queda en memoria hasta cerrar la app */ }
  oyentes.forEach((f) => f());
};
// Si la cola cambia desde otra pestaña, se vuelve a leer
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === CLAVE_COLA) { cola = leerCola(); oyentes.forEach((f) => f()); }
  });
}

export const useCola = () => useSyncExternalStore(suscribirCola, () => cola, () => cola);
export const colaDe = (items, usuarioId) => items.filter((i) => i.usuarioId === (usuarioId ?? null));

export const encolar = (tipo, cuerpo, { prueba = false } = {}) => {
  const u = usuarioActual();
  const item = { id: cuerpo.claveLocal || nuevaClave(), usuarioId: u ? u.id : null, tipo, cuerpo, prueba: !!prueba, creadoEn: Date.now(), estado: 'pendiente', error: '' };
  guardarCola([...cola, item]);
  return item;
};
export const quitarDeCola = (id) => guardarCola(cola.filter((i) => i.id !== id));
const marcarError = (id, mensaje) => guardarCola(cola.map((i) => (i.id === id ? { ...i, estado: 'error', error: mensaje || 'No se pudo enviar' } : i)));
export const reintentarItem = (id) => guardarCola(cola.map((i) => (i.id === id ? { ...i, estado: 'pendiente', error: '' } : i)));

// Guarda un viaje o un gasto: lo manda al servidor si hay conexion y, si no, lo deja en el telefono para enviarlo despues.
// Devuelve { pendiente: true } cuando quedo guardado en el telefono.
const guardarConOSinSenal = async (tipo, datos) => {
  const prueba = modoPruebaActivo();
  const cuerpo = { ...datos, claveLocal: nuevaClave() };
  const aCola = () => ({ pendiente: true, item: encolar(tipo, cuerpo, { prueba }) });
  if (!estaEnLinea()) return aCola();
  try {
    const r = await api.post(RUTAS[tipo], cuerpo, { timeout: 15000 });
    return { pendiente: false, datos: r.data };
  } catch (error) {
    if (esErrorDeRed(error)) return aCola(); // sin señal o tiempo agotado: queda guardado (si llegó al servidor, la clave evita duplicarlo)
    throw error;
  }
};
export const guardarViaje = (datos) => guardarConOSinSenal('trabajo', datos);
export const guardarGasto = (datos) => guardarConOSinSenal('gasto', datos);

// Envia lo pendiente del usuario actual, en orden. Se detiene ante un error de red (se reintenta despues);
// si el servidor rechaza una carga (datos invalidos), queda marcada con el motivo y no se reintenta sola.
let sincronizando = false;
export const sincronizar = async () => {
  const usuario = usuarioActual();
  if (sincronizando || !usuario || !estaEnLinea()) return { enviados: 0, fallidos: 0 };
  const pendientes = cola.filter((i) => i.usuarioId === usuario.id && i.estado !== 'error');
  if (pendientes.length === 0) return { enviados: 0, fallidos: 0 };
  sincronizando = true;
  let enviados = 0;
  let fallidos = 0;
  try {
    for (const item of pendientes) {
      try {
        await api.post(RUTAS[item.tipo], item.cuerpo, { timeout: 20000, modoPrueba: item.prueba });
        quitarDeCola(item.id);
        enviados += 1;
      } catch (error) {
        const reintentable = esErrorDeRed(error) || error.status >= 500 || [401, 403, 429].includes(error.status);
        if (reintentable) break;
        marcarError(item.id, error.message);
        fallidos += 1;
      }
    }
  } finally {
    sincronizando = false;
  }
  if (enviados > 0 && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('auxilio-sincronizado', { detail: { enviados } }));
  return { enviados, fallidos };
};
