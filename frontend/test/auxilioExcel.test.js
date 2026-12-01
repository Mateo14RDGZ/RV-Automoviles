import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { armarLibroAuxilio, nombrePeriodo } from '../src/utils/auxilioExcel.js';

const trabajo = (id, fecha, extra = {}) => ({
  id, fecha, matricula: 'JFC1684', marca: 'VW Gol', origen: 'Durazno', destino: 'Durazno',
  movida: 46, kmExtras: 6, peajes: false, otros: null, observaciones: '', cargadoPorNombre: 'Bruno', ...extra
});

const hojaDe = (trabajos, config = {}) =>
  armarLibroAuxilio(ExcelJS, { tipo: 'seguro', trabajos, config, periodo: 'noviembre 2026' }).worksheets[0];

test('el periodo se escribe en espanol', () => {
  assert.equal(nombrePeriodo('2026-11'), 'noviembre 2026');
  assert.equal(nombrePeriodo('2026-01'), 'enero 2026');
});

test('encabezado, columnas de la planilla y datos de la planilla', () => {
  const hoja = hojaDe([trabajo(1, '2026-11-03')], { nombre: 'Bruno González', localidad: 'Trinidad', valorMovida: 1200, valorKmExtra: 35.5 });
  assert.equal(hoja.name, 'Seguros');
  assert.equal(hoja.getCell('B4').value, 'Bruno González');
  assert.equal(hoja.getCell('B5').value, 'Trinidad');
  assert.equal(hoja.getCell('H4').value, 1200);
  assert.equal(hoja.getCell('H5').value, 35.5);
  const titulos = hoja.getRow(7).values.slice(1);
  assert.deepEqual(titulos.slice(0, 10), ['MATRÍCULA', 'MARCA', 'ORIGEN', 'DESTINO', 'MOVIDA', 'KM EXTRAS', 'PEAJES', 'OTROS', 'TOTAL', 'OBSERVACIONES']);
});

test('los trabajos salen en orden cronologico, con total por formula y fila de totales', () => {
  const hoja = hojaDe([
    trabajo(3, '2026-11-12', { matricula: 'C' }),
    trabajo(1, '2026-11-03', { matricula: 'A', peajes: true, otros: 12.5 }),
    trabajo(2, '2026-11-03', { matricula: 'B', movida: null, kmExtras: null })
  ]);
  assert.deepEqual([8, 9, 10].map((f) => hoja.getCell(`A${f}`).value), ['A', 'B', 'C']);
  assert.equal(hoja.getCell('G8').value, 'Sí');
  assert.equal(hoja.getCell('G9').value, 'No');
  assert.equal(hoja.getCell('I8').value.formula, 'SUM(E8,F8,H8)');
  assert.equal(hoja.getCell('I8').value.result, 64.5);
  // ExcelJS no guarda el resultado en cache cuando es 0; Excel lo calcula al abrir el archivo
  assert.ok([0, undefined].includes(hoja.getCell('I9').value.result));
  assert.equal(hoja.getCell('I9').value.formula, 'SUM(E9,F9,H9)');
  assert.equal(hoja.getCell('A11').value, 'TOTALES (3 trabajos)');
  assert.equal(hoja.getCell('I11').value.formula, 'SUM(I8:I10)');
  assert.equal(hoja.getCell('I11').value.result, 64.5 + 0 + 52);
  assert.equal(hoja.getCell('K8').value, '03/11/2026');
});

test('sin trabajos arma igual la hoja con totales en cero', () => {
  const hoja = hojaDe([]);
  assert.equal(hoja.getCell('A8').value, 'TOTALES (0 trabajos)');
  assert.equal(hoja.getCell('I8').value, 0);
});

test('se puede escribir el archivo xlsx', async () => {
  const libro = armarLibroAuxilio(ExcelJS, { tipo: 'particular', trabajos: [trabajo(1, '2026-11-03')], config: {}, periodo: 'noviembre 2026' });
  const buffer = await libro.xlsx.writeBuffer();
  assert.ok(buffer.byteLength > 2000);
  const leido = new ExcelJS.Workbook();
  await leido.xlsx.load(buffer);
  assert.equal(leido.worksheets[0].name, 'Particulares');
});

