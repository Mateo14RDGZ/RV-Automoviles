import { useSyncExternalStore } from 'react';

// Estado de la conexion. Dos cosas distintas:
//  - "en linea": lo que dice el telefono (wifi o datos prendidos). Lo usa el resto de la app: sin esto, solo el servicio de auxilio funciona.
//  - "red caida": el ultimo pedido al servidor fallo por la red (por ejemplo, hay wifi pero sin internet, o cobertura muy mala).
let enLinea = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
let redCaida = false;
let datosViejosDesde = null; // cuando se mostraron por ultima vez datos guardados en el telefono en vez de los del servidor
const oyentes = new Set();
let version = 0;
const avisar = () => { version += 1; oyentes.forEach((f) => f()); };
const suscribir = (f) => { oyentes.add(f); return () => oyentes.delete(f); };

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { enLinea = true; avisar(); });
  window.addEventListener('offline', () => { enLinea = false; avisar(); });
}

export const estaEnLinea = () => enLinea;
export const useEnLinea = () => useSyncExternalStore(suscribir, () => enLinea, () => true);

// ¿Sin señal para el servicio de auxilio? Telefono sin conexion o ultimo pedido caido por la red.
export const haySinSenal = () => !enLinea || redCaida;
export const useSinSenal = () => useSyncExternalStore(suscribir, () => !enLinea || redCaida, () => false);

export const marcarRed = (funciona) => {
  const nuevo = !funciona;
  if (nuevo === redCaida) return;
  redCaida = nuevo;
  avisar();
};

export const marcarDatosViejos = (cuando) => { datosViejosDesde = cuando; avisar(); };
export const limpiarDatosViejos = () => { if (datosViejosDesde !== null) { datosViejosDesde = null; avisar(); } };
export const useDatosViejos = () => useSyncExternalStore(suscribir, () => datosViejosDesde, () => null);

// Un error de red es el que no trae respuesta del servidor (sin señal, sin internet o tiempo agotado)
export const esErrorDeRed = (error) => !!error && (error.status === undefined || error.status === null);

export const _versionConexion = () => version;
