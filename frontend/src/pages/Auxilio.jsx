import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Truck, Plus, Download, Trash2, Settings, UserPlus, KeyRound, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { auxilioService } from '../services/apiServices';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import { useCambios } from '../utils/useCambios';
import { estaEnLinea } from '../utils/conexion';
import EstadoSinSenal from '../components/auxilio/EstadoSinSenal';
import { useModoPrueba, ponerModoPrueba } from '../utils/modoPrueba';
import { descargarExcelAuxilio, puedeCompartirArchivos, TITULOS_AUXILIO } from '../utils/auxilioExcel';
import SelectorMes from '../components/auxilio/SelectorMes';
import Gastos from '../components/auxilio/Gastos';
import Reportes from '../components/auxilio/Reportes';
import ChoferInicio from '../components/auxilio/ChoferInicio';
import NuevoViaje from '../components/auxilio/NuevoViaje';
import NuevoGasto from '../components/auxilio/NuevoGasto';
import DetalleViaje from '../components/auxilio/DetalleViaje';
import PanelControl from '../components/auxilio/PanelControl';
import NovedadesBanner from '../components/auxilio/NovedadesBanner';
import CobroBadge from '../components/auxilio/CobroBadge';
import {
  hoy, mesActualLocal, restarMeses, rangoDelMes, fechaCorta, importe, aNumero, nombrePeriodo
} from '../utils/auxilioFormato';

const FORM_VACIO = () => ({
  fecha: hoy(), matricula: '', marca: '', origen: '', destino: '',
  movida: '', kmExtras: '', peajes: false, otros: '', observaciones: ''
});

const Etiqueta = ({ children }) => (
  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{children}</label>
);

