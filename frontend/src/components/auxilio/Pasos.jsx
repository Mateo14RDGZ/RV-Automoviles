// Piezas simples para los asistentes paso a paso de los choferes (estilo iOS).
import { Check } from 'lucide-react';

export const Opcion = ({ activa, onClick, titulo, detalle }) => (
  <button type="button" onClick={onClick} aria-pressed={!!activa} className="ios-option">
    <span className="min-w-0">
      <span className="block ios-headline">{titulo}</span>
      {detalle && <span className="block ios-sub">{detalle}</span>}
    </span>
    {activa && <Check className="w-5 h-5 flex-shrink-0 ios-tint" strokeWidth={2.5} aria-hidden="true" />}
  </button>
);

export const Campo = ({ etiqueta, ayuda, children }) => (
  <label className="block">
    <span className="block ios-foot px-1 mb-1.5" style={{ fontSize: 15 }}>{etiqueta}</span>
    {children}
    {ayuda && <span className="block ios-foot px-1 mt-1.5">{ayuda}</span>}
  </label>
);

// Clase de los campos de texto grandes
export const CAMPO_GRANDE = 'ios-input';

export const Progreso = ({ paso, total }) => (
  <div className="mb-5">
    <div className="ios-foot mb-2">Paso {paso + 1} de {total}</div>
    <div className="ios-progress"><div style={{ width: `${((paso + 1) / total) * 100}%` }} /></div>
  </div>
);

export const Aviso = ({ children }) =>
  children ? <div className="ios-error" role="alert">{children}</div> : null;

export const Botones = ({ puedeVolver, onAtras, onSiguiente, textoSiguiente = 'Siguiente', cargando, tipoFinal }) => (
  <div className="ios-actions">
    {puedeVolver && (
      <button type="button" onClick={onAtras} className="ios-btn ios-btn-gray" style={{ flex: '0 0 auto', minWidth: 112 }}>
        Atrás
      </button>
    )}
    <button type="button" onClick={onSiguiente} disabled={cargando} className={`ios-btn ${tipoFinal ? 'ios-btn-green' : ''}`}>
      {cargando ? 'Guardando...' : textoSiguiente}
    </button>
  </div>
);
