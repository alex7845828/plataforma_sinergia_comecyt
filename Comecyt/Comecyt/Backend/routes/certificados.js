import { alumnoActual } from '../middleware/alumnoActual.js';
import { modulosVistaPrevia } from "../services/evaluacionesGuiadas.js";
import express from "express";
import QRCode from 'qrcode';
import path from "node:path";
import { randomUUID } from "node:crypto";
import { readFile, writeFile, unlink } from "node:fs/promises";
import { directorioCertificados as directorio } from '../config/archivos.js';
import { buffer } from "node:stream/consumers";
import { pool } from "../config/database.js";
import { verifyAlumno, verifyToken } from "../middleware/auth.js";
import { cargarAvance } from "../controllers/progresoController.js";
import { catalogo, idEnConflicto } from "../services/catalogo.js";
import { modulosAprobados } from "../services/acreditacion.js";
import { crearConstancia, VERSION_CONSTANCIA } from "../services/constanciaPdf.js";
import { consultarArchivoCertificado } from '../services/archivoCertificado.js';

const router = express.Router();
const archivoAgora = /^Constancia_AGORA_M\d+_(?:v\d+_)?[a-f0-9-]{36}\.pdf$/;

const escapar = valor => String(valor ?? '').replace(/[&<>"']/g, caracter =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[caracter]));

router.get('/verificar/:folio', async (req, res) => {
  const { folio } = req.params;
  if (!/^Constancia_AGORA_M\d+_v(?:[2-9]|[1-9]\d+)_[a-f0-9-]{36}$/.test(folio)) return res.sendStatus(404);
  const [[registro]] = await pool.query(
    'SELECT a.nombre,a.apellido,m.titulo,c.fecha_emision,c.ruta_certificado FROM CERTIFICADO c JOIN ALUMNO a ON a.alumno_id=c.alumno_id JOIN MODULO m ON m.modulo_id=c.modulo_id WHERE c.ruta_certificado=?',
    [folio + '.pdf']
  );
  if (!registro) return res.status(404).send('No se encontró una constancia vigente con ese folio.');
  const archivo = await consultarArchivoCertificado(registro.ruta_certificado);
  const historica = folio.includes('_v2_');
  const titulo = archivo.archivo_disponible ? 'Constancia registrada' : historica ? 'Registro histórico sin archivo PDF' : 'Registro de emisión sin archivo PDF';
  const indicacion = archivo.archivo_disponible
    ? 'Compara estos datos con los impresos en el documento.'
    : 'El sistema conserva el registro de emisión, pero no dispone del PDF original. Este folio no permite autenticar una copia que se presente.';
  const fecha = new Intl.DateTimeFormat('es-MX', { dateStyle: 'long', timeZone: 'America/Mexico_City' }).format(registro.fecha_emision);
  res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }).type('html').send(`<!doctype html>
<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Verificación de constancia · ÁGORA</title>
<body style="margin:0;background:#edf4ef;color:#143d32;font:18px system-ui">
<main style="max-width:620px;margin:7vh auto;padding:2rem;background:white;border-radius:16px;overflow-wrap:anywhere">
<p>ÁGORA · COMECYT</p><h1>${titulo}</h1>
<dl><dt>Titular</dt><dd>${escapar(registro.nombre + ' ' + registro.apellido)}</dd>
<dt>Módulo</dt><dd>${escapar(registro.titulo)}</dd><dt>Emisión</dt><dd>${escapar(fecha)}</dd>
<dt>Folio</dt><dd>${escapar(folio)}</dd></dl>
<p>${indicacion}</p></main></body></html>`);
});

