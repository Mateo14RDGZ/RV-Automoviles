// Datos de la empresa que aparecen en los recibos. Se pueden cambiar con variables de entorno de Vercel.
export const datosEmpresa = () => ({
  telefono: (import.meta.env.VITE_EMPRESA_TELEFONO || '098 385 709').toString(),
  direccion: (import.meta.env.VITE_EMPRESA_DIRECCION || '').toString()
});
