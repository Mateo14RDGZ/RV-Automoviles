const test = require('node:test');
const assert = require('node:assert/strict');
const { armarDatosAuto } = require('../lib/autos');

// Comportamiento anterior de la ruta, usado como referencia cuando llega el formulario completo.
const versionAnterior = (b) => ({
  marca: b.marca,
  modelo: b.modelo,
  anio: parseInt(b.anio),
  matricula: !b.matricula || b.matricula.trim() === '' ? '0km' : b.matricula.trim(),
  precio: parseFloat(b.precio),
  estado: b.estado,
  clienteId: b.clienteId ? parseInt(b.clienteId) : null,
  kilometraje: b.kilometraje ? parseInt(b.kilometraje) : null,
  color: b.color || null,
  departamento: b.departamento || null,
  tipoDocumento: b.tipoDocumento || null,
  valorPatente: b.valorPatente ? parseFloat(b.valorPatente) : null,
  escribana: b.escribana || null
});

test('con el formulario completo da lo mismo que antes', () => {
  const casos = [
    { marca: 'Fiat', modelo: 'Uno', anio: '2010', matricula: ' QAE7292 ', precio: '2500', estado: 'disponible', clienteId: '', kilometraje: '120000', color: 'Gris', departamento: 'Montevideo', tipoDocumento: 'Libreta', valorPatente: '', escribana: '' },
    { marca: 'VW', modelo: 'Gol', anio: 2015, matricula: '', precio: 7000.5, estado: 'financiado', clienteId: 4, kilometraje: 0, color: '', departamento: '', tipoDocumento: '', valorPatente: 120.5, escribana: 'Perez' },
    { marca: 'Ford', modelo: 'Ka', anio: '2020', matricula: '0km', precio: '9000', estado: 'vendido', clienteId: '7', kilometraje: '', color: null, departamento: null, tipoDocumento: null, valorPatente: null, escribana: null }
  ];
  casos.forEach((c) => assert.deepEqual(armarDatosAuto(c), versionAnterior(c)));
});

test('una actualizacion parcial solo incluye lo que se envio', () => {
  assert.deepEqual(armarDatosAuto({ clienteId: '5' }), { clienteId: 5 });
  assert.deepEqual(armarDatosAuto({ estado: 'reservado' }), { estado: 'reservado' });
  assert.deepEqual(armarDatosAuto({ precio: '1500' }), { precio: 1500 });
});

test('no inventa la matricula ni borra campos cuando no vienen', () => {
  const data = armarDatosAuto({ clienteId: 3 });
  ['matricula', 'kilometraje', 'color', 'departamento', 'tipoDocumento', 'valorPatente', 'escribana', 'marca', 'modelo', 'anio', 'precio', 'estado']
    .forEach((campo) => assert.equal(campo in data, false, `no debe incluir ${campo}`));
});

test('enviar vacio o null si limpia el campo, y matricula vacia pasa a 0km', () => {
  assert.deepEqual(armarDatosAuto({ clienteId: '' }), { clienteId: null });
  assert.deepEqual(armarDatosAuto({ clienteId: null }), { clienteId: null });
  assert.deepEqual(armarDatosAuto({ color: '' }), { color: null });
  assert.deepEqual(armarDatosAuto({ matricula: '   ' }), { matricula: '0km' });
});

test('un cuerpo vacio o ausente no cambia nada', () => {
  assert.deepEqual(armarDatosAuto({}), {});
  assert.deepEqual(armarDatosAuto(), {});
});
