import { pool } from '../config/database.js';
import { consultarInformeAdmin } from '../services/informeAdmin.js';
try {
  const informe = await consultarInformeAdmin(pool);
  const incidencias = [...informe.detalles].flatMap(([alumnoId, modulos]) => modulos.filter(m => m.requiere_revision).map(m => ({ alumno_id: alumnoId, modulo_id: m.modulo_id, pendientes: m.lecciones_pendientes, constancia_emitida: m.certificado_emitido })));
  console.log(JSON.stringify({ fecha: new Date().toISOString(), alumnos: informe.resumen.totalAlumnos, modulos: informe.resumen.totalModulos, incidencias, registros_modificados: 0 }, null, 2));
} catch (error) { console.error(error.code || error.message); process.exitCode = 1; }
finally { await pool.end(); }
