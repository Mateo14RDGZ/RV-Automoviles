import { useState, useEffect } from 'react';
import Modal from '../Modal';
import { auxilioService } from '../../services/apiServices';
import { hoy, aNumero, fechaCorta, CATEGORIAS_GASTO } from '../../utils/auxilioFormato';
import { Opcion, Campo, CAMPO_GRANDE, Progreso, Aviso, Botones } from './Pasos';

const DETALLE = {
  gasoil: 'Combustible del camión',
  mantenimiento: 'Arreglos, aceite, service',
  neumaticos: 'Cubiertas',
  otros: 'Cualquier otro gasto (los peajes se anotan en cada viaje)'
};

// Asistente para cargar un gasto: primero que gastó, después cuánto.
const NuevoGasto = ({ isOpen, onClose, onGuardado, ventana, showToast, esAdmin = false }) => {
  const [paso, setPaso] = useState(0);
  const [d, setD] = useState({ categoria: '', monto: '', litros: '', descripcion: '', fecha: hoy() });
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [cambiandoFecha, setCambiandoFecha] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPaso(0); setD({ categoria: '', monto: '', litros: '', descripcion: '', fecha: hoy() }); setError(''); setCambiandoFecha(false);
    }
  }, [isOpen]);

  const poner = (campo) => (e) => { setD((x) => ({ ...x, [campo]: e.target.value })); setError(''); };

  const siguiente = () => {
    if (!d.categoria) { setError('Elegí qué gastaste'); return; }
    setError('');
    setPaso(1);
  };

  const guardar = async () => {
    if (aNumero(d.monto) <= 0) { setError('Escribí cuánto pagaste'); return; }
    setGuardando(true);
    setError('');
    try {
      await auxilioService.crearGasto(d);
      showToast('Gasto guardado', 'success');
      onClose();
      onGuardado();
    } catch (e) {
      setError(e.message || 'No se pudo guardar el gasto. Probá de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Nuevo gasto" size="max-w-lg" hoja>
      <Progreso paso={paso} total={2} />

      {paso === 0 && (
        <div className="space-y-3">
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">¿Qué gastaste?</h3>
          {CATEGORIAS_GASTO.map((c) => (
            <Opcion key={c.id} activa={d.categoria === c.id} onClick={() => { setD((x) => ({ ...x, categoria: c.id })); setError(''); }} titulo={c.texto} detalle={DETALLE[c.id]} />
          ))}
        </div>
      )}

      {paso === 1 && (
        <div className="space-y-4">
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white">¿Cuánto pagaste?</h3>
          <Campo etiqueta="Monto $">
            <input type="text" inputMode="decimal" value={d.monto} onChange={poner('monto')} className={CAMPO_GRANDE} placeholder="0" />
          </Campo>
          {d.categoria === 'gasoil' && (
            <Campo etiqueta="Litros que cargaste" ayuda="Si no lo sabés, dejalo vacío.">
              <input type="text" inputMode="decimal" value={d.litros} onChange={poner('litros')} className={CAMPO_GRANDE} placeholder="0" />
            </Campo>
          )}
          <Campo etiqueta="Alguna nota (opcional)">
            <input type="text" value={d.descripcion} onChange={poner('descripcion')} className={CAMPO_GRANDE} maxLength={200} autoComplete="off" placeholder="Ej: YPF Trinidad" />
          </Campo>
          <div className="flex justify-between items-center gap-4 rounded-xl border border-gray-200 dark:border-gray-700 px-4 py-3 text-lg">
            <span className="text-gray-600 dark:text-gray-400">Fecha</span>
            {cambiandoFecha ? (
              <input type="date" value={d.fecha} min={esAdmin ? undefined : `${ventana.primerMesActivo}-01`} max={hoy()} onChange={poner('fecha')} className="input text-lg w-44" />
            ) : (
              <span className="font-semibold text-gray-900 dark:text-white">
                {d.fecha === hoy() ? 'Hoy' : fechaCorta(d.fecha)}{' '}
                <button type="button" onClick={() => setCambiandoFecha(true)} className="ml-1 px-3 min-h-[44px] inline-flex items-center text-base font-medium text-primary-700 dark:text-primary-400 underline">Cambiar</button>
              </span>
            )}
          </div>
        </div>
      )}

      <Aviso>{error}</Aviso>
      <Botones
        puedeVolver={paso > 0}
        onAtras={() => { setError(''); setPaso(0); }}
        onSiguiente={paso === 0 ? siguiente : guardar}
        textoSiguiente={paso === 0 ? 'Siguiente' : 'Guardar gasto'}
        tipoFinal={paso === 1}
        cargando={guardando}
      />
    </Modal>
  );
};

export default NuevoGasto;