// ---- Excel completo (resumen + seguros + particulares + gastos) ----
import { armarLibroCompleto } from '../src/utils/auxilioExcel.js';

const resumenDe = (extra = {}) => ({
  periodo: { desde: '2026-11-01', hasta: '2026-12-31' },
  ingresos: { cantidad: 3, total: 2550, movida: 2300, kmExtras: 200, otros: 50, conPeajes: 1 },
  porTipo: { seguro: { cantidad: 2, total: 2000 }, particular: { cantidad: 1, total: 550 } },
  gastos: {
    total: 2000, cantidad: 3,
    porCategoria: [{ categoria: 'gasoil', total: 1600, cantidad: 2, litros: 40 }, { categoria: 'mantenimiento', total: 400, cantidad: 1, litros: 0 }],
    gasoil: { total: 1600, litros: 40, precioPorLitro: 40 }
  },
  balance: 550,
  porMes: [{ mes: '2026-11', ingresos: 1750, gastos: 1000, balance: 750 }, { mes: '2026-12', ingresos: 800, gastos: 1000, balance: -200 }],
  porChofer: [{ nombre: 'Bruno', cantidad: 2, total: 2000 }, { nombre: 'Marcos', cantidad: 1, total: 550 }],
  ...extra
});

const valoresDe = (hoja) => {
  const lista = [];
  hoja.eachRow((fila) => fila.eachCell((c) => lista.push(typeof c.value === 'object' && c.value && 'result' in c.value ? c.value.result : c.value)));
  return lista;
};

test('el Excel completo trae resumen, seguros, particulares y gastos, en ese orden', () => {
  const libro = armarLibroCompleto(ExcelJS, {
    trabajos: [trabajo(1, '2026-11-03'), trabajo(2, '2026-11-05', { tipo: 'particular', matricula: 'PART1' }), trabajo(3, '2026-12-01', { matricula: 'SEG2' })].map((t) => ({ tipo: 'seguro', ...t })),
    gastos: [{ id: 1, fecha: '2026-11-04', categoria: 'gasoil', descripcion: 'YPF', monto: 900, litros: 20, cargadoPorNombre: 'Bruno' },
             { id: 2, fecha: '2026-11-09', categoria: 'mantenimiento', descripcion: '', monto: 400, litros: null, cargadoPorNombre: 'Marcos' }],
    resumen: resumenDe(),
    config: { seguro: { nombre: 'Bruno', localidad: 'Trinidad' }, particular: {} },
    periodo: 'noviembre 2026 a diciembre 2026'
  });
  assert.deepEqual(libro.worksheets.map((h) => h.name), ['Resumen', 'Seguros', 'Particulares', 'Gastos']);
});

test('cada tipo de viaje va en su hoja y los gastos suman sus totales', () => {
  const libro = armarLibroCompleto(ExcelJS, {
    trabajos: [trabajo(1, '2026-11-03', { tipo: 'seguro' }), trabajo(2, '2026-11-05', { tipo: 'particular', matricula: 'PART1' }), trabajo(3, '2026-12-01', { tipo: 'seguro', matricula: 'SEG2' })],
    gastos: [{ id: 1, fecha: '2026-11-04', categoria: 'gasoil', descripcion: 'YPF', monto: 900, litros: 20, cargadoPorNombre: 'Bruno' },
             { id: 2, fecha: '2026-11-09', categoria: 'mantenimiento', descripcion: '', monto: 400, litros: null, cargadoPorNombre: 'Marcos' }],
    resumen: resumenDe(), periodo: 'x'
  });
  const seguros = libro.getWorksheet('Seguros');
  const particulares = libro.getWorksheet('Particulares');
  assert.equal(seguros.getCell('A8').value, 'JFC1684');
  assert.equal(seguros.getCell('A9').value, 'SEG2');
  assert.equal(seguros.getCell('A10').value, 'TOTALES (2 trabajos)');
  assert.equal(particulares.getCell('A8').value, 'PART1');
  assert.equal(particulares.getCell('A9').value, 'TOTALES (1 trabajo)');
  const gastos = libro.getWorksheet('Gastos');
  assert.equal(gastos.getCell('B5').value, 'Gasoil');
  assert.equal(gastos.getCell('B6').value, 'Mantenimiento y reparaciones');
  assert.equal(gastos.getCell('A7').value, 'TOTALES (2 gastos)');
  assert.equal(gastos.getCell('E7').value.formula, 'SUM(E5:E6)');
  assert.equal(gastos.getCell('E7').value.result, 1300);
  assert.equal(gastos.getCell('D7').value.result, 20);
});

