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
