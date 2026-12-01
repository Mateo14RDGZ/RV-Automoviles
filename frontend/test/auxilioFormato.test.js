import test from 'node:test';
import assert from 'node:assert/strict';
import { restarMeses, rangoDelMes, rangoEntreMeses, mesesActivos, importe, aNumero, porcentaje, textoCategoria, fechaCorta } from '../src/utils/auxilioFormato.js';

test('restar meses cruza el cambio de año', () => {
  assert.equal(restarMeses('2026-12', 2), '2026-10');
  assert.equal(restarMeses('2026-02', 2), '2025-12');
  assert.equal(restarMeses('2026-01', 1), '2025-12');
});

test('rangos de fechas por mes', () => {
  assert.deepEqual(rangoDelMes('2026-02'), { desde: '2026-02-01', hasta: '2026-02-28' });
  assert.deepEqual(rangoDelMes('2028-02'), { desde: '2028-02-01', hasta: '2028-02-29' });
  assert.deepEqual(rangoDelMes('2026-12'), { desde: '2026-12-01', hasta: '2026-12-31' });
  assert.deepEqual(rangoEntreMeses('2026-10', '2026-12'), { desde: '2026-10-01', hasta: '2026-12-31' });
});

test('meses activos: del más nuevo al más viejo', () => {
  assert.deepEqual(mesesActivos({ mesActual: '2026-12', primerMesActivo: '2026-10' }), ['2026-12', '2026-11', '2026-10']);
  assert.deepEqual(mesesActivos({ mesActual: '2027-01', primerMesActivo: '2026-11' }), ['2027-01', '2026-12', '2026-11']);
});

test('importes, números y fechas', () => {
  assert.equal(importe(null), '-');
  assert.equal(importe(''), '-');
  assert.match(importe(5012), /^\$ 5\.012,00$/);
  assert.equal(aNumero('117,5'), 117.5);
  assert.equal(aNumero('abc'), 0);
  assert.equal(porcentaje(50, 200), '25 %');
  assert.equal(porcentaje(5, 0), '0 %');
  assert.equal(textoCategoria('gasoil'), 'Gasoil');
  assert.equal(textoCategoria('neumaticos'), 'Neumáticos');
  assert.equal(fechaCorta('2026-12-01T00:00:00.000Z'), '01/12/2026');
});
