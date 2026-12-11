import { versionSesion } from '../services/alcanceDocente.js';
import { pool } from '../config/database.js';
import { JWT_SECRET } from "../config/seguridad.js";
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { esSesionAdminAutorizada } from '../config/administrador.js';

dotenv.config();

export const verifyToken = async (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Token no proporcionado' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET, {algorithms:['HS256']});
        const rol=decoded.rol||decoded.role;
        if(!['admin','docente','alumno'].includes(rol)||!Number.isInteger(decoded.id)||decoded.id<1||typeof decoded.correo!=='string'||(decoded.rol&&decoded.role&&decoded.rol!==decoded.role))return res.status(401).json({error:'Sesión no válida.',codigo:'SESION_VENCIDA'});
        if ((decoded.rol === 'admin' || decoded.role === 'admin') && !esSesionAdminAutorizada(decoded)) {
            return res.status(403).json({ error: 'La sesión administrativa ya no está autorizada. Inicia sesión de nuevo.', codigo: 'SESION_VENCIDA' });
        }
        if (['alumno','docente'].includes(decoded.rol || decoded.role) &&
            (decoded.sesion_version || 0) !== await versionSesion(pool,decoded.rol || decoded.role,decoded.id)) {
            return res.status(401).json({ error: 'Tu contraseña cambió. Inicia sesión nuevamente.', codigo: 'SESION_VENCIDA' });
        }
        req.user = decoded;
        next();
    } catch (error) {
        console.error('❌ Token inválido:', error.message);
        if (!(error instanceof jwt.JsonWebTokenError)) return next(error);
        return res.status(403).json({ error: 'Token inválido o expirado', codigo: 'SESION_VENCIDA' });
    }
};

export const verifyAdmin = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ error: 'No autenticado' });
    }

    if ((req.user.rol !== 'admin' && req.user.role !== 'admin') || !esSesionAdminAutorizada(req.user)) {
        console.log('❌ Acceso denegado. Rol:', req.user.rol || req.user.role);
        return res.status(403).json({ error: 'Acceso denegado. Se requiere rol de administrador' });
    }

    next();
};

export const verifyDocente = async (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ error: 'No autenticado' });
    }

    if (req.user.rol !== 'docente' && req.user.role !== 'docente') {
        return res.status(403).json({ error: 'Acceso denegado. Se requiere rol de docente' });
    }

    try {
        const [[docente]] = await pool.query('SELECT docente_id, correo FROM DOCENTE WHERE docente_id = ?', [req.user.id ?? null]);
        if (!docente) return res.status(401).json({ error: 'Tu cuenta docente ya no está disponible. Inicia sesión nuevamente.', codigo: 'SESION_VENCIDA' });
        // El ID conserva la sesión al editar el perfil; la identidad de auditoría usa el correo vigente.
        req.user.correo = docente.correo;
        req.docente = docente;
        next();
    } catch (error) { next(error); }
};

export const verifyDocenteOAdmin = (req, res, next) => {
    if (req.user?.rol === 'admin' || req.user?.role === 'admin') return verifyAdmin(req, res, next);
    return verifyDocente(req, res, next);
};

export const verifyAlumno = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ error: 'No autenticado' });
    }

    if (req.user.rol !== 'alumno' && req.user.role !== 'alumno') {
        return res.status(403).json({ error: 'Acceso denegado. Se requiere rol de alumno' });
    }

    next();
};
