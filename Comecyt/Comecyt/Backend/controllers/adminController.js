import { catalogo, coincideTitulo } from '../services/catalogo.js';
import { actualizarAlumno, eliminarAlumno, eliminarDocente } from "../services/gestionAlumnos.js";
export { resumenAdmin as obtenerDashboardAdmin, alumnosAdmin as listarAlumnosAdmin, modulosAdmin as listarModulosAdmin } from "./informeAdminController.js";
import { pool } from "../config/database.js";
import bcrypt from "bcryptjs";

// ========= REGISTRO ADMINISTRADOR =========
export const crearAdminRegistro = async (req, res) => {
  console.log('📝 [ADMIN] 1. Entró al endpoint /api/admin/registrar');

  try {
    const { nombre, apellido, correo, contraseña } = req.body;

    if (!nombre || !apellido || !correo || !contraseña) {
      console.log('❌ [ADMIN] 3. Faltan campos');
      return res.status(400).json({ message: "Todos los campos son obligatorios" });
    }
    console.log('✅ [ADMIN] 3. Campos OK');

    // PRUEBA 1: Verificar conexión a BD
    console.log('🔍 [ADMIN] 4. Probando conexión a BD...');
    try {
      const [test] = await pool.query("SELECT 1");
      console.log('✅ [ADMIN] 4. Conexión BD OK:', test);
    } catch (dbErr) {
      console.error('💥 [ADMIN] 4. ERROR DE CONEXIÓN BD:', dbErr);
      return res.status(500).json({ message: "Error de conexión a BD: " + dbErr.message });
    }

    // PRUEBA 2: Verificar si existe
    console.log('🔍 [ADMIN] 5. Buscando usuario existente...');
    let existe;
    try {
      [existe] = await pool.query("SELECT admin_id FROM ADMINISTRADOR WHERE usuario =?", [correo]);
      console.log('✅ [ADMIN] 5. Query SELECT OK. Existe:', existe.length > 0);
    } catch (selectErr) {
      console.error('💥 [ADMIN] 5. ERROR EN SELECT:', selectErr);
      return res.status(500).json({ message: "Error al buscar usuario: " + selectErr.message });
    }

    if (existe.length > 0) {
      console.log('❌ [ADMIN] 6. Usuario ya existe');
      return res.status(400).json({ message: "Ya existe un administrador con ese usuario" });
    }

    // PRUEBA 3: Hashear contraseña
    console.log('🔐 [ADMIN] 6. Hasheando contraseña...');
    let hash;
    try {
      hash = await bcrypt.hash(contraseña, 10);
      console.log('✅ [ADMIN] 6. Hash generado:', hash.substring(0, 20) + '...');
    } catch (hashErr) {
      console.error('💥 [ADMIN] 6. ERROR EN BCRYPT:', hashErr);
      return res.status(500).json({ message: "Error al hashear contraseña: " + hashErr.message });
    }

    // PRUEBA 4: Insertar
    console.log('💾 [ADMIN] 7. Ejecutando INSERT...');
    let result;
    try {
      [result] = await pool.query(
        "INSERT INTO ADMINISTRADOR (nombre, apellido, usuario, contraseña) VALUES (?,?,?,?)",
        [nombre, apellido, correo, hash]
      );
      console.log('✅ [ADMIN] 7. INSERT exitoso. ID:', result.insertId);
    } catch (insertErr) {
      console.error('💥 [ADMIN] 7. ERROR EN INSERT:', insertErr);
      console.error('💥 [ADMIN] 7. Error code:', insertErr.code);
      console.error('💥 [ADMIN] 7. Error sqlMessage:', insertErr.sqlMessage);
      return res.status(500).json({ message: "Error al insertar: " + insertErr.sqlMessage });
    }

    console.log('✅ [ADMIN] 8. Registro completado');
    res.status(201).json({ message: "Administrador registrado correctamente", admin_id: result.insertId });

  } catch (error) {
    console.error("💥 [ADMIN] ERROR GENERAL:", error);
    res.status(500).json({ message: "Error general: " + error.message });
  }
};

