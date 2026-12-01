import { cargarInformeAdmin } from './informeAdmin.js';
import { evaluacionGuiada } from './evaluacionesGuiadas.js';

// Cada evaluación tiene el mismo peso; solo su mejor intento cuenta para el promedio.
export function resumirCalificaciones(resultados) {
  const mejores = new Map();
  const lista = resultados.map(r => {
    const maximo = Number(r.puntaje_maximo);
    const puntaje = r.puntaje === null ? NaN : Number(r.puntaje);
    const valido = maximo > 0 && Number.isFinite(puntaje) && puntaje >= 0 && puntaje <= maximo;
    const porcentaje = valido ? puntaje * 100 / maximo : null;
    if (valido) {
      const key = `${r.alumno_id}:${r.evaluacion_id}`;
      if (!mejores.has(key) || mejores.get(key).porcentaje < porcentaje) mejores.set(key, { ...r, porcentaje });
    }
    return { ...r, puntaje, puntaje_maximo: maximo, porcentaje: porcentaje === null ? null : Math.round(porcentaje * 10) / 10,
      dato_valido: valido };
  });
  const porAlumno = new Map();
  for (const resultado of mejores.values()) {
    if (!porAlumno.has(resultado.alumno_id)) porAlumno.set(resultado.alumno_id, { alumno_id: resultado.alumno_id,
      nombre: resultado.nombre, apellido: resultado.apellido, suma: 0, evaluaciones: 0 });
    const alumno = porAlumno.get(resultado.alumno_id);
    alumno.suma += resultado.porcentaje;
    alumno.evaluaciones += 1;
  }
  const ranking = [...porAlumno.values()].map(({ suma, ...alumno }) => ({ ...alumno,
    promedio: suma / alumno.evaluaciones })).sort((a, b) => b.promedio - a.promedio || a.alumno_id - b.alumno_id);
  return { lista, ranking: ranking.map(a => ({ ...a, promedio: Math.round(a.promedio * 10) / 10 })),
    promedioGeneral: ranking.length ? Math.round(ranking.reduce((s, a) => s + a.promedio, 0) / ranking.length * 10) / 10 : null,
    alumnosEvaluados: ranking.length, registrosInvalidos: lista.filter(r => !r.dato_valido).length };
}

export async function cargarPanelDocente(db, docenteId = null) {
  const informe = await cargarInformeAdmin(db, docenteId);
  const [resultados] = await db.query(`SELECT r.resultado_id, r.alumno_id, a.nombre, a.apellido,
    e.evaluacion_id, e.titulo AS evaluacion, e.modulo_id, m.titulo AS titulo_modulo,
    r.puntaje, e.puntaje AS puntaje_maximo, r.fecha
    FROM RESULTADO r JOIN ALUMNO a ON a.alumno_id = r.alumno_id
    JOIN EVALUACION e ON e.evaluacion_id = r.evaluacion_id JOIN MODULO m ON m.modulo_id = e.modulo_id
    ORDER BY r.fecha DESC, r.resultado_id DESC`);
  const visibles = new Set(informe.alumnos.map(a=>a.alumno_id));
  const resultadosVisibles = resultados.filter(r=>visibles.has(r.alumno_id));
  const notas = resumirCalificaciones(resultadosVisibles);
  const [ampliaciones] = await db.query('SELECT alumno_id, evaluacion_id, COUNT(*) AS extras FROM ampliaciones_evaluacion GROUP BY alumno_id, evaluacion_id');
  const extras = new Map(ampliaciones.map(a => [`${a.alumno_id}:${a.evaluacion_id}`, a.extras]));
  const porEvaluacion = new Map();
  for (const r of resultadosVisibles) {
    const key = `${r.alumno_id}:${r.evaluacion_id}`;
    const anterior = porEvaluacion.get(key) ?? { intentos: 0, mejor: -Infinity };
    anterior.intentos += 1; anterior.mejor = Math.max(anterior.mejor, r.puntaje);
    porEvaluacion.set(key, anterior);
  }
  notas.lista = notas.lista.map(r => {
    const examen = evaluacionGuiada(r.modulo_id);
    const key = `${r.alumno_id}:${r.evaluacion_id}`;
    const estado = porEvaluacion.get(key);
    const limite = examen?.maxIntentos ? examen.maxIntentos + (extras.get(key) ?? 0) : null;
    return { ...r, puede_autorizar_intento: Boolean(limite && estado.intentos >= limite && estado.mejor * 100 < examen.minimo * examen.puntajeMaximo) };
  });
  return { resumen: { ...informe.resumen, promedioGeneral: notas.promedioGeneral,
      alumnosEvaluados: notas.alumnosEvaluados, registrosInvalidos: notas.registrosInvalidos,
      top3Alumnos: notas.ranking.slice(0, 3), progresoAlumnos: informe.alumnos,
      alcance: docenteId === null ? 'Seguimiento general de la plataforma' : 'Alumnos asignados a tus grupos',
      criterio_promedio: 'Promedio por alumno del mejor intento de cada evaluación, en escala de 0 a 100. Promedio general entre alumnos evaluados.' },
    alumnos: informe.alumnos, modulos: informe.modulos, calificaciones: notas.lista, top5: notas.ranking.slice(0, 5) };
}

export async function consultarPanelDocente(pool, docenteId = null) {
  const db = await pool.getConnection();
  try {
    await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await db.query('START TRANSACTION READ ONLY');
    const panel = await cargarPanelDocente(db, docenteId);
    await db.commit();
    return panel;
  } catch (error) { await db.rollback(); throw error; }
  finally { db.release(); }
}
