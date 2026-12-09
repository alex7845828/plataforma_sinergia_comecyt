import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { consultarArchivoCertificado } from '../services/archivoCertificado.js';

const ALUMNO_ID = 49;
const MODULO_ID = 11;
const CLAVE = 'conciliacion-evaluacion-historica-49-11-v1';
const FECHA_AMPLIACION = Date.parse('2026-11-20T18:13:29Z');

const mismaFecha = (a, b) => new Date(a).getTime() === new Date(b).getTime();
const ids = filas => filas.map(fila => Number(fila.contenido_id));
const copia = valor => JSON.parse(JSON.stringify(valor));

export function evaluarConciliacion(estado) {
  const motivos = [];
  const { alumno, modulo, lecciones, completados, progreso, certificado, resultados, respaldo } = estado;
  if (!alumno || Number(alumno.alumno_id) !== ALUMNO_ID) motivos.push('No existe el alumno esperado.');
  if (Number(modulo?.total_contenidos) !== 6 ||
    lecciones?.length !== 6 ||
    lecciones.some((item, i) => Number(item.numero) !== i + 1 || item.tipo !== (i === 5 ? 'evaluacion' : 'contenido')) ||
    lecciones?.[3]?.titulo !== 'Resúmenes y borradores verificables' ||
    lecciones?.[5]?.titulo !== 'Evaluación final · ChatGPT y Gemini') {
    motivos.push('El temario actual no coincide con la ampliación conocida del módulo 11.');
  }
  if (respaldo) motivos.push('La conciliación ya tiene una instantánea; revisa su estado antes de repetirla.');
  if (completados?.length !== 4 || ids(completados).join(',') !== '1,2,3,4' ||
    completados.some(fila => fila.alumno_id != null && Number(fila.alumno_id) !== ALUMNO_ID)) {
    motivos.push('El avance individual ya no es exactamente 1–4 del alumno 49.');
  }
  if (progreso?.length !== 1 || Number(progreso[0].progreso_actual) !== 4 ||
    (progreso[0].alumno_id != null && Number(progreso[0].alumno_id) !== ALUMNO_ID)) {
    motivos.push('El contador de progreso ya no coincide con el avance histórico.');
  }
  if (Number(certificado?.certificado_id) !== 5 ||
    !/^Constancia_AGORA_M11_v2_[a-f0-9-]{36}\.pdf$/.test(certificado?.ruta_certificado ?? '') ||
    new Date(certificado?.fecha_emision).getTime() >= FECHA_AMPLIACION) {
    motivos.push('La constancia no corresponde a la versión histórica identificada.');
  }
  const resultado = resultados?.find(fila => Number(fila.resultado_id) === 26 &&
    Number(fila.evaluacion_id) === 9 && Number(fila.modulo_id) === MODULO_ID &&
    Number(fila.puntaje) === 100 && Number(fila.maximo) === 100);
  if (resultados?.length !== 1 || !resultado ||
    !mismaFecha(resultado.fecha, completados?.[3]?.fecha_completado) ||
    new Date(resultado.fecha).getTime() > new Date(certificado?.fecha_emision).getTime()) {
    motivos.push('La evaluación histórica no coincide en identidad, calificación y fecha con el contenido 4.');
  }
  return { aplicable: motivos.length === 0, motivos };
}

