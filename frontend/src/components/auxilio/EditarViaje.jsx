import { useState, useEffect } from 'react';
import Modal from '../Modal';
import { auxilioService } from '../../services/apiServices';
import { hoy, aNumero, importe } from '../../utils/auxilioFormato';
import { Opcion, Campo, CAMPO_GRANDE, Aviso, Botones } from './Pasos';

// Formulario simple para que un chofer corrija un viaje que cargó él
const EditarViaje = ({ viaje, onClose, onGuardado, ventana, showToast }) => {
  const [d, setD] = useState(null);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (viaje) {
      setD({
        fecha: viaje.fecha, matricula: viaje.matricula, marca: viaje.marca, origen: viaje.origen, destino: viaje.destino || '',
        movida: viaje.movida ?? '', kmExtras: viaje.kmExtras ?? '', otros: viaje.otros ?? '', peajes: !!viaje.peajes, observaciones: viaje.observaciones || ''
      });
      setError('');
    }
  }, [viaje]);

  if (!viaje || !d) return null;

  const poner = (campo) => (e) => { setD((x) => ({ ...x, [campo]: e.target.value })); setError(''); };
  const total = aNumero(d.movida) + aNumero(d.kmExtras) + aNumero(d.otros);

  const guardar = async () => {
    if (!d.matricula.trim()) return setError('Escribí la matrícula del vehículo');
    if (!d.marca.trim()) return setError('Escribí la marca y el modelo');
    if (!d.origen.trim()) return setError('Escribí de dónde salió el vehículo');
    if (total <= 0) return setError('Escribí cuánto cobraste (en movida, km extras u otros)');
    setGuardando(true);
    setError('');
    try {
      await auxilioService.editarTrabajo(viaje.id, d);
      showToast('Viaje corregido', 'success');
      onClose();
      onGuardado();
    } catch (e) {
      setError(e.message || 'No se pudo guardar. Probá de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={`Corregir viaje de ${viaje.matricula}`} size="max-w-lg" hoja>
      <div className="space-y-4">
        <Campo etiqueta="Matrícula">
          <input type="text" value={d.matricula} onChange={poner('matricula')} className={`${CAMPO_GRANDE} uppercase`} maxLength={12} autoCapitalize="characters" autoComplete="off" />
        </Campo>
        <Campo etiqueta="Marca y modelo">
          <input type="text" value={d.marca} onChange={poner('marca')} className={CAMPO_GRANDE} maxLength={60} autoComplete="off" />
        </Campo>
        <Campo etiqueta="Origen (de dónde salió)">
          <input type="text" value={d.origen} onChange={poner('origen')} className={CAMPO_GRANDE} maxLength={120} autoComplete="off" />
        </Campo>
        <Campo etiqueta="Destino (a dónde lo llevaste)">
          <input type="text" value={d.destino} onChange={poner('destino')} className={CAMPO_GRANDE} maxLength={120} autoComplete="off" />
        </Campo>
        <Campo etiqueta="Movida $">
          <input type="text" inputMode="decimal" value={d.movida} onChange={poner('movida')} className={CAMPO_GRANDE} placeholder="0" />
        </Campo>
        <Campo etiqueta="Km extras $">
          <input type="text" inputMode="decimal" value={d.kmExtras} onChange={poner('kmExtras')} className={CAMPO_GRANDE} placeholder="0" />
        </Campo>
        <Campo etiqueta="Otros $">
          <input type="text" inputMode="decimal" value={d.otros} onChange={poner('otros')} className={CAMPO_GRANDE} placeholder="0" />
        </Campo>
        <div>
          <div className="ios-foot px-1 mb-1.5" style={{ fontSize: 15 }}>¿Hubo peajes?</div>
          <div className="grid grid-cols-2 gap-3">
            <Opcion activa={d.peajes === true} onClick={() => setD((x) => ({ ...x, peajes: true }))} titulo="Sí" />
            <Opcion activa={d.peajes === false} onClick={() => setD((x) => ({ ...x, peajes: false }))} titulo="No" />
          </div>
        </div>
        <Campo etiqueta="Alguna nota (opcional)">
          <input type="text" value={d.observaciones} onChange={poner('observaciones')} className={CAMPO_GRANDE} maxLength={500} autoComplete="off" />
        </Campo>
        <Campo etiqueta="Fecha">
          <input type="date" value={d.fecha} min={`${ventana.primerMesActivo}-01`} max={hoy()} onChange={poner('fecha')} className="ios-input" />
        </Campo>
        <div className="flex items-baseline justify-between rounded-xl px-4 py-3" style={{ background: 'var(--card)' }}>
          <span className="ios-headline">Total cobrado</span>
          <span className="ios-title-2 ios-num">{importe(total)}</span>
        </div>
      </div>
      <Aviso>{error}</Aviso>
      <Botones puedeVolver={false} onSiguiente={guardar} textoSiguiente="Guardar cambios" tipoFinal cargando={guardando} />
    </Modal>
  );
};

export default EditarViaje;
