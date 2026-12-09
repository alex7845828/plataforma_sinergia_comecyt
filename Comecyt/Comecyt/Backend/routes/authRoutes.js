import { limitarAcceso } from '../middleware/limitarAcceso.js';
import { versionSesion } from '../services/alcanceDocente.js';
import recuperacionRoutes from './recuperacion.js';
import { validarRegistro } from '../middleware/validarRegistro.js';
import { JWT_SECRET } from "../config/seguridad.js";
console.log('🔥 [AUTH.JS] ARCHIVO CARGANDO...');

import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../config/database.js";
import { ADMIN_USUARIO, ADMIN_PASSWORD_HASH, ADMIN_VERSION } from "../config/administrador.js";
import { configurarAdministrador } from "../services/administrador.js";

import {
    loginDocente,
    getAdminData,
    updateAdminData,
    getAllUsers,
    deleteUser
} from "../controllers/authController.js";
import { verifyToken, verifyAdmin } from "../middleware/auth.js";

const router = express.Router();
router.use(recuperacionRoutes);
router.use(["/login", "/login-universal", "/login/docente"], limitarAcceso({ limite: 300 }));

console.log('🔥 [AUTH ROUTES] Cargando rutas de auth...');

router.get('/sesion',verifyToken,async(req,res)=>{
 const rol=req.user.rol||req.user.role;
 if(rol==='admin')return res.json({role:rol,user:{id:req.user.id,correo:ADMIN_USUARIO,rol,nombre:'Administrador'}});
 const tabla=rol==='alumno'?'ALUMNO':'DOCENTE';const columna=rol==='alumno'?'alumno_id':'docente_id';
 const [[cuenta]]=await pool.query(`SELECT ${columna} AS id,nombre,apellido,correo FROM ${tabla} WHERE ${columna}=?`,[req.user.id]);
 if(!cuenta)return res.status(401).json({error:'Cuenta no disponible.',codigo:'SESION_VENCIDA'});
 res.json({role:rol,user:{...cuenta,rol}});
});

// ✅ RUTA DE PRUEBA - Para verificar que el router se monta
router.get('/test', (req, res) => {
    console.log('✅ GET /api/auth/test funciona');
    res.json({ msg: 'Auth routes funcionando' });
});

// ✅ REGISTRO - Guarda en la tabla correcta según el rol
router.post('/registrar', (req,res,next) => ['admin','docente'].includes(req.body?.rol) ? res.status(403).json({ message: 'Las cuentas docentes y administrativas se gestionan desde administración.' }) : validarRegistro(req,res,next), async (req, res) => {
    try {
        const { contraseña, rol, telefono } = req.body;
        const nombre = typeof req.body.nombre === 'string' ? req.body.nombre.trim() : '';
        const apellido = typeof req.body.apellido === 'string' ? req.body.apellido.trim() : '';
        const correo = typeof req.body.correo === 'string' ? req.body.correo.trim().toLowerCase() : '';

        if (rol === 'admin') {
            return res.status(403).json({ message: 'Las cuentas docentes y administrativas se gestionan desde administración.' });
        }
        if (!['alumno', 'docente'].includes(rol)) {
            return res.status(400).json({ message: 'Rol no válido' });
        }

        console.log('📝 [REGISTRO] Datos recibidos:', { correo, rol, telefono });

        if (!nombre || !apellido || !correo || typeof contraseña !== "string" || !contraseña || !rol) {
            return res.status(400).json({ message: 'Todos los campos son obligatorios' });
        }

        // ✅ CORREGIDO: Tu tabla usuarios usa alumno_id, no id
        const [existeUsuario] = await pool.query('SELECT alumno_id FROM usuarios WHERE correo =?', [correo]);
        const [existeDocente] = await pool.query('SELECT docente_id FROM DOCENTE WHERE correo =?', [correo]);
        const [existeAlumno] = await pool.query('SELECT alumno_id FROM ALUMNO WHERE correo =?', [correo]);
        const [existeAdmin] = await pool.query('SELECT admin_id FROM ADMINISTRADOR WHERE usuario =?', [correo]);

        if (existeUsuario.length > 0 || existeDocente.length > 0 || existeAlumno.length > 0 || existeAdmin.length > 0) {
            return res.status(400).json({ message: 'El correo ya está registrado' });
        }

        const hash = await bcrypt.hash(contraseña, 10);
        let result;

        // ✅ GUARDAR EN LA TABLA CORRECTA SEGÚN EL ROL
        if (rol === 'alumno') {
            [result] = await pool.query(
                'INSERT INTO ALUMNO (nombre, apellido, correo, contraseña, telefono) VALUES (?,?,?,?,?)',
                [nombre, apellido, correo, hash, telefono || '']
            );
            console.log('✅ [REGISTRO] Alumno guardado en tabla ALUMNO:', correo);
        }
        else if (rol === 'docente') {
            // ✅ AHORA SÍ INCLUYE telefono porque tu tabla ya lo tiene
            [result] = await pool.query(
                'INSERT INTO DOCENTE (nombre, apellido, correo, contraseña, telefono) VALUES (?,?,?,?,?)',
                [nombre, apellido, correo, hash, telefono || '']
            );
            console.log('✅ [REGISTRO] Docente guardado en tabla DOCENTE:', correo);
        }
        else {
            return res.status(400).json({ message: 'Rol no válido' });
        }

        res.json({
            message: 'Usuario registrado exitosamente',
            id: result.insertId,
            rol: rol
        });
    } catch (error) {
        console.error('💥 [REGISTRO] Error completo:', error);
        console.error('💥 [REGISTRO] SQL Message:', error.sqlMessage);
        res.status(error.code === 'ER_DUP_ENTRY' ? 409 : 500).json({ message: error.code === 'ER_DUP_ENTRY' ? 'El correo ya está registrado' : 'Error al registrar usuario' });
    }
});

