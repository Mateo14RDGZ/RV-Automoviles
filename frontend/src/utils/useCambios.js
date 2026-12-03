import { useEffect, useRef } from 'react';
import { auxilioService } from '../services/apiServices';
import { usePolling } from './usePolling';

// Casi en tiempo real: consulta cada pocos segundos una huella liviana de viajes y gastos y,
// solo si cambio (alguien cargo, corrigio o borro algo), avisa para que la pantalla recargue sus listas.
// Solo consulta con la pestaña a la vista y, al volver a ella, consulta enseguida.
export const useCambios = (alCambiar, ms = 4000, activo = true, clave = '') => {
  const ultima = useRef(null);
  const guardado = useRef(alCambiar);
  guardado.current = alCambiar;

  // huella de partida: lo que habia cuando se abrio la pantalla (o cuando cambio la `clave`, por ejemplo al entrar o salir del modo prueba)
  useEffect(() => {
    if (!activo) return undefined;
    let vigente = true;
    ultima.current = null;
    auxilioService.cambios()
      .then(({ firma }) => { if (vigente && ultima.current === null) ultima.current = firma; })
      .catch(() => {});
    return () => { vigente = false; };
  }, [activo, clave]);

  usePolling(async () => {
    try {
      const { firma } = await auxilioService.cambios();
      if (ultima.current === null) { ultima.current = firma; return; }
      if (firma !== ultima.current) {
        ultima.current = firma;
        guardado.current();
      }
    } catch {
      // sin señal o servidor ocupado: se reintenta en el siguiente ciclo
    }
  }, ms, activo);
};
