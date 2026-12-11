import { pool } from '../config/database.js';
export async function alumnoActual(req, res, next) {
  const [[alumno]] = await pool.query('SELECT alumno_id, correo FROM ALUMNO WHERE alumno_id = ? AND correo = ?', [req.user.id, req.user.correo]);
  if (!alumno) return res.status(401).json({ error: 'Tu cuenta cambió o ya no está disponible. Inicia sesión nuevamente.', codigo: 'SESION_VENCIDA' });
  req.alumno = alumno;
  next();
}
