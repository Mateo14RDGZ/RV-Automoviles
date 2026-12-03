import { useSyncExternalStore } from 'react';

// Modo prueba del servicio de auxilio (Shift+P, solo administrador): se pueden cargar viajes y gastos de prueba
// que se guardan aparte, no cuentan en nada real y no mandan avisos a nadie.
// Vale solo mientras se esta en la seccion de auxilio: al salir de ella o cerrar sesion se apaga.
let activo = false;
const oyentes = new Set();

export const modoPruebaActivo = () => activo;

export const ponerModoPrueba = (valor) => {
  const nuevo = !!valor;
  if (nuevo === activo) return;
  activo = nuevo;
  oyentes.forEach((f) => f());
};

const suscribir = (f) => { oyentes.add(f); return () => oyentes.delete(f); };

export const useModoPrueba = () => useSyncExternalStore(suscribir, modoPruebaActivo, modoPruebaActivo);
