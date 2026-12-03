import { useState, useEffect, useCallback, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { auxilioService } from '../../services/apiServices';
import { usePolling } from '../../utils/usePolling';
import { useCambios } from '../../utils/useCambios';
import ConfirmDialog from '../ConfirmDialog';
import NuevoViaje from './NuevoViaje';
import NuevoGasto from './NuevoGasto';
import DetalleViaje from './DetalleViaje';
import EditarViaje from './EditarViaje';
import {
  mesActualLocal, restarMeses, rangoDelMes, fechaCorta, importe, textoCategoria, nombrePeriodo, mesesActivos
} from '../../utils/auxilioFormato';

const hoyEnPalabras = () => {
  const texto = new Date().toLocaleDateString('es-UY', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

const Esqueleto = () => (
  <div className="ios-group" aria-hidden="true">
    {[0, 1, 2].map((i) => (
      <div key={i} className="ios-row" style={{ minHeight: 72 }}>
        <div className="flex-1 space-y-2">
          <div className="h-4 w-1/3 rounded animate-pulse" style={{ background: 'var(--fill)' }} />
          <div className="h-3 w-2/3 rounded animate-pulse" style={{ background: 'var(--fill)' }} />
        </div>
      </div>
    ))}
  </div>
);

const Vacio = ({ texto, ayuda }) => (
  <div className="ios-group px-6 py-10 text-center">
    <p className="ios-headline">{texto}</p>
    <p className="ios-sub mt-1">{ayuda}</p>
  </div>
);

// Pantalla de los choferes: dos botones grandes y lo que cargaron este mes
const ChoferInicio = () => {
  const { showToast } = useToast();
  const [nombre, setNombre] = useState('');
  const [ventana, setVentana] = useState(() => ({ mesActual: mesActualLocal(), primerMesActivo: restarMeses(mesActualLocal(), 2) }));
  const [mes, setMes] = useState(mesActualLocal());
  const [viajes, setViajes] = useState([]);
  const [gastos, setGastos] = useState([]);
  const [config, setConfig] = useState({ seguro: {}, particular: {} });
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [viajeAbierto, setViajeAbierto] = useState(false);
  const [gastoAbierto, setGastoAbierto] = useState(false);
  const [detalle, setDetalle] = useState(null);
  const [editando, setEditando] = useState(null);
  const [aBorrar, setABorrar] = useState(null);
  const [lista, setLista] = useState('viajes');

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
  // Y casi al instante cuando algo cambia (el administrador corrige o borra un viaje, o se carga desde otro dispositivo)
  useCambios(() => cargar(true));

  // Mantiene abierto el detalle con los datos al día (por si el administrador lo revisó)
  useEffect(() => {
    setDetalle((d) => (d ? viajes.find((v) => v.id === d.id) || null : d));
  }, [viajes]);

  const meses = useMemo(() => mesesActivos(ventana), [ventana]);
  const indice = meses.indexOf(mes);
  const hayAnterior = indice >= 0 && indice < meses.length - 1;
  const haySiguiente = indice > 0;

  const eliminar = async () => {
    try {
      await auxilioService.borrarTrabajo(aBorrar.id);
      showToast('Viaje eliminado', 'success');
      await cargar();
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar el viaje', 'error');
      await cargar(true);
    }
  };

  return (
    <div className="space-y-5 pb-32 sm:pb-0">
      <div>
        <h1 className="ios-large-title">Hola{nombre ? `, ${nombre}` : ''}</h1>
        <p className="ios-sub">{hoyEnPalabras()}</p>
      </div>

      {/* Celular: los dos botones quedan fijos abajo, al alcance del pulgar. Computadora: debajo del saludo. */}
      <div className="ios-bottom-bar ios-bottom-bar--inline">
        <div className="max-w-xl mx-auto grid grid-cols-2 gap-3">
          <button onClick={() => setViajeAbierto(true)} className="ios-btn">Nuevo viaje</button>
          <button onClick={() => setGastoAbierto(true)} className="ios-btn ios-btn-tinted">Nuevo gasto</button>
        </div>
      </div>

      {/* Mes y lista */}
      <div className="flex items-center justify-between">
        <button onClick={() => hayAnterior && setMes(meses[indice + 1])} disabled={!hayAnterior} aria-label="Mes anterior" className="w-11 h-11 flex items-center justify-center ios-tint disabled:opacity-30">
          <ChevronLeft className="w-6 h-6" />
        </button>
        <div className="ios-headline capitalize">{nombrePeriodo(mes)}</div>
        <button onClick={() => haySiguiente && setMes(meses[indice - 1])} disabled={!haySiguiente} aria-label="Mes siguiente" className="w-11 h-11 flex items-center justify-center ios-tint disabled:opacity-30">
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>

      <div className="ios-seg" role="group" aria-label="Qué ver">
        <button onClick={() => setLista('viajes')} aria-pressed={lista === 'viajes'}>Viajes <span className="ios-secondary ios-num">{viajes.length}</span></button>
        <button onClick={() => setLista('gastos')} aria-pressed={lista === 'gastos'}>Gastos <span className="ios-secondary ios-num">{gastos.length}</span></button>
      </div>

      {errorCarga ? (
        <div className="ios-error text-center" style={{ marginTop: 0 }}>{errorCarga}</div>
      ) : cargando ? (
        <Esqueleto />
      ) : lista === 'viajes' ? (
        viajes.length === 0 ? (
          <Vacio texto="Todavía no hay viajes este mes" ayuda="Cuando cargues uno, aparece acá." />
        ) : (
          <div className="ios-group">
            {viajes.map((t) => (
              <div
                key={t.id}
                role="button"
                tabIndex={0}
                onClick={() => setDetalle(t)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDetalle(t); } }}
                className="ios-row ios-row-press"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline gap-3">
                    <span className="ios-headline truncate">{t.matricula}</span>
                    <span className="ios-headline ios-num whitespace-nowrap">{importe(t.total)}</span>
                  </div>
                  <div className="ios-sub truncate">{t.marca}{t.origen ? ` · ${t.origen}` : ''}{t.destino ? ` → ${t.destino}` : ''}</div>
                  <div className="ios-foot">{t.tipo === 'seguro' ? 'Seguro' : 'Particular'} · {fechaCorta(t.fecha)}</div>
                </div>
                <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--label-3)' }} strokeWidth={2.5} />
              </div>
            ))}
          </div>
        )
      ) : gastos.length === 0 ? (
        <Vacio texto="Todavía no hay gastos este mes" ayuda="Gasoil, peajes y arreglos se cargan con Nuevo gasto." />
      ) : (
        <div className="ios-group">
          {gastos.map((g) => (
            <div key={g.id} className="ios-row">
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline gap-3">
                  <span className="ios-headline truncate">{textoCategoria(g.categoria)}</span>
                  <span className="ios-headline ios-num whitespace-nowrap">{importe(g.monto)}</span>
                </div>
                <div className="ios-foot truncate">
                  {fechaCorta(g.fecha)}{g.litros ? ` · ${g.litros} litros` : ''}{g.descripcion ? ` · ${g.descripcion}` : ''}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <DetalleViaje
        viaje={detalle}
        onClose={() => setDetalle(null)}
        onEditar={(t) => { setDetalle(null); setEditando(t); }}
        onEliminar={(t) => { setDetalle(null); setABorrar(t); }}
      />
      <EditarViaje viaje={editando} onClose={() => setEditando(null)} onGuardado={() => cargar()} ventana={ventana} showToast={showToast} />
      <ConfirmDialog
        isOpen={!!aBorrar}
        onClose={() => setABorrar(null)}
        onConfirm={eliminar}
        title="Eliminar viaje"
        message={aBorrar ? `Se va a eliminar el viaje de ${aBorrar.matricula} (${importe(aBorrar.total)}). Esta acción no se puede deshacer.` : ''}
        confirmText="Eliminar"
        ios
      />
      <NuevoViaje isOpen={viajeAbierto} onClose={() => setViajeAbierto(false)} onGuardado={() => cargar()} ventana={ventana} showToast={showToast} config={config} />
      <NuevoGasto isOpen={gastoAbierto} onClose={() => setGastoAbierto(false)} onGuardado={() => cargar()} ventana={ventana} showToast={showToast} />
    </div>
  );
}

export default ChoferInicio;
