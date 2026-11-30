const test = require('node:test');
const assert = require('node:assert/strict');
const {
  construirDatosRecibo, guardarRecibo, guardarRecibosSeguro, olvidarReciboDeCuotaSeguro,
  limpiarRecibosVencidos, programarRetencion, diasRetencion
} = require('../lib/recibos');

const AHORA = new Date('2026-11-27T15:00:00Z');
const dia = (n) => new Date(Date.UTC(2026, 0, 30) + n * 30 * 86400000);
const cliente = { id: 1, nombre: 'Carlos Rodriguez', cedula: '41234567', telefono: '099123456', email: null };
const auto = { id: 7, marca: 'Chevrolet', modelo: 'Onix', anio: 2018, matricula: 'SBA1234', color: null };

// Plan de `total` cuotas de 400 donde las primeras `pagadas` estan pagas.
const plan = (total, pagadas, extra = {}) =>
  Array.from({ length: total }, (_, i) => {
    const n = i + 1;
    const paga = n <= pagadas;
    return { id: 100 + n, autoId: 7, numeroCuota: n, monto: 400, montoPagado: paga ? 400 : null, estado: paga ? 'pagado' : 'pendiente', fechaVencimiento: dia(n), fechaPago: paga ? dia(n) : null, ...extra };
  });
const datos = (pagos, n) => construirDatosRecibo({ pago: pagos.find((p) => p.numeroCuota === n), auto, cliente, pagosDelAuto: pagos, ahora: AHORA });

test('pago completo: cuota 3 de 24', () => {
  const d = datos(plan(24, 3), 3);
  assert.equal(d.estado, 'completo');
  assert.equal(d.cuota.numero, 3);
  assert.equal(d.cuota.total, 24);
  assert.equal(d.cuota.monto, 400);
  assert.equal(d.cuota.abonado, 400);
  assert.equal(d.cuota.saldo, 0);
  assert.equal(d.plan.cuotasPagadas, 3);
  assert.equal(d.plan.saldoRestante, 21 * 400);
  assert.equal(d.plan.proximoVencimiento, dia(4).toISOString());
  assert.equal(d.saldoTrasladadoACuota, null);
  assert.deepEqual(d.historial.map((h) => h.numero), [1, 2, 3]);
  assert.ok(d.historial.every((h) => h.estado === 'Pagada'));
});

test('guarda los datos del cliente y del vehiculo, y tolera campos vacios', () => {
  const d = datos(plan(12, 1), 1);
  assert.deepEqual(d.cliente, { nombre: 'Carlos Rodriguez', cedula: '41234567', telefono: '099123456', email: '' });
  assert.deepEqual(d.vehiculo, { marca: 'Chevrolet', modelo: 'Onix', anio: 2018, matricula: 'SBA1234', color: '' });
});

test('primera cuota: el historial tiene solo esa cuota', () => {
  const d = datos(plan(12, 1), 1);
  assert.equal(d.historial.length, 1);
  assert.equal(d.historial[0].numero, 1);
});

test('el historial muestra como maximo las ultimas 3 cuotas hasta la actual', () => {
  const d = datos(plan(24, 10), 10);
  assert.deepEqual(d.historial.map((h) => h.numero), [8, 9, 10]);
  const intermedia = datos(plan(24, 10), 6);
  assert.deepEqual(intermedia.historial.map((h) => h.numero), [4, 5, 6]);
});

test('pago parcial: la diferencia queda como saldo y el sistema la suma a la cuota siguiente', () => {
  const pagos = plan(24, 5);
  pagos[4].montoPagado = 250; // cuota 5 pagada con 250 de 400
  pagos[5].monto = 550; // el servidor suma el deficit de 150 a la cuota 6
  const d = datos(pagos, 5);
  assert.equal(d.estado, 'parcial');
  assert.equal(d.cuota.abonado, 250);
  assert.equal(d.cuota.saldo, 150);
  assert.equal(d.saldoTrasladadoACuota, 6);
  assert.equal(d.historial.at(-1).estado, 'Parcial');
  assert.equal(d.historial.at(-1).monto, 250);
  assert.equal(d.plan.saldoRestante, 550 + 18 * 400);
});

test('ultima cuota pagada completa: financiacion finalizada', () => {
  const d = datos(plan(24, 24), 24);
  assert.equal(d.estado, 'final');
  assert.equal(d.plan.cuotasPagadas, 24);
  assert.equal(d.plan.saldoRestante, 0);
  assert.equal(d.plan.proximoVencimiento, null);
});

test('ultima cuota pagada de menos: no se declara finalizada y no hay a donde trasladar el saldo', () => {
  const pagos = plan(12, 12);
  pagos[11].montoPagado = 300;
  const d = datos(pagos, 12);
  assert.equal(d.estado, 'parcial');
  assert.equal(d.cuota.saldo, 100);
  assert.equal(d.saldoTrasladadoACuota, null);
});

test('pago con excedente: se muestra lo abonado y no hay saldo', () => {
  const pagos = plan(12, 4);
  pagos[3].montoPagado = 700;
  const d = datos(pagos, 4);
  assert.equal(d.estado, 'completo');
  assert.equal(d.cuota.abonado, 700);
  assert.equal(d.cuota.saldo, 0);
});

test('un recibo viejo se arma bien: usa la fecha de pago guardada y las fechas como texto', () => {
  const pagos = plan(6, 2).map((p) => ({ ...p, fechaVencimiento: p.fechaVencimiento.toISOString() }));
  const d = datos(pagos, 2);
  assert.equal(d.cuota.fechaPago, dia(2).toISOString());
  assert.equal(d.cuota.vencimiento, dia(2).toISOString());
});