test('el resumen reproduce los numeros del reporte', () => {
  const libro = armarLibroCompleto(ExcelJS, { trabajos: [], gastos: [], resumen: resumenDe(), periodo: 'x' });
  const v = valoresDe(libro.getWorksheet('Resumen'));
  for (const esperado of ['Ganado en viajes', 2550, 'Gastado', 2000, 550, 'Seguros', 'Particulares', 2300, 200, 50, 40, 'Mantenimiento y reparaciones', 'noviembre 2026', 'diciembre 2026', 'Bruno', 'Marcos']) {
    assert.ok(v.includes(esperado), `falta ${esperado}`);
  }
  const hoja = libro.getWorksheet('Resumen');
  assert.equal(hoja.getCell('B7').value.formula, 'B5-B6');
});

test('el Excel completo sin datos no falla y deja todo en cero', async () => {
  const vacio = {
    periodo: { desde: '2026-12-01', hasta: '2026-12-31' },
    ingresos: { cantidad: 0, total: 0, movida: 0, kmExtras: 0, otros: 0, conPeajes: 0 },
    porTipo: { seguro: { cantidad: 0, total: 0 }, particular: { cantidad: 0, total: 0 } },
    gastos: { total: 0, cantidad: 0, porCategoria: [], gasoil: { total: 0, litros: 0, precioPorLitro: null } },
    balance: 0, porMes: [], porChofer: []
  };
  const libro = armarLibroCompleto(ExcelJS, { trabajos: [], gastos: [], resumen: vacio, periodo: 'diciembre 2026' });
  assert.equal(libro.worksheets.length, 4);
  assert.ok(valoresDe(libro.getWorksheet('Resumen')).includes('Sin gastos en el período'));
  assert.equal(libro.getWorksheet('Gastos').getCell('A5').value, 'TOTALES (0 gastos)');
  const buffer = await libro.xlsx.writeBuffer();
  assert.ok(buffer.byteLength > 3000);
});

test('el Excel por tipo incluye la columna COBRO (Cobrado o Pendiente)', () => {
  const hoja = hojaDe([trabajo(1, '2026-11-03', { cobrado: true }), trabajo(2, '2026-11-04', { cobrado: false, matricula: 'B' })]);
  assert.equal(hoja.getCell('M7').value, 'COBRO');
  assert.equal(hoja.getCell('M8').value, 'Cobrado');
  assert.equal(hoja.getCell('M9').value, 'Pendiente');
});

test('el resumen del Excel completo muestra lo cobrado y lo pendiente', () => {
  const resumen = resumenDe({ cobro: { cobrado: { cantidad: 2, total: 1800 }, pendiente: { cantidad: 1, total: 750 } } });
  const libro = armarLibroCompleto(ExcelJS, { trabajos: [], gastos: [], resumen, periodo: 'x' });
  const v = valoresDe(libro.getWorksheet('Resumen'));
  for (const esperado of ['Ya cobrado', 1800, 'Pendiente de cobro', 750]) assert.ok(v.includes(esperado), `falta ${esperado}`);
});
