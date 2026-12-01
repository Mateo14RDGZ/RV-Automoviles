const test = require('node:test');
const assert = require('node:assert/strict');
const { prepararTrabajo } = require('../lib/auxilio');

const base = { tipo: 'seguro', fecha: '2026-11-10', matricula: 'jfc1684', marca: 'VW Gol', origen: 'Durazno', movida: 46, kmExtras: 6 };
const preparar = (extra = {}) => prepararTrabajo({ ...base, ...extra }, { exigirTipo: true });

test('el total suma movida, km extras y otros; vacio cuenta como cero', () => {
  assert.equal(preparar().datos.total, 52);
  assert.equal(preparar({ movida: '', kmExtras: '', otros: '' }).datos.total, 0);
  assert.equal(preparar({ movida: '19', kmExtras: '117,5', otros: 10 }).datos.total, 146.5);
  assert.equal(preparar({ movida: 0.1, kmExtras: 0.2 }).datos.total, 0.3);
});

test('normaliza matricula, destino vacio y peajes', () => {
  const { datos } = preparar({ destino: '  ', peajes: 'si' });
  assert.equal(datos.matricula, 'JFC1684');
  assert.equal(datos.destino, null);
  assert.equal(datos.peajes, true);
  assert.equal(preparar().datos.peajes, false);
});

test('rechaza datos invalidos', () => {
  for (const cambio of [
    { tipo: 'otro' }, { tipo: undefined }, { fecha: '2026-02-30' }, { fecha: '' }, { matricula: '' }, { marca: '' },
    { origen: '' }, { movida: -1 }, { kmExtras: 'abc' }, { observaciones: 'x'.repeat(501) }, { destino: 'x'.repeat(121) }
  ]) {
    assert.ok(preparar(cambio).error, JSON.stringify(cambio));
  }
});

test('al editar el tipo es opcional', () => {
  const { tipo, ...sinTipo } = base;
  const resultado = prepararTrabajo(sinTipo, { exigirTipo: false });
  assert.ok(resultado.datos);
  assert.equal('tipo' in resultado.datos, false);
});
