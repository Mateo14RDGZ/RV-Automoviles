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
  const cobro = { pendiente: { cantidad: 0, total: 0 }, cobrado: { cantidad: 0, total: 0 } };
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
    const estado = t.cobrado ? cobro.cobrado : cobro.pendiente;
    estado.cantidad += 1;
    estado.total += total;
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
    cobro: { pendiente: r(cobro.pendiente, ['total']), cobrado: r(cobro.cobrado, ['total']) },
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

// Lo que falta cobrar (de todos los meses): cantidad, total, por tipo y el viaje pendiente mas viejo
const resumirPendientes = (trabajos) => {
  const r = { cantidad: 0, total: 0, porTipo: { seguro: { cantidad: 0, total: 0 }, particular: { cantidad: 0, total: 0 } }, masAntiguo: null };
  trabajos.forEach((t) => {
    if (t.cobrado) return;
    const total = totalDeTrabajo(t);
    const fecha = (t.fecha instanceof Date ? t.fecha.toISOString() : String(t.fecha)).slice(0, 10);
    r.cantidad += 1;
    r.total += total;
    if (r.porTipo[t.tipo]) {
      r.porTipo[t.tipo].cantidad += 1;
      r.porTipo[t.tipo].total += total;
    }
    if (!r.masAntiguo || fecha < r.masAntiguo) r.masAntiguo = fecha;
  });
  r.total = redondear(r.total);
  r.porTipo.seguro.total = redondear(r.porTipo.seguro.total);
  r.porTipo.particular.total = redondear(r.porTipo.particular.total);
  return r;
};

const mediana = (valores) => {
  if (valores.length === 0) return 0;
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio] : (orden[medio - 1] + orden[medio]) / 2;
};

const aFechaTexto = (fecha) => (fecha instanceof Date ? fecha.toISOString() : String(fecha)).slice(0, 10);
const diasEntre = (desde, hasta) => Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000);
const DIAS_COBRO_ATRASADO = 45;
const MINIMO_PARA_COMPARAR = 5;
const VECES_MUY_ALTO = 3;

// Cosas que probablemente tienen un error o merecen una mirada: viajes sin cobro, repetidos,
// con un monto muy fuera de lo normal, seguros sin cobrar hace mucho, y gastos repetidos o muy altos.
// Lo que el administrador ya marco como "esta bien" (revisado) no vuelve a aparecer.
const detectarRevision = ({ trabajos, gastos, hoy }) => {
  const items = [];
  const pendientesDeRevisar = trabajos.filter((t) => !t.revisado);

  // viajes repetidos: misma matricula, mismo dia y mismo tipo
  const grupos = new Map();
  trabajos.forEach((t) => {
    const clave = `${String(t.matricula).toUpperCase()}|${aFechaTexto(t.fecha)}|${t.tipo}`;
    grupos.set(clave, [...(grupos.get(clave) || []), t]);
  });

  const medianaPorTipo = {};
  ['seguro', 'particular'].forEach((tipo) => {
    const totales = trabajos.filter((t) => t.tipo === tipo && totalDeTrabajo(t) > 0).map(totalDeTrabajo);
    medianaPorTipo[tipo] = totales.length >= MINIMO_PARA_COMPARAR ? mediana(totales) : 0;
  });

  pendientesDeRevisar.forEach((t) => {
    const fecha = aFechaTexto(t.fecha);
    const total = totalDeTrabajo(t);
    const base = { item: 'viaje', id: t.id, fecha, titulo: t.matricula, monto: total, tipo: t.tipo };
    if (total <= 0) items.push({ ...base, motivo: 'sin_cobro', texto: 'No tiene ningún importe cargado' });
    if ((grupos.get(`${String(t.matricula).toUpperCase()}|${fecha}|${t.tipo}`) || []).length > 1) {
      items.push({ ...base, motivo: 'duplicado', texto: 'Hay otro viaje del mismo vehículo el mismo día' });
    }
    const mediaTipo = medianaPorTipo[t.tipo];
    if (mediaTipo > 0 && total > mediaTipo * VECES_MUY_ALTO) {
      items.push({ ...base, motivo: 'monto_alto', texto: 'El importe es mucho más alto que lo habitual' });
    }
    if (t.tipo === 'seguro' && !t.cobrado && hoy) {
      const dias = diasEntre(fecha, aFechaTexto(hoy));
      if (dias > DIAS_COBRO_ATRASADO) items.push({ ...base, motivo: 'cobro_atrasado', texto: `Hace ${dias} días que no se cobra` });
    }
  });

  const gruposGasto = new Map();
  gastos.forEach((g) => {
    const clave = `${aFechaTexto(g.fecha)}|${g.categoria}|${numero(g.monto)}`;
    gruposGasto.set(clave, [...(gruposGasto.get(clave) || []), g]);
  });
  const medianaPorCategoria = {};
  CATEGORIAS_GASTO.forEach((c) => {
    const montos = gastos.filter((g) => g.categoria === c).map((g) => numero(g.monto));
    medianaPorCategoria[c] = montos.length >= MINIMO_PARA_COMPARAR ? mediana(montos) : 0;
  });
  gastos.filter((g) => !g.revisado).forEach((g) => {
    const fecha = aFechaTexto(g.fecha);
    const monto = numero(g.monto);
    const base = { item: 'gasto', id: g.id, fecha, titulo: g.categoria, monto, descripcion: g.descripcion || '' };
    if ((gruposGasto.get(`${fecha}|${g.categoria}|${monto}`) || []).length > 1) {
      items.push({ ...base, motivo: 'duplicado', texto: 'Hay otro gasto igual el mismo día' });
    }
    const mediaCat = medianaPorCategoria[g.categoria];
    if (mediaCat > 0 && monto > mediaCat * VECES_MUY_ALTO) {
      items.push({ ...base, motivo: 'monto_alto', texto: 'El importe es mucho más alto que lo habitual' });
    }
  });

  return items
    .map((i) => ({ ...i, clave: `${i.item}-${i.id}-${i.motivo}` }))
    .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : a.id - b.id));
};

module.exports = {
  resumirPendientes, detectarRevision, DIAS_COBRO_ATRASADO,
  MESES_ACTIVOS, CATEGORIAS_GASTO, mesActual, restarMeses, primerMesActivo, inicioActivo,
  estaArchivado, nombreVisible, totalDeTrabajo, resumirPeriodo
};
