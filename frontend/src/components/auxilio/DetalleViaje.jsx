import { Pencil, Trash2 } from 'lucide-react';
import Modal from '../Modal';
import { fechaCorta, importe } from '../../utils/auxilioFormato';
import CobroBadge from './CobroBadge';

const Fila = ({ etiqueta, valor, fuerte }) => (
  <div className="ios-row justify-between gap-4" style={{ minHeight: 44 }}>
    <span className="ios-row-label flex-shrink-0">{etiqueta}</span>
    <span className={`text-right break-words min-w-0 ios-num ${fuerte ? 'ios-headline' : ''}`}>{valor}</span>
  </div>
);

const cargadoEl = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.toLocaleDateString('es-UY')} ${d.toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit' })}`;
};

// Ventana con todos los datos de un viaje. El administrador puede editarlo o borrarlo desde acá.
const DetalleViaje = ({ viaje, onClose, esAdmin = false, onEditar, onEliminar, onCobro }) => {
  const t = viaje;
  // El chofer puede corregir o borrar sus viajes mientras el administrador no los haya revisado
  const puedeTocar = esAdmin || (!!onEditar && !!t && t.puedeEditarChofer);
  const sinEnviar = !!t && !!t.pendienteLocal; // cargado sin señal: todavia no esta en el servidor
  return (
    <Modal isOpen={!!t} onClose={onClose} title={t ? `Viaje de ${t.matricula}` : ''} size="max-w-lg" hoja>
      {t && (
        <div className="space-y-5">
          <div className="text-center pt-1">
            <div className="ios-large-title ios-num">{importe(t.total)}</div>
            <div className="ios-sub mt-0.5">{t.tipo === 'seguro' ? 'Seguro' : 'Particular'}</div>
          </div>

          <div className="ios-group">
            <Fila etiqueta="Fecha" valor={fechaCorta(t.fecha)} />
            <Fila etiqueta="Vehículo" valor={`${t.matricula} - ${t.marca}`} />
            <Fila etiqueta="Origen" valor={t.origen} />
            <Fila etiqueta="Destino" valor={t.destino || '-'} />
          </div>

          <div className="ios-group">
            <Fila etiqueta="Movida" valor={importe(t.movida)} />
            <Fila etiqueta="Km extras" valor={importe(t.kmExtras)} />
            <Fila etiqueta="Otros" valor={importe(t.otros)} />
            <Fila etiqueta="Peajes" valor={t.peajes ? 'Sí' : 'No'} />
            <Fila etiqueta="Total cobrado" valor={importe(t.total)} fuerte />
          </div>

          {esAdmin && onCobro && (
            <div className="ios-group">
              <div className="ios-row justify-between gap-3">
                <div>
                  <div className="ios-foot mb-1">Estado de cobro</div>
                  <CobroBadge cobrado={t.cobrado} />
                  {t.cobrado && t.fechaCobro && <span className="ios-foot ml-2">{fechaCorta(t.fechaCobro)}</span>}
                </div>
                <button onClick={() => onCobro(t, !t.cobrado)} className={`ios-btn ios-btn-sm ${t.cobrado ? 'ios-btn-gray' : 'ios-btn-green'}`}>
                  {t.cobrado ? 'Marcar pendiente' : 'Marcar cobrado'}
                </button>
              </div>
            </div>
          )}

          {t.observaciones && (
            <div className="ios-group px-4 py-3">
              <div className="ios-foot mb-1">Nota</div>
              <div className="break-words">{t.observaciones}</div>
            </div>
          )}

          <div className="ios-foot px-1">
            Cargado por {t.cargadoPorNombre}{t.createdAt ? ` el ${cargadoEl(t.createdAt)}` : ''}
          </div>

          {sinEnviar && (
            <div className="ios-foot px-1">
              Este viaje todavía no se envió: está guardado en el celular y se manda solo cuando haya señal.
            </div>
          )}

          {!esAdmin && onEditar && !t.puedeEditarChofer && t.revisado && !t.archivado && !sinEnviar && (
            <div className="ios-foot px-1">
              El administrador ya revisó este viaje. Si hay algo para corregir, avisale.
            </div>
          )}

          {/* Los botones quedan fijos abajo para no tener que deslizar hasta el final */}
          <div className="ios-actions" style={{ flexDirection: 'column' }}>
            {sinEnviar ? (
              <>
                <button onClick={() => onEliminar(t)} className="ios-btn ios-btn-danger ios-btn-block"><Trash2 className="w-4 h-4" /> Quitar</button>
                <button onClick={onClose} className="ios-btn ios-btn-plain ios-btn-block">Cerrar</button>
              </>
            ) : puedeTocar ? (
              <>
                <div className="flex gap-3">
                  <button onClick={() => onEditar(t)} className="ios-btn ios-btn-tinted flex-1"><Pencil className="w-4 h-4" /> Editar</button>
                  <button onClick={() => onEliminar(t)} className="ios-btn ios-btn-danger flex-1"><Trash2 className="w-4 h-4" /> Eliminar</button>
                </div>
                <button onClick={onClose} className="ios-btn ios-btn-plain ios-btn-block">Cerrar</button>
              </>
            ) : (
              <button onClick={onClose} className="ios-btn ios-btn-block">Cerrar</button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};

export default DetalleViaje;
