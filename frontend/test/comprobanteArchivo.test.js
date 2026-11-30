import test from 'node:test';
import assert from 'node:assert/strict';
import { prepararComprobante, LIMITE_BYTES } from '../src/utils/comprobanteArchivo.js';

const MB = 1024 * 1024;
const archivo = (name, type, size) => ({ name, type, size });

test('un PDF de hasta 3 MB se acepta tal cual', async () => {
  const pdf = archivo('recibo.pdf', 'application/pdf', 2.9 * MB);
  const resultado = await prepararComprobante(pdf);
  assert.equal(resultado.archivo, pdf);
  assert.equal(resultado.error, undefined);
});

test('un PDF de mas de 3 MB se rechaza con un mensaje claro', async () => {
  const resultado = await prepararComprobante(archivo('recibo.pdf', 'application/pdf', LIMITE_BYTES + 1));
  assert.match(resultado.error, /PDF no debe exceder 3 MB/);
  assert.equal(resultado.archivo, undefined);
});

test('una imagen liviana no se toca', async () => {
  const imagen = archivo('captura.png', 'image/png', 200 * 1024);
  assert.equal((await prepararComprobante(imagen)).archivo, imagen);
});

test('si no se puede reducir una imagen pesada, se usa la original solo si entra en el limite', async () => {
  // En este entorno no hay navegador: reducir falla y se aplica la regla de respaldo.
  const entra = archivo('foto.jpg', 'image/jpeg', 2.5 * MB);
  assert.equal((await prepararComprobante(entra)).archivo, entra);
  const noEntra = await prepararComprobante(archivo('foto.jpg', 'image/jpeg', 4.5 * MB));
  assert.match(noEntra.error, /imagen es demasiado pesada/);
});

test('el tipo se reconoce por la extension cuando el navegador no lo informa', async () => {
  const pdfSinTipo = archivo('recibo.pdf', '', 3.5 * MB);
  assert.match((await prepararComprobante(pdfSinTipo)).error, /PDF no debe exceder/);
});
