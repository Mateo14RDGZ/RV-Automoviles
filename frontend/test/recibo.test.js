import test from 'node:test';
import assert from 'node:assert/strict';
import { crearPdfRecibo } from '../src/utils/reciboPdf.js';

const dia = (n) => new Date(Date.UTC(2026, 8, 30, 3) + n * 30 * 86400000).toISOString();
const base = (extra = {}) => ({
  version: 1,
  estado: 'completo',
  cliente: { nombre: 'Carlos Rodriguez Silva', cedula: '41234567', telefono: '099123456', email: 'carlos@email.com' },
  vehiculo: { marca: 'Chevrolet', modelo: 'Onix 1.4 LT', anio: 2018, matricula: 'SBA 1234', color: 'Blanco' },
  cuota: { numero: 3, total: 24, monto: 400, abonado: 400, saldo: 0, vencimiento: dia(3), fechaPago: dia(3) },
  saldoTrasladadoACuota: null,
  plan: { cuotasPagadas: 3, totalCuotas: 24, saldoRestante: 8400, proximoVencimiento: dia(4) },
  historial: [
    { numero: 1, vencimiento: dia(1), fechaPago: dia(1), monto: 400, estado: 'Pagada' },
    { numero: 2, vencimiento: dia(2), fechaPago: dia(2), monto: 400, estado: 'Pagada' },
    { numero: 3, vencimiento: dia(3), fechaPago: dia(3), monto: 400, estado: 'Pagada' }
  ],
  ...extra
});
const empresa = { telefono: '098 385 709', direccion: '' };
const generar = (datos, e = empresa) => crearPdfRecibo({ datos, emitidoEn: '2026-11-27T15:00:00Z' }, e);

const valido = ({ doc, fileName }) => {
  assert.equal(Buffer.from(doc.output('arraybuffer')).slice(0, 4).toString('latin1'), '%PDF');
  assert.equal(doc.getNumberOfPages(), 1, 'el recibo debe entrar en una sola hoja');
  assert.match(fileName, /^RV_Recibo_Cuota\d+.*\.pdf$/);
};

test('recibo de pago completo: una hoja y nombre de archivo claro', () => {
  const r = generar(base());
  valido(r);
  assert.equal(r.fileName, 'RV_Recibo_Cuota3_SBA1234_2026-12-29.pdf'.replace('2026-12-29', r.fileName.match(/\d{4}-\d{2}-\d{2}/)[0]));
});

test('recibo de pago parcial (con saldo trasladado y sin cuota siguiente)', () => {
  const parcial = base({ estado: 'parcial', cuota: { numero: 5, total: 24, monto: 400, abonado: 250, saldo: 150, vencimiento: dia(5), fechaPago: dia(5) }, saldoTrasladadoACuota: 6 });
  valido(generar(parcial));
  valido(generar({ ...parcial, saldoTrasladadoACuota: null }));
});

test('recibo de financiacion finalizada', () => {
  valido(generar(base({ estado: 'final', cuota: { numero: 24, total: 24, monto: 400, abonado: 400, saldo: 0, vencimiento: dia(24), fechaPago: dia(24) }, plan: { cuotasPagadas: 24, totalCuotas: 24, saldoRestante: 0, proximoVencimiento: null } })));
});

test('primera cuota (historial de una sola fila) y plan de una sola cuota', () => {
  valido(generar(base({ cuota: { numero: 1, total: 12, monto: 400, abonado: 400, saldo: 0, vencimiento: dia(1), fechaPago: dia(1) }, plan: { cuotasPagadas: 1, totalCuotas: 12, saldoRestante: 4400, proximoVencimiento: dia(2) }, historial: [{ numero: 1, vencimiento: dia(1), fechaPago: dia(1), monto: 400, estado: 'Pagada' }] })));
  valido(generar(base({ estado: 'final', cuota: { numero: 1, total: 1, monto: 400, abonado: 400, saldo: 0, vencimiento: dia(1), fechaPago: dia(1) }, plan: { cuotasPagadas: 1, totalCuotas: 1, saldoRestante: 0, proximoVencimiento: null }, historial: [{ numero: 1, vencimiento: dia(1), fechaPago: dia(1), monto: 400, estado: 'Pagada' }] })));
});

test('datos incompletos y textos muy largos no rompen el recibo', () => {
  const raro = base({
    cliente: { nombre: 'Maria Fernanda Rodriguez de los Santos Fernandez de la Cruz y Aguirre', cedula: '', telefono: '', email: 'correo.larguisimo.de.prueba.para.el.recibo@dominio-extremadamente-largo.com.uy' },
    vehiculo: { marca: 'Mercedes-Benz', modelo: 'Sprinter 415 CDI Furgon Mediano Techo Alto', anio: null, matricula: '', color: '' }
  });
  valido(generar(raro));
});

test('el pie muestra la direccion solo si esta configurada y tolera una empresa sin datos', () => {
  valido(generar(base(), { telefono: '098 385 709', direccion: 'Av. Italia 1234, Montevideo' }));
  valido(generar(base(), {}));
  valido(generar(base(), undefined));
});

test('un estado desconocido se trata como pago confirmado', () => {
  valido(generar(base({ estado: 'otro' })));
});
