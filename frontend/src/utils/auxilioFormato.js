// Funciones compartidas por las pantallas de auxilio (fechas, meses e importes).
import { nombrePeriodo } from './auxilioExcel';

export const pad = (n) => String(n).padStart(2, '0');

export const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const mesActualLocal = () => hoy().slice(0, 7);

export const restarMeses = (mes, cantidad) => {
  const [anio, m] = mes.split('-').map(Number);
  const indice = anio * 12 + (m - 1) - cantidad;
  return `${Math.floor(indice / 12)}-${pad((indice % 12) + 1)}`;
};

export const rangoDelMes = (mes) => {
  const [anio, m] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(anio, m, 0)).getUTCDate();
  return { desde: `${mes}-01`, hasta: `${mes}-${pad(ultimo)}` };
};

// Rango entre dos meses ('YYYY-MM'), ambos incluidos
export const rangoEntreMeses = (primero, ultimo) => ({ desde: rangoDelMes(primero).desde, hasta: rangoDelMes(ultimo).hasta });

export const fechaCorta = (texto) => {
  const [anio, mes, dia] = String(texto).slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
};

export const importe = (valor) =>
  valor === null || valor === undefined || valor === ''
    ? '-'
    : `$ ${new Intl.NumberFormat('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(valor))}`;

export const aNumero = (texto) => {
  const n = Number(String(texto ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

export const porcentaje = (parte, total) => (total > 0 ? `${Math.round((parte / total) * 100)} %` : '0 %');

// Categorías que se ofrecen al cargar un gasto. Los peajes se registran en cada viaje, no como gasto aparte.
export const CATEGORIAS_GASTO = [
  { id: 'gasoil', texto: 'Gasoil' },
  { id: 'mantenimiento', texto: 'Mantenimiento y reparaciones' },
  { id: 'neumaticos', texto: 'Neumáticos' },
  { id: 'otros', texto: 'Otros' }
];
// Para mostrar también gastos viejos cargados como "Peajes"
const CATEGORIA_PEAJES = { id: 'peajes', texto: 'Peajes' };
export const textoCategoria = (id) => ([...CATEGORIAS_GASTO, CATEGORIA_PEAJES].find((c) => c.id === id) || { texto: id }).texto;
// Opciones del selector al editar un gasto (conserva "Peajes" si el gasto ya era de ese tipo)
export const categoriasParaEditar = (actual) => (actual === 'peajes' ? [...CATEGORIAS_GASTO, CATEGORIA_PEAJES] : CATEGORIAS_GASTO);

// Meses activos (el actual y los anteriores hasta `primerMesActivo`), del mas nuevo al mas viejo
export const mesesActivos = (ventana) => {
  const lista = [];
  for (let m = ventana.mesActual; m >= ventana.primerMesActivo; m = restarMeses(m, 1)) lista.push(m);
  return lista;
};

export { nombrePeriodo };