async function leerEstado(db, bloquear = false) {
  const lock = bloquear ? ' FOR UPDATE' : '';
  const [[columnaContenido]] = await db.query("SHOW COLUMNS FROM contenidos_completados LIKE 'alumno_id'");
  const [[columnaProgreso]] = await db.query("SHOW COLUMNS FROM progreso_modulos LIKE 'alumno_id'");
  const [[alumno]] = await db.query(`SELECT alumno_id, correo FROM ALUMNO WHERE alumno_id = ?${lock}`, [ALUMNO_ID]);
  const [[modulo]] = await db.query(`SELECT modulo_id, total_contenidos FROM MODULO WHERE modulo_id = ?${lock}`, [MODULO_ID]);
  const [lecciones] = await db.query(`SELECT numero, titulo, tipo FROM CONTENIDO WHERE modulo_id = ? ORDER BY numero${lock}`, [MODULO_ID]);
  const [completados] = alumno ? await db.query(
    `SELECT correo, modulo_id, contenido_id, fecha_completado, ${columnaContenido ? 'alumno_id' : 'NULL AS alumno_id'} FROM contenidos_completados WHERE correo = ? AND modulo_id = ? ORDER BY contenido_id${lock}`,
    [alumno.correo, MODULO_ID]) : [[]];
  const [progreso] = alumno ? await db.query(
    `SELECT id, correo, modulo_id, progreso_actual, fecha_actualizacion, ${columnaProgreso ? 'alumno_id' : 'NULL AS alumno_id'} FROM progreso_modulos WHERE correo = ? AND modulo_id = ?${lock}`,
    [alumno.correo, MODULO_ID]) : [[]];
  const [[certificado]] = await db.query(
    `SELECT certificado_id, alumno_id, modulo_id, ruta_certificado, fecha_emision FROM CERTIFICADO WHERE alumno_id = ? AND modulo_id = ?${lock}`,
    [ALUMNO_ID, MODULO_ID]);
  const [resultados] = await db.query(
    `SELECT r.resultado_id, r.evaluacion_id, r.alumno_id, r.puntaje, r.fecha, e.modulo_id, e.puntaje AS maximo FROM RESULTADO r JOIN EVALUACION e ON e.evaluacion_id = r.evaluacion_id WHERE r.alumno_id = ? AND e.modulo_id = ?${lock}`,
    [ALUMNO_ID, MODULO_ID]);
  const [[respaldo]] = await db.query(`SELECT clave, datos FROM respaldo_cambios_curso WHERE clave = ?${lock}`, [CLAVE]);
  return { alumno, modulo, lecciones, completados, progreso, certificado, resultados, respaldo, columnaContenido: Boolean(columnaContenido) };
}

function mismoRegistro(a, b) { return JSON.stringify(copia(a)) === JSON.stringify(copia(b)); }

async function aplicar(db) {
  await db.beginTransaction();
  try {
    const antes = await leerEstado(db, true);
    const revision = evaluarConciliacion(antes);
    if (!revision.aplicable) throw Error(revision.motivos.join(' '));
    const instantanea = {
      version: 1, alumno_id: ALUMNO_ID, modulo_id: MODULO_ID,
      procedencia: 'Catálogo 72f7479: evaluación 4 de 4; catálogo df62568: evaluación 6 de 6.',
      version_catalogo_acreditado: { total_contenidos: 4, evaluacion_numero: 4 },
      version_catalogo_actual: { total_contenidos: 6, evaluacion_numero: 6 },
      completados: copia(antes.completados), progreso: copia(antes.progreso[0]),
      certificado: copia(antes.certificado), resultados: copia(antes.resultados),
      aplicada_en: new Date().toISOString()
    };
    await db.query('INSERT INTO respaldo_cambios_curso (clave, datos) VALUES (?, ?)', [CLAVE, JSON.stringify(instantanea)]);
    const [borrado] = await db.query(
      'DELETE FROM contenidos_completados WHERE correo = ? AND modulo_id = ? AND contenido_id = 4 AND fecha_completado = ?',
      [antes.alumno.correo, MODULO_ID, antes.completados[3].fecha_completado]);
    const [actualizado] = await db.query(
      'UPDATE progreso_modulos SET progreso_actual = 3 WHERE id = ? AND progreso_actual = 4', [antes.progreso[0].id]);
    if (borrado.affectedRows !== 1 || actualizado.affectedRows !== 1) throw Error('La concurrencia cambió los registros; se revierte todo.');
    const despues = await leerEstado(db, true);
    if (ids(despues.completados).join(',') !== '1,2,3' || Number(despues.progreso[0]?.progreso_actual) !== 3 ||
      !mismoRegistro(despues.certificado, antes.certificado) || !mismoRegistro(despues.resultados, antes.resultados)) {
      throw Error('La comprobación posterior falló; se revierte todo.');
    }
    await db.commit();
    return { accion: 'aplicada', respaldo: CLAVE, antes: [1, 2, 3, 4], despues: [1, 2, 3], contador_antes: 4, contador_despues: 3, constancia_preservada: true, resultado_preservado: true };
  } catch (error) { await db.rollback(); throw error; }
}

