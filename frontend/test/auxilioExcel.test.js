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

test('encabezado y columnas identicos a la planilla modelo', () => {
  const hoja = hojaDe([trabajo(1, '2026-11-03')], { nombre: 'Bruno González', localidad: 'Trinidad', valorMovida: 1200, valorKmExtra: 35.5 });
  assert.equal(hoja.name, 'Planilla');
  assert.equal(hoja.getCell('B2').value, 'Nombre');
  assert.equal(hoja.getCell('B3').value, 'Localidad');
  assert.equal(hoja.getCell('B2').font.color.argb, 'FFA94442');
  assert.equal(hoja.getCell('B3').font.color.argb, 'FFA94442');
  assert.equal(hoja.getCell('B2').font.name, 'Arial');
  assert.equal(hoja.getCell('B2').font.size, 10);
  assert.notEqual(hoja.getCell('B3').font.bold, true);
  assert.equal(hoja.getCell('C2').value, 'Bruno González');
  assert.equal(hoja.getCell('C3').value, 'Trinidad');
  assert.equal(hoja.getCell('C2').border.bottom.color.argb, 'FFA6A6A6');
  assert.equal(hoja.getCell('D3').border.bottom.color.argb, 'FFA6A6A6');
  assert.equal(hoja.getCell('F2').value, 'MOVIDA');
  assert.equal(hoja.getCell('F3').value, 'KM EXTRA');
  assert.equal(hoja.getCell('G2').value, 1200);
  assert.equal(hoja.getCell('G3').value, 35.5);
  const titulos = hoja.getRow(5).values.slice(1);
  assert.deepEqual(titulos, ['FECHA', 'MATRICULA', 'MARCA', 'ORIGEN', 'DESTINO', 'MOVIDA', 'KM EXTRAS', 'PEAJES', 'OTROS', 'TOTAL', 'OBSERVACIONES']);
  const encabezado = hoja.getCell('A5');
  assert.equal(encabezado.fill.fgColor.argb, 'FF365F91');
  assert.equal(encabezado.font.color.argb, 'FFFFFFFF');
  assert.equal(encabezado.font.bold, true);
  assert.equal(encabezado.font.name, 'Arial');
  assert.equal(encabezado.font.size, 9);
  assert.equal(encabezado.alignment.vertical, 'middle');
  assert.equal(encabezado.alignment.horizontal, 'center');
  // sin titulo ni filas de mas arriba, con cuadricula visible y sin congelar
  assert.equal(hoja.getCell('A1').value, null);
  assert.equal(hoja.getCell('A4').value, null);
  assert.notEqual(hoja.views[0]?.showGridLines, false);
  // panel congelado en la fila 5, alturas y anchos del original
  assert.equal(hoja.views[0].state, 'frozen');
  assert.equal(hoja.views[0].ySplit, 5);
  assert.equal(hoja.getRow(5).height, 21.95);
  assert.equal(hoja.getRow(6).height, 15.95);
  assert.equal(hoja.getRow(2).height, 15.95);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((c) => hoja.getColumn(c).width), [11, 11.42578125, 18.140625, 15.42578125, 15.42578125, 10, 10, 7, 7, 9, 15.42578125]);
  assert.equal(hoja.pageSetup.printArea, 'A1:K27');
  assert.equal(hoja.getCell('B6').font.name, 'Calibri');
});

test('sin valores cargados los rotulos quedan como en la planilla en blanco', () => {
  const hoja = hojaDe([]);
  assert.equal(hoja.getCell('G2').value, '$');
  assert.equal(hoja.getCell('G3').value, '$');
  assert.equal(hoja.getCell('C2').value, null);
});

