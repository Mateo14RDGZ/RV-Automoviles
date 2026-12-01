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

// 'no_soporta' | 'bloqueado' | 'activado' | 'desactivado'
export const estadoAvisos = async () => {
  if (!soportaAvisos()) return 'no_soporta';
  if (Notification.permission === 'denied') return 'bloqueado';
  try {
    const registro = await navigator.serviceWorker.ready;
    return (await registro.pushManager.getSubscription()) ? 'activado' : 'desactivado';
  } catch {
    return 'desactivado';
  }
};

export const activarAvisos = async (clavePublica) => {
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') return 'bloqueado';
  const registro = await navigator.serviceWorker.ready;
  const suscripcion = await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(clavePublica) });
  await auxilioService.pushSuscribir(suscripcion.toJSON());
  return 'activado';
};

export const desactivarAvisos = async () => {
  const registro = await navigator.serviceWorker.ready;
  const suscripcion = await registro.pushManager.getSubscription();
  if (suscripcion) {
    await auxilioService.pushDesuscribir(suscripcion.endpoint).catch(() => {});
    await suscripcion.unsubscribe();
  }
  return 'desactivado';
};
