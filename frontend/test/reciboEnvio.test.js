import test from 'node:test';
import assert from 'node:assert/strict';
import { telefonoWhatsApp, mensajeRecibo } from '../src/utils/reciboEnvio.js';

const datos = (extra = {}) => ({
  estado: 'completo',
  cuota: { numero: 3, total: 24 },
  vehiculo: { marca: 'Chevrolet', modelo: 'Onix 1.4 LT', matricula: 'SBA 1234' },
  ...extra
});

test('el telefono queda con solo digitos y sin el 0 inicial', () => {
  assert.equal(telefonoWhatsApp('099 123 456'), '99123456');
  assert.equal(telefonoWhatsApp('099-123-456'), '99123456');
  assert.equal(telefonoWhatsApp('+598 99 123 456'), '59899123456');
  assert.equal(telefonoWhatsApp('99123456'), '99123456');
});

test('un telefono vacio o ausente da texto vacio', () => {
  assert.equal(telefonoWhatsApp(''), '');
  assert.equal(telefonoWhatsApp(null), '');
  assert.equal(telefonoWhatsApp(undefined), '');
});

test('el mensaje nombra al cliente, la cuota y el vehiculo', () => {
  const m = mensajeRecibo('Carlos Rodriguez', datos());
  assert.match(m, /^Estimado\/a Carlos Rodriguez,/);
  assert.match(m, /cuota N\.º 3 de 24/);
  assert.match(m, /Chevrolet Onix 1\.4 LT - SBA 1234/);
  assert.match(m, /RV Automóviles\.$/);
  assert.doesNotMatch(m, /finalizada/);
});

test('cuando termina la financiacion el mensaje lo dice', () => {
  assert.match(mensajeRecibo('Ana', datos({ estado: 'final' })), /financiación queda finalizada/);
});

test('sin nombre ni matricula el mensaje sigue siendo correcto', () => {
  const m = mensajeRecibo('', datos({ vehiculo: { marca: 'Fiat', modelo: '', matricula: '' } }));
  assert.match(m, /^Estimado\/a cliente,/);
  assert.match(m, /\(Fiat\)/);
});

test('el mensaje no usa emojis', () => {
  assert.doesNotMatch(mensajeRecibo('Ana', datos()), /[\u{1F300}-\u{1FAFF}☀-➿]/u);
});
