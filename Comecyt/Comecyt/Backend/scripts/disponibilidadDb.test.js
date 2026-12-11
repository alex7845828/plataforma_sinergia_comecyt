import test from 'node:test';
import assert from 'node:assert/strict';
import { baseLista, prepararConReintentos } from '../services/disponibilidadDb.js';

test('el arranque se recupera si MySQL tarda en aceptar conexiones', async () => {
  const pausas = [];
  let intentos = 0;
  await prepararConReintentos(async () => {
    if (++intentos < 3) throw Object.assign(new Error(), { code: 'ECONNREFUSED' });
  }, async ms => pausas.push(ms));
  assert.equal(intentos, 3);
  assert.deepEqual(pausas, [1000, 2000]);
});

test('el arranque limita los reintentos y no repite un error de configuración', async () => {
  for (const [code, total] of [['ER_ACCESS_DENIED_ERROR', 1], ['ECONNRESET', 5]]) {
    let intentos = 0;
    await assert.rejects(prepararConReintentos(async () => {
      intentos++;
      throw Object.assign(new Error(), { code });
    }, async () => {}), { code });
    assert.equal(intentos, total);
  }
});

test('una base accesible pero sin catálogo no está lista', async () => {
  assert.equal(await baseLista({ query: async () => [[]] }), false);
  assert.equal(await baseLista({ query: async () => [[{ 1: 1 }]] }), true);
});