async function revertir(db) {
  await db.beginTransaction();
  try {
    const actual = await leerEstado(db, true);
    if (!actual.respaldo) throw Error('No existe instantánea para revertir.');
    const original = JSON.parse(actual.respaldo.datos);
    if (original.version !== 1 || original.revertida_en ||
      original.alumno_id !== ALUMNO_ID || original.modulo_id !== MODULO_ID ||
      ids(actual.completados).join(',') !== '1,2,3' ||
      !mismoRegistro(actual.completados, original.completados.slice(0, 3)) ||
      actual.progreso.length !== 1 || actual.progreso[0].id !== original.progreso.id ||
      Number(actual.progreso[0].progreso_actual) !== 3 ||
      !mismoRegistro(actual.certificado, original.certificado) ||
      !mismoRegistro(actual.resultados, original.resultados)) {
      throw Error('El estado cambió desde la conciliación; no es seguro revertir automáticamente.');
    }
    const antigua = original.completados[3];
    const columnas = actual.columnaContenido ? ', alumno_id' : '';
    const valor = actual.columnaContenido ? ', ?' : '';
    await db.query(
      `INSERT INTO contenidos_completados (correo, modulo_id, contenido_id, fecha_completado${columnas}) VALUES (?, ?, ?, ?${valor})`,
      [antigua.correo, antigua.modulo_id, antigua.contenido_id, new Date(antigua.fecha_completado), ...(actual.columnaContenido ? [antigua.alumno_id] : [])]);
    await db.query(
      'UPDATE progreso_modulos SET progreso_actual = ?, fecha_actualizacion = ? WHERE id = ?',
      [original.progreso.progreso_actual, new Date(original.progreso.fecha_actualizacion), original.progreso.id]);
    original.revertida_en = new Date().toISOString();
    await db.query('UPDATE respaldo_cambios_curso SET datos = ? WHERE clave = ?', [JSON.stringify(original), CLAVE]);
    const despues = await leerEstado(db, true);
    if (ids(despues.completados).join(',') !== '1,2,3,4' ||
      !mismoRegistro(despues.completados, original.completados) ||
      Number(despues.progreso[0]?.progreso_actual) !== 4 ||
      !mismoRegistro(despues.certificado, original.certificado) ||
      !mismoRegistro(despues.resultados, original.resultados)) {
      throw Error('La restauración no reprodujo los registros anteriores; se revierte todo.');
    }
    await db.commit();
    return { accion: 'revertida', respaldo: CLAVE, contenidos: [1, 2, 3, 4], constancia_preservada: true, resultado_preservado: true };
  } catch (error) { await db.rollback(); throw error; }
}

async function main() {
  const opcion = process.argv[2];
  if (opcion && !['--aplicar', '--revertir'].includes(opcion)) throw Error('Usa --aplicar, --revertir o ningún argumento para solo lectura.');
  const { pool } = await import('../config/database.js');
  const db = await pool.getConnection();
  try {
    let salida;
    if (opcion === '--aplicar') salida = await aplicar(db);
    else if (opcion === '--revertir') salida = await revertir(db);
    else {
      await db.query('START TRANSACTION READ ONLY');
      try {
        const estado = await leerEstado(db);
        const archivo = estado.certificado ? await consultarArchivoCertificado(estado.certificado.ruta_certificado) : null;
        salida = {
          accion: 'diagnostico', alumno_id: ALUMNO_ID, modulo_id: MODULO_ID,
          contenidos_registrados: ids(estado.completados), contador: estado.progreso[0]?.progreso_actual ?? null,
          constancia_id: estado.certificado?.certificado_id ?? null,
          archivo_pdf_disponible: archivo?.archivo_disponible ?? false,
          resultado_historico_id: estado.resultados[0]?.resultado_id ?? null,
          respaldo_existente: Boolean(estado.respaldo),
          ...evaluarConciliacion(estado),
          nota: 'La constancia y calificación histórica se conservan. El PDF ausente solo puede recuperarse del respaldo original.'
        };
      } finally { await db.rollback(); }
    }
    console.log(JSON.stringify(salida, null, 2));
  } finally { db.release(); await pool.end(); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