router.post("/generar", verifyToken, verifyAlumno, alumnoActual, async (req, res) => {
  const moduloId = Number(req.body?.modulo_id);
  if (modulosVistaPrevia(req).includes(moduloId)) return res.status(403).json({ error: 'La vista previa no emite ni modifica constancias.' });
  const definicion = catalogo.find(modulo => modulo.id === moduloId);
  if (!definicion) return res.status(400).json({ error: "Selecciona un módulo válido." });

  const db = await pool.getConnection();
  let archivoCreado;
  let confirmado = false;
  try {
    await db.beginTransaction();
    const [[alumno]] = await db.query(
      "SELECT alumno_id, nombre, apellido FROM ALUMNO WHERE correo = ? FOR UPDATE", [req.user.correo]
    );
    if (!alumno) return res.status(404).json({ error: "Alumno no encontrado." });

    const [[modulo]] = await db.query("SELECT titulo, total_contenidos FROM MODULO WHERE modulo_id = ?", [moduloId]);
    if (!modulo || idEnConflicto(moduloId, modulo.titulo) || modulo.total_contenidos !== definicion.lecciones.length) {
      return res.status(409).json({ error: "El catálogo de MySQL requiere sincronización." });
    }

    const [[existente]] = await db.query(
      "SELECT certificado_id, fecha_emision, ruta_certificado FROM CERTIFICADO WHERE alumno_id = ? AND modulo_id = ?",
      [alumno.alumno_id, moduloId]
    );
    let archivo = existente?.ruta_certificado;
    let pdf;
    if (archivo) {
      pdf = await readFile(path.join(directorio, path.win32.basename(archivo))).catch(error => {
        if (error.code !== "ENOENT") throw error;
        return null;
      });
    }

    const avance = await cargarAvance(db, req.user.correo, moduloId, modulo.total_contenidos);
    const aprobados = await modulosAprobados(db, alumno.alumno_id);
    const elegible = avance.size === modulo.total_contenidos && aprobados.has(moduloId);
    // Un documento ya emitido se conserva. Nunca se fabrica avance para regenerarlo.
    if (!elegible && !pdf) return res.status(existente ? 409 : 403).json({ error: existente
      ? 'La constancia está registrada, pero su archivo o historial requiere revisión del docente. No se han alterado tus registros.'
      : 'Completa las lecciones y aprueba la evaluación para obtener la constancia.' });
    // Los folios emitidos con la plantilla anterior conservan su PDF y su QR.
    if (elegible && (!archivoAgora.test(archivo) || !["v3", "v4", "v5", VERSION_CONSTANCIA].some(
      version => archivo.startsWith(`Constancia_AGORA_M${moduloId}_${version}_`)
    ))) pdf = null;

    if (!pdf) {
      const folio = `Constancia_AGORA_M${moduloId}_${VERSION_CONSTANCIA}_${randomUUID()}`;
      const origen = process.env.AGORA_VERIFICACION_URL || `http://127.0.0.1:${process.env.PORT || 4000}`;
      const url = new URL('api/certificados/verificar/' + folio, origen.replace(/\/?$/, '/'));
      if (!['https:', 'http:'].includes(url.protocol)) throw Error('URL de verificación inválida.');
      if (process.env.NODE_ENV === 'production' &&
          (url.protocol !== 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) {
        return res.status(503).json({ error: 'La constancia requiere una dirección pública HTTPS para verificar su QR.' });
      }
      const qr = await QRCode.toBuffer(url.href, { errorCorrectionLevel: 'M', width: 300, margin: 3 });
      const doc = crearConstancia({
        alumno, modulo: definicion, fecha: existente?.fecha_emision ?? new Date(), folio, qr, url: url.href
      });
      const contenido = buffer(doc);
      doc.end();
      pdf = await contenido;
      archivo = folio + ".pdf";
      archivoCreado = path.join(directorio, archivo);
      await writeFile(archivoCreado, pdf, { flag: "wx" });
      await db.query(`
        INSERT INTO CERTIFICADO (alumno_id, modulo_id, ruta_certificado)
        VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE ruta_certificado = ?
      `, [alumno.alumno_id, moduloId, archivo, archivo]);
    }

    await db.commit();
    confirmado = true;
    return res.attachment(`Constancia_AGORA_Modulo_${moduloId}.pdf`).send(pdf);
  } finally {
    try {
      if (!confirmado) {
        await db.rollback();
        if (archivoCreado) {
          await unlink(archivoCreado).catch(error => {
            if (error.code !== "ENOENT") console.error("No se pudo retirar la constancia temporal:", error);
          });
        }
      }
    } finally {
      db.release();
    }
  }
});

function servirConstanciaRegistrada(adjunto) {
  return async (req, res) => {
    const { nombre } = req.params;
    if (nombre !== path.win32.basename(nombre) || !/\.pdf$/i.test(nombre)) {
      return res.status(404).json({ error: "Constancia no encontrada." });
    }

    const [[registro]] = await pool.query(`
      SELECT 1 FROM CERTIFICADO
      WHERE ruta_certificado = ?
         OR SUBSTRING_INDEX(REPLACE(ruta_certificado, CHAR(92), '/'), '/', -1) = ?
      LIMIT 1
    `, [nombre, nombre]);
    if (!registro) return res.status(404).json({ error: "Constancia no encontrada." });

    const alFinalizar = error => {
      if (error && !res.headersSent) {
        res.status(error.status === 404 ? 404 : 500).json({ error: "No se pudo abrir la constancia." });
      }
    };
    if (adjunto) return res.download(nombre, { root: directorio }, alFinalizar);
    return res.sendFile(nombre, { root: directorio }, alFinalizar);
  };
}

export const mostrarConstanciaRegistrada = servirConstanciaRegistrada(false);
router.get("/descargar/:nombre", servirConstanciaRegistrada(true));

export default router;
