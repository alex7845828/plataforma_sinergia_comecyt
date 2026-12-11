import assert from 'node:assert/strict';
import { catalogo, coincideTitulo } from '../services/catalogo.js';

const [urlFrontend, urlBackend] = process.argv.slice(2);
if (!urlFrontend || !urlBackend) {
  throw new Error('Indica la URL del frontend y la URL del backend como argumentos.');
}
const frontend = new URL(urlFrontend).origin;
const backend = new URL(urlBackend).origin;
const consultar = (url, opciones) => fetch(url, { signal: AbortSignal.timeout(10000), ...opciones });

const salud = await consultar(backend + '/health');
assert.equal(salud.status, 200, 'El backend debe conectar con la base de datos');
assert.equal((await salud.json()).status, 'OK');

const login = await consultar(frontend + '/login');
assert.equal(login.status, 200, 'El frontend debe servir su entrada');
const html = await login.text();
const script = html.match(/<script[^>]+src="([^"]+\.js)"/)?.[1];
assert.ok(script, 'No se encontró la entrada de Vite');
const bundle = await consultar(new URL(script, frontend));
assert.equal(bundle.status, 200);
assert.ok((await bundle.text()).includes(backend), 'El frontend debe compilarse con la URL pública del backend');

for (const origen of [frontend, 'https://example.invalid']) {
  const preflight = await consultar(backend + '/api/auth/login', {
    method: 'OPTIONS',
    headers: {
      Origin: origen,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
  });
  assert.equal(preflight.headers.get('access-control-allow-origin'), origen === frontend ? frontend : null);
}

const respuesta = await consultar(backend + '/api/modulo', { headers: { Origin: frontend } });
assert.equal(respuesta.status, 200);
assert.equal(respuesta.headers.get('access-control-allow-origin'), frontend);
const modulos = await respuesta.json();
assert.equal(modulos.length, catalogo.length, 'El total de módulos de MySQL difiere del catálogo');
const porId = new Map(modulos.map(modulo => [modulo.modulo_id, modulo]));
for (const modulo of catalogo) {
  const registrado = porId.get(modulo.id);
  assert.ok(registrado && coincideTitulo(modulo, registrado.titulo), `Módulo ${modulo.id} incorrecto o ausente`);
  assert.equal(registrado.total_contenidos, modulo.lecciones.length, `Total de contenidos del módulo ${modulo.id}`);
}
const sesion = await consultar(backend + '/api/auth/sesion');
assert.equal(sesion.status, 401, 'La sesión debe exigir autenticación');
console.log(`OK: frontend, API, CORS, sesión y catálogo MySQL (${modulos.length} módulos, ${modulos.reduce((total, m) => total + m.total_contenidos, 0)} contenidos).`);
