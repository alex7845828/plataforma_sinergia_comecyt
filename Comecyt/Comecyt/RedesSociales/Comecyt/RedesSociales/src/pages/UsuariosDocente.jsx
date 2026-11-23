import { useEffect, useRef, useState } from "react";
import { Pencil, Users } from "lucide-react";
import { useAuth } from "../context/auth";
import useConsultaDocente from "../hooks/useConsultaDocente";
import { ActualizacionDocente, BusquedaDocente, CabeceraDocente, EstadoConsultaDocente } from "../Components/docente/DocenteUI";
import { buscarTexto } from "../Components/docente/utilidades";

export default function UsuariosDocente() {
  const consulta = useConsultaDocente("/api/docente/usuarios");
  const { api } = useAuth();
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState("");
  const [borrador, setBorrador] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const dialogo = useRef(null);
  useEffect(() => { if (borrador && dialogo.current && !dialogo.current.open) dialogo.current.showModal(); }, [borrador]);
  const lista = consulta.datos ?? [];
  const visibles = lista.filter(a => buscarTexto(`${a.nombre} ${a.apellido} ${a.correo}`).includes(buscarTexto(busqueda.trim())) && (!estado || (estado === "sin-iniciar" ? a.contenidos_completados === 0 : estado === "completo" ? a.modulos_completados === a.modulos_totales && a.modulos_totales > 0 : a.contenidos_completados > 0 && a.modulos_completados < a.modulos_totales)));
  async function guardar(e) {
    e.preventDefault();
    if (ocupado) return;
    setOcupado(true); setMensaje(null);
    try {
      await api.put(`/api/docente/usuarios/${borrador.alumno_id}`, { nombre: borrador.nombre, apellido: borrador.apellido, correo: borrador.correo });
      setBorrador(null); consulta.recargar(); setMensaje({ texto: "Datos actualizados. El historial de aprendizaje se conservó." });
    } catch (error) { setMensaje({ error: true, texto: error.response?.data?.error || "No pudimos guardar los cambios." }); }
    finally { setOcupado(false); }
  }
  return <div className="docente-page"><CabeceraDocente titulo="Alumnos y seguimiento" descripcion="Organiza la consulta del alumnado y acompaña su recorrido por todos los cursos." icono={Users} /><EstadoConsultaDocente {...consulta} />
    {mensaje && !borrador && <p className={`docente-aviso${mensaje.error ? " docente-aviso--error" : ""}`} role={mensaje.error ? "alert" : "status"}>{mensaje.texto}</p>}
    {!consulta.cargando && !consulta.error && consulta.datos && <>
      <ActualizacionDocente fecha={consulta.actualizado} recargar={consulta.recargar} />
      <section className="experiencia-tarjeta"><div className="docente-seccion-titulo"><h2>Seguimiento general del alumnado</h2><span role="status">{visibles.length} de {lista.length} alumnos</span></div><div className="docente-filtros"><BusquedaDocente valor={busqueda} cambiar={setBusqueda} /><label>Estado de aprendizaje<select value={estado} onChange={e => setEstado(e.target.value)}><option value="">Todos los estados</option><option value="sin-iniciar">Sin iniciar</option><option value="en-curso">En curso</option><option value="completo">Todos los contenidos completados</option></select></label></div><div className="docente-tabla-scroll"><table className="docente-tabla"><thead><tr><th>Alumno</th><th>Correo electrónico</th><th>Avance general</th><th>Módulos completados</th><th>Acciones</th></tr></thead><tbody>{visibles.map(a => <tr key={a.alumno_id}><td><strong>{a.nombre} {a.apellido}</strong><small>ID {a.alumno_id}</small>{a.requiere_revision && <small>Historial por revisar · cursos: {a.modulos_revision.join(", ")}</small>}</td><td>{a.correo}</td><td><div className="docente-linea"><span>{a.contenidos_completados} / {a.total_contenidos}</span><b>{a.progreso_general}%</b></div><progress max={100} value={a.progreso_general} aria-label={`Avance de ${a.nombre}`} /></td><td>{a.modulos_completados} / {a.modulos_totales}</td><td><button type="button" className="docente-boton docente-boton--secundario" onClick={() => { setMensaje(null); setBorrador({ alumno_id: a.alumno_id, nombre: a.nombre, apellido: a.apellido, correo: a.correo }); }}><Pencil size={15} aria-hidden="true" /> Editar</button></td></tr>)}{!visibles.length && <tr><td colSpan={5} className="docente-vacio">{lista.length ? "No hay alumnos que coincidan con los filtros." : "Aún no hay alumnos registrados."}</td></tr>}</tbody></table></div></section>
    </>}
    {borrador && <dialog className="docente-dialogo" ref={dialogo} aria-labelledby="editar-alumno-titulo" onCancel={e => { if (ocupado) e.preventDefault(); else setBorrador(null); }}><h2 id="editar-alumno-titulo">Editar datos del alumno</h2><p>La edición conserva su avance y sus resultados.</p>{mensaje?.error && <p className="docente-aviso docente-aviso--error" role="alert">{mensaje.texto}</p>}<form className="docente-formulario" onSubmit={guardar}><label>Nombre<input value={borrador.nombre} onChange={e => setBorrador({ ...borrador, nombre: e.target.value })} maxLength={100} required /></label><label>Apellidos<input value={borrador.apellido} onChange={e => setBorrador({ ...borrador, apellido: e.target.value })} maxLength={100} required /></label><label>Correo electrónico<input type="email" value={borrador.correo} onChange={e => setBorrador({ ...borrador, correo: e.target.value })} required /></label><div className="docente-acciones"><button type="button" className="docente-boton docente-boton--secundario" disabled={ocupado} onClick={() => setBorrador(null)}>Cancelar</button><button className="docente-boton" disabled={ocupado}>{ocupado ? "Guardando…" : "Guardar cambios"}</button></div></form></dialog>}
  </div>;
}
