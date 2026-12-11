import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { pool } from '../config/database.js';
import certificados from '../routes/certificados.js';
import { VERSION_CONSTANCIA } from '../services/constanciaPdf.js';
import { consultarArchivoCertificado } from '../services/archivoCertificado.js';

test('un folio v2 registrado informa que falta el PDF y uno inventado no revela datos', async t => {
  const [[registro]] = await pool.query(
    "SELECT ruta_certificado FROM CERTIFICADO WHERE ruta_certificado REGEXP '^Constancia_AGORA_M[0-9]+_v2_[a-f0-9-]{36}\\.pdf$' LIMIT 1"
  );
  if (!registro) { t.skip('La base de pruebas no contiene una constancia v2.'); await pool.end(); return; }
  const app = express();
  app.use('/api/certificados', certificados);
  const servidor = app.listen(0, '127.0.0.1');
  await new Promise(resolve => servidor.once('listening', resolve));
  const origen = `http://127.0.0.1:${servidor.address().port}`;
  try {
    const folio = registro.ruta_certificado.replace(/\.pdf$/, '');
    const real = await fetch(`${origen}/api/certificados/verificar/${folio}`);
    assert.equal(real.status, 200);
    const pagina = await real.text();
    const archivo = await consultarArchivoCertificado(registro.ruta_certificado);
    if (archivo.archivo_disponible) assert.match(pagina, /<h1>Constancia registrada<\/h1>/);
    else {
      assert.match(pagina, /Registro histórico sin archivo PDF/);
      assert.match(pagina, /no permite autenticar una copia/);
      assert.doesNotMatch(pagina, /<h1>Constancia registrada<\/h1>/);
    }
    const actualInexistente = await fetch(
      `${origen}/api/certificados/verificar/Constancia_AGORA_M1_${VERSION_CONSTANCIA}_00000000-0000-4000-8000-000000000000`
    );
    assert.equal(actualInexistente.status, 404);
    assert.match(await actualInexistente.text(), /No se encontró una constancia vigente/);
    const falso = await fetch(`${origen}/api/certificados/verificar/Constancia_AGORA_M11_v2_00000000-0000-4000-8000-000000000000`);
    assert.equal(falso.status, 404);
    const malformado = await fetch(`${origen}/api/certificados/verificar/Constancia_AGORA_M11_v1_00000000-0000-4000-8000-000000000000`);
    assert.equal(malformado.status, 404);
  } finally {
    servidor.closeAllConnections();
    await new Promise(resolve => servidor.close(resolve));
    await pool.end();
  }
});
