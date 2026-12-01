import { useState, useEffect } from 'react';
import Modal from '../Modal';
import { auxilioService } from '../../services/apiServices';
import { hoy, aNumero, importe, fechaCorta } from '../../utils/auxilioFormato';
import { Opcion, Campo, CAMPO_GRANDE, Progreso, Aviso, Botones } from './Pasos';

const VACIO = () => ({
  tipo: '', matricula: '', marca: '', origen: '', destino: '',
  movida: '', kmExtras: '', otros: '', peajes: null, observaciones: '', fecha: hoy()
});
const PASOS = 5;

// Asistente para cargar un viaje: una pregunta por pantalla, con botones grandes.
const NuevoViaje = ({ isOpen, onClose, onGuardado, ventana, showToast, config = {}, esAdmin = false }) => {
  const [paso, setPaso] = useState(0);
  const [d, setD] = useState(VACIO());
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [cambiandoFecha, setCambiandoFecha] = useState(false);
  const [sugerencias, setSugerencias] = useState({ vehiculos: [], marcas: [], lugares: [] });

  useEffect(() => {
    if (isOpen) {
      setPaso(0); setD(VACIO()); setError(''); setCambiandoFecha(false);
      // Vehículos y lugares de viajes anteriores, para escribir menos (si falla, se escribe a mano)
      auxilioService.sugerencias().then(setSugerencias).catch(() => {});
    }
  }, [isOpen]);

  // Al elegir el tipo se completa la movida con el valor habitual de esa planilla (si está cargado)
  const elegirTipo = (tipo) => {
    const habitual = config[tipo]?.valorMovida;
    setD((x) => ({ ...x, tipo, movida: x.movida === '' && habitual ? String(habitual) : x.movida }));
    setError('');
  };

  // Si la matrícula ya se usó antes, se completa sola la marca
  const cambiarMatricula = (e) => {
    const matricula = e.target.value;
    const conocido = sugerencias.vehiculos.find((v) => v.matricula.toLowerCase() === matricula.trim().toLowerCase());
    setD((x) => ({ ...x, matricula, marca: conocido && x.marca.trim() === '' ? conocido.marca : x.marca }));
    setError('');
  };

  const poner = (campo) => (e) => { setD((x) => ({ ...x, [campo]: e.target.value })); setError(''); };
  const total = aNumero(d.movida) + aNumero(d.kmExtras) + aNumero(d.otros);

  const validar = () => {
    if (paso === 0 && !d.tipo) return 'Elegí si el viaje fue de Seguro o Particular';
    if (paso === 1 && !d.matricula.trim()) return 'Escribí la matrícula del vehículo';
    if (paso === 1 && !d.marca.trim()) return 'Escribí la marca y el modelo (por ejemplo: VW Gol)';
    if (paso === 2 && !d.origen.trim()) return 'Escribí de dónde salió el vehículo';
    if (paso === 3 && total <= 0) return 'Escribí cuánto cobraste (en movida, km extras u otros)';
    if (paso === 3 && d.peajes === null) return 'Contestá si hubo peajes: Sí o No';
    return '';
  };

  const siguiente = () => {
    const problema = validar();
    if (problema) { setError(problema); return; }
    setError('');
    setPaso((p) => p + 1);
  };

  const guardar = async () => {
    setGuardando(true);
    setError('');
    try {
      await auxilioService.crearTrabajo({ ...d, peajes: d.peajes === true });
      showToast('Viaje guardado', 'success');
      onClose();
      onGuardado();
    } catch (e) {
      setError(e.message || 'No se pudo guardar el viaje. Probá de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Nuevo viaje" size="max-w-lg" hoja>
      <datalist id="lista-matriculas">
        {sugerencias.vehiculos.map((v) => <option key={v.matricula} value={v.matricula}>{v.marca}</option>)}
      </datalist>
      <datalist id="lista-marcas">{sugerencias.marcas.map((m) => <option key={m} value={m} />)}</datalist>
      <datalist id="lista-lugares">{sugerencias.lugares.map((l) => <option key={l} value={l} />)}</datalist>
      <Progreso paso={paso} total={PASOS} />

      {paso === 0 && (
        <div className="space-y-3">
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">¿Qué tipo de viaje fue?</h3>
          <Opcion activa={d.tipo === 'seguro'} onClick={() => elegirTipo('seguro')} titulo="Seguro" detalle="Viaje de una aseguradora" />
          <Opcion activa={d.tipo === 'particular'} onClick={() => elegirTipo('particular')} titulo="Particular" detalle="Viaje de un cliente particular" />
        </div>
      )}

      {paso === 1 && (
        <div className="space-y-4">
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white">¿Qué vehículo auxiliaste?</h3>
          <Campo etiqueta="Matrícula">
            <input type="text" list="lista-matriculas" value={d.matricula} onChange={cambiarMatricula} className={`${CAMPO_GRANDE} uppercase`} maxLength={12} autoCapitalize="characters" autoComplete="off" placeholder="Ej: NCA1456" />
          </Campo>
          <Campo etiqueta="Marca y modelo">
            <input type="text" list="lista-marcas" value={d.marca} onChange={poner('marca')} className={CAMPO_GRANDE} maxLength={60} autoComplete="off" placeholder="Ej: VW Gol" />
          </Campo>
        </div>
      )}

      {paso === 2 && (
        <div className="space-y-4">
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white">¿De dónde a dónde?</h3>
          <Campo etiqueta="Origen (de dónde salió)">
            <input type="text" list="lista-lugares" value={d.origen} onChange={poner('origen')} className={CAMPO_GRANDE} maxLength={120} autoComplete="off" placeholder="Ej: Ruta 3 km 205" />
          </Campo>
          <Campo etiqueta="Destino (a dónde lo llevaste)" ayuda="Podés dejarlo vacío si no hubo traslado.">
            <input type="text" list="lista-lugares" value={d.destino} onChange={poner('destino')} className={CAMPO_GRANDE} maxLength={120} autoComplete="off" placeholder="Ej: Trinidad" />
          </Campo>
        </div>
      )}

      {paso === 3 && (
        <div className="space-y-4">
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white">¿Cuánto cobraste?</h3>
          <Campo etiqueta="Movida $">
            <input type="text" inputMode="decimal" value={d.movida} onChange={poner('movida')} className={CAMPO_GRANDE} placeholder="0" />
          </Campo>
          <Campo etiqueta="Km extras $" ayuda="Si no hubo, dejalo vacío.">
            <input type="text" inputMode="decimal" value={d.kmExtras} onChange={poner('kmExtras')} className={CAMPO_GRANDE} placeholder="0" />
          </Campo>
          <Campo etiqueta="Otros $" ayuda="Cualquier otro cobro. Si no hubo, dejalo vacío.">
            <input type="text" inputMode="decimal" value={d.otros} onChange={poner('otros')} className={CAMPO_GRANDE} placeholder="0" />
          </Campo>
          <div>
            <div className="text-lg font-semibold text-gray-800 dark:text-gray-200 mb-1.5">¿Hubo peajes?</div>
            <div className="grid grid-cols-2 gap-3">
              <Opcion activa={d.peajes === true} onClick={() => { setD((x) => ({ ...x, peajes: true })); setError(''); }} titulo="Sí" />
              <Opcion activa={d.peajes === false} onClick={() => { setD((x) => ({ ...x, peajes: false })); setError(''); }} titulo="No" />
            </div>
          </div>
          <Campo etiqueta="Alguna nota (opcional)">
            <input type="text" value={d.observaciones} onChange={poner('observaciones')} className={CAMPO_GRANDE} maxLength={500} autoComplete="off" />
          </Campo>
          <div className="flex items-center justify-between rounded-xl bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 px-4 py-3">
            <span className="text-lg font-semibold text-gray-700 dark:text-gray-300">Total cobrado</span>
            <span className="text-2xl font-extrabold text-primary-700 dark:text-primary-400">{importe(total)}</span>
          </div>
        </div>
      )}

      {paso === 4 && (
        <div>
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">Revisá y guardá</h3>
          <div className="rounded-xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-200 dark:divide-gray-700 text-lg">
            {[
              ['Tipo', d.tipo === 'seguro' ? 'Seguro' : 'Particular'],
              ['Vehículo', `${d.matricula.trim().toUpperCase()} - ${d.marca.trim()}`],
              ['Recorrido', `${d.origen.trim()}${d.destino.trim() ? ` a ${d.destino.trim()}` : ''}`],
              ['Peajes', d.peajes ? 'Sí' : 'No'],
              ['Total cobrado', importe(total)]
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 px-4 py-3">
                <span className="text-gray-600 dark:text-gray-400">{k}</span>
                <span className={`text-right font-semibold text-gray-900 dark:text-white ${k === 'Total cobrado' ? 'text-primary-700 dark:text-primary-400 font-extrabold' : ''}`}>{v}</span>
              </div>
            ))}
            <div className="flex justify-between items-center gap-4 px-4 py-3">
              <span className="text-gray-600 dark:text-gray-400">Fecha</span>
              {cambiandoFecha ? (
                <input type="date" value={d.fecha} min={esAdmin ? undefined : `${ventana.primerMesActivo}-01`} max={hoy()} onChange={poner('fecha')} className="input text-lg w-44" />
              ) : (
                <span className="text-right font-semibold text-gray-900 dark:text-white">
                  {d.fecha === hoy() ? 'Hoy' : fechaCorta(d.fecha)}{' '}
                  <button type="button" onClick={() => setCambiandoFecha(true)} className="ml-1 px-3 min-h-[44px] inline-flex items-center text-base font-medium text-primary-700 dark:text-primary-400 underline">Cambiar</button>
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      <Aviso>{error}</Aviso>
      <Botones
        puedeVolver={paso > 0}
        onAtras={() => { setError(''); setPaso((p) => p - 1); }}
        onSiguiente={paso === PASOS - 1 ? guardar : siguiente}
        textoSiguiente={paso === PASOS - 1 ? 'Guardar viaje' : 'Siguiente'}
        tipoFinal={paso === PASOS - 1}
        cargando={guardando}
      />
    </Modal>
  );
};

export default NuevoViaje;
