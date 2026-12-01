import { alumnosAsignados } from './alcanceDocente.js';
import { describirEstadoCurso } from "./estadoCurso.js";
import { normalizarAvance } from './avance.js';

const clave = correo => correo.trim().toLowerCase();
const porcentaje = (cantidad, total) => total > 0 ? Math.round(cantidad * 100 / total) : 0;

// El mismo criterio de lecciones completadas que utiliza el área del alumno.
export function construirInforme({ alumnos, docentes, modulos, contenidos, completados, guardados, certificados }) {
  const registros = new Map();
  const avances = new Map();
  for (const registro of completados) {
    const key = `${clave(registro.correo)}:${registro.modulo_id}`;
    if (!registros.has(key)) registros.set(key, []);
    registros.get(key).push(Number(registro.contenido_id));
  }
  for (const registro of guardados) avances.set(`${clave(registro.correo)}:${registro.modulo_id}`, Number(registro.progreso_actual));
  const totalContenidos = modulos.reduce((suma, modulo) => suma + Number(modulo.total_contenidos), 0);
  const detalles = new Map();
  const listaAlumnos = alumnos.map(alumno => {
    const detalle = modulos.map(modulo => {
      const key = `${clave(alumno.correo)}:${modulo.modulo_id}`;
      const total = Number(modulo.total_contenidos);
      const lecciones = total > 0 ? normalizarAvance(registros.get(key) ?? [], avances.get(key) ?? 0, total) : new Set();
      const cantidad = lecciones.size;
      const certificado = certificados.find(c => c.alumno_id === alumno.alumno_id && c.modulo_id === modulo.modulo_id);
      const revision = describirEstadoCurso(lecciones, total, true, Boolean(certificado));
      return { requiere_revision: revision.requiere_revision, lecciones_pendientes: revision.lecciones_pendientes, motivo_revision: revision.motivo_revision, modulo_id: modulo.modulo_id, modulo_nombre: modulo.titulo, total_contenidos: total,
        progreso_actual: cantidad, porcentaje: porcentaje(cantidad, total), completado: total > 0 && cantidad === total,
        certificado_emitido: Boolean(certificado), fecha_emision: certificado?.fecha_emision ?? null };
    });
    detalles.set(alumno.alumno_id, detalle);
    const vistos = detalle.reduce((suma, modulo) => suma + modulo.progreso_actual, 0);
    return { ...alumno, nombre_completo: `${alumno.nombre} ${alumno.apellido}`.trim(),
      progreso_m1: detalle.find(m => m.modulo_id === 1)?.progreso_actual ?? 0,
      porcentaje_modulo1: detalle.find(m => m.modulo_id === 1)?.porcentaje ?? 0,
      requiere_revision: detalle.some(m => m.requiere_revision), modulos_revision: detalle.filter(m => m.requiere_revision).map(m => m.modulo_id),
      progreso_general: porcentaje(vistos, totalContenidos), contenidos_completados: vistos,
      total_contenidos: totalContenidos, modulos_completados: detalle.filter(m => m.completado).length,
      modulos_totales: modulos.length, modulo_actual: detalle.find(m => !m.completado)?.modulo_nombre ?? null,
      tiene_certificado: Number(certificados.some(c => c.alumno_id === alumno.alumno_id)) };
  });
  const listaModulos = modulos.map(modulo => {
    const actividad = [...detalles.values()].map(detalle => detalle.find(m => m.modulo_id === modulo.modulo_id)).filter(m => m.progreso_actual > 0);
    const lecciones = contenidos.filter(c => c.modulo_id === modulo.modulo_id);
    return { ...modulo, total_contenidos: Number(modulo.total_contenidos),
      contenidos_lectivos: lecciones.filter(c => c.tipo === 'contenido').length,
      total_evaluaciones: lecciones.filter(c => c.tipo === 'evaluacion').length,
      total_alumnos: actividad.length, historiales_revision: [...detalles.values()].filter(d => d.find(m => m.modulo_id === modulo.modulo_id)?.requiere_revision).length,
      progreso_promedio: actividad.length ? Math.round(actividad.reduce((suma, m) => suma + m.progreso_actual * 100 / m.total_contenidos, 0) / actividad.length * 10) / 10 : 0,
      total_certificados: certificados.filter(c => c.modulo_id === modulo.modulo_id).length };
  });
  return { alumnos: listaAlumnos, modulos: listaModulos, detalles,
    resumen: { totalAlumnos: alumnos.length, totalDocentes: docentes.length, totalModulos: modulos.length,
      totalCertificados: certificados.length, totalContenidos,
      certificadosRecientes: certificados.slice(0, 8),
      resumenContenidos: listaModulos.map(m => ({ modulo_id: m.modulo_id, titulo_modulo: m.titulo,
        total_contenidos: m.contenidos_lectivos, total_evaluaciones: m.total_evaluaciones })),
      actualizado_en: new Date().toISOString(), criterio_avance: 'Lecciones completadas; promedio por módulo entre alumnos con actividad.' } };
}

export async function cargarInformeAdmin(db, docenteId = null) {
  const [alumnos] = await db.query('SELECT alumno_id, nombre, apellido, correo, telefono FROM ALUMNO ORDER BY alumno_id');
  const [docentes] = await db.query('SELECT docente_id FROM DOCENTE');
  const [modulos] = await db.query('SELECT modulo_id, titulo, descripcion, total_contenidos FROM MODULO ORDER BY (modulo_id = 5), modulo_id');
  const [contenidos] = await db.query('SELECT modulo_id, numero, tipo FROM CONTENIDO');
  const [completados] = await db.query('SELECT correo, modulo_id, contenido_id FROM contenidos_completados');
  const [guardados] = await db.query('SELECT correo, modulo_id, progreso_actual FROM progreso_modulos');
  const [certificados] = await db.query(`SELECT c.certificado_id, c.alumno_id, c.modulo_id, c.fecha_emision,
    a.nombre, a.apellido, m.titulo AS titulo_modulo
    FROM CERTIFICADO c LEFT JOIN ALUMNO a ON a.alumno_id = c.alumno_id
    LEFT JOIN MODULO m ON m.modulo_id = c.modulo_id
    ORDER BY c.fecha_emision DESC, c.certificado_id DESC`);
  const asignados = docenteId === null ? null : new Set(await alumnosAsignados(db,docenteId));
  const visibles = asignados ? alumnos.filter(a=>asignados.has(a.alumno_id)) : alumnos;
  const correos = new Set(visibles.map(a=>a.correo));
  return construirInforme({ alumnos:visibles, docentes, modulos, contenidos,
    completados:completados.filter(c=>correos.has(c.correo)), guardados:guardados.filter(c=>correos.has(c.correo)),
    certificados:asignados?certificados.filter(c=>asignados.has(c.alumno_id)):certificados });
}

export async function consultarInformeAdmin(pool) {
  const db = await pool.getConnection();
  try {
    await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await db.query('START TRANSACTION READ ONLY');
    const informe = await cargarInformeAdmin(db);
    await db.commit();
    return informe;
  } catch (error) {
    await db.rollback();
    throw error;
  } finally { db.release(); }
}
