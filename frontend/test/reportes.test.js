import test from 'node:test';
import assert from 'node:assert/strict';
import { crearPdfClientes, crearPdfPagos, crearPdfGeneral, getPagoEstado, getPagoMonto } from '../src/utils/reportPdfs.js';

const dias = (n) => new Date(Date.now() + n * 86400000).toISOString();

const cliente = (id, nombre, extra = {}) => ({ id, nombre, cedula: String(40000000 + id), telefono: '099111222', email: '', direccion: '', autos: [], ...extra });
const auto = (id, c, extra = {}) => ({ id, marca: 'Fiat', modelo: 'Uno', anio: 2020, matricula: `AAA${1000 + id}`, estado: 'financiado', clienteId: c?.id ?? null, cliente: c, ...extra });
const pago = (id, a, n, estado, venc, extra = {}) => ({ id, autoId: a?.id ?? null, auto: a, numeroCuota: n, monto: 300, montoPagado: estado === 'pagado' ? 300 : null, estado, fechaVencimiento: dias(venc), fechaPago: estado === 'pagado' ? dias(venc) : null, ...extra });

const c1 = cliente(1, 'Ana Martinez', { autos: [{ id: 1, estado: 'financiado' }] });
const c2 = cliente(2, 'Luis Perez');
const a1 = auto(1, c1);
const pagosEjemplo = [
  pago(1, a1, 1, 'pagado', -60),
  pago(2, a1, 2, 'pendiente', -10),
  pago(3, a1, 3, 'pendiente', 20),
  pago(4, null, 1, 'pendiente', -3)
];

const esPdfValido = ({ doc, fileName }) => {
  const bytes = Buffer.from(doc.output('arraybuffer'));
  assert.equal(bytes.slice(0, 4).toString('latin1'), '%PDF');
  assert.match(fileName, /^RV_.+\.pdf$/);
  assert.ok(doc.getNumberOfPages() >= 1);
};

test('estado de una cuota: pagada, pendiente o vencida', () => {
  assert.equal(getPagoEstado(pago(1, a1, 1, 'pagado', -30)), 'Pagado');
  assert.equal(getPagoEstado(pago(2, a1, 2, 'pendiente', -1)), 'Vencido');
  assert.equal(getPagoEstado(pago(3, a1, 3, 'pendiente', 5)), 'Pendiente');
});

test('monto de una cuota: lo pagado si esta pagada, si no el de la cuota', () => {
  assert.equal(getPagoMonto({ estado: 'pagado', monto: 300, montoPagado: 250 }), 250);
  assert.equal(getPagoMonto({ estado: 'pagado', monto: 300, montoPagado: null }), 300);
  assert.equal(getPagoMonto({ estado: 'pendiente', monto: 300, montoPagado: 100 }), 300);
  assert.equal(getPagoMonto({ estado: 'pendiente', monto: null }), 0);
});

test('el PDF de clientes se genera', async () => {
  esPdfValido(await crearPdfClientes({ clientes: [c1, c2], pagos: pagosEjemplo }));
});

test('el PDF de clientes se genera sin datos de pagos y con muchos clientes', async () => {
  const muchos = Array.from({ length: 120 }, (_, i) => cliente(i + 1, `Cliente numero ${i + 1} con apellido largo`, { email: 'correo.largo.de.prueba@dominio.com.uy', direccion: 'Avenida Rivera 1234 esquina Artigas' }));
  const resultado = await crearPdfClientes({ clientes: muchos });
  esPdfValido(resultado);
  assert.ok(resultado.doc.getNumberOfPages() > 1);
});

test('el PDF de historial de pagos se genera, incluso con una cuota sin cliente', async () => {
  esPdfValido(await crearPdfPagos({ pagos: pagosEjemplo, desde: '2026-01-01', hasta: '2026-12-31' }));
});

test('el PDF de resumen general se genera con datos y sin datos', async () => {
  esPdfValido(await crearPdfGeneral({ autos: [a1, auto(2, null, { estado: 'disponible' })], clientes: [c1, c2], pagos: pagosEjemplo }));
  const vacio = await crearPdfGeneral({ autos: [], clientes: [], pagos: [] });
  esPdfValido(vacio);
  assert.equal(vacio.doc.getNumberOfPages(), 1);
});
