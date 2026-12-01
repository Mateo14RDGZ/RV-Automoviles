const test = require('node:test');
const assert = require('node:assert/strict');
const {
  mesActual, restarMeses, primerMesActivo, inicioActivo, estaArchivado, nombreVisible, resumirPeriodo, resumirPendientes, detectarRevision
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

test('el resumen del periodo separa lo cobrado de lo pendiente', () => {
  const r = resumirPeriodo({
    trabajos: [
      { fecha: '2026-11-03', tipo: 'seguro', movida: 1000, cobrado: true },
      { fecha: '2026-11-04', tipo: 'seguro', movida: 500, cobrado: false },
      { fecha: '2026-11-05', tipo: 'particular', movida: 300, kmExtras: 20, cobrado: true }
    ],
    gastos: [], desde: '2026-11-01', hasta: '2026-11-30'
  });
  assert.deepEqual(r.cobro, { pendiente: { cantidad: 1, total: 500 }, cobrado: { cantidad: 2, total: 1320 } });
});

test('lo que falta cobrar: total, por tipo y el mas viejo', () => {
  const r = resumirPendientes([
    { fecha: '2026-09-15', tipo: 'seguro', movida: 1000, cobrado: false },
    { fecha: '2026-11-20', tipo: 'seguro', movida: 500, kmExtras: 100, cobrado: false },
    { fecha: '2026-11-21', tipo: 'particular', movida: 300, cobrado: false },
    { fecha: '2026-08-01', tipo: 'seguro', movida: 9999, cobrado: true }
  ]);
  assert.equal(r.cantidad, 3);
  assert.equal(r.total, 1900);
  assert.deepEqual(r.porTipo, { seguro: { cantidad: 2, total: 1600 }, particular: { cantidad: 1, total: 300 } });
  assert.equal(r.masAntiguo, '2026-09-15');
  assert.deepEqual(resumirPendientes([]), { cantidad: 0, total: 0, porTipo: { seguro: { cantidad: 0, total: 0 }, particular: { cantidad: 0, total: 0 } }, masAntiguo: null });
});

const viaje = (id, fecha, mat, mov, extra = {}) => ({ id, fecha, tipo: 'seguro', matricula: mat, movida: mov, kmExtras: 0, otros: 0, cobrado: true, revisado: false, ...extra });

test('para revisar: sin cobro, repetidos, monto muy alto y seguros sin cobrar hace mucho', () => {
  const trabajos = [
    viaje(1, '2026-11-01', 'A1', 1000), viaje(2, '2026-11-02', 'A2', 1100), viaje(3, '2026-11-03', 'A3', 900),
    viaje(4, '2026-11-04', 'A4', 1000), viaje(5, '2026-11-05', 'A5', 1050),
    viaje(6, '2026-11-06', 'SINCOBRO', 0),
    viaje(7, '2026-11-07', 'REP', 800), viaje(8, '2026-11-07', 'rep', 800),
    viaje(9, '2026-11-08', 'CARO', 9000),
    viaje(10, '2026-09-01', 'VIEJO', 1000, { cobrado: false }),
    viaje(11, '2026-11-25', 'RECIENTE', 1000, { cobrado: false })
  ];
  const r = detectarRevision({ trabajos, gastos: [], hoy: '2026-12-01' });
  const por = (motivo) => r.filter((i) => i.motivo === motivo).map((i) => i.titulo.toUpperCase()).sort();
  assert.deepEqual(por('sin_cobro'), ['SINCOBRO']);
  assert.deepEqual(por('duplicado'), ['REP', 'REP']);
  assert.deepEqual(por('monto_alto'), ['CARO']);
  assert.deepEqual(por('cobro_atrasado'), ['VIEJO']);
  assert.match(r.find((i) => i.motivo === 'cobro_atrasado').texto, /Hace 91 días/);
  assert.ok(r.every((i) => i.clave && i.item === 'viaje'));
});

test('para revisar: lo marcado como revisado no vuelve a aparecer y con pocos datos no se compara', () => {
  const trabajos = [viaje(1, '2026-11-01', 'A', 0, { revisado: true }), viaje(2, '2026-11-02', 'B', 100), viaje(3, '2026-11-03', 'C', 5000)];
  const r = detectarRevision({ trabajos, gastos: [], hoy: '2026-12-01' });
  assert.deepEqual(r, []); // hay menos de 5 viajes: no se compara el monto; el sin cobro ya esta revisado
});

test('para revisar: gastos repetidos o muy altos', () => {
  const g = (id, fecha, categoria, monto, extra = {}) => ({ id, fecha, categoria, monto, revisado: false, ...extra });
  const gastos = [
    g(1, '2026-11-01', 'gasoil', 2000), g(2, '2026-11-08', 'gasoil', 2100), g(3, '2026-11-15', 'gasoil', 1900),
    g(4, '2026-11-20', 'gasoil', 2000), g(5, '2026-11-25', 'gasoil', 2050), g(6, '2026-11-26', 'gasoil', 15000),
    g(7, '2026-11-10', 'otros', 300), g(8, '2026-11-10', 'otros', 300), g(9, '2026-11-11', 'otros', 300, { revisado: true })
  ];
  const r = detectarRevision({ trabajos: [], gastos, hoy: '2026-12-01' });
  assert.deepEqual(r.filter((i) => i.motivo === 'monto_alto').map((i) => i.id), [6]);
  assert.deepEqual(r.filter((i) => i.motivo === 'duplicado').map((i) => i.id).sort(), [7, 8]);
  assert.ok(r.every((i) => i.item === 'gasto'));
});
