const test = require('node:test');
const assert = require('node:assert/strict');
const { crearPush } = require('../lib/push');

// Base de datos falsa: solo guarda las suscripciones
const baseFalsa = (inicial = []) => {
  const lista = [...inicial];
  return {
    lista,
    pushSuscripcion: {
      upsert: async ({ where, create, update }) => {
        const i = lista.findIndex((s) => s.endpoint === where.endpoint);
        if (i >= 0) lista[i] = { ...lista[i], ...update };
        else lista.push({ id: lista.length + 1, ...create });
        return lista.find((s) => s.endpoint === where.endpoint);
      },
      findMany: async () => [...lista],
      deleteMany: async ({ where }) => {
        const antes = lista.length;
        for (let i = lista.length - 1; i >= 0; i -= 1) {
          if ((where.endpoint === undefined || lista[i].endpoint === where.endpoint) && (where.usuarioId === undefined || lista[i].usuarioId === where.usuarioId)) lista.splice(i, 1);
        }
        return { count: antes - lista.length };
      }
    }
  };
};
const CLAVES = { VAPID_PUBLIC_KEY: 'publica', VAPID_PRIVATE_KEY: 'privada' };
const sub = (n) => ({ endpoint: `https://push.ejemplo.com/${n}`, keys: { p256dh: `p${n}`, auth: `a${n}` } });

test('sin claves VAPID los avisos quedan desactivados y no se envia nada', async () => {
  const llamadas = [];
  const push = crearPush(baseFalsa(), { entorno: {}, enviar: async (...a) => llamadas.push(a) });
  assert.equal(push.disponible, false);
  assert.equal(push.clavePublica, null);
  assert.deepEqual(await push.avisarAdmins({ titulo: 'x', cuerpo: 'y' }), { enviados: 0 });
  assert.equal(llamadas.length, 0);
});

test('con claves se informa la clave publica y se puede suscribir y desuscribir', async () => {
  const db = baseFalsa();
  const push = crearPush(db, { entorno: CLAVES, enviar: async () => {} });
  assert.equal(push.disponible, true);
  assert.equal(push.clavePublica, 'publica');
  await push.suscribir(1, sub(1));
  await push.suscribir(1, sub(1)); // la misma suscripcion no se duplica
  assert.equal(db.lista.length, 1);
  await push.desuscribir(2, sub(1).endpoint); // otro usuario no puede borrarla
  assert.equal(db.lista.length, 1);
  await push.desuscribir(1, sub(1).endpoint);
  assert.equal(db.lista.length, 0);
});

test('rechaza suscripciones invalidas', async () => {
  const push = crearPush(baseFalsa(), { entorno: CLAVES, enviar: async () => {} });
  for (const mala of [{}, { endpoint: 'http://inseguro.com/x', keys: { p256dh: 'a', auth: 'b' } }, { endpoint: 'https://ok.com/x' }, { endpoint: 'https://ok.com/x', keys: { p256dh: 1, auth: 2 } }]) {
    await assert.rejects(() => push.suscribir(1, mala), /Suscripción inválida/);
  }
});

test('el aviso llega a todos los celulares con titulo, texto y direccion', async () => {
  const db = baseFalsa();
  const enviados = [];
  const push = crearPush(db, { entorno: CLAVES, enviar: async (s, carga) => { enviados.push({ s, carga: JSON.parse(carga) }); } });
  await push.suscribir(1, sub(1));
  await push.suscribir(1, sub(2));
  const r = await push.avisarAdmins({ titulo: 'Nuevo viaje de Bruno', cuerpo: 'NCA1456 - $ 2.000,00' });
  assert.equal(r.enviados, 2);
  assert.deepEqual(enviados.map((e) => e.s.endpoint).sort(), [sub(1).endpoint, sub(2).endpoint]);
  assert.deepEqual(enviados[0].carga, { titulo: 'Nuevo viaje de Bruno', cuerpo: 'NCA1456 - $ 2.000,00', url: '/auxilio' });
  assert.deepEqual(enviados[0].s.keys, { p256dh: enviados[0].s.keys.p256dh, auth: enviados[0].s.keys.auth });
});

test('un celular dado de baja (410) se olvida; otros errores no frenan al resto ni lanzan', async () => {
  const db = baseFalsa();
  const push = crearPush(db, {
    entorno: CLAVES,
    enviar: async (s) => {
      if (s.endpoint.endsWith('/1')) { const e = new Error('gone'); e.statusCode = 410; throw e; }
      if (s.endpoint.endsWith('/2')) throw new Error('falla de red');
    }
  });
  await push.suscribir(1, sub(1)); await push.suscribir(1, sub(2)); await push.suscribir(1, sub(3));
  const r = await push.avisarAdmins({ titulo: 'a', cuerpo: 'b' });
  assert.equal(r.enviados, 1);
  assert.deepEqual(db.lista.map((s) => s.endpoint).sort(), [sub(2).endpoint, sub(3).endpoint]); // solo se borra el 410
});

test('si la base falla, avisar no lanza error', async () => {
  const db = baseFalsa();
  db.pushSuscripcion.findMany = async () => { throw new Error('base caida'); };
  const push = crearPush(db, { entorno: CLAVES, enviar: async () => {} });
  assert.deepEqual(await push.avisarAdmins({ titulo: 'a', cuerpo: 'b' }), { enviados: 0 });
});