// ========= REGISTRO DOCENTE =========
export const crearDocenteAdmin = async (req, res) => {
  console.log('📝 [DOCENTE] 1. Entró al endpoint /api/admin/docentes');

  try {
    const { nombre, apellido, correo, contraseña } = req.body;
    if (!nombre || !apellido || !correo || !contraseña) {
      return res.status(400).json({ message: "Nombre, apellido, correo y contraseña son obligatorios" });
    }

    console.log('🔍 [DOCENTE] 3. Verificando si existe correo...');
    const [existe] = await pool.query("SELECT docente_id FROM DOCENTE WHERE correo =?", [correo]);
    console.log('✅ [DOCENTE] 3. Verificación OK. Existe:', existe.length > 0);

    if (existe.length > 0) {
      return res.status(400).json({ message: "Ya existe un docente con ese correo" });
    }

    console.log('🔐 [DOCENTE] 4. Hasheando contraseña...');
    const hash = await bcrypt.hash(contraseña, 10);
    console.log('✅ [DOCENTE] 4. Hash generado');

    console.log('💾 [DOCENTE] 5. Ejecutando INSERT...');
    const [result] = await pool.query(
      "INSERT INTO DOCENTE (nombre, apellido, contraseña, correo) VALUES (?,?,?,?)",
      [nombre, apellido, hash, correo]
    );
    console.log('✅ [DOCENTE] 5. INSERT exitoso. ID:', result.insertId);

    res.status(201).json({ docente_id: result.insertId, nombre, apellido, correo, total_reportes: 0 });
  } catch (error) {
    console.error("💥 [DOCENTE] ERROR:", error);
    res.status(500).json({ message: "Error al crear docente: " + error.message });
  }
};

// ========= REGISTRO ALUMNO DESDE ADMIN =========
export const crearAlumnoAdmin = async (req, res) => {
  console.log('📝 [ALUMNO-ADMIN] 1. Entró al endpoint');
  try {
    const { nombre, apellido, correo, contraseña } = req.body;
    if (!nombre || !apellido || !correo || !contraseña) {
      return res.status(400).json({ message: "Nombre, apellido, correo y contraseña son obligatorios" });
    }
    const [existe] = await pool.query("SELECT alumno_id FROM ALUMNO WHERE correo =?", [correo]);
    if (existe.length > 0) {
      return res.status(400).json({ message: "Ya existe un alumno con ese correo" });
    }
    const hash = await bcrypt.hash(contraseña, 10);
    const [result] = await pool.query(
      "INSERT INTO ALUMNO (nombre, apellido, contraseña, correo) VALUES (?,?,?,?)",
      [nombre, apellido, hash, correo]
    );
    res.status(201).json({ alumno_id: result.insertId, nombre, apellido, correo, progreso_m1: 0 });
  } catch (error) {
    console.error("💥 [ALUMNO-ADMIN] ERROR:", error);
    res.status(500).json({ message: "Error al crear alumno: " + error.message });
  }
};

