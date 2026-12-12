import { esAdmin, alumnosAsignados, puedeAcompanar } from '../services/alcanceDocente.js';
import { consultarArchivoCertificado } from "../services/archivoCertificado.js";
import { cambiarClaveDocente } from "../services/claveDocente.js";
import { consultarPanelDocente } from "../services/panelDocente.js";
import { ampliarIntento } from "../services/intentosEvaluacion.js";
export { actualizarAlumnoAdmin as actualizarAlumnoDocente } from "./adminController.js";
export async function listarAlumnosDocente(req,res) {
  const panel=await consultarPanelDocente(pool,esAdmin(req.user)?null:req.user.id);
  res.set('Cache-Control','no-store').json(panel.alumnos);
}
import { pool } from "../config/database.js";

// 🔹 Obtener datos del docente
export const obtenerDatosDocente = async (req, res) => {
  try {
    const docenteId = req.user.id;

    if (!docenteId) {
      return res.status(400).json({ error: "Sesión sin identificador de docente" });
    }

    const [rows] = await pool.query(
      "SELECT docente_id, nombre, apellido, correo FROM DOCENTE WHERE docente_id = ?",
      [docenteId]
    );

    if (rows.length === 0)
      return res.status(404).json({ error: "Docente no encontrado" });

    res.json({ docente: rows[0] });
  } catch (err) {
    console.error("Error en obtenerDatosDocente:", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
};

// 🔹 Actualizar nombre / apellido / correo
export const actualizarDatosDocente = async (req, res) => {
  const { nombre, apellido, correo } = req.body;
  if (typeof nombre !== 'string' || !nombre.trim() || typeof apellido !== 'string' || !apellido.trim() || typeof correo !== 'string' || nombre.trim().length > 100 || apellido.trim().length > 100 || correo.trim().length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) return res.status(400).json({ error: 'Completa tu nombre, apellido y un correo válido.' });
  try {
    const [resultado] = await pool.query('UPDATE DOCENTE SET nombre = ?, apellido = ?, correo = ? WHERE docente_id = ?', [nombre.trim(), apellido.trim(), correo.trim().toLowerCase(), req.user.id]);
    if (!resultado.affectedRows) return res.status(404).json({ error: 'Docente no encontrado' });
    const [[docente]] = await pool.query('SELECT docente_id, nombre, apellido, correo FROM DOCENTE WHERE docente_id = ?', [req.user.id]);
    res.json({ mensaje: 'Datos actualizados correctamente', docente });
  } catch (error) { res.status(error.code === 'ER_DUP_ENTRY' ? 409 : 500).json({ error: error.code === 'ER_DUP_ENTRY' ? 'Este correo ya está en uso.' : 'No se pudieron guardar los datos.' }); }
};

// 🔹 Cambiar contraseña del docente
export const cambiarPasswordDocente = async (req, res) => {
  const { password_actual, nueva_contrasena } = req.body ?? {};
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const resultado = await cambiarClaveDocente(db, req.user.id, password_actual, nueva_contrasena);
    await db.commit();
    return res.status(resultado.status).json(resultado);
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
};


// -------- DASHBOARD DOCENTE --------
// GET /api/docente/dashboard-resumen
export const obtenerDashboardResumen = async (req, res) => {
  const panel = await consultarPanelDocente(pool,esAdmin(req.user)?null:req.user.id);
  res.set('Cache-Control', 'no-store').json(panel.resumen);
};

// -------- USUARIOS (ALUMNOS) --------
// GET /api/docente/usuarios


// PUT /api/docente/usuarios/:id


// -------- CALIFICACIONES --------
// GET /api/docente/calificaciones/top5
export const obtenerTop5Calificaciones = async (req, res) => {
  const panel = await consultarPanelDocente(pool,esAdmin(req.user)?null:req.user.id);
  res.set('Cache-Control', 'no-store').json(panel.top5);
};

// GET /api/docente/calificaciones
export const listarCalificaciones = async (req, res) => {
  const panel = await consultarPanelDocente(pool,esAdmin(req.user)?null:req.user.id);
  res.set('Cache-Control', 'no-store').json(panel.calificaciones);
};

// -------- CERTIFICADOS --------

// GET /api/docente/certificados
export const listarCertificados = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT
         c.certificado_id,
         a.alumno_id,
         a.nombre,
         a.apellido,
         c.modulo_id,
         m.titulo AS titulo_modulo,
         c.fecha_emision,
         c.ruta_certificado
       FROM CERTIFICADO c
       JOIN ALUMNO a ON a.alumno_id = c.alumno_id
       JOIN MODULO m ON m.modulo_id = c.modulo_id
       ORDER BY c.fecha_emision DESC`
    );

    const permitidos=esAdmin(req.user)?null:new Set(await alumnosAsignados(pool,req.user.id));
    const mapped = await Promise.all(rows.filter(r=>!permitidos||permitidos.has(r.alumno_id)).map(async ({ ruta_certificado, ...certificado }) => ({
      ...certificado, ...await consultarArchivoCertificado(ruta_certificado)
    })));

    res.json(mapped);
  } catch (error) {
    console.error("Error en listarCertificados:", error);
    res.status(500).json({
      message: "Error al obtener certificados",
      error: error.message,
    });
  }
};

export const obtenerPanelDocente = async (req, res) => {
  res.set("Cache-Control", "no-store").json(await consultarPanelDocente(pool,esAdmin(req.user)?null:req.user.id));
};

export async function autorizarIntento(req, res) {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const resultado = await ampliarIntento(db, { alumnoId: Number(req.params.id), moduloId: Number(req.params.modulo),
      responsable: req.user.correo, rol: req.user.rol || req.user.role, motivo: req.body.motivo });
    if (resultado.status === 200) await db.commit(); else await db.rollback();
    return res.status(resultado.status).json(resultado);
  } catch (error) { await db.rollback(); throw error; }
  finally { db.release(); }
}
