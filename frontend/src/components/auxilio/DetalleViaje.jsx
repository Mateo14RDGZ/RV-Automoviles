import { Pencil, Trash2 } from 'lucide-react';
import Modal from '../Modal';
import { fechaCorta, importe } from '../../utils/auxilioFormato';

const Fila = ({ etiqueta, valor, fuerte }) => (
  <div className="flex justify-between gap-4 px-4 py-3">
    <span className="text-gray-600 dark:text-gray-400">{etiqueta}</span>
    <span className={`text-right text-gray-900 dark:text-white break-words ${fuerte ? 'font-extrabold text-primary-700 dark:text-primary-400' : 'font-semibold'}`}>{valor}</span>
  </div>
);

const cargadoEl = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.toLocaleDateString('es-UY')} ${d.toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit' })}`;
};

// Ventana con todos los datos de un viaje. El administrador puede editarlo o borrarlo desde acá.
const DetalleViaje = ({ viaje, onClose, esAdmin = false, onEditar, onEliminar }) => {
  const t = viaje;
  return (
    <Modal isOpen={!!t} onClose={onClose} title={t ? `Viaje de ${t.matricula}` : ''} size="max-w-lg" hoja>
      {t && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className={`inline-block text-sm font-semibold px-3 py-1 rounded-full ${t.tipo === 'seguro' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' : 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300'}`}>
              {t.tipo === 'seguro' ? 'Seguro' : 'Particular'}
            </span>
            <span className="text-3xl font-extrabold text-primary-700 dark:text-primary-400">{importe(t.total)}</span>
          </div>

          <div className="rounded-xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-200 dark:divide-gray-700 text-base">
            <Fila etiqueta="Fecha" valor={fechaCorta(t.fecha)} />
            <Fila etiqueta="Vehículo" valor={`${t.matricula} - ${t.marca}`} />
            <Fila etiqueta="Origen" valor={t.origen} />
            <Fila etiqueta="Destino" valor={t.destino || '-'} />
          </div>

          <div className="rounded-xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-200 dark:divide-gray-700 text-base">
            <Fila etiqueta="Movida" valor={importe(t.movida)} />
            <Fila etiqueta="Km extras" valor={importe(t.kmExtras)} />
            <Fila etiqueta="Otros" valor={importe(t.otros)} />
            <Fila etiqueta="Peajes" valor={t.peajes ? 'Sí' : 'No'} />
            <Fila etiqueta="Total cobrado" valor={importe(t.total)} fuerte />
          </div>

          {t.observaciones && (
            <div className="rounded-xl border border-gray-200 dark:border-gray-700 px-4 py-3">
              <div className="text-sm text-gray-500 dark:text-gray-400 mb-1">Nota</div>
              <div className="text-gray-900 dark:text-white break-words">{t.observaciones}</div>
            </div>
          )}

          <div className="text-sm text-gray-500 dark:text-gray-400">
            Cargado por {t.cargadoPorNombre}{t.createdAt ? ` el ${cargadoEl(t.createdAt)}` : ''}
          </div>

          {/* Los botones quedan fijos abajo para no tener que deslizar hasta el final */}
          <div
            className="sticky bottom-0 -mx-4 sm:-mx-6 -mb-4 sm:-mb-6 px-4 sm:px-6 pt-3 pb-4 sm:pb-6 bg-white dark:bg-gray-800 border-t border-gray-100 dark:border-gray-700"
            style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
          >
          {esAdmin ? (
            <div className="flex flex-col sm:flex-row gap-3">
              <button onClick={() => onEditar(t)} className="btn btn-secondary flex-1 flex items-center justify-center gap-2 py-3">
                <Pencil className="w-4 h-4" /> Editar
              </button>
              <button onClick={() => onEliminar(t)} className="btn btn-danger flex-1 flex items-center justify-center gap-2 py-3">
                <Trash2 className="w-4 h-4" /> Eliminar
              </button>
              <button onClick={onClose} className="btn btn-secondary flex-1 py-3">Cerrar</button>
            </div>
          ) : (
            <button onClick={onClose} className="btn btn-primary w-full py-3.5 text-lg font-bold">Cerrar</button>
          )}
          </div>
        </div>
      )}
    </Modal>
  );
};

export default DetalleViaje;