// ========= RESTO DE FUNCIONES =========
export const obtenerDatosAdmin = async (req, res) => {
  try {
    const { correo } = req.body;
    if (!correo) return res.status(400).json({ error: "Correo requerido" });
    const [rows] = await pool.query("SELECT admin_id, nombre, apellido, usuario FROM ADMINISTRADOR WHERE usuario =?", [correo]);
    if (rows.length === 0) return res.status(404).json({ error: "Administrador no encontrado" });
    res.json({ admin: rows[0] });
  } catch (err) {
    console.error("Error en obtenerDatosAdmin:", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
};

export const actualizarDatosAdmin = async (req, res) => {
  try {
    const { admin_id, nombre, apellido, usuario } = req.body;
    if (!admin_id || !nombre || !apellido || !usuario) return res.status(400).json({ error: "Todos los campos son obligatorios" });
    await pool.query("UPDATE ADMINISTRADOR SET nombre =?, apellido =?, usuario =? WHERE admin_id =?", [nombre, apellido, usuario, admin_id]);
    res.json({ mensaje: "Datos del administrador actualizados correctamente" });
  } catch (err) {
    console.error("Error en actualizarDatosAdmin:", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
};

export const cambiarPasswordAdmin = async (req, res) => {
  try {
    const { admin_id, nueva_contrasena } = req.body;
    if (!admin_id || !nueva_contrasena) return res.status(400).json({ error: "Datos incompletos" });
    const hashed = await bcrypt.hash(nueva_contrasena, 10);
    await pool.query("UPDATE ADMINISTRADOR SET contraseña =? WHERE admin_id =?", [hashed, admin_id]);
    res.json({ mensaje: "Contraseña del administrador actualizada correctamente" });
  } catch (err) {
    console.error("Error en cambiarPasswordAdmin:", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
};





// Cambios de identidad y avance dentro de una transacción.
export const actualizarAlumnoAdmin = async (req, res) => {
  const { nombre, apellido, correo } = req.body;
  if (typeof nombre !== 'string' || !nombre.trim() || typeof apellido !== 'string' || !apellido.trim() || typeof correo !== 'string' || nombre.trim().length > 100 || apellido.trim().length > 100 || correo.trim().length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
    return res.status(400).json({ error: 'Nombre, apellido y correo válido son obligatorios' });
  }
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const resultado = await actualizarAlumno(db, req.params.id, { nombre: nombre.trim(), apellido: apellido.trim(), correo: correo.trim().toLowerCase() });
    if (resultado.status === 200) await db.commit(); else await db.rollback();
    res.status(resultado.status).json(resultado);
  } catch (error) {
    await db.rollback();
    res.status(error.code === 'ER_DUP_ENTRY' ? 409 : 500).json({ error: 'No se pudo actualizar el alumno. No se guardaron cambios parciales.' });
  } finally { db.release(); }
};

export const eliminarAlumnoAdmin = async (req, res) => {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const resultado = await eliminarAlumno(db, req.params.id);
    if (resultado.status === 200) await db.commit(); else await db.rollback();
    res.status(resultado.status).json(resultado);
  } catch {
    await db.rollback();
    res.status(500).json({ error: 'No se pudo eliminar el alumno. No se guardaron cambios parciales.' });
  } finally { db.release(); }
};

export const listarDocentesAdmin = async (req, res) => {
  try {
    const [rows] = await pool.query(`SELECT d.docente_id, d.nombre, d.apellido, d.correo, d.telefono, COUNT(r.reporte_id) AS total_reportes FROM DOCENTE d LEFT JOIN REPORTE r ON r.docente_id = d.docente_id GROUP BY d.docente_id, d.nombre, d.apellido, d.correo, d.telefono ORDER BY d.docente_id`);
    res.json(rows);
  } catch (error) {
    console.error("Error en listarDocentesAdmin:", error);
    res.status(500).json({ message: "Error al obtener docentes" });
  }
};

// El vínculo académico del docente se conserva por su identificador.
export const actualizarDocenteAdmin = async (req, res) => {
  const { nombre, apellido, correo } = req.body;
  if (typeof nombre !== 'string' || !nombre.trim() || typeof apellido !== 'string' || !apellido.trim() || typeof correo !== 'string' || nombre.trim().length > 100 || apellido.trim().length > 100 || correo.trim().length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
    return res.status(400).json({ error: 'Nombre, apellido y correo válido son obligatorios' });
  }
  try {
    const [resultado] = await pool.query('UPDATE DOCENTE SET nombre = ?, apellido = ?, correo = ? WHERE docente_id = ?', [nombre.trim(), apellido.trim(), correo.trim().toLowerCase(), req.params.id]);
    if (!resultado.affectedRows) return res.status(404).json({ error: 'Docente no encontrado' });
    res.json({ message: 'Docente actualizado correctamente' });
  } catch (error) {
    res.status(error.code === 'ER_DUP_ENTRY' ? 409 : 500).json({ error: error.code === 'ER_DUP_ENTRY' ? 'Ese correo ya está en uso' : 'No se pudo actualizar el docente' });
  }
};

export const eliminarDocenteAdmin = async (req, res) => {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const resultado = await eliminarDocente(db, req.params.id);
    if (resultado.status === 200) await db.commit(); else await db.rollback();
    res.status(resultado.status).json(resultado);
  } catch {
    await db.rollback();
    res.status(500).json({ error: 'No se pudo eliminar el docente. No se guardaron cambios parciales.' });
  } finally { db.release(); }
};


export const actualizarModuloAdmin = async (req, res) => {
  const { id } = req.params;
  const { titulo, descripcion } = req.body;
  if (typeof titulo !== 'string' || !titulo.trim() || typeof descripcion !== 'string' || !descripcion.trim()) return res.status(400).json({ message: "Título y descripción son obligatorios" });
  const definicion = catalogo.find(m => m.id === Number(id));
  if (!definicion) return res.status(404).json({ message: 'Módulo no encontrado' });
  if (!coincideTitulo(definicion, titulo)) return res.status(409).json({ message: 'El título debe coincidir con el catálogo del curso. Puedes editar su descripción.' });
  try {
    await pool.query("UPDATE MODULO SET titulo =?, descripcion =? WHERE modulo_id =?", [definicion.titulo, descripcion.trim(), id]);
    res.json({ message: "Módulo actualizado correctamente" });
  } catch (error) {
    console.error("Error en actualizarModuloAdmin:", error);
    res.status(500).json({ message: "Error al actualizar módulo" });
  }
};