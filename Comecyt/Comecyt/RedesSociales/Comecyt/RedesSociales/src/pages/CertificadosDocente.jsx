import { useEffect, useRef, useState } from "react";
import { Award, Download, FileText, X } from "lucide-react";
import { useAuth } from "../context/auth";
import useConsultaDocente from "../hooks/useConsultaDocente";
import { ActualizacionDocente, BusquedaDocente, CabeceraDocente, EstadoConsultaDocente } from "../Components/docente/DocenteUI";
import { buscarTexto, fechaDocente } from "../Components/docente/utilidades";
import { PORTADAS_MODULOS } from "../curso/portadasModulos";

export default function CertificadosDocente() {
  const consulta = useConsultaDocente("/api/docente/certificados");
  const { api } = useAuth();
  const [busqueda, setBusqueda] = useState("");
  const [curso, setCurso] = useState("");
  const [pdf, setPdf] = useState(null);
  const [abriendo, setAbriendo] = useState(null);
  const [errorArchivo, setErrorArchivo] = useState("");
  const dialogo = useRef(null);
  const peticion = useRef(null);
  useEffect(() => () => peticion.current?.abort(), []);
  useEffect(() => {
    if (!pdf) return;
    dialogo.current?.showModal();
    return () => URL.revokeObjectURL(pdf.url);
  }, [pdf]);
  const lista = consulta.datos ?? [];
  const cursos = [...new Map(lista.map(c => [c.modulo_id, c.titulo_modulo])).entries()];
  const visibles = lista.filter(c => (!curso || String(c.modulo_id) === curso) && buscarTexto(`${c.nombre} ${c.apellido} ${c.titulo_modulo}`).includes(buscarTexto(busqueda.trim())));
  async function abrir(certificado) {
    if (abriendo !== null) return;
    if (!certificado.ruta_archivo?.startsWith("/certificados/")) { setErrorArchivo("Este certificado no tiene un archivo disponible."); return; }
    setAbriendo(certificado.certificado_id); setErrorArchivo("");
    const controller = new AbortController(); peticion.current = controller;
    try {
      const { data } = await api.get(certificado.ruta_archivo, { responseType: "blob", signal: controller.signal });
      if (!data.type.includes("pdf")) throw new Error("Archivo no válido");
      setPdf({ certificado, url: URL.createObjectURL(data) });
    } catch { if (!controller.signal.aborted) setErrorArchivo("No pudimos abrir el PDF. Actualiza la lista o intenta nuevamente."); }
    finally { if (!controller.signal.aborted) setAbriendo(null); }
  }
  return <div className="docente-page"><CabeceraDocente titulo="Logros que dejan huella" descripcion="Consulta y organiza los certificados emitidos por alumno y curso." icono={Award} /><EstadoConsultaDocente {...consulta} />{errorArchivo && <p className="docente-aviso docente-aviso--error" role="alert">{errorArchivo}</p>}
    {!consulta.cargando && !consulta.error && consulta.datos && <>
      <ActualizacionDocente fecha={consulta.actualizado} recargar={consulta.recargar} /><section className="experiencia-tarjeta"><div className="docente-seccion-titulo"><h2>Certificados emitidos</h2><span role="status">{visibles.length} de {lista.length} certificados</span></div><div className="docente-filtros"><BusquedaDocente valor={busqueda} cambiar={setBusqueda} etiqueta="Buscar alumno o curso" /><label>Curso<select value={curso} onChange={e => setCurso(e.target.value)}><option value="">Todos los cursos</option>{cursos.map(([id, titulo]) => <option key={id} value={id}>{titulo}</option>)}</select></label></div></section>
      <div className="docente-cursos">{visibles.map(c => <article className="docente-curso" key={c.certificado_id}><div className="docente-curso__portada">{PORTADAS_MODULOS[c.modulo_id] && <img src={PORTADAS_MODULOS[c.modulo_id].src} alt="" width="900" height="600" loading="lazy" />}<span><Award size={14} aria-hidden="true" /> Certificado #{c.certificado_id}</span><h3>{c.titulo_modulo}</h3></div><div className="docente-curso__detalle"><strong>{c.nombre} {c.apellido}</strong><p>Emitido el {fechaDocente(c.fecha_emision)}</p><button type="button" className="docente-boton" disabled={!c.ruta_archivo || abriendo !== null} onClick={() => abrir(c)}><FileText size={16} aria-hidden="true" />{!c.ruta_archivo ? "Archivo no disponible" : abriendo === c.certificado_id ? "Abriendo…" : "Ver certificado"}</button></div></article>)}</div>
      {!visibles.length && <p className="docente-vacio">{lista.length ? "No hay certificados para estos filtros." : "Todavía no se han emitido certificados."}</p>}
    </>}
    {pdf && <dialog className="docente-dialogo docente-dialogo--pdf" ref={dialogo} aria-labelledby="pdf-docente-titulo" onCancel={() => setPdf(null)}><div className="docente-seccion-titulo"><div><h2 id="pdf-docente-titulo">{pdf.certificado.titulo_modulo}</h2><p>{pdf.certificado.nombre} {pdf.certificado.apellido}</p></div><button type="button" className="docente-boton docente-boton--secundario" aria-label="Cerrar certificado" onClick={() => setPdf(null)}><X size={18} /></button></div><iframe src={pdf.url} title={`Certificado ${pdf.certificado.certificado_id}`} /><a className="docente-boton" href={pdf.url} download={`Certificado_${pdf.certificado.certificado_id}.pdf`}><Download size={17} aria-hidden="true" /> Descargar PDF</a></dialog>}
  </div>;
}
