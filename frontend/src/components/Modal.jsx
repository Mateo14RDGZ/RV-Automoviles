// Modal reutilizable
import React from 'react';
import { X } from 'lucide-react';

// hoja: en celular sube desde abajo ocupando casi toda la pantalla; en computadora queda centrada como siempre
const Modal = ({ isOpen, onClose, title, children, size = 'max-w-2xl', hoja = false }) => {
  if (!isOpen) return null;

  // Hoja de iOS: fondo gris agrupado, tirador arriba, titulo centrado y boton de cierre redondo
  if (hoja) {
    return (
      <div className="ios fixed inset-0 z-50 flex justify-center items-end sm:items-center sm:p-4 animate-fadeIn" style={{ background: 'rgba(0,0,0,0.4)', backgroundColor: 'rgba(0,0,0,0.4)' }}>
        <div className={`ios-sheet ${size} w-full overflow-y-auto animate-scaleIn rounded-t-[14px] sm:rounded-[14px] max-h-[94vh] sm:max-h-[90vh] shadow-2xl`}>
          <div className="ios-sheet-top sticky top-0 z-10" style={{ background: 'var(--bar)', WebkitBackdropFilter: 'saturate(180%) blur(20px)', backdropFilter: 'saturate(180%) blur(20px)' }}>
            <div className="ios-grabber sm:hidden" />
            <div className="relative flex items-center justify-center min-h-[52px] px-14">
              <h2 className="ios-headline text-center truncate">{title}</h2>
              <button onClick={onClose} aria-label="Cerrar" className="ios-close absolute right-1 top-1/2 -translate-y-1/2">
                <span><X className="w-4 h-4" strokeWidth={2.5} /></span>
              </button>
            </div>
          </div>
          <div className="p-4 sm:p-6" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
            {children}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`fixed inset-0 bg-black bg-opacity-50 dark:bg-opacity-70 flex justify-center z-50 animate-fadeIn backdrop-blur-sm ${hoja ? 'items-end sm:items-center p-0 sm:p-4' : 'items-center p-4'}`}>
      <div className={`bg-white dark:bg-gray-800 shadow-2xl ${size} w-full overflow-y-auto animate-scaleIn border border-gray-200 dark:border-gray-700 ${hoja ? 'rounded-t-2xl sm:rounded-lg max-h-[94vh] sm:max-h-[90vh]' : 'rounded-lg max-h-[90vh]'}`}>
        <div className={`sticky top-0 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between z-10 ${hoja ? 'px-4 sm:px-6 py-3 sm:py-4' : 'px-6 py-4'}`}>
          <h2 className={`font-bold text-gray-900 dark:text-white ${hoja ? 'text-xl sm:text-2xl' : 'text-2xl'}`}>{title}</h2>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className={`hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-all duration-200 hover:scale-110 active:scale-95 ${hoja ? 'p-3 sm:p-2' : 'p-2'}`}
          >
            <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>
        <div className={hoja ? 'p-4 sm:p-6' : 'p-6'} style={hoja ? { paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' } : undefined}>
          {children}
        </div>
      </div>
    </div>
  );
};

export default Modal;
