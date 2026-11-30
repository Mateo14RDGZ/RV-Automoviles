const test = require('node:test');
const assert = require('node:assert/strict');
const { opcionesConsulta, decodificarArchivo, CAMPOS_SIN_ARCHIVO } = require('../lib/comprobantes');

const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const pdf = Buffer.from('%PDF-1.4\nprueba').toString('base64');
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46]).toString('base64');

test('por defecto la consulta incluye todo, y con sinArchivo omite archivoUrl', () => {
  const completa = opcionesConsulta(false);
  assert.ok(completa.include && !completa.select);
  const liviana = opcionesConsulta(true);
  assert.ok(liviana.select && !liviana.include);
  assert.equal('archivoUrl' in liviana.select, false);
  assert.equal(liviana.select.pago.include.auto.include.cliente, true);
  Object.keys(CAMPOS_SIN_ARCHIVO).forEach((campo) => assert.equal(liviana.select[campo], true));
});

test('decodifica una imagen PNG, un JPG y un PDF', () => {
  const a = decodificarArchivo(`data:image/png;base64,${PNG_B64}`);
  assert.equal(a.tipo, 'image/png');
  assert.equal(a.extension, 'png');
  assert.equal(a.mostrableEnPantalla, true);
  assert.deepEqual(a.buffer, Buffer.from(PNG_B64, 'base64'));
  assert.equal(decodificarArchivo(`data:image/jpeg;base64,${jpg}`).tipo, 'image/jpeg');
  assert.equal(decodificarArchivo(`data:application/pdf;base64,${pdf}`).tipo, 'application/pdf');
});

test('reconoce el tipo real aunque el declarado sea otro o falte', () => {
  assert.equal(decodificarArchivo(`data:application/octet-stream;base64,${pdf}`).tipo, 'application/pdf');
  assert.equal(decodificarArchivo(`data:;base64,${PNG_B64}`).tipo, 'image/png');
  assert.equal(decodificarArchivo(`data:application/x-pdf;base64,${Buffer.from('sin cabecera').toString('base64')}`).tipo, 'application/pdf');
  assert.equal(decodificarArchivo(`data:image/jpg;base64,${Buffer.from('xx').toString('base64')}`).tipo, 'image/jpeg');
});

test('un archivo desconocido se entrega como descarga, no para mostrar', () => {
  const x = decodificarArchivo(`data:application/zip;base64,${Buffer.from('PK algo').toString('base64')}`);
  assert.equal(x.tipo, 'application/octet-stream');
  assert.equal(x.mostrableEnPantalla, false);
  assert.equal(x.extension, 'bin');
});

test('datos invalidos devuelven null', () => {
  assert.equal(decodificarArchivo(null), null);
  assert.equal(decodificarArchivo(undefined), null);
  assert.equal(decodificarArchivo('no es un data url'), null);
  assert.equal(decodificarArchivo('data:image/png;base64'), null);
  assert.equal(decodificarArchivo('data:image/png,hola'), null);
  assert.equal(decodificarArchivo('data:image/png;base64,'), null);
});
