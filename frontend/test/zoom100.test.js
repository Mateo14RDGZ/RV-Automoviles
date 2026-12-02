import test from 'node:test';
import assert from 'node:assert/strict';
import { medirZoomNavegador, aplicarZoom100, quitarZoom100 } from '../src/utils/zoom100.js';

const ventana = (exterior, interior) => ({ outerWidth: exterior, innerWidth: interior });
const documento = () => ({ documentElement: { style: { zoom: '' } } });

test('mide el zoom del navegador con los pasos habituales', () => {
  assert.equal(medirZoomNavegador(ventana(1920, 1920)), 1);
  assert.equal(medirZoomNavegador(ventana(1920, 1536)), 1.25);
  assert.equal(medirZoomNavegador(ventana(1920, 1920 / 0.8)), 0.8);
  assert.equal(medirZoomNavegador(ventana(1920, 3840)), 0.5);
  assert.equal(medirZoomNavegador(ventana(1920, 768)), 2.5);
});

test('tolera el borde de la ventana (unos pixeles de diferencia)', () => {
  assert.equal(medirZoomNavegador(ventana(1936, 1920)), 1);
  assert.equal(medirZoomNavegador(ventana(1936, 1536 - 8)), 1.25);
});

test('si no se puede medir con seguridad, no inventa un zoom', () => {
  assert.equal(medirZoomNavegador(ventana(1920, 1400)), null); // por ejemplo, con las herramientas de desarrollo abiertas
  assert.equal(medirZoomNavegador(ventana(0, 0)), null);
  assert.equal(medirZoomNavegador({}), null);
});

test('compensa con el zoom inverso y lo puede quitar', () => {
  const doc = documento();
  let r = aplicarZoom100(ventana(1920, 1536), doc);
  assert.deepEqual(r, { estado: 'compensado', zoom: 1.25 });
  assert.equal(doc.documentElement.style.zoom, '0.8');
  r = aplicarZoom100(ventana(1920, 3840), doc);
  assert.equal(doc.documentElement.style.zoom, '2');
  quitarZoom100(doc);
  assert.equal(doc.documentElement.style.zoom, '');
});

test('al 100% no cambia nada y limpia cualquier compensacion anterior', () => {
  const doc = documento();
  doc.documentElement.style.zoom = '0.8';
  assert.deepEqual(aplicarZoom100(ventana(1920, 1920), doc), { estado: 'ya-estaba', zoom: 1 });
  assert.equal(doc.documentElement.style.zoom, '');
});

test('si no se puede medir deja la pagina como esta', () => {
  const doc = documento();
  assert.deepEqual(aplicarZoom100(ventana(1920, 1400), doc), { estado: 'no-se-pudo', zoom: null });
  assert.equal(doc.documentElement.style.zoom, '');
});
