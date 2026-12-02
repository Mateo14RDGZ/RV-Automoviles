// Avisos (notificaciones push) al celular del administrador.
import { auxilioService } from '../services/apiServices';

export const soportaAvisos = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const aBytes = (base64) => {
  const relleno = '='.repeat((4 - (base64.length % 4)) % 4);
  const texto = (base64 + relleno).replace(/-/g, '+').replace(/_/g, '/');
  const crudo = atob(texto);
  return Uint8Array.from(crudo, (c) => c.charCodeAt(0));
};

// Espera una promesa, pero no para siempre
const conLimite = (promesa, ms, mensaje) =>
  Promise.race([promesa, new Promise((_, rechazar) => setTimeout(() => rechazar(new Error(mensaje)), ms))]);

// El service worker de la app puede tardar en estar listo (o no estar registrado, sobre todo en iPhone):
// se lo registra si hace falta y se espera un tiempo razonable, sin colgar la pantalla.
const registroListo = async () => {
  try {
    const existente = await navigator.serviceWorker.getRegistration('/');
    if (!existente) await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch { /* si no se puede registrar, abajo se informa */ }
  return conLimite(navigator.serviceWorker.ready, 8000, 'La app todavía no está lista para los avisos. Cerrala del todo y volvé a abrirla.');
};

// 'no_soporta' | 'bloqueado' | 'activado' | 'desactivado'
export const estadoAvisos = async () => {
  if (!soportaAvisos()) return 'no_soporta';
  if (Notification.permission === 'denied') return 'bloqueado';
  try {
    const registro = await registroListo();
    return (await registro.pushManager.getSubscription()) ? 'activado' : 'desactivado';
  } catch {
    return 'desactivado';
  }
};

export const activarAvisos = async (clavePublica) => {
  // el permiso se pide primero y sin esperas antes: iPhone solo lo acepta como respuesta directa a un toque
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') return 'bloqueado';
  const registro = await registroListo();
  const suscripcion = await conLimite(
    registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(clavePublica) }),
    15000,
    'El teléfono no respondió al activar los avisos. Probá de nuevo.'
  );
  await auxilioService.pushSuscribir(suscripcion.toJSON());
  return 'activado';
};

export const desactivarAvisos = async () => {
  const registro = await registroListo();
  const suscripcion = await registro.pushManager.getSubscription();
  if (suscripcion) {
    await auxilioService.pushDesuscribir(suscripcion.endpoint).catch(() => {});
    await suscripcion.unsubscribe();
  }
  return 'desactivado';
};
