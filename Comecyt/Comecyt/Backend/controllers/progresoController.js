import { describirEstadoCurso } from "../services/estadoCurso.js";
import { pool } from "../config/database.js";
import { normalizarAvance } from "../services/avance.js";
import { modulosAprobados } from "../services/acreditacion.js";
import { catalogo, idEnConflicto } from "../services/catalogo.js";
import { modulosVistaPrevia } from "../services/evaluacionesGuiadas.js";

const MENSAJE_CONFLICTO = "El catálogo de MySQL requiere revisión antes de continuar.";

function calcularPorcentaje(completados, total) {
  return total > 0 ? Math.round(completados * 100 / total) : 0;
}

export async function consultarProgreso(req, res) {
  const { correo } = req.user;
  if (!correo) return res.status(403).json({ error: "La sesión no tiene correo" });

  const db = await pool.getConnection();
  try {
  await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
  await db.query('START TRANSACTION READ ONLY');
  const [modulosDb] = await db.query(`
    SELECT m.modulo_id, m.titulo, m.descripcion, m.total_contenidos,
           COALESCE(p.progreso_actual, 0) AS progreso_guardado
    FROM MODULO m
    LEFT JOIN progreso_modulos p ON p.modulo_id = m.modulo_id AND p.correo = ?
  `, [correo]);
  if (modulosDb.length !== catalogo.length || catalogo.some(c => !modulosDb.some(m => m.modulo_id === c.id && m.total_contenidos === c.lecciones.length)) || modulosDb.some(modulo => idEnConflicto(modulo.modulo_id, modulo.titulo))) {
    return res.status(409).json({ error: MENSAJE_CONFLICTO });
  }
  const [registros] = await db.query(
    "SELECT modulo_id, contenido_id FROM contenidos_completados WHERE correo = ?", [correo]
  );
  const [[alumno]] = await db.query("SELECT alumno_id FROM ALUMNO WHERE correo = ?", [correo]);
  const aprobados = alumno ? await modulosAprobados(db, alumno.alumno_id) : new Set();

  const [certificados] = await db.query('SELECT modulo_id FROM CERTIFICADO WHERE alumno_id = ?', [alumno?.alumno_id ?? 0]);
  const [[ultimaActividad]] = await db.query('SELECT modulo_id, contenido_id, fecha_completado FROM contenidos_completados WHERE correo = ? ORDER BY fecha_completado DESC, modulo_id DESC, contenido_id DESC LIMIT 1', [correo]);
  const vistaPrevia = modulosVistaPrevia(req);
  const contenidosCompletados = [];
  const orden = new Map(catalogo.map(({ id }, index) => [id, index]));
  modulosDb.sort((a, b) => (orden.get(a.modulo_id) ?? Infinity) - (orden.get(b.modulo_id) ?? Infinity) || a.modulo_id - b.modulo_id);
  const modulos = modulosDb.map(({ progreso_guardado, ...modulo }) => {
    const lecciones = normalizarAvance(
      registros.filter(registro => registro.modulo_id === modulo.modulo_id).map(registro => registro.contenido_id),
      progreso_guardado,
      modulo.total_contenidos
    );
    for (const contenido_id of lecciones) {
      contenidosCompletados.push({ modulo_id: modulo.modulo_id, contenido_id });
    }
    const progreso_actual = lecciones.size;
    let siguiente_numero = 1;
    while (lecciones.has(siguiente_numero)) siguiente_numero += 1;
    return {
      ...modulo,
      ...describirEstadoCurso(lecciones, modulo.total_contenidos, aprobados.has(modulo.modulo_id), certificados.some(c => c.modulo_id === modulo.modulo_id)),
      contenidos_completados: [...lecciones].sort((a, b) => a - b),
      vista_previa: vistaPrevia.includes(modulo.modulo_id),
      progreso_actual,
      constancia_disponible: !vistaPrevia.includes(modulo.modulo_id) && progreso_actual === modulo.total_contenidos && aprobados.has(modulo.modulo_id),
      porcentaje: calcularPorcentaje(progreso_actual, modulo.total_contenidos),
      siguiente_numero: siguiente_numero <= modulo.total_contenidos ? siguiente_numero : null
    };
  });

  const total = modulos.reduce((suma, modulo) => suma + modulo.total_contenidos, 0);
  const estadisticas = {
    modulos_completados: modulos.filter(modulo => modulo.porcentaje === 100).length,
    total_modulos: modulos.length,
    contenidos_completados: contenidosCompletados.length,
    total_contenidos: total,
    porcentaje_general: calcularPorcentaje(contenidosCompletados.length, total)
  };
  await db.commit();
  return res.set('Cache-Control', 'no-store').json({ modulos, contenidosCompletados, estadisticas, ultima_actividad: ultimaActividad ?? null, actualizado_en: new Date().toISOString(), modulos_vista_previa: vistaPrevia });
  } finally { try { await db.rollback(); } finally { db.release(); } }
}

