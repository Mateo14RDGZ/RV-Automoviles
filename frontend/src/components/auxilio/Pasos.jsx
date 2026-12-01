// Piezas grandes y simples para los asistentes paso a paso de los choferes.
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const Opcion = ({ activa, onClick, titulo, detalle }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full text-left rounded-xl border-2 px-5 py-4 transition-colors ${
      activa
        ? 'border-primary-600 bg-primary-50 dark:bg-primary-900/30 dark:border-primary-500'
        : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 hover:border-primary-400'
    }`}
  >
    <div className="text-xl font-bold text-gray-900 dark:text-white">{titulo}</div>
    {detalle && <div className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">{detalle}</div>}
  </button>
);

export const Campo = ({ etiqueta, ayuda, children }) => (
  <div>
    <label className="block text-lg font-semibold text-gray-800 dark:text-gray-200 mb-1.5">{etiqueta}</label>
    {children}
    {ayuda && <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{ayuda}</p>}
  </div>
);

// Clase de los campos de texto grandes
export const CAMPO_GRANDE = 'input text-xl py-3.5 px-4';

export const Progreso = ({ paso, total }) => (
  <div className="mb-5">
    <div className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">Paso {paso + 1} de {total}</div>
    <div className="flex gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <div key={i} className={`h-2 flex-1 rounded-full ${i <= paso ? 'bg-primary-600' : 'bg-gray-200 dark:bg-gray-700'}`} />
      ))}
    </div>
  </div>
);

export const Aviso = ({ children }) =>
  children ? (
    <div className="mt-4 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-base font-medium text-red-700 dark:text-red-300">
      {children}
    </div>
  ) : null;

export const Botones = ({ puedeVolver, onAtras, onSiguiente, textoSiguiente = 'Siguiente', cargando, tipoFinal }) => (
  <div className="sticky bottom-0 -mx-4 sm:-mx-6 -mb-4 sm:-mb-6 mt-6 px-4 sm:px-6 pt-3 pb-4 sm:pb-6 bg-white dark:bg-gray-800 border-t border-gray-100 dark:border-gray-700 flex flex-col-reverse sm:flex-row gap-3" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
    {puedeVolver && (
      <button type="button" onClick={onAtras} className="btn btn-secondary flex items-center justify-center gap-2 py-3.5 text-lg sm:w-40">
        <ChevronLeft className="w-5 h-5" /> Atrás
      </button>
    )}
    <button
      type="button"
      onClick={onSiguiente}
      disabled={cargando}
      className={`btn ${tipoFinal ? 'btn-success' : 'btn-primary'} flex-1 flex items-center justify-center gap-2 py-3.5 text-xl font-bold disabled:opacity-50`}
    >
      {cargando ? 'Guardando...' : textoSiguiente} {!tipoFinal && !cargando && <ChevronRight className="w-5 h-5" />}
    </button>
  </div>
);
