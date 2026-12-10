import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { sincronizar, useCola, colaDe } from '../utils/sinSenal';

// Envia solo lo que se cargo sin señal: al abrir la app, al volver la conexion, al volver a la pantalla y cada tanto mientras haya algo pendiente.
const SincronizadorAuxilio = () => {
  const { user } = useAuth();
  const cola = useCola();
  const hayPendientes = colaDe(cola, user?.id).some((i) => i.estado !== 'error');

  useEffect(() => {
    if (!user) return undefined;
    const probar = () => { sincronizar(); };
    probar();
    window.addEventListener('online', probar);
    const alVolver = () => { if (!document.hidden) probar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => { window.removeEventListener('online', probar); document.removeEventListener('visibilitychange', alVolver); };
  }, [user]);

  useEffect(() => {
    if (!user || !hayPendientes) return undefined;
    const t = setInterval(() => { if (!document.hidden) sincronizar(); }, 15000);
    return () => clearInterval(t);
  }, [user, hayPendientes]);

  return null;
};

export default SincronizadorAuxilio;
