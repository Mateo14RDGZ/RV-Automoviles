import { useState } from 'react';
import { WifiOff, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSinSenal, useDatosViejos } from '../../utils/conexion';
import { useCola, colaDe, sincronizar, quitarDeCola, reintentarItem } from '../../utils/sinSenal';
import { importe, aNumero } from '../../utils/auxilioFormato';

const horaDe = (ms) => new Date(ms).toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit' });

export const describirPendiente = (item) => {
  const c = item.cuerpo || {};
  if (item.tipo === 'trabajo') {
    const total = aNumero(c.movida) + aNumero(c.kmExtras) + aNumero(c.otros);
    return `Viaje ${String(c.matricula || '').toUpperCase()}${c.marca ? ` (${c.marca})` : ''} - ${importe(total)}`;
  }
  return `Gasto de ${c.categoria || ''} - ${importe(aNumero(c.monto))}`;
};

// Aviso de estado del servicio de auxilio: sin señal, lo que quedo pendiente de enviar y lo que no se pudo enviar.
// Solo el servicio de auxilio funciona sin señal; el resto de la app necesita conexion.
const EstadoSinSenal = ({ detalle = false, showToast }) => {
  const { user } = useAuth();
  const sinSenal = useSinSenal();
  const datosViejos = useDatosViejos();
  const items = colaDe(useCola(), user?.id);
  const pendientes = items.filter((i) => i.estado !== 'error');
  const conError = items.filter((i) => i.estado === 'error');
  const [enviando, setEnviando] = useState(false);

  if (!sinSenal && items.length === 0) return null;

  const enviarAhora = async () => {
    setEnviando(true);
    try {
      const r = await sincronizar();
      if (r.enviados > 0) showToast?.(`Se enviaron ${r.enviados} ${r.enviados === 1 ? 'carga' : 'cargas'}`, 'success');
      else if (r.fallidos === 0) showToast?.('Todavía no hay señal: se va a enviar solo cuando vuelva', 'error');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div role="status" className="rounded-xl border-2 border-amber-300 dark:border-amber-600 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 space-y-2">
      {sinSenal && (
        <div className="flex items-start gap-2.5">
          <WifiOff className="w-5 h-5 mt-0.5 flex-shrink-0 text-amber-700 dark:text-amber-300" />
          <div className="min-w-0">
            <div className="font-semibold text-amber-900 dark:text-amber-200">Sin señal</div>
            <div className="text-sm text-amber-900/90 dark:text-amber-200/90">
              Podés seguir cargando viajes y gastos: se envían solos cuando vuelva la conexión.
              {datosViejos ? ` Se muestran los últimos datos guardados en el celular (de las ${horaDe(datosViejos)}).` : ''}
            </div>
          </div>
        </div>
      )}

      {pendientes.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex-1 text-sm font-medium text-amber-900 dark:text-amber-200">
            {pendientes.length} {pendientes.length === 1 ? 'carga sin enviar' : 'cargas sin enviar'}
          </div>
          <button onClick={enviarAhora} disabled={enviando || sinSenal} className="btn btn-primary min-h-[44px] disabled:opacity-50">
            {enviando ? 'Enviando...' : 'Enviar ahora'}
          </button>
        </div>
      )}

      {detalle && pendientes.length > 0 && (
        <ul className="divide-y divide-amber-200 dark:divide-amber-700 text-sm text-amber-900 dark:text-amber-200">
          {pendientes.map((i) => (
            <li key={i.id} className="flex items-center gap-2 py-1.5">
              <span className="flex-1 min-w-0 truncate">{describirPendiente(i)}</span>
              <button onClick={() => quitarDeCola(i.id)} className="min-h-[44px] px-2 underline">Quitar</button>
            </li>
          ))}
        </ul>
      )}

      {conError.map((i) => (
        <div key={i.id} className="rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-3 py-2 text-sm text-red-800 dark:text-red-300">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="font-medium">No se pudo enviar: {describirPendiente(i)}</div>
              <div>{i.error}</div>
            </div>
          </div>
          <div className="flex gap-3 mt-1">
            <button onClick={() => reintentarItem(i.id)} className="min-h-[44px] underline">Reintentar</button>
            <button onClick={() => quitarDeCola(i.id)} className="min-h-[44px] underline">Quitar</button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default EstadoSinSenal;