test('los trabajos salen en orden cronologico desde la fila 6, con total por formula', () => {
  const hoja = hojaDe([
    trabajo(3, '2026-11-12', { matricula: 'C' }),
    trabajo(1, '2026-11-03', { matricula: 'A', peajes: true, otros: 12.5 }),
    trabajo(2, '2026-11-03', { matricula: 'B', movida: null, kmExtras: null })
  ]);
  assert.deepEqual([6, 7, 8].map((f) => hoja.getCell(`B${f}`).value), ['A', 'B', 'C']);
  assert.equal(hoja.getCell('A6').value, '03/11/2026');
  assert.equal(hoja.getCell('H6').value, 'SI');
  assert.equal(hoja.getCell('H7').value, 'NO');
  assert.equal(hoja.getCell('J6').value.formula, 'SUM(F6,G6,I6)');
  assert.equal(hoja.getCell('J6').value.result, 64.5);
  assert.ok([0, undefined].includes(hoja.getCell('J7').value.result));
  assert.equal(hoja.getCell('J7').value.formula, 'SUM(F7,G7,I7)');
  assert.equal(hoja.getCell('K6').value, '');
  // no hay fila de totales ni columnas de mas: solo A a K
  assert.equal(hoja.getCell('A9').value, null);
  assert.equal(hoja.getCell('L5').value, null);
});

test('las filas vacias quedan con bordes negros, como la planilla en blanco', () => {
  const hoja = hojaDe([trabajo(1, '2026-11-03')]);
  for (const ref of ['A6', 'K6', 'A7', 'F20', 'K27']) {
    assert.equal(hoja.getCell(ref).border.top.style, 'thin', ref);
    assert.equal(hoja.getCell(ref).border.left.color.argb, 'FF000000', ref);
  }
  assert.equal(hoja.getCell('A28').border?.top, undefined);
});

test('con mas viajes que filas en blanco la tabla se extiende', () => {
  const muchos = Array.from({ length: 50 }, (_, i) => trabajo(i + 1, '2026-11-03', { matricula: `M${i}` }));
  const hoja = hojaDe(muchos);
  assert.equal(hoja.getCell('B55').value, 'M49');
  assert.equal(hoja.getCell('B55').border.bottom.style, 'thin');
});

test('se puede escribir el archivo xlsx', async () => {
  const libro = armarLibroAuxilio(ExcelJS, { tipo: 'particular', trabajos: [trabajo(1, '2026-11-03')], config: {}, periodo: 'noviembre 2026' });
  const buffer = await libro.xlsx.writeBuffer();
  assert.ok(buffer.byteLength > 2000);
  const leido = new ExcelJS.Workbook();
  await leido.xlsx.load(buffer);
  assert.equal(leido.worksheets[0].name, 'Planilla');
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
  assert.equal(seguros.getCell('B6').value, 'JFC1684');
  assert.equal(seguros.getCell('B7').value, 'SEG2');
  assert.equal(seguros.getCell('B8').value, null);
  assert.equal(particulares.getCell('B6').value, 'PART1');
  assert.equal(particulares.getCell('B7').value, null);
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

test('la planilla por tipo no agrega columnas fuera del modelo (el cobro va en el Resumen)', () => {
  const hoja = hojaDe([trabajo(1, '2026-11-03', { cobrado: true }), trabajo(2, '2026-11-04', { cobrado: false, matricula: 'B' })]);
  for (const ref of ['L5', 'M5', 'L6', 'M6', 'M7']) assert.equal(hoja.getCell(ref).value, null, ref);
});

test('el resumen del Excel completo muestra lo cobrado y lo pendiente', () => {
  const resumen = resumenDe({ cobro: { cobrado: { cantidad: 2, total: 1800 }, pendiente: { cantidad: 1, total: 750 } } });
  const libro = armarLibroCompleto(ExcelJS, { trabajos: [], gastos: [], resumen, periodo: 'x' });
  const v = valoresDe(libro.getWorksheet('Resumen'));
  for (const esperado of ['Ya cobrado', 1800, 'Pendiente de cobro', 750]) assert.ok(v.includes(esperado), `falta ${esperado}`);
});
