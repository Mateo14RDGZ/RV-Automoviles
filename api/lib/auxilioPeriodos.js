// Calculos del servicio de auxilio que no dependen de la base de datos: meses activos y archivo,
// nombres para mostrar y el resumen de un periodo (ingresos, gastos y balance).

const MESES_ACTIVOS = 3; // mes actual y los 2 anteriores; lo anterior queda archivado
const ZONA_HORARIA = 'America/Montevideo';
const CATEGORIAS_GASTO = ['gasoil', 'mantenimiento', 'neumaticos', 'peajes', 'otros'];

const redondear = (valor) => Math.round((valor + Number.EPSILON) * 100) / 100;
const numero = (valor) => (valor === null || valor === undefined ? 0 : Number(valor) || 0);

// 'YYYY-MM' del mes en que estamos (hora de Uruguay)
const mesActual = (ahora = new Date()) => {
  const partes = new Intl.DateTimeFormat('en-US', { timeZone: ZONA_HORARIA, year: 'numeric', month: '2-digit' }).formatToParts(ahora);
  const anio = partes.find((p) => p.type === 'year').value;
  const mes = partes.find((p) => p.type === 'month').value;
  return `${anio}-${mes}`;
};

const restarMeses = (mes, cantidad) => {
  const [anio, m] = mes.split('-').map(Number);
  const indice = anio * 12 + (m - 1) - cantidad;
  return `${Math.floor(indice / 12)}-${String((indice % 12) + 1).padStart(2, '0')}`;
};

const primerMesActivo = (ahora = new Date()) => restarMeses(mesActual(ahora), MESES_ACTIVOS - 1);
const inicioActivo = (ahora = new Date()) => `${primerMesActivo(ahora)}-01`;

// fecha: 'YYYY-MM-DD'. Archivado = de un mes anterior a los ultimos 3.
const estaArchivado = (fecha, ahora = new Date()) => String(fecha).slice(0, 10) < inicioActivo(ahora);

// Si el nombre es un correo (por ejemplo del administrador) se muestra solo el nombre: marcos@x.com -> Marcos
const nombreVisible = (nombre) => {
  const texto = String(nombre || '').trim();
  if (!texto.includes('@')) return texto || 'Administrador';
  const partes = texto
    .split('@')[0]
    .split(/[._\-+]+/)
    .map((p) => p.replace(/\d+/g, ''))
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase());
  return partes.join(' ') || 'Administrador';
};

const totalDeTrabajo = (t) => redondear(numero(t.movida) + numero(t.kmExtras) + numero(t.otros));

// Resumen de un periodo. trabajos: [{fecha:'YYYY-MM-DD'|Date, tipo, movida, kmExtras, otros, peajes, cargadoPorNombre}]
// gastos: [{fecha, categoria, monto, litros}]
const resumirPeriodo = ({ trabajos, gastos, desde, hasta }) => {
  const mesDe = (fecha) => (fecha instanceof Date ? fecha.toISOString() : String(fecha)).slice(0, 7);

  const ingresos = { cantidad: 0, total: 0, movida: 0, kmExtras: 0, otros: 0, conPeajes: 0 };
  const porTipo = { seguro: { cantidad: 0, total: 0 }, particular: { cantidad: 0, total: 0 } };
  const porMesMapa = new Map();
  const porChoferMapa = new Map();
  const mes = (clave) => {
    if (!porMesMapa.has(clave)) porMesMapa.set(clave, { mes: clave, ingresos: 0, gastos: 0 });
    return porMesMapa.get(clave);
  };

  trabajos.forEach((t) => {
    const total = totalDeTrabajo(t);
    ingresos.cantidad += 1;
    ingresos.total += total;
    ingresos.movida += numero(t.movida);
    ingresos.kmExtras += numero(t.kmExtras);
    ingresos.otros += numero(t.otros);
    if (t.peajes) ingresos.conPeajes += 1;
    if (porTipo[t.tipo]) {
      porTipo[t.tipo].cantidad += 1;
      porTipo[t.tipo].total += total;
    }
    mes(mesDe(t.fecha)).ingresos += total;
    const nombre = nombreVisible(t.cargadoPorNombre);
    const chofer = porChoferMapa.get(nombre) || { nombre, cantidad: 0, total: 0 };
    chofer.cantidad += 1;
    chofer.total += total;
    porChoferMapa.set(nombre, chofer);
  });

  const categorias = new Map(CATEGORIAS_GASTO.map((c) => [c, { categoria: c, total: 0, cantidad: 0, litros: 0 }]));
  let gastosTotal = 0;
  gastos.forEach((g) => {
    const monto = numero(g.monto);
    const fila = categorias.get(g.categoria) || categorias.get('otros');
    fila.total += monto;
    fila.cantidad += 1;
    fila.litros += numero(g.litros);
    gastosTotal += monto;
    mes(mesDe(g.fecha)).gastos += monto;
  });
  const gasoil = categorias.get('gasoil');

  const r = (obj, campos) => campos.reduce((acc, c) => ({ ...acc, [c]: redondear(obj[c]) }), { ...obj });
  return {
    periodo: { desde, hasta },
    ingresos: r(ingresos, ['total', 'movida', 'kmExtras', 'otros']),
    porTipo: { seguro: r(porTipo.seguro, ['total']), particular: r(porTipo.particular, ['total']) },
    gastos: {
      total: redondear(gastosTotal),
      cantidad: gastos.length,
      porCategoria: [...categorias.values()].filter((c) => c.cantidad > 0).map((c) => r(c, ['total', 'litros'])).sort((a, b) => b.total - a.total),
      gasoil: {
        total: redondear(gasoil.total),
        litros: redondear(gasoil.litros),
        precioPorLitro: gasoil.litros > 0 ? redondear(gasoil.total / gasoil.litros) : null
      }
    },
    balance: redondear(ingresos.total - gastosTotal),
    porMes: [...porMesMapa.values()]
      .sort((a, b) => (a.mes < b.mes ? -1 : 1))
      .map((m) => ({ mes: m.mes, ingresos: redondear(m.ingresos), gastos: redondear(m.gastos), balance: redondear(m.ingresos - m.gastos) })),
    porChofer: [...porChoferMapa.values()].map((c) => r(c, ['total'])).sort((a, b) => b.total - a.total)
  };
};

module.exports = {
  MESES_ACTIVOS, CATEGORIAS_GASTO, mesActual, restarMeses, primerMesActivo, inicioActivo,
  estaArchivado, nombreVisible, totalDeTrabajo, resumirPeriodo
};
