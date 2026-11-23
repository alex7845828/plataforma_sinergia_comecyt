import { useAuth } from "../context/auth";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Award, BookOpenCheck } from "lucide-react";
import useConsultaDocente from "../hooks/useConsultaDocente";
import { ActualizacionDocente, BusquedaDocente, CabeceraDocente, EstadoConsultaDocente } from "../Components/docente/DocenteUI";
import { buscarTexto, fechaDocente } from "../Components/docente/utilidades";

export default function CalificacionesDocente() {
  const { api } = useAuth();
  const [revision, setRevision] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const dialogo = useRef(null);
  useEffect(() => { if (revision) dialogo.current?.showModal(); }, [revision]);
  async function autorizar(e) {
    e.preventDefault(); if (ocupado) return;
    const motivo = new FormData(e.currentTarget).get('motivo');
    setOcupado(true); setMensaje(null);
    try {
      await api.post(`/api/docente/alumno/${revision.alumno_id}/evaluacion/${revision.modulo_id}/ampliar`, { motivo });
      setRevision(null); consulta.recargar(); setMensaje({ texto: 'Intento adicional autorizado. Se conservan todos los resultados anteriores.' });
    } catch (error) { setMensaje({ error: true, texto: error.response?.data?.error || 'No se pudo autorizar el intento.' }); }
    finally { setOcupado(false); }
  }
  const consulta = useConsultaDocente("/api/docente/panel");
  const [busqueda, setBusqueda] = useState("");
  const [params, setParams] = useSearchParams();
  const curso = params.get("modulo") || "";
  const panel = consulta.datos;
  const visibles = panel?.calificaciones.filter(r => (!curso || String(r.modulo_id) === curso) && buscarTexto(`${r.nombre} ${r.apellido} ${r.evaluacion} ${r.titulo_modulo}`).includes(buscarTexto(busqueda.trim()))) ?? [];
  return <div className="docente-page"><CabeceraDocente titulo="Calificaciones con contexto" descripcion="Consulta los intentos de evaluación y sus puntajes en una escala comparable." icono={BookOpenCheck} /><EstadoConsultaDocente {...consulta} />{mensaje && !revision && <p className="docente-aviso" role="status">{mensaje.texto}</p>}
    {!consulta.cargando && !consulta.error && panel && <>
      <ActualizacionDocente fecha={consulta.actualizado} recargar={consulta.recargar} />
      <section className="experiencia-tarjeta"><div className="docente-seccion-titulo"><h2><Award size={21} aria-hidden="true" /> Clasificación general</h2><span>Mejores 5 promedios</span></div><p>{panel.resumen.criterio_promedio}</p>{panel.top5.length ? <ol className="docente-ranking">{panel.top5.map((a, i) => <li key={a.alumno_id}><span>{i + 1}</span><div><strong>{a.nombre} {a.apellido}</strong><small>{a.evaluaciones} evaluaciones con resultado</small></div><b>{a.promedio.toFixed(1)} / 100</b></li>)}</ol> : <p className="docente-vacio">Aún no hay resultados válidos para calcular promedios.</p>}</section>
      <section className="experiencia-tarjeta"><div className="docente-seccion-titulo"><h2>Detalle de intentos</h2><span role="status">{visibles.length} resultados</span></div><div className="docente-filtros"><BusquedaDocente valor={busqueda} cambiar={setBusqueda} etiqueta="Buscar alumno o evaluación" /><label>Curso<select value={curso} onChange={e => setParams(e.target.value ? { modulo: e.target.value } : {})}><option value="">Todos los cursos</option>{panel.modulos.map(m => <option key={m.modulo_id} value={m.modulo_id}>{m.titulo}</option>)}</select></label></div><div className="docente-tabla-scroll"><table className="docente-tabla"><thead><tr><th>Alumno</th><th>Curso y evaluación</th><th>Puntaje obtenido</th><th>Escala / 100</th><th>Fecha</th><th>Revisión</th></tr></thead><tbody>{visibles.map(r => <tr key={r.resultado_id}><td>{r.nombre} {r.apellido}</td><td><strong>{r.titulo_modulo}</strong><small>{r.evaluacion}</small></td><td>{r.puntaje} / {r.puntaje_maximo}</td><td><span className={`docente-insignia${!r.dato_valido ? " docente-insignia--aviso" : ""}`}>{r.porcentaje === null ? "Revisar resultado" : r.porcentaje.toFixed(1)}</span></td><td>{fechaDocente(r.fecha)}</td><td>{r.puede_autorizar_intento ? <button className="docente-boton docente-boton--secundario" onClick={() => { setMensaje(null); setRevision(r); }}>Autorizar otro intento</button> : "—"}</td></tr>)}{!visibles.length && <tr><td colSpan={6} className="docente-vacio">{panel.calificaciones.length ? "No hay resultados para estos filtros." : "Todavía no hay evaluaciones registradas."}</td></tr>}</tbody></table></div></section>
    </>}
    {revision && <dialog className="docente-dialogo" ref={dialogo} aria-labelledby="autorizar-intento-titulo" onCancel={e => { if (ocupado) e.preventDefault(); else setRevision(null); }}><h2 id="autorizar-intento-titulo">Autorizar un intento adicional</h2><p>{revision.nombre} {revision.apellido} · {revision.titulo_modulo}</p>{mensaje?.error && <p role="alert">{mensaje.texto}</p>}<form className="docente-formulario" onSubmit={autorizar}><label>Motivo de la revisión<textarea name="motivo" required minLength={10} maxLength={500} rows={4} /></label><p>Se registrarán el motivo y tu cuenta como responsable. Las calificaciones anteriores se conservan.</p><div className="docente-acciones"><button type="button" className="docente-boton docente-boton--secundario" disabled={ocupado} onClick={() => setRevision(null)}>Cancelar</button><button className="docente-boton" disabled={ocupado}>{ocupado ? "Autorizando…" : "Autorizar intento"}</button></div></form></dialog>}
  </div>;
}