test('si falta la fecha de pago se usa el momento actual', () => {
  const pagos = plan(6, 2);
  pagos[1].fechaPago = null;
  assert.equal(datos(pagos, 2).cuota.fechaPago, AHORA.toISOString());
});

// ---------- guardado y plazo de borrado, con una base simulada ----------
const prismaFalso = ({ pagos, conCliente = true }) => {
  const llamadas = { upsert: [], updateMany: [], deleteMany: [] };
  return {
    llamadas,
    pago: {
      findUnique: async ({ where }) => {
        const p = pagos.find((x) => x.id === where.id);
        return p ? { ...p, auto: { ...auto, cliente: conCliente ? cliente : null } } : null;
      },
      findMany: async () => pagos
    },
    reciboPago: {
      upsert: async (args) => { llamadas.upsert.push(args); return { id: 1, ...args.create }; },
      updateMany: async (args) => { llamadas.updateMany.push(args); return { count: 1 }; },
      deleteMany: async (args) => { llamadas.deleteMany.push(args); return { count: 0 }; }
    }
  };
};

test('guardar el recibo de una cuota paga lo crea y deja el plan en curso', async () => {
  const pagos = plan(12, 3);
  const prisma = prismaFalso({ pagos });
  const recibo = await guardarRecibo(prisma, 103, AHORA);
  assert.equal(recibo.pagoId, 103);
  assert.equal(prisma.llamadas.upsert.length, 1);
  assert.equal(prisma.llamadas.upsert[0].where.pagoId, 103);
  assert.equal(prisma.llamadas.upsert[0].create.autoId, 7);
  assert.equal(prisma.llamadas.upsert[0].create.datos.cuota.numero, 3);
  assert.equal(prisma.llamadas.updateMany[0].data.eliminarDesde, null);
});

test('al pagarse la ultima cuota los recibos del auto se marcan para borrarse a los 7 dias', async () => {
  delete process.env.RECIBOS_DIAS_RETENCION;
  const prisma = prismaFalso({ pagos: plan(12, 12) });
  await guardarRecibo(prisma, 112, AHORA);
  const marca = prisma.llamadas.updateMany[0];
  assert.equal(marca.where.autoId, 7);
  assert.equal(marca.data.eliminarDesde.getTime(), AHORA.getTime() + 7 * 86400000);
});

test('el plazo se puede cambiar con RECIBOS_DIAS_RETENCION', () => {
  process.env.RECIBOS_DIAS_RETENCION = '30';
  assert.equal(diasRetencion(), 30);
  process.env.RECIBOS_DIAS_RETENCION = '0';
  assert.equal(diasRetencion(), 0);
  process.env.RECIBOS_DIAS_RETENCION = 'abc';
  assert.equal(diasRetencion(), 7);
  process.env.RECIBOS_DIAS_RETENCION = '-3';
  assert.equal(diasRetencion(), 7);
  delete process.env.RECIBOS_DIAS_RETENCION;
});

test('no se guarda recibo de una cuota sin pagar, inexistente o sin cliente', async () => {
  const sinPagar = prismaFalso({ pagos: plan(12, 3) });
  assert.equal(await guardarRecibo(sinPagar, 105), null);
  assert.equal(await guardarRecibo(sinPagar, 99999), null);
  const sinCliente = prismaFalso({ pagos: plan(12, 3), conCliente: false });
  assert.equal(await guardarRecibo(sinCliente, 103), null);
  [sinPagar, sinCliente].forEach((p) => assert.equal(p.llamadas.upsert.length, 0));
});

test('si guardar falla, el cobro no se rompe', async () => {
  const prisma = prismaFalso({ pagos: plan(12, 3) });
  prisma.reciboPago.upsert = async () => { throw new Error('la tabla no existe'); };
  const registrado = [];
  const original = console.error; console.error = (...a) => registrado.push(a.join(' '));
  try {
    await assert.doesNotReject(guardarRecibosSeguro(prisma, [103, 102]));
  } finally { console.error = original; }
  assert.equal(registrado.length, 2);
});

test('limpiar borra solo los recibos con plazo vencido', async () => {
  const prisma = prismaFalso({ pagos: [] });
  await limpiarRecibosVencidos(prisma, AHORA);
  assert.deepEqual(prisma.llamadas.deleteMany[0].where, { eliminarDesde: { not: null, lte: AHORA } });
});

test('devolver una cuota borra su recibo y reactiva el plan; un fallo no rompe nada', async () => {
  const prisma = prismaFalso({ pagos: [] });
  await olvidarReciboDeCuotaSeguro(prisma, 103, 7);
  assert.deepEqual(prisma.llamadas.deleteMany[0].where, { pagoId: 103 });
  assert.deepEqual(prisma.llamadas.updateMany[0], { where: { autoId: 7 }, data: { eliminarDesde: null } });
  prisma.reciboPago.deleteMany = async () => { throw new Error('x'); };
  const original = console.error; console.error = () => {};
  try { await assert.doesNotReject(olvidarReciboDeCuotaSeguro(prisma, 103, 7)); } finally { console.error = original; }
});

test('programarRetencion: con cuotas sin pagar no se programa borrado', async () => {
  const prisma = prismaFalso({ pagos: [] });
  await programarRetencion(prisma, 7, plan(12, 11), AHORA);
  assert.equal(prisma.llamadas.updateMany[0].data.eliminarDesde, null);
});
