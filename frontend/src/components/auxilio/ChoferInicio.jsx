import { useState, useEffect, useCallback } from 'react';
import { Truck, Fuel } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { auxilioService } from '../../services/apiServices';
import { usePolling } from '../../utils/usePolling';
import SelectorMes from './SelectorMes';
import NuevoViaje from './NuevoViaje';
import NuevoGasto from './NuevoGasto';
import DetalleViaje from './DetalleViaje';
import { mesActualLocal, restarMeses, rangoDelMes, fechaCorta, importe, textoCategoria, nombrePeriodo } from '../../utils/auxilioFormato';

// Pantalla de los choferes: dos botones grandes y la lista de lo que cargaron.
const ChoferInicio = () => {
  const { showToast } = useToast();
  const [nombre, setNombre] = useState('');
  const [ventana, setVentana] = useState(() => ({ mesActual: mesActualLocal(), primerMesActivo: restarMeses(mesActualLocal(), 2) }));
  const [mes, setMes] = useState(mesActualLocal());
  const [viajes, setViajes] = useState([]);
  const [gastos, setGastos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [config, setConfig] = useState({ seguro: {}, particular: {} });
  const [viajeAbierto, setViajeAbierto] = useState(false);
  const [detalle, setDetalle] = useState(null);
  const [gastoAbierto, setGastoAbierto] = useState(false);

  useEffect(() => {
    auxilioService.yo().then((d) => {
      setNombre((d.nombre || '').split(' ')[0]);
      auxilioService.config().then(setConfig).catch(() => {});
      if (d.mesActual && d.primerMesActivo) setVentana({ mesActual: d.mesActual, primerMesActivo: d.primerMesActivo });
    }).catch(() => {});
  }, []);

  // silencioso: se actualiza la lista sin mostrar el cargando y sin vaciarla si falla (por ejemplo, sin señal)
  const cargar = useCallback(async (silencioso = false) => {
    if (!silencioso) { setCargando(true); setErrorCarga(''); }
    try {
      const rango = rangoDelMes(mes);
      const [v, g] = await Promise.all([auxilioService.trabajos(rango), auxilioService.gastos(rango)]);
      setViajes(v);
      setGastos(g);
      setErrorCarga('');
    } catch (error) {
      if (!silencioso) {
        setViajes([]);
        setGastos([]);
        setErrorCarga(error.message || 'No se pudo cargar. Revisá tu conexión e intentá de nuevo.');
      }
    } finally {
      if (!silencioso) setCargando(false);
    }
  }, [mes]);

  useEffect(() => { cargar(); }, [cargar]);

  // Si el administrador corrige o borra algo, se refleja en el celular del chofer en menos de 30 segundos
  usePolling(() => cargar(true), 30000);

  return (
    <div className="space-y-5 md:space-y-6 pb-28 sm:pb-0">
      <div>
        <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white">Hola{nombre ? `, ${nombre}` : ''}</h1>
        <p className="text-lg text-gray-600 dark:text-gray-400 mt-1">¿Qué querés cargar?</p>
      </div>

      {/* Celular: los dos botones quedan fijos abajo, al alcance del pulgar. Computadora: arriba, como siempre. */}
      <div
        className="fixed bottom-0 inset-x-0 z-30 sm:static sm:z-auto grid grid-cols-2 sm:grid-cols-2 gap-3 sm:gap-4 px-3 pt-3 sm:p-0 bg-white/95 dark:bg-gray-900/95 sm:bg-transparent sm:dark:bg-transparent backdrop-blur border-t border-gray-200 dark:border-gray-700 sm:border-0 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] sm:shadow-none"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <button
          onClick={() => setViajeAbierto(true)}
          className="btn btn-primary flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-3 py-3 sm:py-6 text-lg sm:text-2xl font-extrabold rounded-2xl"
        >
          <Truck className="w-7 h-7 sm:w-8 sm:h-8" /> Nuevo viaje
        </button>
        <button
          onClick={() => setGastoAbierto(true)}
          className="btn btn-secondary flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-3 py-3 sm:py-6 text-lg sm:text-2xl font-extrabold rounded-2xl"
        >
          <Fuel className="w-7 h-7 sm:w-8 sm:h-8" /> Nuevo gasto
        </button>
      </div>

      <div className="card p-4 md:p-5">
        <SelectorMes mes={mes} onChange={setMes} ventana={ventana} esAdmin={false} />
      </div>

      {errorCarga ? (
        <div className="card p-6 text-center text-lg text-red-600 dark:text-red-400">{errorCarga}</div>
      ) : cargando ? (
        <div className="card p-10 flex justify-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600"></div>
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Mis viajes de {nombrePeriodo(mes)} ({viajes.length})</h2>
            {viajes.length > 0 && <p className="text-sm text-gray-500 dark:text-gray-400 -mt-1">Tocá un viaje para ver todos sus datos.</p>}
            {viajes.length === 0 ? (
              <div className="card p-6 text-center text-lg text-gray-500 dark:text-gray-400">
                Todavía no cargaste viajes. Tocá <strong>Nuevo viaje</strong> para empezar.
              </div>
            ) : (
              viajes.map((t) => (
                <div
                  key={t.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setDetalle(t)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDetalle(t); } }}
                  className="card p-4 space-y-1 hover:translate-y-0 cursor-pointer active:scale-[0.99]"
                >
                  <div className="flex justify-between items-start gap-3">
                    <div>
                      <div className="text-xl font-bold text-gray-900 dark:text-white">{t.matricula}</div>
                      <div className="text-base text-gray-600 dark:text-gray-400">{t.marca}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-extrabold text-primary-700 dark:text-primary-400">{importe(t.total)}</div>
                      <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${t.tipo === 'seguro' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' : 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300'}`}>
                        {t.tipo === 'seguro' ? 'Seguro' : 'Particular'}
                      </span>
                    </div>
                  </div>
                  <div className="text-base text-gray-700 dark:text-gray-300">{t.origen}{t.destino ? ` a ${t.destino}` : ''}</div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">{fechaCorta(t.fecha)}</div>
                </div>
              ))
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Mis gastos de {nombrePeriodo(mes)} ({gastos.length})</h2>
            {gastos.length === 0 ? (
              <div className="card p-6 text-center text-lg text-gray-500 dark:text-gray-400">
                Todavía no cargaste gastos. Tocá <strong>Nuevo gasto</strong> para cargar gasoil u otro gasto.
              </div>
            ) : (
              gastos.map((g) => (
                <div key={g.id} className="card p-4 space-y-1 hover:translate-y-0">
                  <div className="flex justify-between items-start gap-3">
                    <div className="text-xl font-bold text-gray-900 dark:text-white">{textoCategoria(g.categoria)}</div>
                    <div className="text-xl font-extrabold text-gray-900 dark:text-white">{importe(g.monto)}</div>
                  </div>
                  {g.descripcion && <div className="text-base text-gray-700 dark:text-gray-300 break-words">{g.descripcion}</div>}
                  <div className="text-sm text-gray-500 dark:text-gray-400">{fechaCorta(g.fecha)}{g.litros ? ` - ${g.litros} litros` : ''}</div>
                </div>
              ))
            )}
          </section>
        </>
      )}

      <DetalleViaje viaje={detalle} onClose={() => setDetalle(null)} />
      <NuevoViaje isOpen={viajeAbierto} onClose={() => setViajeAbierto(false)} onGuardado={() => cargar()} ventana={ventana} showToast={showToast} config={config} />
      <NuevoGasto isOpen={gastoAbierto} onClose={() => setGastoAbierto(false)} onGuardado={() => cargar()} ventana={ventana} showToast={showToast} />
    </div>
  );
};

export default ChoferInicio;
