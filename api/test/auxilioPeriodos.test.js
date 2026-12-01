const test = require('node:test');
const assert = require('node:assert/strict');
const {
  mesActual, restarMeses, primerMesActivo, inicioActivo, estaArchivado, nombreVisible, resumirPeriodo
} = require('../lib/auxilioPeriodos');

const ahora = (texto) => new Date(texto);

test('el mes actual se calcula con la hora de Uruguay', () => {
  assert.equal(mesActual(ahora('2026-12-15T12:00:00Z')), '2026-12');
  // 01/12 00:30 UTC todavia es 30/11 en Uruguay (UTC-3)
  assert.equal(mesActual(ahora('2026-12-01T00:30:00Z')), '2026-11');
  assert.equal(mesActual(ahora('2026-12-01T03:30:00Z')), '2026-12');
});

test('restar meses cruza el cambio de anio', () => {
  assert.equal(restarMeses('2026-12', 2), '2026-10');
  assert.equal(restarMeses('2026-02', 2), '2025-12');
  assert.equal(restarMeses('2026-01', 1), '2025-12');
  assert.equal(restarMeses('2026-03', 15), '2024-12');
});

test('meses activos: el actual y los dos anteriores; lo anterior queda archivado', () => {
  const hoy = ahora('2026-12-15T12:00:00Z');
  assert.equal(primerMesActivo(hoy), '2026-10');
  assert.equal(inicioActivo(hoy), '2026-10-01');
  assert.equal(estaArchivado('2026-10-01', hoy), false);
  assert.equal(estaArchivado('2026-12-31', hoy), false);
  assert.equal(estaArchivado('2026-09-30', hoy), true);
  assert.equal(estaArchivado('2026-09-30T00:00:00.000Z', hoy), true);
  const enero = ahora('2027-01-10T12:00:00Z');
  assert.equal(inicioActivo(enero), '2026-11-01');
  assert.equal(estaArchivado('2026-10-31', enero), true);
});

test('nombre para mostrar: un correo se reduce al nombre', () => {
  assert.equal(nombreVisible('marcos@rvautomoviles.com'), 'Marcos');
  assert.equal(nombreVisible('juan.perez@gmail.com'), 'Juan Perez');
  assert.equal(nombreVisible('ADMIN123@test.com'), 'Admin');
  assert.equal(nombreVisible('123@test.com'), 'Administrador');
  assert.equal(nombreVisible('Bruno González'), 'Bruno González');
  assert.equal(nombreVisible(''), 'Administrador');
  assert.equal(nombreVisible(null), 'Administrador');
});

test('resumen del periodo: ingresos, gastos, balance, gasoil, por mes y por chofer', () => {
  const trabajos = [
    { fecha: '2026-11-03', tipo: 'seguro', movida: 1000, kmExtras: 200, otros: null, peajes: true, cargadoPorNombre: 'Bruno' },
    { fecha: '2026-11-20', tipo: 'particular', movida: 500, kmExtras: null, otros: 50, peajes: false, cargadoPorNombre: 'marcos@rvautomoviles.com' },
    { fecha: new Date('2026-12-02T00:00:00Z'), tipo: 'seguro', movida: 800, kmExtras: 0, otros: 0, peajes: false, cargadoPorNombre: 'Bruno' }
  ];
  const gastos = [
    { fecha: '2026-11-05', categoria: 'gasoil', monto: 600, litros: 15 },
    { fecha: '2026-12-01', categoria: 'gasoil', monto: 1000, litros: 25 },
    { fecha: '2026-11-10', categoria: 'mantenimiento', monto: 300, litros: null },
    { fecha: '2026-11-11', categoria: 'rara', monto: 100, litros: null }
  ];
  const r = resumirPeriodo({ trabajos, gastos, desde: '2026-11-01', hasta: '2026-12-31' });
  assert.deepEqual(r.ingresos, { cantidad: 3, total: 2550, movida: 2300, kmExtras: 200, otros: 50, conPeajes: 1 });
  assert.deepEqual(r.porTipo, { seguro: { cantidad: 2, total: 2000 }, particular: { cantidad: 1, total: 550 } });
  assert.equal(r.gastos.total, 2000);
  assert.equal(r.gastos.cantidad, 4);
  assert.deepEqual(r.gastos.gasoil, { total: 1600, litros: 40, precioPorLitro: 40 });
  assert.deepEqual(r.gastos.porCategoria.map((c) => [c.categoria, c.total]), [['gasoil', 1600], ['mantenimiento', 300], ['otros', 100]]);
  assert.equal(r.balance, 550);
  assert.deepEqual(r.porMes, [
    { mes: '2026-11', ingresos: 1750, gastos: 1000, balance: 750 },
    { mes: '2026-12', ingresos: 800, gastos: 1000, balance: -200 }
  ]);
  assert.deepEqual(r.porChofer, [{ nombre: 'Bruno', cantidad: 2, total: 2000 }, { nombre: 'Marcos', cantidad: 1, total: 550 }]);
});

test('resumen sin datos: todo en cero y sin precio por litro', () => {
  const r = resumirPeriodo({ trabajos: [], gastos: [], desde: '2026-12-01', hasta: '2026-12-31' });
  assert.equal(r.ingresos.total, 0);
  assert.equal(r.balance, 0);
  assert.equal(r.gastos.gasoil.precioPorLitro, null);
  assert.deepEqual(r.porMes, []);
  assert.deepEqual(r.gastos.porCategoria, []);
});
