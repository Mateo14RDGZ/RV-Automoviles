import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { auxilioService } from '../../services/apiServices';
import { usePolling } from '../../utils/usePolling';
import { useCambios } from '../../utils/useCambios';
import { useModoPrueba, ponerModoPrueba } from '../../utils/modoPrueba';
import { useCola, colaDe, quitarDeCola, usuarioActual } from '../../utils/sinSenal';
import EstadoSinSenal from './EstadoSinSenal';
import ConfirmDialog from '../ConfirmDialog';
import NuevoViaje from './NuevoViaje';
import NuevoGasto from './NuevoGasto';
import DetalleViaje from './DetalleViaje';
import EditarViaje from './EditarViaje';
import {
  mesActualLocal, restarMeses, rangoDelMes, fechaCorta, importe, textoCategoria, nombrePeriodo, mesesActivos, aNumero
} from '../../utils/auxilioFormato';

const hoyEnPalabras = () => {
  const texto = new Date().toLocaleDateString('es-UY', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

// Lo que se cargo sin señal y todavia no se envio, con la misma forma que una fila de la lista
const viajeLocal = (item) => {
  const c = item.cuerpo || {};
  const movida = aNumero(c.movida); const kmExtras = aNumero(c.kmExtras); const otros = aNumero(c.otros);
  return {
    id: `local-${item.id}`, idLocal: item.id, pendienteLocal: true, estadoLocal: item.estado, errorLocal: item.error,
    tipo: c.tipo, fecha: c.fecha, matricula: String(c.matricula || '').toUpperCase(), marca: c.marca || '', origen: c.origen || '', destino: c.destino || '',
    movida, kmExtras, otros, peajes: !!c.peajes, observaciones: c.observaciones || '', total: movida + kmExtras + otros,
    cargadoPorNombre: 'Vos', createdAt: new Date(item.creadoEn).toISOString(), puedeEditarChofer: false
  };
};
const gastoLocal = (item) => {
  const c = item.cuerpo || {};
  return { id: `local-${item.id}`, idLocal: item.id, pendienteLocal: true, estadoLocal: item.estado, errorLocal: item.error, categoria: c.categoria, fecha: c.fecha, monto: aNumero(c.monto), litros: c.litros ? aNumero(c.litros) : null, descripcion: c.descripcion || '' };
};

const EtiquetaLocal = ({ item }) => (
  <span className={`ios-badge ${item.estadoLocal === 'error' ? 'ios-badge-orange' : 'ios-badge-blue'} ml-2 align-middle`}>
    {item.estadoLocal === 'error' ? 'No se pudo enviar' : 'Sin enviar'}
  </span>
);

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
  // Modo prueba (Shift+P): lo que se carga no cuenta en nada real y no le avisa a nadie
  const modoPrueba = useModoPrueba();
  const [confirmarBorrarPrueba, setConfirmarBorrarPrueba] = useState(false);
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
  const cola = useCola();
  const miId = usuarioActual()?.id;

  useEffect(() => {
    auxilioService.yo().then((d) => {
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
        setErrorCarga(error.status === undefined ? 'Sin señal y todavía no hay datos guardados en el celular. Conectate una vez para verlos; igual podés cargar viajes y gastos.' : (error.message || 'No se pudo cargar. Revisá tu conexión e intentá de nuevo.'));
      }
    } finally {
      if (!silencioso) setCargando(false);
    }
  }, [mes, modoPrueba]);

  useEffect(() => { cargar(); }, [cargar]);

  // Si el administrador corrige o borra algo, se refleja en el celular del chofer en menos de 30 segundos
  usePolling(() => cargar(true), 30000);
  // Y casi al instante cuando algo cambia (el administrador corrige o borra un viaje, o se carga desde otro dispositivo)
  useCambios(() => cargar(true), 4000, true, modoPrueba ? 'prueba' : 'real');

  // Apenas se envia lo que estaba pendiente, la lista se actualiza sola
  useEffect(() => {
    const alEnviar = () => { cargar(true); setDetalle((d) => (d && d.pendienteLocal ? null : d)); };
    window.addEventListener('auxilio-sincronizado', alEnviar);
    return () => window.removeEventListener('auxilio-sincronizado', alEnviar);
  }, [cargar]);

  // Al entrar o salir del modo prueba se cierra lo que estuviera abierto (para no guardar algo en el modo equivocado)
  const primeraVezModo = useRef(true);
  useEffect(() => {
    if (primeraVezModo.current) { primeraVezModo.current = false; return; }
    setDetalle(null); setEditando(null); setViajeAbierto(false); setGastoAbierto(false); setABorrar(null);
  }, [modoPrueba]);

  // Mantiene abierto el detalle con los datos al día (por si el administrador lo revisó)
  useEffect(() => {
    setDetalle((d) => (d && !d.pendienteLocal ? viajes.find((v) => v.id === d.id) || null : d));
  }, [viajes]);

  // Lo cargado sin señal que todavia no se envio (solo de este mes y de este modo) se muestra arriba, con su etiqueta
  const pendientes = useMemo(() => colaDe(cola, miId).filter((i) => !!i.prueba === !!modoPrueba), [cola, miId, modoPrueba]);
  const viajesLocales = useMemo(() => pendientes.filter((i) => i.tipo === 'trabajo' && String((i.cuerpo || {}).fecha || '').slice(0, 7) === mes).map(viajeLocal), [pendientes, mes]);
  const gastosLocales = useMemo(() => pendientes.filter((i) => i.tipo === 'gasto' && String((i.cuerpo || {}).fecha || '').slice(0, 7) === mes).map(gastoLocal), [pendientes, mes]);
  const listaViajes = [...viajesLocales, ...viajes];
  const listaGastos = [...gastosLocales, ...gastos];

  const meses = useMemo(() => mesesActivos(ventana), [ventana]);
  const indice = meses.indexOf(mes);
  const hayAnterior = indice >= 0 && indice < meses.length - 1;
  const haySiguiente = indice > 0;

  const eliminar = async () => {
    // Un viaje que todavia no se envio solo se quita del celular
    if (aBorrar.pendienteLocal) {
      quitarDeCola(aBorrar.idLocal);
      showToast('Viaje quitado', 'success');
      return;
    }
    try {
      await auxilioService.borrarTrabajo(aBorrar.id);
      showToast('Viaje eliminado', 'success');
      await cargar();
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar el viaje', 'error');
      await cargar(true);
    }
  };

  const borrarLoDePrueba = async () => {
    try {
      const r = await auxilioService.borrarPrueba();
      showToast(`Se borró lo de prueba: ${r.viajes} ${r.viajes === 1 ? 'viaje' : 'viajes'} y ${r.gastos} ${r.gastos === 1 ? 'gasto' : 'gastos'}`, 'success');
      await cargar();
    } catch (error) {
      showToast(error.message || 'No se pudo borrar lo de prueba', 'error');
    }
  };

  return (
    <div className="space-y-5 pb-32 sm:pb-0">
      {modoPrueba && (
        <div role="status" className="rounded-2xl border-2 border-amber-400 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 space-y-3">
          <div>
            <div className="ios-headline text-amber-900 dark:text-amber-200">Modo prueba</div>
            <div className="ios-sub text-amber-900/90 dark:text-amber-200/90">Lo que cargues acá no es real y no le llega aviso a nadie.</div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setConfirmarBorrarPrueba(true)} className="ios-btn ios-btn-tinted ios-btn-sm flex-1">Borrar lo de prueba</button>
            <button onClick={() => ponerModoPrueba(false)} className="ios-btn ios-btn-sm flex-1">Salir del modo prueba</button>
          </div>
        </div>
      )}
      <EstadoSinSenal showToast={showToast} />
      <div>
        <h1 className="ios-large-title">Bienvenido</h1>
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
        <button onClick={() => setLista('viajes')} aria-pressed={lista === 'viajes'}>Viajes <span className="ios-secondary ios-num">{listaViajes.length}</span></button>
        <button onClick={() => setLista('gastos')} aria-pressed={lista === 'gastos'}>Gastos <span className="ios-secondary ios-num">{listaGastos.length}</span></button>
      </div>

      {errorCarga ? (
        <div className="ios-error text-center" style={{ marginTop: 0 }}>{errorCarga}</div>
      ) : cargando ? (
        <Esqueleto />
      ) : lista === 'viajes' ? (
        listaViajes.length === 0 ? (
          <Vacio texto="Todavía no hay viajes este mes" ayuda="Cuando cargues uno, aparece acá." />
        ) : (
          <div className="ios-group">
            {listaViajes.map((t) => (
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
                  <div className="ios-foot">{t.tipo === 'seguro' ? 'Seguro' : 'Particular'} · {fechaCorta(t.fecha)}{t.pendienteLocal && <EtiquetaLocal item={t} />}</div>
                </div>
                <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--label-3)' }} strokeWidth={2.5} />
              </div>
            ))}
          </div>
        )
      ) : listaGastos.length === 0 ? (
        <Vacio texto="Todavía no hay gastos este mes" ayuda="Gasoil, peajes y arreglos se cargan con Nuevo gasto." />
      ) : (
        <div className="ios-group">
          {listaGastos.map((g) => (
            <div key={g.id} className="ios-row">
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-baseline gap-3">
                  <span className="ios-headline truncate">{textoCategoria(g.categoria)}</span>
                  <span className="ios-headline ios-num whitespace-nowrap">{importe(g.monto)}</span>
                </div>
                <div className="ios-foot truncate">
                  {fechaCorta(g.fecha)}{g.litros ? ` · ${g.litros} litros` : ''}{g.descripcion ? ` · ${g.descripcion}` : ''}
                  {g.pendienteLocal && <EtiquetaLocal item={g} />}
                </div>
              </div>
              {g.pendienteLocal && (
                <button onClick={() => { quitarDeCola(g.idLocal); showToast('Gasto quitado', 'success'); }} className="ios-btn ios-btn-plain" aria-label={`Quitar el gasto de ${textoCategoria(g.categoria)} sin enviar`}>Quitar</button>
              )}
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
        isOpen={confirmarBorrarPrueba}
        onClose={() => setConfirmarBorrarPrueba(false)}
        onConfirm={borrarLoDePrueba}
        title="Borrar lo de prueba"
        message="Se borran los viajes y gastos que cargaste en modo prueba. Lo real no se toca."
        confirmText="Borrar"
        ios
      />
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
