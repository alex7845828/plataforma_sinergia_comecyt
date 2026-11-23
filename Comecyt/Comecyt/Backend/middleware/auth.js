import { JWT_SECRET } from "../config/seguridad.js";
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { esSesionAdminAutorizada } from '../config/administrador.js';

dotenv.config();

export const verifyToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Token no proporcionado' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        if ((decoded.rol === 'admin' || decoded.role === 'admin') && !esSesionAdminAutorizada(decoded)) {
            return res.status(403).json({ error: 'La sesión administrativa ya no está autorizada. Inicia sesión de nuevo.' });
        }
        req.user = decoded;
        next();
    } catch (error) {
        console.error('❌ Token inválido:', error.message);
        return res.status(403).json({ error: 'Token inválido o expirado' });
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

export const verifyDocente = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ error: 'No autenticado' });
    }

    if (req.user.rol !== 'docente' && req.user.role !== 'docente') {
        return res.status(403).json({ error: 'Acceso denegado. Se requiere rol de docente' });
    }

    next();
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
