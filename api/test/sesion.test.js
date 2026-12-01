const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { duracionSesion } = require('../lib/auth');

const vida = (rol) => {
  const token = jwt.sign({ id: 1, rol }, 'secreto', { expiresIn: duracionSesion(rol) });
  const { iat, exp } = jwt.decode(token);
  return (exp - iat) / 3600; // horas
};

test('la sesion del chofer dura un anio y la del resto 24 horas', () => {
  assert.equal(vida('chofer'), 365 * 24);
  assert.equal(vida('admin'), 24);
  assert.equal(vida('empleado'), 24);
  assert.equal(vida('cliente'), 24);
});
