import SaludoGestion from '../Components/common/SaludoGestion';
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Award, BookOpen, ChartNoAxesColumn, GraduationCap, Users } from "lucide-react";
import useConsultaDocente from "../hooks/useConsultaDocente";
import { ActualizacionDocente, EstadoConsultaDocente } from "../Components/docente/DocenteUI";
import { PORTADAS_MODULOS } from "../curso/portadasModulos";

export default function InicioDocente() {
  const consulta = useConsultaDocente("/api/docente/panel");
  const [todos, setTodos] = useState(false);
  const panel = consulta.datos;
  return <div className="docente-page gestion-inicio">
    <SaludoGestion docente />
    <header className="experiencia-portada docente-portada"><img className="experiencia-portada__imagen" src={PORTADAS_MODULOS[9].src} alt="" width="900" height="600" /><div className="experiencia-portada__texto"><p className="experiencia-etiqueta"><GraduationCap size={18} aria-hidden="true" /> Enseñar también es acompañar</p><h2>Conecta con cada avance.<br />Acompaña nuevos logros.</h2><p>Consulta el aprendizaje del alumnado, revisa las evaluaciones y mantén tus certificados en orden.</p><Link className="experiencia-boton experiencia-boton--claro" to="/docente/alumnos">Ver alumnos <ArrowRight size={18} aria-hidden="true" /></Link></div><span className="docente-portada__sello">Seguimiento general de la plataforma</span></header>
    <EstadoConsultaDocente {...consulta} />
    {!consulta.cargando && !consulta.error && panel && <>
      <ActualizacionDocente fecha={consulta.actualizado} recargar={consulta.recargar} />
      <section className="docente-cifras" aria-label="Resumen académico">{[
        { titulo: "Alumnos registrados", valor: panel.resumen.totalAlumnos, foto: 5, Icono: Users, ruta: "/docente/alumnos", detalle: "Consultar alumnado" },
        { titulo: "Cursos disponibles", valor: panel.resumen.totalModulos, foto: 8, Icono: BookOpen, ruta: "#cursos-docente", detalle: "Explorar cursos" },
        { titulo: "Certificados emitidos", valor: panel.resumen.totalCertificados, foto: 1, Icono: Award, ruta: "/docente/certificados", detalle: "Ver reconocimientos" },
        { titulo: "Promedio general / 100", valor: panel.resumen.promedioGeneral === null ? "—" : panel.resumen.promedioGeneral.toFixed(1), foto: 9, Icono: ChartNoAxesColumn, ruta: "/docente/calificaciones", detalle: panel.resumen.alumnosEvaluados ? `${panel.resumen.alumnosEvaluados} alumnos evaluados` : "Sin evaluaciones registradas" }
      ].map(t => <article className="docente-cifra" key={t.titulo}><div className="docente-cifra__portada"><span><t.Icono size={20} aria-hidden="true" /></span><div><h2>{t.titulo}</h2><strong>{t.valor}</strong></div></div>{t.ruta.startsWith("#") ? <a href={t.ruta}>{t.detalle}<ArrowRight size={16} /></a> : <Link to={t.ruta}>{t.detalle}<ArrowRight size={16} aria-hidden="true" /></Link>}</article>)}</section>
      {panel.resumen.registrosInvalidos > 0 && <p className="docente-aviso" role="status">Hay {panel.resumen.registrosInvalidos} resultados que requieren revisión. Se excluyeron del promedio.</p>}
      <div className="docente-doble">
        <section className="experiencia-tarjeta"><div className="docente-seccion-titulo"><h2><Award size={20} aria-hidden="true" /> Mejores promedios</h2><Link to="/docente/calificaciones">Ver detalle <ArrowRight size={15} /></Link></div><p>Mejor intento por evaluación, en escala de 0 a 100.</p>{panel.top5.length ? <ol className="docente-ranking">{panel.top5.slice(0, 3).map((a, i) => <li key={a.alumno_id}><span>{String(i + 1).padStart(2, "0")}</span><div><strong>{a.nombre} {a.apellido}</strong><small>{a.evaluaciones} evaluaciones con resultado</small></div><b>{a.promedio.toFixed(1)}</b></li>)}</ol> : <p className="docente-vacio">Los promedios aparecerán cuando se registren resultados.</p>}</section>
        <section className="experiencia-tarjeta"><div className="docente-seccion-titulo"><h2><Users size={20} aria-hidden="true" /> Avance del alumnado</h2><Link to="/docente/alumnos">Ver todos <ArrowRight size={15} /></Link></div><p>Contenidos completados en todos los cursos.</p><ul className="docente-avances">{panel.alumnos.slice(0, 6).map(a => <li key={a.alumno_id}><div><strong>{a.nombre} {a.apellido}</strong><span>{a.contenidos_completados} de {a.total_contenidos} contenidos</span></div><b>{a.progreso_general}%</b><progress max={100} value={a.progreso_general} aria-label={`Avance de ${a.nombre}`} /></li>)}</ul>{!panel.alumnos.length && <p className="docente-vacio">Aún no hay alumnos registrados.</p>}</section>
      </div>
      <section id="cursos-docente"><div className="docente-seccion-titulo"><div><p className="experiencia-etiqueta">Una ruta, muchas posibilidades</p><h2>Seguimiento por curso</h2></div><span>{panel.modulos.length} cursos</span></div><p className="docente-nota">El avance medio considera a los alumnos con actividad en el curso. Las calificaciones se consultan por separado.</p><div className="docente-cursos">{(todos ? panel.modulos : panel.modulos.slice(0, 4)).map(m => <article className="docente-curso" key={m.modulo_id}><div className="docente-curso__portada">{PORTADAS_MODULOS[m.modulo_id] && <img src={PORTADAS_MODULOS[m.modulo_id].src} alt="" width="900" height="600" loading="lazy" />}<span>{m.total_contenidos} contenidos</span></div><div className="docente-curso__detalle"><h3>{m.titulo}</h3><p>{m.total_alumnos} alumnos con actividad · {m.total_certificados} certificados</p>{m.historiales_revision > 0 && <p className="docente-aviso">{m.historiales_revision} historiales requieren revisión de contenidos pendientes.</p>}<div className="docente-linea"><span>Avance medio</span><strong>{m.progreso_promedio.toFixed(1)}%</strong></div><progress max={100} value={m.progreso_promedio} aria-label={`Avance medio en ${m.titulo}`} /><Link to={m.total_evaluaciones ? `/docente/calificaciones?modulo=${m.modulo_id}` : "/docente/alumnos"}>{m.total_evaluaciones ? "Consultar evaluaciones" : "Consultar alumnos"}<ArrowRight size={16} /></Link></div></article>)}</div>{panel.modulos.length > 4 && <button type="button" className="docente-boton docente-boton--secundario docente-mostrar" onClick={() => setTodos(v => !v)}>{todos ? "Mostrar menos cursos" : `Ver los ${panel.modulos.length} cursos`}</button>}</section>
      <details className="experiencia-credito"><summary>Créditos de las fotografías</summary><ul>{Object.entries(PORTADAS_MODULOS).map(([id, foto]) => <li key={id}><a href={foto.fuente} target="_blank" rel="noreferrer">{foto.alt} · Pexels</a></li>)}</ul></details>
    </>}
  </div>;
}
