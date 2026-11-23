import { pool } from '../config/database.js';
import { consultarInformeAdmin } from '../services/informeAdmin.js';

export const resumenAdmin = async (req, res) => {
  const { resumen } = await consultarInformeAdmin(pool);
  res.set('Cache-Control', 'no-store').json({ ...resumen,
    alumnos: resumen.totalAlumnos, docentes: resumen.totalDocentes, modulos: resumen.totalModulos,
    certificados: resumen.totalCertificados });
};
export const alumnosAdmin = async (req, res) => {
  const { alumnos } = await consultarInformeAdmin(pool);
  res.set('Cache-Control', 'no-store').json(alumnos);
};
export const modulosAdmin = async (req, res) => {
  const { modulos } = await consultarInformeAdmin(pool);
  res.set('Cache-Control', 'no-store').json(modulos);
};
export const detalleAlumnoAdmin = async (req, res) => {
  const { detalles } = await consultarInformeAdmin(pool);
  const detalle = detalles.get(Number(req.params.id));
  if (!detalle) return res.status(404).json({ error: 'Alumno no encontrado' });
  res.set('Cache-Control', 'no-store').json(detalle);
};
