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
router.put("/usuarios/:id", actualizarAlumnoDocente);
router.post("/alumno/:id/evaluacion/:modulo/ampliar", autorizarIntento);

// Calificaciones
router.get("/calificaciones/top5", obtenerTop5Calificaciones);
router.get("/calificaciones", listarCalificaciones);

// Certificados
router.get("/certificados", listarCertificados);

export default router;