const AuxilioAdmin = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const esAdmin = user?.rol === 'admin';
  // Modo prueba (Shift+P): lo que se carga se guarda aparte, no cuenta en nada real y no avisa a nadie
  const modoPrueba = useModoPrueba();
  const [confirmarBorrarPrueba, setConfirmarBorrarPrueba] = useState(false);

  // El administrador arranca en el resumen del mes; es lo primero que se quiere ver
  const [pestana, setPestana] = useState('reportes'); // reportes | seguro | particular | gastos | choferes
  const [detalle, setDetalle] = useState(null);
  const [filtroCobro, setFiltroCobro] = useState('todos'); // todos | pendientes | cobrados
  const [seleccion, setSeleccion] = useState([]);
  const [marcando, setMarcando] = useState(false);
  const compartirExcel = puedeCompartirArchivos();
  const [viajeAbierto, setViajeAbierto] = useState(false);
  const [gastoAbierto, setGastoAbierto] = useState(false);
  const [refrescar, setRefrescar] = useState(0);
  const [ventana, setVentana] = useState(() => ({ mesActual: mesActualLocal(), primerMesActivo: restarMeses(mesActualLocal(), 2) }));
  const [mes, setMes] = useState(mesActualLocal());
  const [excelAbierto, setExcelAbierto] = useState(false);
  const [mesExcel, setMesExcel] = useState(mesActualLocal());
  const [trabajos, setTrabajos] = useState([]);
  const [config, setConfig] = useState({ seguro: {}, particular: {} });
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [filtroChofer, setFiltroChofer] = useState('todos');
  const [exportando, setExportando] = useState(false);

  const [formAbierto, setFormAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(FORM_VACIO());
  const [guardando, setGuardando] = useState(false);
  const [aBorrar, setABorrar] = useState(null);

  const [configAbierto, setConfigAbierto] = useState(false);
  const [formConfig, setFormConfig] = useState({ nombre: '', localidad: '', valorMovida: '', valorKmExtra: '' });

  const [choferes, setChoferes] = useState([]);
  const [choferNuevoAbierto, setChoferNuevoAbierto] = useState(false);
  const [formChofer, setFormChofer] = useState({ nombre: '', email: '', password: '' });
  const [passAbierto, setPassAbierto] = useState(null);
  const [passNueva, setPassNueva] = useState('');
  const [choferABorrar, setChoferABorrar] = useState(null);

  const tipo = pestana === 'seguro' || pestana === 'particular' ? pestana : null;
  const archivado = mes < ventana.primerMesActivo;

  // silencioso: se actualiza la lista sin mostrar el cargando y sin vaciarla si falla (por ejemplo, sin señal)
  const cargarTrabajos = useCallback(async (silencioso = false) => {
    if (!tipo) return;
    if (!silencioso) { setCargando(true); setErrorCarga(''); }
    try {
      const { desde, hasta } = rangoDelMes(mes);
      setTrabajos(await auxilioService.trabajos({ tipo, desde, hasta }));
      setErrorCarga('');
    } catch (error) {
      if (!silencioso) {
        setTrabajos([]);
        setErrorCarga(error.message || 'No se pudieron cargar los trabajos');
      }
    } finally {
      if (!silencioso) setCargando(false);
    }
  }, [tipo, mes, modoPrueba]);

  // Casi en tiempo real: si un chofer (o el administrador desde otro dispositivo) carga, corrige o borra algo, se refleja en pocos segundos
  const [cambios, setCambios] = useState(0);
  useCambios(() => { cargarTrabajos(true); setCambios((c) => c + 1); }, 4000, true, modoPrueba ? 'prueba' : 'real');

  // Apenas se envia lo que se cargo sin señal, las listas se actualizan solas
  useEffect(() => {
    const alEnviar = () => { cargarTrabajos(true); setCambios((c) => c + 1); };
    window.addEventListener('auxilio-sincronizado', alEnviar);
    return () => window.removeEventListener('auxilio-sincronizado', alEnviar);
  }, [cargarTrabajos]);

  // Al entrar o salir del modo prueba se recarga todo y se cierra lo que estuviera abierto (nada de lo real se mezcla con lo de prueba)
  const primeraVezModo = useRef(true);
  useEffect(() => {
    if (primeraVezModo.current) { primeraVezModo.current = false; return; }
    setRefrescar((r) => r + 1);
    setSeleccion([]);
    setDetalle(null);
    setFormAbierto(false);
    setViajeAbierto(false);
    setGastoAbierto(false);
    if (modoPrueba) setPestana((p) => (p === 'choferes' ? 'seguro' : p)); // los choferes son cuentas reales: no se tocan desde la prueba
  }, [modoPrueba]); // eslint-disable-line react-hooks/exhaustive-deps

  const cargarChoferes = useCallback(async () => {
    try {
      setChoferes(await auxilioService.choferes());
    } catch (error) {
      showToast(error.message || 'No se pudieron cargar los choferes', 'error');
    }
  }, [showToast]);

  useEffect(() => { cargarTrabajos(); }, [cargarTrabajos]);

  // Si el viaje abierto en el detalle cambia (o se borra) desde otro dispositivo, el detalle se actualiza solo
  useEffect(() => {
    setDetalle((d) => (d ? trabajos.find((v) => v.id === d.id) || null : d));
  }, [trabajos]);

  useEffect(() => {
    auxilioService.yo().then((d) => {
      if (d.mesActual && d.primerMesActivo) setVentana({ mesActual: d.mesActual, primerMesActivo: d.primerMesActivo });
    }).catch(() => {});
    auxilioService.config().then(setConfig).catch(() => {});
  }, []);

  useEffect(() => {
    if (esAdmin && pestana === 'choferes') cargarChoferes();
  }, [esAdmin, pestana, cargarChoferes]);

  // Al cambiar de pestana o de mes se limpia el filtro por chofer
  useEffect(() => { setFiltroChofer('todos'); setSeleccion([]); }, [pestana, mes]);

  const choferesEnLista = useMemo(() => {
    const mapa = new Map();
    trabajos.forEach((t) => { if (t.cargadoPorId) mapa.set(String(t.cargadoPorId), t.cargadoPorNombre); });
    return [...mapa.entries()];
  }, [trabajos]);

  const delChofer = useMemo(
    () => (filtroChofer === 'todos' ? trabajos : trabajos.filter((t) => String(t.cargadoPorId) === filtroChofer)),
    [trabajos, filtroChofer]
  );
  const cuentas = useMemo(() => ({ pendientes: delChofer.filter((t) => !t.cobrado).length, cobrados: delChofer.filter((t) => t.cobrado).length }), [delChofer]);
  const visibles = useMemo(
    () => (filtroCobro === 'pendientes' ? delChofer.filter((t) => !t.cobrado) : filtroCobro === 'cobrados' ? delChofer.filter((t) => t.cobrado) : delChofer),
    [delChofer, filtroCobro]
  );
  const totalPeriodo = useMemo(() => visibles.reduce((suma, t) => suma + (Number(t.total) || 0), 0), [visibles]);

  const totalForm = aNumero(form.movida) + aNumero(form.kmExtras) + aNumero(form.otros);

  const cambiarPestana = (id) => { setPestana(id); setFiltroCobro('todos'); setSeleccion([]); };

  // Salto desde el panel o las novedades: va a una pestaña y opcionalmente filtra por cobro o cambia de mes
  const irA = (id, opciones = {}) => {
    setPestana(id);
    setFiltroCobro(opciones.cobro || 'todos');
    setSeleccion([]);
    if (opciones.mes) setMes(opciones.mes);
    else if (opciones.cobro) setMes(ventana.mesActual);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const alternarSeleccion = (id) => setSeleccion((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const todosVisiblesElegidos = visibles.length > 0 && visibles.every((t) => seleccion.includes(t.id));

  const marcarCobro = async (ids, cobrado) => {
    if (ids.length === 0) return;
    setMarcando(true);
    try {
      await auxilioService.cobroEnLote(ids, cobrado);
      showToast(cobrado ? `${ids.length === 1 ? 'Viaje marcado' : `${ids.length} viajes marcados`} como cobrado${ids.length === 1 ? '' : 's'}` : `${ids.length === 1 ? 'Viaje marcado' : `${ids.length} viajes marcados`} como pendiente${ids.length === 1 ? '' : 's'}`, 'success');
      setSeleccion([]);
      await cargarTrabajos();
      setRefrescar((r) => r + 1);
    } catch (error) {
      showToast(error.message || 'No se pudo actualizar el cobro', 'error');
    } finally {
      setMarcando(false);
    }
  };

  // Desde el panel "Para revisar": abre el viaje para corregirlo, o lleva a los gastos
  const corregirDeRevision = async (item) => {
    if (item.item === 'gasto') { irA('gastos', { mes: item.fecha.slice(0, 7) }); return; }
    try {
      const delDia = await auxilioService.trabajos({ tipo: item.tipo, desde: item.fecha, hasta: item.fecha });
      const t = delDia.find((x) => x.id === item.id);
      if (t) abrirEditar(t);
      else showToast('No se encontró el viaje', 'error');
    } catch (error) {
      showToast('No se pudo abrir el viaje', 'error');
    }
  };

  const abrirEditar = (t) => {
    setEditando(t);
    setForm({
      fecha: t.fecha, matricula: t.matricula, marca: t.marca, origen: t.origen, destino: t.destino || '',
      movida: t.movida ?? '', kmExtras: t.kmExtras ?? '', peajes: !!t.peajes, otros: t.otros ?? '',
      observaciones: t.observaciones || ''
    });
    setFormAbierto(true);
  };

  const cambiar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.matricula.trim() || !form.marca.trim() || !form.origen.trim()) {
      showToast('Completá matrícula, marca y origen', 'error');
      return;
    }
    setGuardando(true);
    try {
      if (editando) {
        await auxilioService.editarTrabajo(editando.id, { ...form, tipo: editando.tipo });
        showToast('Trabajo actualizado', 'success');
      } else {
        await auxilioService.crearTrabajo({ ...form, tipo });
        showToast('Trabajo guardado', 'success');
      }
      setFormAbierto(false);
      await cargarTrabajos();
    } catch (error) {
      showToast(error.message || 'No se pudo guardar el trabajo', 'error');
    } finally {
      setGuardando(false);
    }
  };

  const borrarTrabajo = async () => {
    try {
      await auxilioService.borrarTrabajo(aBorrar.id);
      showToast('Trabajo eliminado', 'success');
      await cargarTrabajos();
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar el trabajo', 'error');
    }
  };

  const abrirExcel = () => {
    setMesExcel(mes > ventana.mesActual ? ventana.mesActual : mes);
    setExcelAbierto(true);
  };

  const generarExcel = async (e, accion = 'descargar') => {
    if (e && e.preventDefault) e.preventDefault();
    if (!mesExcel) return;
    // El Excel siempre sale de los datos del servidor: sin señal no se puede generar
    if (!estaEnLinea()) { showToast('Para generar el Excel necesitás señal', 'error'); return; }
    setExportando(true);
    try {
      const { desde, hasta } = rangoDelMes(mesExcel);
      const delMes = await auxilioService.trabajos({ tipo, desde, hasta }, { sinCache: true });
      if (delMes.length === 0) {
        showToast(`No hay trabajos de ${TITULOS_AUXILIO[tipo].toLowerCase()} en ${nombrePeriodo(mesExcel)}`, 'error');
        return;
      }
      const nombre = await descargarExcelAuxilio({ tipo, trabajos: delMes, config: config[tipo] || {}, mes: mesExcel, accion });
      if (nombre) {
        showToast(accion === 'compartir' ? 'Excel listo para enviar' : `Excel descargado: ${nombre}`, 'success');
        setExcelAbierto(false);
      }
    } catch (error) {
      showToast('No se pudo generar el Excel', 'error');
    } finally {
      setExportando(false);
    }
  };

  const abrirConfig = () => {
    const c = config[tipo] || {};
    setFormConfig({ nombre: c.nombre || '', localidad: c.localidad || '', valorMovida: c.valorMovida ?? '', valorKmExtra: c.valorKmExtra ?? '' });
    setConfigAbierto(true);
  };

  const guardarConfig = async (e) => {
    e.preventDefault();
    try {
      const guardada = await auxilioService.guardarConfig(tipo, formConfig);
      setConfig((c) => ({ ...c, [tipo]: guardada }));
      setConfigAbierto(false);
      showToast('Datos de la planilla guardados', 'success');
    } catch (error) {
      showToast(error.message || 'No se pudieron guardar los datos', 'error');
    }
  };

  const crearChofer = async (e) => {
    e.preventDefault();
    try {
      await auxilioService.crearChofer(formChofer);
      showToast('Chofer creado', 'success');
      setChoferNuevoAbierto(false);
      setFormChofer({ nombre: '', email: '', password: '' });
      await cargarChoferes();
    } catch (error) {
      showToast(error.message || 'No se pudo crear el chofer', 'error');
    }
  };

  const cambiarPassword = async (e) => {
    e.preventDefault();
    try {
      await auxilioService.cambiarPasswordChofer(passAbierto.usuarioId, passNueva);
      showToast('Contraseña actualizada', 'success');
      setPassAbierto(null);
      setPassNueva('');
    } catch (error) {
      showToast(error.message || 'No se pudo cambiar la contraseña', 'error');
    }
  };

  const borrarChofer = async (conDatos) => {
    try {
      await auxilioService.borrarChofer(choferABorrar.usuarioId, conDatos);
      showToast(conDatos ? 'Chofer eliminado junto con lo que cargó' : 'Chofer eliminado', 'success');
      if (conDatos) await cargarTrabajos();
      await cargarChoferes();
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar el chofer', 'error');
    }
  };

  const borrarLoDePrueba = async () => {
    try {
      const r = await auxilioService.borrarPrueba();
      showToast(`Se borró lo de prueba: ${r.viajes} ${r.viajes === 1 ? 'viaje' : 'viajes'} y ${r.gastos} ${r.gastos === 1 ? 'gasto' : 'gastos'}`, 'success');
      setRefrescar((x) => x + 1);
      await cargarTrabajos();
    } catch (error) {
      showToast(error.message || 'No se pudo borrar lo de prueba', 'error');
    }
  };

  const cfg = (tipo && config[tipo]) || {};
  const pestanas = [
    ...(esAdmin ? [{ id: 'reportes', texto: 'Reportes' }] : []),
    { id: 'seguro', texto: 'Seguros' },
    { id: 'particular', texto: 'Particulares' },
    { id: 'gastos', texto: 'Gastos' },
    ...(esAdmin ? [{ id: 'choferes', texto: 'Choferes' }] : [])
  ];

  return (
    <div className="auxilio-app ios ios-embed space-y-4 md:space-y-6 pb-24 md:pb-0">
      <EstadoSinSenal detalle showToast={showToast} />
      {modoPrueba && (
        <div role="status" className="rounded-xl border-2 border-amber-400 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="flex-1 min-w-0">
            <div className="font-bold text-amber-900 dark:text-amber-200">Modo prueba</div>
            <div className="text-sm text-amber-900/90 dark:text-amber-200/90">
              Lo que cargues acá se guarda aparte: no cuenta en los reportes ni en el Excel real, y no le llega aviso a nadie. Para volver a lo real, salí del modo prueba (o apretá Shift + P).
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setConfirmarBorrarPrueba(true)} className="btn btn-secondary min-h-[44px]">Borrar lo de prueba</button>
            <button onClick={() => ponerModoPrueba(false)} className="btn btn-primary min-h-[44px]">Salir del modo prueba</button>
          </div>
        </div>
      )}
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-3 md:gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <Truck className="w-7 h-7 md:w-8 md:h-8 text-primary-600 dark:text-primary-400" />
            Servicio de auxilio
            {modoPrueba && <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-200 text-amber-900">PRUEBA</span>}
          </h1>
          <p className="text-sm md:text-base text-gray-600 dark:text-gray-400 mt-1">
            {esAdmin ? 'Trabajos del camión de auxilio' : 'Bienvenido. Cargá acá los trabajos del camión.'}
          </p>
        </div>
        {pestana !== 'choferes' && (
          // Celular: botones fijos abajo, al alcance del pulgar. Computadora: arriba a la derecha, como antes.
          <div
            className="barra-fija-inferior fixed bottom-0 inset-x-0 z-30 md:static md:z-auto grid grid-cols-2 gap-3 px-3 pt-3 md:p-0 md:w-auto bg-white/95 dark:bg-gray-900/95 md:bg-transparent md:dark:bg-transparent backdrop-blur border-t border-gray-200 dark:border-gray-700 md:border-0 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] md:shadow-none"
            style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
          >
            <button onClick={() => setViajeAbierto(true)} className="btn btn-primary flex items-center justify-center gap-2 py-3 text-base font-bold">
              <Plus className="w-5 h-5" /> Nuevo viaje
            </button>
            <button onClick={() => setGastoAbierto(true)} className="btn btn-secondary flex items-center justify-center gap-2 py-3 text-base font-bold">
              <Plus className="w-5 h-5" /> Nuevo gasto
            </button>
          </div>
        )}
        {pestana === 'choferes' && (
          <button onClick={() => setChoferNuevoAbierto(true)} className="btn btn-primary flex items-center justify-center gap-2 w-full md:w-auto py-3 md:py-2">
            <UserPlus className="w-5 h-5" />
            <span>Nuevo chofer</span>
          </button>
        )}
      </div>

      {esAdmin && <NovedadesBanner onVer={() => irA('seguro')} version={cambios} />}

      {/* Lo principal: el tipo de viaje. Lo demas queda como acceso secundario, mas chico */}
      <div className="flex flex-col md:flex-row md:items-center gap-2 md:gap-6">
        <div className="ios-seg ios-seg-tipo md:flex-1 md:max-w-lg" role="group" aria-label="Tipo de viaje">
          {[['seguro', 'Seguros'], ['particular', 'Particulares']].map(([id, texto]) => (
            <button key={id} onClick={() => cambiarPestana(id)} aria-pressed={pestana === id}>{texto}</button>
          ))}
        </div>
        <nav className="flex items-center md:ml-auto -mx-1" aria-label="Otras secciones">
          {pestanas.filter((p) => p.id !== 'seguro' && p.id !== 'particular' && !(modoPrueba && p.id === 'choferes')).map((p) => (
            <button
              key={p.id}
              onClick={() => cambiarPestana(p.id)}
              aria-pressed={pestana === p.id}
              className={`min-h-[44px] px-3 text-sm rounded-lg transition-colors ${pestana === p.id ? 'font-semibold text-primary-700 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20' : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'}`}
            >
              {p.texto}
            </button>
          ))}
        </nav>
      </div>

      {tipo && (
        <>
          {/* Mes, filtro y acciones: una barra tranquila, sin competir con los tipos de viaje */}
          <div className="flex flex-col md:flex-row md:items-end gap-3 md:gap-4">
            <SelectorMes mes={mes} onChange={setMes} ventana={ventana} esAdmin={esAdmin} />
            {esAdmin && choferesEnLista.length > 0 && (
              <div className="md:w-56">
                <Etiqueta>Cargado por</Etiqueta>
                <select value={filtroChofer} onChange={(e) => setFiltroChofer(e.target.value)} className="input">
                  <option value="todos">Todos</option>
                  {choferesEnLista.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
                </select>
              </div>
            )}
            {esAdmin && (
              <div className="flex flex-wrap items-center gap-1 md:ml-auto">
                {!modoPrueba && (
                  <button onClick={abrirConfig} className="min-h-[44px] px-3 inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white rounded-lg">
                    <Settings className="w-4 h-4" /> Datos de la planilla
                  </button>
                )}
                <button
                  onClick={abrirExcel}
                  className="btn btn-secondary text-sm flex items-center justify-center gap-2 min-h-[44px]"
                  title="Descargar la planilla en Excel"
                >
                  <Download className="w-4 h-4" /> Descargar Excel
                </button>
              </div>
            )}
          </div>

          {archivado && (
            <div className="text-sm text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-3">
              Mes archivado (pasaron más de 3 meses). Como administrador podés corregir o eliminar lo que haga falta.
            </div>
          )}

          {/* Resumen */}
          <div className="card p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-sm text-gray-500 dark:text-gray-400">Trabajos en {nombrePeriodo(mes)}</div>
              <div className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">{visibles.length}</div>
            </div>
            {/* Los totales de dinero los ve solo el administrador */}
            {esAdmin && (
              <div className="text-right">
                <div className="text-sm text-gray-500 dark:text-gray-400">Total del período</div>
                <div className="text-2xl md:text-3xl font-bold text-primary-700 dark:text-primary-400 whitespace-nowrap">{importe(totalPeriodo)}</div>
              </div>
            )}
          </div>

          {/* Cobro: filtro y acciones en lote */}
          {!cargando && !errorCarga && trabajos.length > 0 && (
            <div className="space-y-3">
              <div className="ios-seg ios-seg-scroll md:max-w-xl" role="group" aria-label="Filtrar por cobro">
                {[['todos', 'Todos', delChofer.length], ['pendientes', 'Pendientes de cobro', cuentas.pendientes], ['cobrados', 'Cobrados', cuentas.cobrados]].map(([id, texto, n]) => (
                  <button
                    key={id}
                    onClick={() => { setFiltroCobro(id); setSeleccion([]); }}
                    aria-pressed={filtroCobro === id}
                  >
                    {texto} ({n})
                  </button>
                ))}
              </div>
              {seleccion.length > 0 ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 px-3 py-2.5">
                  <div className="font-semibold text-gray-900 dark:text-white flex-1">{seleccion.length} {seleccion.length === 1 ? 'viaje elegido' : 'viajes elegidos'}</div>
                  <div className="flex flex-wrap gap-2">
                    <button disabled={marcando} onClick={() => marcarCobro(seleccion, true)} className="btn btn-success text-sm disabled:opacity-50">Marcar como cobrados</button>
                    <button disabled={marcando} onClick={() => marcarCobro(seleccion, false)} className="btn btn-secondary text-sm disabled:opacity-50">Marcar como pendientes</button>
                    <button onClick={() => setSeleccion([])} className="btn btn-secondary text-sm">Quitar selección</button>
                  </div>
                </div>
              ) : filtroCobro === 'pendientes' && visibles.length > 0 ? (
                <button disabled={marcando} onClick={() => setSeleccion(visibles.map((t) => t.id))} className="text-sm font-medium text-primary-700 dark:text-primary-400 underline">
                  Elegir los {visibles.length} pendientes para marcarlos como cobrados
                </button>
              ) : (
                <p className="text-sm text-gray-500 dark:text-gray-400">Tocá un viaje para ver el detalle, corregirlo o eliminarlo. Tildá varios para marcarlos como cobrados de una vez.</p>
              )}
            </div>
          )}

          {/* Lista */}
          {errorCarga ? (
            <div className="card p-6 text-center text-red-600 dark:text-red-400">{errorCarga}</div>
          ) : cargando ? (
            <div className="card p-10 flex justify-center">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600"></div>
            </div>
          ) : visibles.length === 0 ? (
            <div className="card p-10 text-center text-gray-500 dark:text-gray-400">
              No hay trabajos de {TITULOS_AUXILIO[tipo].toLowerCase()} en {nombrePeriodo(mes)}.
            </div>
          ) : (
            <>
              {/* Computadora */}
              <div className="card p-0 overflow-hidden hidden md:block">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-primary-700 text-white">
                      <tr>
                        {[...(esAdmin ? ['__sel'] : []), 'Fecha', 'Vehículo', 'Recorrido', 'Movida', 'Km extras', 'Peajes', 'Otros', 'Total', 'Cobro', 'Cargado por'].map((c, i) => (
                          <th key={i} className="px-3 py-3 text-left font-semibold whitespace-nowrap">
                            {c === '__sel' ? (
                              <input
                                type="checkbox"
                                aria-label="Elegir todos"
                                checked={todosVisiblesElegidos}
                                onChange={() => setSeleccion(todosVisiblesElegidos ? [] : visibles.map((t) => t.id))}
                                className="w-5 h-5 rounded"
                              />
                            ) : c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {visibles.map((t) => (
                        <tr key={t.id} onClick={() => setDetalle(t)} className="hover:bg-gray-50 dark:hover:bg-gray-700/40 text-gray-800 dark:text-gray-200 cursor-pointer">
                          {esAdmin && (
                            <td className="px-3 py-3 align-top" onClick={(e) => e.stopPropagation()}>
                              <input type="checkbox" aria-label={`Elegir ${t.matricula}`} checked={seleccion.includes(t.id)} onChange={() => alternarSeleccion(t.id)} className="w-5 h-5 rounded" />
                            </td>
                          )}
                          <td className="px-3 py-3 whitespace-nowrap align-top">{fechaCorta(t.fecha)}</td>
                          <td className="px-3 py-3 align-top">
                            <div className="font-semibold whitespace-nowrap">{t.matricula}</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">{t.marca}</div>
                          </td>
                          <td className="px-3 py-3 align-top min-w-[10rem]">
                            <div>{t.origen}{t.destino ? ` a ${t.destino}` : ''}</div>
                            {t.observaciones && <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 break-words">{t.observaciones}</div>}
                          </td>
                          <td className="px-3 py-3 text-right whitespace-nowrap align-top">{importe(t.movida)}</td>
                          <td className="px-3 py-3 text-right whitespace-nowrap align-top">{importe(t.kmExtras)}</td>
                          <td className="px-3 py-3 text-center align-top">{t.peajes ? 'Sí' : 'No'}</td>
                          <td className="px-3 py-3 text-right whitespace-nowrap align-top">{importe(t.otros)}</td>
                          <td className="px-3 py-3 text-right font-bold whitespace-nowrap align-top">{importe(t.total)}</td>
                          <td className="px-3 py-3 align-top"><CobroBadge cobrado={t.cobrado} /></td>
                          <td className="px-3 py-3 align-top">{t.cargadoPorNombre}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Celular */}
              <div className="md:hidden space-y-3">
                {visibles.map((t) => (
                  <div key={t.id} onClick={() => setDetalle(t)} className="card p-4 space-y-2 cursor-pointer">
                    <div className="flex justify-between items-start gap-2">
                      <div className="flex items-start gap-3">
                        {esAdmin && (
                          <input
                            type="checkbox"
                            aria-label={`Elegir ${t.matricula}`}
                            checked={seleccion.includes(t.id)}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => alternarSeleccion(t.id)}
                            className="w-6 h-6 mt-0.5 rounded"
                          />
                        )}
                        <div>
                          <div className="font-bold text-gray-900 dark:text-white text-lg">{t.matricula}</div>
                          <div className="text-sm text-gray-600 dark:text-gray-400">{t.marca}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold text-primary-700 dark:text-primary-400">{importe(t.total)}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">{fechaCorta(t.fecha)}</div>
                        <CobroBadge cobrado={t.cobrado} className="mt-1" />
                      </div>
                    </div>
                    <div className="text-sm text-gray-700 dark:text-gray-300 flex items-start gap-1.5">
                      <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      <span>{t.origen}{t.destino ? ` a ${t.destino}` : ''}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm text-gray-700 dark:text-gray-300">
                      <div>Movida: <span className="font-medium">{importe(t.movida)}</span></div>
                      <div>Km extras: <span className="font-medium">{importe(t.kmExtras)}</span></div>
                      <div>Peajes: <span className="font-medium">{t.peajes ? 'Sí' : 'No'}</span></div>
                      <div>Otros: <span className="font-medium">{importe(t.otros)}</span></div>
                    </div>
                    {t.observaciones && <div className="text-sm text-gray-600 dark:text-gray-400 break-words">{t.observaciones}</div>}
                    <div className="text-xs text-gray-500 dark:text-gray-400">Cargado por {t.cargadoPorNombre}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {pestana === 'gastos' && <Gastos key={refrescar} esAdmin={esAdmin} ventana={ventana} showToast={showToast} version={cambios} />}
      {pestana === 'reportes' && esAdmin && (
        <>
          <PanelControl ventana={ventana} config={config} showToast={showToast} onIr={irA} onEditarItem={corregirDeRevision} version={refrescar + cambios} />
          <Reportes key={refrescar} ventana={ventana} showToast={showToast} version={cambios} />
        </>
      )}

      <DetalleViaje
        viaje={detalle}
        onClose={() => setDetalle(null)}
        esAdmin={esAdmin}
        onCobro={(t, cobrado) => { setDetalle(null); marcarCobro([t.id], cobrado); }}
        onEditar={(t) => { setDetalle(null); abrirEditar(t); }}
        onEliminar={(t) => { setDetalle(null); setABorrar(t); }}
      />
      <NuevoViaje
        isOpen={viajeAbierto}
        onClose={() => setViajeAbierto(false)}
        onGuardado={() => { cargarTrabajos(); setRefrescar((r) => r + 1); }}
        ventana={ventana}
        showToast={showToast}
        config={config}
        esAdmin={esAdmin}
      />
      <NuevoGasto
        isOpen={gastoAbierto}
        onClose={() => setGastoAbierto(false)}
        onGuardado={() => setRefrescar((r) => r + 1)}
        ventana={ventana}
        showToast={showToast}
        esAdmin={esAdmin}
      />

      {/* Choferes */}
      {pestana === 'choferes' && esAdmin && (
        <div className="card p-4 md:p-6">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-1">Choferes del camión</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Cada chofer entra con su correo y contraseña desde la pantalla de inicio, y solo ve esta sección. Todo lo que cargue queda con su nombre.
          </p>
          {choferes.length === 0 ? (
            <div className="text-center text-gray-500 dark:text-gray-400 py-8">Todavía no hay choferes creados.</div>
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {choferes.map((c) => (
                <div key={c.usuarioId} className="py-3 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-gray-900 dark:text-white">{c.nombre}</div>
                    <div className="text-sm text-gray-600 dark:text-gray-400 break-all">{c.email}</div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => { setPassAbierto(c); setPassNueva(''); }} className="btn btn-secondary flex items-center gap-1.5 text-sm py-2">
                      <KeyRound className="w-4 h-4" /> Cambiar contraseña
                    </button>
                    <button onClick={() => setChoferABorrar(c)} className="btn btn-danger flex items-center gap-1.5 text-sm py-2">
                      <Trash2 className="w-4 h-4" /> Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Formulario de trabajo */}
      <Modal
        isOpen={formAbierto}
        onClose={() => setFormAbierto(false)}
        title={editando ? 'Editar trabajo' : `Nuevo trabajo de ${tipo ? TITULOS_AUXILIO[tipo].toLowerCase() : ''}`}
        size="max-w-2xl"
        hoja
      >
        <form onSubmit={guardar} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Etiqueta>Fecha</Etiqueta>
              <input type="date" value={form.fecha} min={esAdmin ? undefined : `${ventana.primerMesActivo}-01`} onChange={cambiar('fecha')} className="input" required />
            </div>
            <div>
              <Etiqueta>Matrícula</Etiqueta>
              <input type="text" value={form.matricula} onChange={cambiar('matricula')} className="input uppercase" maxLength={12} autoCapitalize="characters" required />
            </div>
            <div>
              <Etiqueta>Marca y modelo</Etiqueta>
              <input type="text" value={form.marca} onChange={cambiar('marca')} className="input" maxLength={60} placeholder="Ej: VW Gol" required />
            </div>
            <div>
              <Etiqueta>Origen</Etiqueta>
              <input type="text" value={form.origen} onChange={cambiar('origen')} className="input" maxLength={120} required />
            </div>
            <div className="sm:col-span-2">
              <Etiqueta>Destino</Etiqueta>
              <input type="text" value={form.destino} onChange={cambiar('destino')} className="input" maxLength={120} />
            </div>
            <div>
              <Etiqueta>Movida $</Etiqueta>
              <input type="text" inputMode="decimal" value={form.movida} onChange={cambiar('movida')} className="input" placeholder="0" />
            </div>
            <div>
              <Etiqueta>Km extras $</Etiqueta>
              <input type="text" inputMode="decimal" value={form.kmExtras} onChange={cambiar('kmExtras')} className="input" placeholder="0" />
            </div>
            <div>
              <Etiqueta>Otros $</Etiqueta>
              <input type="text" inputMode="decimal" value={form.otros} onChange={cambiar('otros')} className="input" placeholder="0" />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-3 cursor-pointer py-2.5">
                <input type="checkbox" checked={form.peajes} onChange={cambiar('peajes')} className="w-5 h-5 rounded border-gray-300 dark:border-gray-600 text-primary-600" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Hubo peajes</span>
              </label>
            </div>
            <div className="sm:col-span-2">
              <Etiqueta>Observaciones</Etiqueta>
              <textarea value={form.observaciones} onChange={cambiar('observaciones')} className="input" rows="2" maxLength={500} />
            </div>
          </div>

          <div className="flex items-center justify-between bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-lg px-4 py-3">
            <span className="font-medium text-gray-700 dark:text-gray-300">Total (movida + km extras + otros)</span>
            <span className="text-xl font-bold text-primary-700 dark:text-primary-400">{importe(totalForm)}</span>
          </div>

          <div className="ios-actions">
            <button type="button" onClick={() => setFormAbierto(false)} className="ios-btn ios-btn-gray" style={{ flex: '0 0 auto', minWidth: 112 }}>Cancelar</button>
            <button type="submit" disabled={guardando} className="ios-btn">
              {guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Guardar trabajo'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Datos de la planilla */}
      <Modal isOpen={configAbierto} onClose={() => setConfigAbierto(false)} title={`Datos de la planilla de ${tipo ? TITULOS_AUXILIO[tipo].toLowerCase() : ''}`} size="max-w-lg" hoja>
        <form onSubmit={guardarConfig} className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">Aparecen en el encabezado de la planilla y del Excel.</p>
          <div>
            <Etiqueta>Nombre</Etiqueta>
            <input type="text" value={formConfig.nombre} onChange={(e) => setFormConfig((f) => ({ ...f, nombre: e.target.value }))} className="input" maxLength={80} />
          </div>
          <div>
            <Etiqueta>Localidad</Etiqueta>
            <input type="text" value={formConfig.localidad} onChange={(e) => setFormConfig((f) => ({ ...f, localidad: e.target.value }))} className="input" maxLength={80} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Etiqueta>Movida $</Etiqueta>
              <input type="text" inputMode="decimal" value={formConfig.valorMovida} onChange={(e) => setFormConfig((f) => ({ ...f, valorMovida: e.target.value }))} className="input" />
            </div>
            <div>
              <Etiqueta>Km extra $</Etiqueta>
              <input type="text" inputMode="decimal" value={formConfig.valorKmExtra} onChange={(e) => setFormConfig((f) => ({ ...f, valorKmExtra: e.target.value }))} className="input" />
            </div>
          </div>
          <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
            <button type="button" onClick={() => setConfigAbierto(false)} className="btn btn-secondary">Cancelar</button>
            <button type="submit" className="btn btn-primary">Guardar</button>
          </div>
        </form>
      </Modal>

      {/* Excel: pregunta de que mes */}
      <Modal isOpen={excelAbierto} onClose={() => setExcelAbierto(false)} title={`Excel de ${tipo ? TITULOS_AUXILIO[tipo].toLowerCase() : ''}`} size="max-w-md" hoja>
        <form onSubmit={generarExcel} className="space-y-4">
          <div>
            <Etiqueta>¿De qué mes querés generar el Excel?</Etiqueta>
            <input type="month" value={mesExcel} max={ventana.mesActual} onChange={(e) => setMesExcel(e.target.value)} className="input" required />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              Podés elegir cualquier mes, también los archivados (más de 3 meses). Se descargan todos los trabajos de ese mes.
            </p>
          </div>
          <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
            <button type="button" onClick={() => setExcelAbierto(false)} className="btn btn-secondary">Cancelar</button>
            <button type="submit" disabled={exportando || !mesExcel} className="btn btn-success flex items-center justify-center gap-2 disabled:opacity-50">
              <Download className="w-4 h-4" /> {exportando ? 'Generando...' : 'Generar Excel'}
            </button>
            {compartirExcel && (
              <button type="button" onClick={() => generarExcel(null, 'compartir')} disabled={exportando || !mesExcel} className="btn btn-primary flex items-center justify-center gap-2 disabled:opacity-50">
                Enviar
              </button>
            )}
          </div>
        </form>
      </Modal>

      {/* Nuevo chofer */}
      <Modal isOpen={choferNuevoAbierto} onClose={() => setChoferNuevoAbierto(false)} title="Nuevo chofer" size="max-w-lg" hoja>
        <form onSubmit={crearChofer} className="space-y-4">
          <div>
            <Etiqueta>Nombre completo</Etiqueta>
            <input type="text" value={formChofer.nombre} onChange={(e) => setFormChofer((f) => ({ ...f, nombre: e.target.value }))} className="input" maxLength={80} required />
          </div>
          <div>
            <Etiqueta>Correo (con el que va a entrar)</Etiqueta>
            <input type="email" value={formChofer.email} onChange={(e) => setFormChofer((f) => ({ ...f, email: e.target.value }))} className="input" required />
          </div>
          <div>
            <Etiqueta>Contraseña (mínimo 8 caracteres)</Etiqueta>
            <input type="text" value={formChofer.password} onChange={(e) => setFormChofer((f) => ({ ...f, password: e.target.value }))} className="input" minLength={8} maxLength={72} autoComplete="off" required />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Anotala y pasásela al chofer: después no se puede volver a ver, solo cambiar.</p>
          </div>
          <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
            <button type="button" onClick={() => setChoferNuevoAbierto(false)} className="btn btn-secondary">Cancelar</button>
            <button type="submit" className="btn btn-primary">Crear chofer</button>
          </div>
        </form>
      </Modal>

      {/* Cambiar contraseña */}
      <Modal isOpen={!!passAbierto} onClose={() => setPassAbierto(null)} title={`Contraseña de ${passAbierto?.nombre || ''}`} size="max-w-md" hoja>
        <form onSubmit={cambiarPassword} className="space-y-4">
          <div>
            <Etiqueta>Nueva contraseña (mínimo 8 caracteres)</Etiqueta>
            <input type="text" value={passNueva} onChange={(e) => setPassNueva(e.target.value)} className="input" minLength={8} maxLength={72} autoComplete="off" required />
          </div>
          <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
            <button type="button" onClick={() => setPassAbierto(null)} className="btn btn-secondary">Cancelar</button>
            <button type="submit" className="btn btn-primary">Guardar contraseña</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmarBorrarPrueba}
        onClose={() => setConfirmarBorrarPrueba(false)}
        onConfirm={borrarLoDePrueba}
        title="Borrar lo de prueba"
        message="Se borran todos los viajes y gastos cargados en modo prueba. Lo real no se toca."
        confirmText="Borrar"
        ios
      />
      <ConfirmDialog
        isOpen={!!aBorrar}
        onClose={() => setABorrar(null)}
        onConfirm={borrarTrabajo}
        title="Eliminar trabajo"
        message={aBorrar ? `Se va a eliminar el trabajo de ${aBorrar.matricula} del ${fechaCorta(aBorrar.fecha)}. Esta acción no se puede deshacer.` : ''}
        confirmText="Eliminar"
        ios
      />
      <Modal isOpen={!!choferABorrar} onClose={() => setChoferABorrar(null)} title="Eliminar chofer" size="max-w-lg" hoja>
        {choferABorrar && (
          <div className="space-y-4">
            <p className="text-gray-700 dark:text-gray-300">
              {choferABorrar.nombre} ya no va a poder entrar. ¿Qué hacemos con los viajes y gastos que cargó?
            </p>
            <button
              onClick={() => { borrarChofer(false); setChoferABorrar(null); }}
              className="w-full text-left rounded-lg border-2 border-gray-300 dark:border-gray-600 px-4 py-3 hover:border-primary-400"
            >
              <div className="font-bold text-gray-900 dark:text-white">Eliminar solo al chofer</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Sus viajes y gastos se conservan, con su nombre.</div>
            </button>
            <button
              onClick={() => { borrarChofer(true); setChoferABorrar(null); }}
              className="w-full text-left rounded-lg border-2 border-red-300 dark:border-red-800 px-4 py-3 hover:bg-red-50 dark:hover:bg-red-900/20"
            >
              <div className="font-bold text-red-700 dark:text-red-400">Eliminar al chofer y todo lo que cargó</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">Se borran también sus viajes y gastos, de todas las pantallas, reportes y Excel. No se puede deshacer.</div>
            </button>
            <button onClick={() => setChoferABorrar(null)} className="btn btn-secondary w-full">Cancelar</button>
          </div>
        )}
      </Modal>
    </div>
  );
};

// Los choferes tienen una pantalla aparte, mucho más simple
const Auxilio = () => {
  const { user } = useAuth();
  return user?.rol === 'chofer' ? <ChoferInicio /> : <AuxilioAdmin />;
};

export default Auxilio;