export async function cargarAvance(db, correo, moduloId, total, bloquear = false) {
  const [registros] = await db.query(
    `SELECT contenido_id FROM contenidos_completados WHERE correo = ? AND modulo_id = ?${bloquear ? ' FOR UPDATE' : ''}`, [correo, moduloId]
  );
  const [[avance]] = await db.query(
    `SELECT progreso_actual FROM progreso_modulos WHERE correo = ? AND modulo_id = ?${bloquear ? ' FOR UPDATE' : ''}`, [correo, moduloId]
  );
  return normalizarAvance(registros.map(registro => registro.contenido_id), avance?.progreso_actual ?? 0, total);
}

export async function obtenerLeccion(req, res) {
  const { correo } = req.user;
  if (!correo) return res.status(403).json({ error: "La sesión no tiene correo" });

  const [[leccion]] = await pool.query(`
    SELECT c.*, m.total_contenidos, m.titulo AS titulo_modulo
    FROM CONTENIDO c JOIN MODULO m ON m.modulo_id = c.modulo_id
    WHERE c.modulo_id = ? AND c.numero = ?
  `, [req.params.modulo_id, req.params.numero]);
  if (!leccion) return res.status(404).json({ error: "Lección no encontrada" });
  if (idEnConflicto(leccion.modulo_id, leccion.titulo_modulo)) {
    return res.status(409).json({ error: MENSAJE_CONFLICTO });
  }

  const vista_previa = modulosVistaPrevia(req).includes(leccion.modulo_id);
  if (!vista_previa && leccion.numero > 1) {
    const completadas = await cargarAvance(pool, correo, leccion.modulo_id, leccion.total_contenidos);
    if (!completadas.has(leccion.numero) && Array.from({ length: leccion.numero - 1 }, (_, i) => i + 1).some(n => !completadas.has(n))) {
      return res.status(403).json({ error: "Completa la lección anterior primero" });
    }
  }
  return res.json({ ...leccion, vista_previa, completado: completadas.has(leccion.numero) });
}

export async function guardarAvance(req, res) {
  const { correo } = req.user;
  if (!correo) return res.status(403).json({ error: "La sesión no tiene correo" });

  const moduloId = Number(req.body.modulo_id);
  // Las lecciones anteriores al catálogo enviaban su número como progreso_actual.
  const numero = Number(req.body.contenido_id ?? req.body.progreso_actual);
  if (!Number.isSafeInteger(moduloId) || moduloId < 1 || !Number.isSafeInteger(numero) || numero < 1) {
    return res.status(400).json({ error: "Indica un módulo y número de lección válidos" });
  }

  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const [[alumno]] = await db.query("SELECT alumno_id FROM ALUMNO WHERE correo = ? FOR UPDATE", [correo]);
    if (!alumno) return res.status(404).json({ error: "Alumno no encontrado" });

    const [[modulo]] = await db.query("SELECT titulo, total_contenidos FROM MODULO WHERE modulo_id = ?", [moduloId]);
    const [[leccion]] = await db.query(
      "SELECT numero FROM CONTENIDO WHERE modulo_id = ? AND numero = ?", [moduloId, numero]
    );
    if (!modulo || !leccion || numero > modulo.total_contenidos) {
      return res.status(404).json({ error: "Lección no encontrada" });
    }

    if (idEnConflicto(moduloId, modulo.titulo)) {
      return res.status(409).json({ error: MENSAJE_CONFLICTO });
    }

    const completadas = await cargarAvance(db, correo, moduloId, modulo.total_contenidos);
    if (modulosVistaPrevia(req).includes(moduloId)) {
      return res.json({
        success: true,
        guardado: false,
        vista_previa: true,
        progreso_actual: completadas.size,
        progreso: completadas.size,
        porcentaje: calcularPorcentaje(completadas.size, modulo.total_contenidos)
      });
    }
    if (numero > 1 && !completadas.has(numero) && Array.from({ length: numero - 1 }, (_, i) => i + 1).some(n => !completadas.has(n))) {
      return res.status(403).json({ error: "Completa la lección anterior primero" });
    }

    const leccionCatalogo = catalogo.find(item => item.id === moduloId)?.lecciones[numero - 1];
    if (leccionCatalogo?.evaluacion && !(await modulosAprobados(db, alumno.alumno_id)).has(moduloId)) {
      return res.status(403).json({ error: "Aprueba la evaluación final primero." });
    }

    completadas.add(numero);
    await db.query(`
      INSERT INTO contenidos_completados (correo, modulo_id, contenido_id)
      VALUES ?
      ON DUPLICATE KEY UPDATE fecha_completado = contenidos_completados.fecha_completado
    `, [[...completadas].map(contenido => [correo, moduloId, contenido])]);

    const progreso = completadas.size;
    await db.query(`
      INSERT INTO progreso_modulos (correo, modulo_id, progreso_actual)
      VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE progreso_actual = ?
    `, [correo, moduloId, progreso, progreso]);

    await db.commit();
    return res.json({
      success: true,
      progreso_actual: progreso,
      progreso,
      porcentaje: calcularPorcentaje(progreso, modulo.total_contenidos)
    });
  } finally {
    try {
      await db.rollback();
    } finally {
      db.release();
    }
  }
}