// ✅ LOGIN PRINCIPAL - Busca en usuarios, DOCENTE, ADMINISTRADOR y ALUMNO
router.post(["/login", "/login-universal"], async (req, res) => {
    const { contraseña, rol } = req.body;
    const correo = typeof req.body.correo === "string" ? req.body.correo.trim().toLowerCase() : req.body.correo;

    if (typeof correo !== 'string' || typeof contraseña !== 'string' || !correo || !contraseña || correo.length>150 || Buffer.byteLength(contraseña)>72) {
        return res.status(400).json({ error: 'Usuario y contraseña son obligatorios' });
    }

    try {
        if (correo === ADMIN_USUARIO) {
            if ((rol && rol !== 'admin') || !await bcrypt.compare(contraseña, ADMIN_PASSWORD_HASH)) {
                return res.status(401).json({ error: 'Credenciales inválidas' });
            }
            const user = await configurarAdministrador(pool);
            const token = jwt.sign(
                { id: user.id, rol: 'admin', correo: ADMIN_USUARIO, adminVersion: ADMIN_VERSION },
                JWT_SECRET,
                { expiresIn: '24h' }
            );
            return res.json({ token, user, role: 'admin', success: true });
        }
        if (rol === 'admin') {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }
        let user = null;

        let [users] = await pool.query("SELECT alumno_id as id, nombre, apellido, correo, contraseña, 'alumno' as rol, 'ALUMNO' as tabla FROM ALUMNO WHERE correo = ?", [correo]);
        if (users.length) user = users[0];

        // 2. Si no está, buscar en DOCENTE
        if (!user) {
            [users] = await pool.query(
                "SELECT docente_id as id, nombre, apellido, correo, contraseña, 'docente' as rol, 'DOCENTE' as tabla FROM DOCENTE WHERE correo =?",
                [correo]
            );
            if (users.length > 0) {
                user = users[0];
                console.log("✅ Usuario encontrado en DOCENTE:", user.correo, "Rol:", user.rol);
            }
        }

        // 3. Si no está, buscar en ADMINISTRADOR
        if (!user) {
            [users] = await pool.query(
                "SELECT admin_id as id, nombre, apellido, usuario as correo, contraseña, 'admin' as rol, 'ADMINISTRADOR' as tabla FROM ADMINISTRADOR WHERE usuario =?",
                [correo]
            );
            if (users.length > 0) {
                user = users[0];
                console.log("✅ Usuario encontrado en ADMINISTRADOR:", user.correo, "Rol:", user.rol);
            }
        }

        // 4. Si no está, buscar en ALUMNO
        if (!user) {
            [users] = await pool.query(
                "SELECT alumno_id as id, nombre, apellido, correo, contraseña, 'alumno' as rol, 'ALUMNO' as tabla FROM ALUMNO WHERE correo =?",
                [correo]
            );
            if (users.length > 0) {
                user = users[0];
                console.log("✅ Usuario encontrado en ALUMNO:", user.correo, "Rol:", user.rol);
            }
        }

        if (!user || user.rol === 'admin' || (rol && user.rol !== rol)) {
            console.log("❌ Usuario no encontrado en ninguna tabla:", correo);
            return res.status(401).json({ error: "Credenciales inválidas" });
        }

        const validPassword = await bcrypt.compare(contraseña, user.contraseña);
        if (!validPassword) {
            console.log("❌ Contraseña incorrecta para:", correo);
            return res.status(401).json({ error: "Credenciales inválidas" });
        }

        const token = jwt.sign(
            { id: user.id, rol: user.rol, correo: user.correo, sesion_version: await versionSesion(pool,user.rol,user.id) },
            JWT_SECRET,
            { expiresIn: "24h" }
        );

        console.log("✅ Login exitoso para:", user.correo, "Rol:", user.rol, "Tabla:", user.tabla);
        res.json({
            token,
            user: {
                id: user.id,
                nombre: user.nombre,
                apellido: user.apellido,
                correo: user.correo,
                rol: user.rol
            },
            role: user.rol,
            success: true
        });

    } catch (error) {
        console.error("💥 Error en login:", error);
        res.status(500).json({ error: "Error del servidor" });
    }
});

// TUS RUTAS ORIGINALES - NO LAS QUITÉ
router.post('/login/docente', (req,res,next) => { req.body.rol='docente';req.url='/login';router.handle(req,res,next); });

console.log('🔥 [AUTH ROUTES] POST /login/docente registrado');

// RUTAS PROTEGIDAS DE ADMIN
router.get('/admin/datos', verifyToken, verifyAdmin, getAdminData);
router.put('/admin/actualizar', verifyToken, verifyAdmin, updateAdminData);
router.get('/admin/usuarios', verifyToken, verifyAdmin, getAllUsers);
router.delete('/admin/usuarios/:id', verifyToken, verifyAdmin, deleteUser);

// RUTAS TEMPORALES
router.get(['/fix-docente', '/fix-admin', '/fix-saul'], (req, res) =>
    res.status(410).json({ error: 'Esta ruta ya no está disponible.' }));

console.log('🔥 [AUTH ROUTES] Todas las rutas cargadas');

export default router;
