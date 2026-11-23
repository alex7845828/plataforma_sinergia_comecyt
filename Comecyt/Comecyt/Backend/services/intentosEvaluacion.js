import { createHash } from 'node:crypto';
import { evaluacionGuiada, buscarEvaluacionGuiada, calificar } from './evaluacionesGuiadas.js';
import { cargarAvance } from '../controllers/progresoController.js';

export async function limiteIntentos(db, alumnoId, evaluacionId, examen) {
  if (!examen.maxIntentos) return null;
  const [adicionales] = await db.query('SELECT ampliacion_id FROM ampliaciones_evaluacion WHERE alumno_id = ? AND evaluacion_id = ? FOR UPDATE', [alumnoId, evaluacionId]);
  return examen.maxIntentos + adicionales.length;
}

export async function registrarIntento(db, { alumnoId, correo, moduloId, respuestas, solicitudId, vistaPrevia = false }) {
  const examen = evaluacionGuiada(moduloId);
  const puntaje = examen ? calificar(examen, respuestas) : null;
  if (!examen) return { status: 404, error: 'Evaluación no encontrada.' };
  if (puntaje === null || !/^[a-f0-9-]{36}$/i.test(solicitudId ?? '')) return { status: 400, error: 'Completa todas las respuestas e identifica el envío.' };
  const aprobado = puntaje * 100 >= examen.minimo * examen.puntajeMaximo;
  const respuesta = { status: 200, puntaje, puntaje_maximo: examen.puntajeMaximo, aprobado, guardado: !vistaPrevia };
  if (vistaPrevia) return { ...respuesta, intentos: 0 };
  // El bloqueo serializa envíos del mismo alumno y hace cumplir el límite de intentos.
  const [[alumno]] = await db.query('SELECT alumno_id FROM ALUMNO WHERE alumno_id = ? AND correo = ? FOR UPDATE', [alumnoId, correo]);
  if (!alumno) return { status: 404, error: 'Alumno no encontrado.' };
  const evaluacionId = await buscarEvaluacionGuiada(db, examen);
  if (!evaluacionId) return { status: 503, error: 'La evaluación no está configurada.' };
  const hash = createHash('sha256').update(JSON.stringify(respuestas)).digest('hex');
  const [[anterior]] = await db.query(`SELECT i.respuestas_hash, r.puntaje FROM intentos_evaluacion i
    JOIN RESULTADO r ON r.resultado_id = i.resultado_id
    WHERE i.solicitud_id = ? AND i.alumno_id = ? AND i.evaluacion_id = ? FOR UPDATE`, [solicitudId, alumnoId, evaluacionId]);
  const [resultados] = await db.query('SELECT resultado_id FROM RESULTADO WHERE alumno_id = ? AND evaluacion_id = ? FOR UPDATE', [alumnoId, evaluacionId]);
  const intentos = resultados.length;
  if (anterior) {
    if (anterior.respuestas_hash !== hash) return { status: 409, error: 'Este envío ya se utilizó con otras respuestas.' };
    return { ...respuesta, puntaje: anterior.puntaje, aprobado: anterior.puntaje * 100 >= examen.minimo * examen.puntajeMaximo, intentos, repetido: true };
  }
  const limite = await limiteIntentos(db, alumnoId, evaluacionId, examen);
  if (limite && intentos >= limite) return { status: 409, error: 'Agotaste tus intentos. Solicita revisión a tu docente.', intentos, max_intentos: limite };
  const completadas = await cargarAvance(db, correo, moduloId, examen.numero, true);
  if (Array.from({ length: examen.numero - 1 }, (_, i) => i + 1).some(n => !completadas.has(n))) return { status: 403, error: 'Completa todas las lecciones anteriores antes de evaluar.' };
  const [resultado] = await db.query('INSERT INTO RESULTADO (evaluacion_id, alumno_id, puntaje) VALUES (?, ?, ?)', [evaluacionId, alumnoId, puntaje]);
  await db.query('INSERT INTO intentos_evaluacion (solicitud_id, alumno_id, evaluacion_id, resultado_id, respuestas_hash) VALUES (?, ?, ?, ?, ?)', [solicitudId, alumnoId, evaluacionId, resultado.insertId, hash]);
  if (aprobado) {
    completadas.add(examen.numero);
    await db.query(`INSERT INTO contenidos_completados (correo, modulo_id, contenido_id) VALUES ?
      ON DUPLICATE KEY UPDATE fecha_completado = contenidos_completados.fecha_completado`, [[...completadas].map(n => [correo, moduloId, n])]);
    await db.query(`INSERT INTO progreso_modulos (correo, modulo_id, progreso_actual) VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE progreso_actual = VALUES(progreso_actual)`, [correo, moduloId, completadas.size]);
  }
  return { ...respuesta, intentos: intentos + 1 };
}

export async function ampliarIntento(db, { alumnoId, moduloId, responsable, rol, motivo }) {
  const examen = evaluacionGuiada(moduloId);
  if (!examen?.maxIntentos || typeof motivo !== 'string' || motivo.trim().length < 10 || motivo.length > 500) return { status: 400, error: 'Selecciona una evaluación con límite e indica un motivo de 10 a 500 caracteres.' };
  const [[alumno]] = await db.query('SELECT alumno_id FROM ALUMNO WHERE alumno_id = ? FOR UPDATE', [alumnoId]);
  if (!alumno) return { status: 404, error: 'Alumno no encontrado.' };
  const evaluacionId = await buscarEvaluacionGuiada(db, examen);
  if (!evaluacionId) return { status: 404, error: 'Evaluación no encontrada.' };
  const [[estado]] = await db.query('SELECT COUNT(*) AS intentos, MAX(puntaje) AS mejor FROM RESULTADO WHERE alumno_id = ? AND evaluacion_id = ?', [alumnoId, evaluacionId]);
  const limite = await limiteIntentos(db, alumnoId, evaluacionId, examen);
  if (estado.intentos < limite || (estado.mejor !== null && estado.mejor * 100 >= examen.minimo * examen.puntajeMaximo)) return { status: 409, error: 'El alumno aún tiene intentos disponibles o ya aprobó la evaluación.' };
  await db.query('INSERT INTO ampliaciones_evaluacion (alumno_id, evaluacion_id, responsable, rol, motivo) VALUES (?, ?, ?, ?, ?)', [alumnoId, evaluacionId, responsable, rol, motivo.trim()]);
  return { status: 200, mensaje: 'Se autorizó un intento adicional. El historial se conserva.', max_intentos: limite + 1 };
}
