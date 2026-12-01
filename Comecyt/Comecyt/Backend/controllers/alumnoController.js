import { pool } from "../config/database.js";
import { modulosEvaluadosEnServidor, modulosVistaPrevia } from "../services/evaluacionesGuiadas.js";
import bcrypt from "bcryptjs";
import { MINIMO_EVALUACION_CLASICA } from "../services/acreditacion.js";

// ===== CONSTANTES =====

// ✅ TOTALES REALES - IGUALES A Inicio.jsx

// ===== REGISTRO - CON DEBUG COMPLETO =====
export const registrarAlumno = async (req, res, next) => {
  const { nombre, apellido, correo, contraseña } = req.body;
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const [ocupado] = await db.query('SELECT correo FROM DOCENTE WHERE correo = ? UNION SELECT correo FROM usuarios WHERE correo = ? UNION SELECT usuario AS correo FROM ADMINISTRADOR WHERE usuario = ?', [correo, correo, correo]);
    if (ocupado.length) { await db.rollback(); return res.status(409).json({ error: 'El correo ya está registrado' }); }
    const hash = await bcrypt.hash(contraseña, 10);
    const [result] = await db.query('INSERT INTO ALUMNO (nombre, apellido, correo, contraseña) VALUES (?,?,?,?)', [nombre, apellido, correo, hash]);
    const [modulos] = await db.query('SELECT modulo_id FROM MODULO');
    if (modulos.length) await db.query('INSERT INTO progreso_modulos (correo, modulo_id, progreso_actual) VALUES ?', [modulos.map(m => [correo, m.modulo_id, 0])]);
    await db.commit();
    res.status(201).json({ mensaje: 'Alumno registrado correctamente', alumno_id: result.insertId, nombre, apellido, correo, modulos_creados: modulos.length, rol: 'alumno' });
  } catch (error) {
    await db.rollback();
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'El correo ya está registrado' });
    next(error);
  } finally { db.release(); }
};

export const obtenerDatosAlumno = async (req, res) => {
  try {
    const correo = req.alumno.correo;
    const [rows] = await pool.query("SELECT alumno_id, nombre, apellido, correo, avatar FROM ALUMNO WHERE correo =?", [correo]);
    if (!rows.length) return res.status(404).json({ error: "Alumno no encontrado" });
    res.json({ alumno: rows[0] });
  } catch (err) {
    console.error("❌ Error al obtener datos:", err);
    res.status(500).json({ error: "Error al obtener datos" });
  }
};

export const actualizarDatosAlumno = async (req, res) => {
  try {
    const { nombre, apellido } = req.body;
    const alumno_id = req.alumno.alumno_id;
    if (typeof nombre !== "string" || !nombre.trim() || typeof apellido !== "string" || nombre.trim().length > 100 || apellido.trim().length > 100) return res.status(400).json({ error: "Indica nombre y apellidos válidos." });
    await pool.query("UPDATE ALUMNO SET nombre =?, apellido =? WHERE alumno_id =?", [nombre, apellido, alumno_id]);
    res.status(200).json({ mensaje: "Perfil actualizado correctamente" });
  } catch (err) {
    console.error("❌ Error al actualizar:", err);
    res.status(500).json({ error: "Error al actualizar" });
  }
};

export const cambiarPasswordAlumno = async (req, res) => {
  const { password_actual, nueva_contrasena } = req.body;
  if (typeof password_actual !== 'string' || typeof nueva_contrasena !== 'string' || nueva_contrasena.length < 6) return res.status(400).json({ error: 'Confirma tu contraseña actual y utiliza al menos 6 caracteres para la nueva.' });
  const [[alumno]] = await pool.query('SELECT contraseña FROM ALUMNO WHERE alumno_id = ?', [req.alumno.alumno_id]);
  if (!await bcrypt.compare(password_actual, alumno.contraseña)) return res.status(401).json({ error: 'La contraseña actual es incorrecta.' });
  const hash = await bcrypt.hash(nueva_contrasena, 12);
  const [resultado] = await pool.query('UPDATE ALUMNO SET contraseña = ? WHERE alumno_id = ? AND contraseña = ?', [hash, req.alumno.alumno_id, alumno.contraseña]);
  if (!resultado.affectedRows) return res.status(409).json({ error: 'Tu cuenta cambió durante la operación. Intenta nuevamente.' });
  return res.json({ mensaje: 'Contraseña actualizada' });
};

// ===== CERTIFICADOS =====
export const obtenerCertificadosAlumno = async (req, res) => {
  try {
    const { correo } = req.user;
    const [rows] = await pool.query(`
      SELECT c.certificado_id, m.titulo AS titulo_modulo, m.modulo_id, c.fecha_emision
      FROM CERTIFICADO c
      JOIN ALUMNO a ON c.alumno_id = a.alumno_id
      JOIN MODULO m ON c.modulo_id = m.modulo_id
      WHERE a.correo =?
      ORDER BY c.fecha_emision DESC
    `, [correo]);
    res.json({ certificados: rows });
  } catch (err) {
    console.error("❌ Error cert:", err);
    res.status(500).json({ error: "Error al obtener certificados" });
  }
};

// ===== EVALUACIÓN =====
export const obtenerIntentosEvaluacion = (req, res) => res.status(410).json({ error: 'Esta ruta fue sustituida por evaluaciones calificadas en el servidor. El historial se conserva.' });

export const guardarResultadoEvaluacion = (req, res) => res.status(410).json({ error: 'Esta ruta fue sustituida por evaluaciones calificadas en el servidor. El historial se conserva.' });

export const reiniciarEvaluacionModulo = (req, res) => res.status(410).json({ error: 'Esta ruta fue sustituida por evaluaciones calificadas en el servidor. El historial se conserva.' });

export const obtenerContenidosCompletados = async (req, res) => {
  try {
    const { correo } = req.user;

    const [rows] = await pool.query(
      `SELECT
          modulo_id,
          contenido_id AS num_contenido
       FROM contenidos_completados
       WHERE correo = ?
       ORDER BY modulo_id, contenido_id`,
      [correo]
    );

    res.json(rows);

  } catch (err) {
    console.error("❌ Error obteniendo contenidos completados:", err);
    res.status(500).json({
      error: "Error obteniendo contenidos completados"
    });
  }
};
