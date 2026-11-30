import { useEffect, useRef } from 'react';

// Ejecuta `callback` cada `ms` milisegundos, pero solo mientras la pestaña está a la vista.
// Al volver a la pestaña actualiza enseguida si ya pasó el tiempo desde la última vez.
export const usePolling = (callback, ms, activo = true) => {
  const guardado = useRef(callback);
  guardado.current = callback;

  useEffect(() => {
    if (!activo) return undefined;

    let ultima = Date.now();
    const ejecutar = () => {
      ultima = Date.now();
      guardado.current();
    };

    const intervalo = setInterval(() => {
      if (!document.hidden) ejecutar();
    }, ms);

    const alVolver = () => {
      if (!document.hidden && Date.now() - ultima >= ms) ejecutar();
    };
    document.addEventListener('visibilitychange', alVolver);

    return () => {
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [ms, activo]);
};
