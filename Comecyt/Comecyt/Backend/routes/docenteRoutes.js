import { puedeAcompanar } from '../services/alcanceDocente.js';
import { pool } from '../config/database.js';
import express from "express";
import { verifyToken, verifyDocente, verifyDocenteOAdmin } from "../middleware/auth.js";
import {
  obtenerDatosDocente,
  obtenerPanelDocente,
  autorizarIntento,
  actualizarDatosDocente,
  cambiarPasswordDocente,
  obtenerDashboardResumen,
  listarAlumnosDocente,
  actualizarAlumnoDocente,
  obtenerTop5Calificaciones,
  listarCalificaciones,
  listarCertificados,
} from "../controllers/docenteController.js";

const router = express.Router();
router.use(verifyToken, verifyDocenteOAdmin);

router.post("/datos", verifyDocente, obtenerDatosDocente);
router.put("/actualizar", verifyDocente, actualizarDatosDocente);
router.put("/password", verifyDocente, cambiarPasswordDocente);
router.get("/panel", obtenerPanelDocente);
router.get("/dashboard-resumen", obtenerDashboardResumen);

// Alumnos y Usuarios
router.get("/usuarios", listarAlumnosDocente);
const asignado = async(req,res,next)=>{
 if(!await puedeAcompanar(pool,req.user,req.params.id))return res.status(403).json({error:'Este alumno no pertenece a tus grupos.'});
 next();
};
router.put("/usuarios/:id", asignado, actualizarAlumnoDocente);
router.post("/alumno/:id/evaluacion/:modulo/ampliar", asignado, autorizarIntento);

// Calificaciones
router.get("/calificaciones/top5", obtenerTop5Calificaciones);
router.get("/calificaciones", listarCalificaciones);

// Certificados
router.get("/certificados", listarCertificados);

export default router;
