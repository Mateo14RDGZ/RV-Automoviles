import { useEffect, useRef } from 'react';
import { useToast } from '../context/ToastContext';
import { aplicarZoom100, quitarZoom100, zoom100Activo, recordarZoom100 } from '../utils/zoom100';

// Atajo Shift+M: deja la app como se ve al 100% de zoom (compensa el zoom del navegador). Otra vez Shift+M lo desactiva.
const AtajoZoom = () => {
  const { showToast } = useToast();
  const avisar = useRef(showToast);
  avisar.current = showToast;

  useEffect(() => {
    // Si estaba activado, se vuelve a ajustar al abrir y cada vez que cambia el tamaño o el zoom de la ventana
    const reajustar = () => { if (zoom100Activo()) aplicarZoom100(window, document); };
    reajustar();
    window.addEventListener('resize', reajustar);

    const alTeclear = (e) => {
      if (e.code !== 'KeyM' || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = e.target;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
      e.preventDefault();
      if (zoom100Activo()) {
        recordarZoom100(false);
        quitarZoom100(document);
        avisar.current('Zoom normal: la app vuelve al tamaño del navegador', 'info');
        return;
      }
      const r = aplicarZoom100(window, document);
      if (r.estado === 'no-se-pudo') {
        avisar.current('No se pudo medir el zoom del navegador. Probá con Ctrl + 0', 'error');
      } else if (r.estado === 'ya-estaba') {
        recordarZoom100(true);
        avisar.current('El zoom ya está al 100%. Si lo cambiás, se vuelve a ajustar solo', 'success');
      } else {
        recordarZoom100(true);
        avisar.current(`Zoom al 100% (el navegador está al ${Math.round(r.zoom * 100)}%)`, 'success');
      }
    };
    window.addEventListener('keydown', alTeclear);
    return () => {
      window.removeEventListener('resize', reajustar);
      window.removeEventListener('keydown', alTeclear);
    };
  }, []);

  return null;
};

export default AtajoZoom;
