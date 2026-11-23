import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../config/database.js';
import authRoutes from '../routes/authRoutes.js';
import adminRoutes from '../routes/adminRoutes.js';

const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
const server = app.listen(0, '127.0.0.1');
await new Promise(resolve => server.once('listening', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
async function request(path, body, token, method = 'POST') {
  return fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
}

test('Acceso administrativo único y registro cerrado', async t => {
  try {
    assert.ok(process.env.AGORA_TEST_PASSWORD, 'Se requiere AGORA_TEST_PASSWORD para probar el acceso real');
    let token;
    await t.test('acepta las credenciales de la cuenta configurada', async () => {
      const res = await request('/api/auth/login', { correo: 'agora', contraseña: process.env.AGORA_TEST_PASSWORD, rol: 'admin' });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.role, 'admin');
      assert.equal(data.user.correo, 'agora');
      assert.equal(data.user.contraseña, undefined);
      token = data.token;
    });
    await t.test('rechaza contraseña equivocada y otros usuarios administrativos', async () => {
      for (const body of [
        { correo: 'agora', contraseña: 'incorrecta', rol: 'admin' },
        { correo: 'otro-admin', contraseña: process.env.AGORA_TEST_PASSWORD, rol: 'admin' },
        { correo: 'Agora', contraseña: process.env.AGORA_TEST_PASSWORD, rol: 'admin' },
        { correo: 'agora', contraseña: process.env.AGORA_TEST_PASSWORD, rol: 'alumno' }
      ]) assert.equal((await request('/api/auth/login', body)).status, 401);
    });
    await t.test('rechaza el registro administrativo en ambas rutas', async () => {
      assert.equal((await request('/api/auth/registrar', { rol: 'admin' })).status, 403);
      assert.equal((await request('/api/admin/registrar', { nombre: 'Prueba' })).status, 403);
    });
    await t.test('conserva el registro de alumnos y docentes', async () => {
      for (const rol of ['alumno', 'docente']) assert.equal((await request('/api/auth/registrar', { rol })).status, 400);
    });
    await t.test('protege las rutas administrativas y rechaza sesiones anteriores', async () => {
      assert.equal((await request('/api/admin/datos', {})).status, 401);
      const anterior = jwt.sign({ id: 1, rol: 'admin', correo: 'agora' }, process.env.JWT_SECRET || 'secreto_temporal');
      assert.equal((await request('/api/admin/datos', {}, anterior)).status, 403);
      const alumno = jwt.sign({ id: 1, rol: 'alumno', correo: 'prueba@example.com' }, process.env.JWT_SECRET || 'secreto_temporal');
      assert.equal((await request('/api/admin/datos', {}, alumno)).status, 403);
      const res = await request('/api/admin/datos', { correo: 'otro-admin' }, token);
      assert.equal(res.status, 200);
      assert.equal((await res.json()).correo, 'agora');
    });
    await t.test('mantiene las credenciales fijas y elimina el restablecimiento público', async () => {
      assert.equal((await request('/api/admin/password', { nueva_contrasena: 'incorrecta' }, token, 'PUT')).status, 403);
      assert.equal((await request('/api/auth/fix-admin', null, null, 'GET')).status, 410);
    });
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await pool.end();
  }
});
