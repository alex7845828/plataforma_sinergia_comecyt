import { pool } from '../config/database.js';
import { consultarInformeAdmin } from '../services/informeAdmin.js';
import { consultarArchivoCertificado } from '../services/archivoCertificado.js';
try {
  const informe = await consultarInformeAdmin(pool);
  const [certificados] = await pool.query('SELECT alumno_id, modulo_id, ruta_certificado FROM CERTIFICADO');
  const rutas = new Map(certificados.map(c => [`${c.alumno_id}:${c.modulo_id}`, c.ruta_certificado]));
  const incidencias = await Promise.all([...informe.detalles].flatMap(([alumnoId, modulos]) => modulos.filter(m => m.requiere_revision).map(async m => {
    const ruta = rutas.get(`${alumnoId}:${m.modulo_id}`);
    const archivo = ruta ? await consultarArchivoCertificado(ruta) : null;
    const faltaPdf = m.certificado_emitido && !archivo?.archivo_disponible;
    return { alumno_id: alumnoId, modulo_id: m.modulo_id, pendientes: m.lecciones_pendientes,
      constancia_emitida: m.certificado_emitido, constancia_version_anterior: m.constancia_version_anterior,
      contenidos_version_constancia: m.contenidos_version_constancia,
      avance_temario_actual: `${m.progreso_actual}/${m.total_contenidos}`,
      archivo_pdf_disponible: m.certificado_emitido ? !faltaPdf : null,
      detalle: `${m.motivo_revision}${faltaPdf ? ' Falta el PDF original; recupéralo del respaldo de origen.' : ''}` };
  })));
  console.log(JSON.stringify({ fecha: new Date().toISOString(), alumnos: informe.resumen.totalAlumnos, modulos: informe.resumen.totalModulos, incidencias, registros_modificados: 0 }, null, 2));
} catch (error) { console.error(error.code || error.message); process.exitCode = 1; }
finally { await pool.end(); }
