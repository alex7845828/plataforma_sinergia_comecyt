import { registrarIntento, limiteIntentos } from "../services/intentosEvaluacion.js";
import { cargarAvance } from "./progresoController.js";
import { pool } from "../config/database.js";
import { verifyAlumno } from "../middleware/auth.js";
import { idEnConflicto } from "../services/catalogo.js";
import {
  evaluacionGuiada, buscarEvaluacionGuiada, mejorPuntaje, modulosVistaPrevia
} from "../services/evaluacionesGuiadas.js";

async function obtenerContexto(req, res, next) {
  const evaluacion = evaluacionGuiada(Number(req.params.modulo_id));
  if (!evaluacion) return res.status(404).json({ error: "Evaluación no encontrada." });

  const [[modulo]] = await pool.query("SELECT titulo FROM MODULO WHERE modulo_id = ?", [evaluacion.moduloId]);
  if (!modulo || idEnConflicto(evaluacion.moduloId, modulo.titulo)) {
    return res.status(409).json({ error: "El catálogo de MySQL requiere revisión antes de continuar." });
  }

  const [[alumno]] = await pool.query("SELECT alumno_id FROM ALUMNO WHERE correo = ?", [req.user.correo]);
  if (!alumno) return res.status(404).json({ error: "Alumno no encontrado." });

  const vistaPrevia = modulosVistaPrevia(req).includes(evaluacion.moduloId);
  if (!vistaPrevia) {
    const completadas = await cargarAvance(pool, req.user.correo, evaluacion.moduloId, evaluacion.numero);
    if (Array.from({ length: evaluacion.numero - 1 }, (_, i) => i + 1).some(n => !completadas.has(n))) {
      return res.status(403).json({ error: "Completa todas las lecciones antes de presentar la evaluación." });
    }
  }

  const evaluacionId = await buscarEvaluacionGuiada(pool, evaluacion);
  if (!evaluacionId) return res.status(503).json({ error: "La evaluación aún no está disponible." });
  req.evaluacionGuiada = { alumnoId: alumno.alumno_id, evaluacionId, evaluacion, vistaPrevia };
  next();
}

async function obtenerPreguntas(req, res) {
  const { alumnoId, evaluacionId, evaluacion, vistaPrevia } = req.evaluacionGuiada;
  const puntaje = vistaPrevia ? null : await mejorPuntaje(pool, alumnoId, evaluacionId);
  const [[fila]] = await pool.query('SELECT COUNT(*) AS intentos FROM RESULTADO WHERE alumno_id = ? AND evaluacion_id = ?', [alumnoId, evaluacionId]);
  return res.json({ preguntas: evaluacion.publicas, minimo: evaluacion.minimo, puntaje_maximo: evaluacion.puntajeMaximo,
    max_intentos: vistaPrevia ? null : await limiteIntentos(pool, alumnoId, evaluacionId, evaluacion), intentos: vistaPrevia ? 0 : fila.intentos, puntaje,
    aprobado: puntaje !== null && puntaje * 100 >= evaluacion.minimo * evaluacion.puntajeMaximo });
}

async function guardarIntento(req, res) {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const resultado = await registrarIntento(db, { alumnoId: req.evaluacionGuiada.alumnoId, correo: req.user.correo,
      moduloId: req.evaluacionGuiada.evaluacion.moduloId, respuestas: req.body?.respuestas,
      solicitudId: req.body?.solicitud_id, vistaPrevia: req.evaluacionGuiada.vistaPrevia });
    if (resultado.status === 200) await db.commit(); else await db.rollback();
    return res.status(resultado.status).json(resultado);
  } catch (error) {
    await db.rollback();
    if (error.code === 'ER_NO_SUCH_TABLE') return res.status(503).json({ error: 'El seguimiento requiere preparación del servidor.' });
    throw error;
  } finally { db.release(); }
}

export const consultarEvaluacionGuiada = [verifyAlumno, obtenerContexto, obtenerPreguntas];
export const enviarEvaluacionGuiada = [verifyAlumno, obtenerContexto, guardarIntento];
