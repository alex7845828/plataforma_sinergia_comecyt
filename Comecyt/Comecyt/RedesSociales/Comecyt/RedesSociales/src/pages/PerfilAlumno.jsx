import useExperiencia from '../hooks/useExperiencia';
import PlanPersonal from '../Components/PlanPersonal';
import useProgresoAlumno from "../hooks/useProgresoAlumno";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Award, BookOpen, Camera, ChartNoAxesColumn, FileText, GraduationCap, Pencil, UserRound } from "lucide-react";
import { useAuth } from "../context/auth";
import { PREFIJO_AVATAR } from "../context/limpiarSesion";
import AvatarAlumno from "../Components/common/AvatarAlumno";
import DescargarConstancia from "../Components/common/DescargarConstancia";
import { MODULOS, TOTAL_CONTENIDOS } from "../curso/catalogo";
import { PORTADAS_MODULOS } from "../curso/portadasModulos";
import "../Css/PanelAlumno.css";
import "../Css/ExperienciaAlumno.css";
import "../Css/PerfilExperiencia.css";

const AVATARES = { neutro: "Iniciales", hombre: "Hombre", mujer: "Mujer" };
const formatosFoto = ["image/jpeg", "image/png", "image/webp"];

function leerAvatar(clave) {
  try {
    return JSON.parse(localStorage.getItem(clave)) ?? { tipo: "neutro" };
  } catch {
    return { tipo: "neutro" };
  }
}

export default function PerfilAlumno() {
  const { api, user, actualizarUsuario } = useAuth();
  const [datos, setDatos] = useState(null);
  const [certificados, setCertificados] = useState(null);
  const seguimiento = useProgresoAlumno();
  const experiencia = useExperiencia();
  const progreso = seguimiento.error ? false : seguimiento.datos?.modulos ?? null;
  const [error, setError] = useState(false);
  const [editando, setEditando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const clave = PREFIJO_AVATAR + user?.correo;
  const [avatar, setAvatar] = useState(() => leerAvatar(clave));

  useEffect(() => {
    if (!user?.correo) return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    const body = { correo: user.correo };
    api.post("/api/alumno/datos", body, options).then(({ data }) => setDatos(data.alumno))
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    api.post("/api/alumno/certificados", body, options).then(({ data }) => setCertificados(data.certificados || []))
      .catch(() => { if (!controller.signal.aborted) setCertificados(false); });

    return () => controller.abort();
  }, [api, user?.correo]);

  async function elegirAvatar(nuevo) {
    if (!experiencia.datos || !await experiencia.guardar({avatar:nuevo})) return;
    try {
      localStorage.setItem(clave, JSON.stringify(nuevo));
      setAvatar(nuevo);
      setMensaje(null);
    } catch {
      setMensaje({ error: true, texto: "No pudimos guardar el avatar en este navegador." });
    }
  }

  useEffect(()=>{if(experiencia.datos)setAvatar(experiencia.datos.preferencias.avatar);},[experiencia.datos]);

  function elegirFoto(evento) {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;
    if (!formatosFoto.includes(archivo.type) || archivo.size > 512 * 1024) {
      setMensaje({ error: true, texto: "Elige una imagen JPG, PNG o WebP de hasta 512 KB." });
      return;
    }
    const lector = new FileReader();
    lector.onload = () => elegirAvatar({ tipo: "foto", src: lector.result });
    lector.onerror = () => setMensaje({ error: true, texto: "No pudimos leer la foto." });
    lector.readAsDataURL(archivo);
  }

  async function guardar(evento) {
    evento.preventDefault();
    const campos = new FormData(evento.currentTarget);
    const nombre = campos.get("nombre").trim();
    const apellido = campos.get("apellido").trim();
    if (!nombre) {
      setMensaje({ error: true, texto: "Escribe tu nombre." });
      return;
    }
    setOcupado(true);
    setMensaje(null);
    try {
      await api.post("/api/alumno/actualizar", { alumno_id: datos.alumno_id, nombre, apellido });
      setDatos(anterior => ({ ...anterior, nombre, apellido }));
      actualizarUsuario({ nombre, apellido });
      setEditando(false);
      setMensaje({ texto: "Tus datos se actualizaron." });
    } catch {
      setMensaje({ error: true, texto: "No pudimos guardar tus datos. Intenta de nuevo." });
    } finally {
      setOcupado(false);
    }
  }

  if (!datos) return <div className="panel-alumno experiencia-alumno perfil-experiencia"><p role={error ? "alert" : "status"}>{error ? "No pudimos cargar tu perfil. Recarga la página para volver a intentarlo." : "Cargando tu perfil…"}</p></div>;
  const nombre = [datos.nombre, datos.apellido].filter(Boolean).join(" ");
  const avances = new Map((progreso || []).map(item => [item.modulo_id, item.progreso_actual]));
  const completados = MODULOS.filter(item => (avances.get(item.id) ?? 0) >= item.fin).length;
  const vistos = MODULOS.reduce((total, item) => total + Math.min(item.fin, avances.get(item.id) ?? 0), 0);
  const emitidas = new Map((certificados || []).map(certificado => [certificado.modulo_id, certificado]));
  const disponibles = new Set((progreso || []).filter(modulo => modulo.constancia_disponible).map(modulo => modulo.modulo_id));
  const constancias = MODULOS.filter(modulo => disponibles.has(modulo.id) || emitidas.has(modulo.id));
  const porcentaje = Math.round(vistos * 100 / TOTAL_CONTENIDOS);
  const portada = PORTADAS_MODULOS[5];

  return (
    <div className="panel-alumno experiencia-alumno perfil-experiencia">
      <header className="experiencia-portada perfil-portada">
        <img className="experiencia-portada__imagen" src={portada.src} alt="" width="900" height="600" />
        <p className="experiencia-etiqueta"><UserRound size={17} aria-hidden="true" /> Mi espacio personal</p>
        <div className="panel-alumno__identidad">
          {avatar.tipo === "foto" ? <img className="panel-alumno__avatar" src={avatar.src} alt={`Foto de ${nombre}`} /> : <AvatarAlumno tipo={avatar.tipo} nombre={nombre} />}
          <div><h1>{nombre}</h1><p className="perfil-portada__rol"><GraduationCap size={17} aria-hidden="true" /> Estudiante ÁGORA</p></div>
        </div>
        <div className="perfil-portada__pie"><p>Cada paso cuenta. Este es tu espacio para seguir creciendo.</p></div>
      </header>
      {seguimiento.error && <div className="panel-alumno__mensaje panel-alumno__mensaje--error" role="alert"><p>{seguimiento.error}</p><button className="panel-alumno__boton" onClick={seguimiento.recargar}>Reintentar avance</button></div>}
      {seguimiento.datos?.modulos.some(m => m.requiere_revision) && <p className="panel-alumno__mensaje" role="status">Tu historial tiene contenidos pendientes que requieren revisión. Consulta el temario para identificar el curso y las lecciones; tus constancias emitidas se conservan.</p>}
      {mensaje && <p className={`panel-alumno__mensaje${mensaje.error ? " panel-alumno__mensaje--error" : ""}`} role={mensaje.error ? "alert" : "status"}>{mensaje.texto}</p>}
      <section className="perfil-indicadores" aria-label="Resumen de tu aprendizaje">
        <article className="experiencia-tarjeta"><span className="experiencia-icono"><ChartNoAxesColumn size={22} aria-hidden="true" /></span><div><h2>Avance general</h2><strong>{progreso ? `${porcentaje}%` : "—"}</strong><p>{progreso ? `${vistos} de ${TOTAL_CONTENIDOS} contenidos` : progreso === false ? "Avance no disponible" : "Cargando avance…"}</p></div></article>
        <article className="experiencia-tarjeta"><span className="experiencia-icono"><BookOpen size={22} aria-hidden="true" /></span><div><h2>Módulos completados</h2><strong>{progreso ? `${completados} / ${MODULOS.length}` : "—"}</strong><p>Tu recorrido de aprendizaje</p></div></article>
        <article className="experiencia-tarjeta"><span className="experiencia-icono"><Award size={22} aria-hidden="true" /></span><div><h2>Constancias disponibles</h2><strong>{certificados !== null && certificados !== false && progreso ? constancias.length : "—"}</strong><p>Reconocimientos a tu esfuerzo</p></div></article>
      </section>
      <div className="perfil-personalizacion">
      <section className="experiencia-tarjeta" aria-labelledby="datos-perfil">
        <div className="perfil-titulo"><span className="experiencia-icono"><UserRound size={21} aria-hidden="true" /></span><div><h2 id="datos-perfil">Datos personales</h2><p>Tu información, siempre al día.</p></div></div>
        {editando ? (
          <form className="panel-alumno__formulario" onSubmit={guardar}>
            <label>Nombre<input name="nombre" autoComplete="given-name" defaultValue={datos.nombre} required /></label>
            <label>Apellidos<input name="apellido" autoComplete="family-name" defaultValue={datos.apellido} /></label>
            <div className="panel-alumno__fila">
              <button className="panel-alumno__boton" disabled={ocupado}>{ocupado ? "Guardando…" : "Guardar cambios"}</button>
              <button type="button" className="panel-alumno__boton panel-alumno__boton--secundario" disabled={ocupado} onClick={() => setEditando(false)}>Cancelar</button>
            </div>
          </form>
        ) : <>
          <dl className="panel-alumno__datos">
            <div><dt>Nombre</dt><dd>{datos.nombre}</dd></div>
            <div><dt>Apellidos</dt><dd>{datos.apellido || "Sin registrar"}</dd></div>
            <div><dt>Correo electrónico</dt><dd>{datos.correo}</dd></div>
          </dl>
          <button className="panel-alumno__boton panel-alumno__boton--secundario" onClick={() => { setMensaje(null); setEditando(true); }}><Pencil size={17} aria-hidden="true" /> Editar datos</button>
        </>}
      </section>
      <section className="experiencia-tarjeta" aria-labelledby="avatar-perfil">
        <div className="perfil-titulo"><span className="experiencia-icono"><Camera size={21} aria-hidden="true" /></span><div><h2 id="avatar-perfil">Hazlo tuyo</h2><p>Elige cómo quieres aparecer.</p></div></div>
        <div className="panel-alumno__formulario">
          <label>Avatar<select disabled={!experiencia.datos||ocupado} value={avatar.tipo} onChange={evento => elegirAvatar({ tipo: evento.target.value })}>
            {Object.entries(AVATARES).map(([tipo, etiqueta]) => <option key={tipo} value={tipo}>{etiqueta}</option>)}
            {avatar.tipo === "foto" && <option value="foto">Foto personalizada</option>}
          </select></label>
          <label><span className="panel-alumno__fila"><Camera size={17} aria-hidden="true" /> Usar una foto en mi cuenta</span><input type="file" disabled={!experiencia.datos||ocupado} accept="image/jpeg,image/png,image/webp" onChange={elegirFoto} /></label>
        </div>
        <p className="perfil-ayuda">JPG, PNG o WebP de hasta 512 KB. Tu imagen se sincroniza con tu cuenta.</p>
      </section>
      </div>
      {experiencia.error&&<div role="alert" className="panel-alumno__mensaje"><p>{experiencia.error}</p><button onClick={experiencia.cargar}>Reintentar sincronización</button></div>}
      <PlanPersonal experiencia={experiencia} siguiente={seguimiento.retomar}/>
      <section className="experiencia-tarjeta perfil-avance" aria-labelledby="avance-perfil">
        <div className="perfil-seccion-cabecera"><div className="perfil-titulo"><span className="experiencia-icono"><BookOpen size={21} aria-hidden="true" /></span><div><h2 id="avance-perfil">Tu aprendizaje, paso a paso</h2><p>Consulta tu avance y retoma tu siguiente objetivo.</p></div></div><Link className="perfil-enlace" to="/contenidos">Ir al temario <ArrowRight size={17} aria-hidden="true" /></Link></div>
        {progreso ? <><div className="perfil-avance__general"><span>{vistos} de {TOTAL_CONTENIDOS} contenidos completados</span><strong>{porcentaje}%</strong><progress max={TOTAL_CONTENIDOS} value={vistos} aria-label="Avance académico general" /></div><details className="perfil-modulos"><summary>Ver avance por módulo</summary><ul>{MODULOS.map(modulo => {
          const cantidad = Math.min(modulo.fin, avances.get(modulo.id) ?? 0);
          return <li key={modulo.id}><img src={PORTADAS_MODULOS[modulo.id]?.src} alt="" width="72" height="56" loading="lazy" /><div><h3>{modulo.titulo}</h3><span>{cantidad} de {modulo.fin} contenidos</span><progress max={modulo.fin} value={cantidad} aria-label={`Avance en ${modulo.titulo}`} /></div><strong>{Math.round(cantidad * 100 / modulo.fin)}%</strong></li>;
        })}</ul></details></>
          : <p role="status">{progreso === false ? "No pudimos consultar tu avance." : "Cargando avance…"}</p>}
      </section>
      <section className="experiencia-tarjeta" aria-labelledby="certificados-perfil">
        <div className="perfil-titulo"><span className="experiencia-icono perfil-icono--oro"><Award size={21} aria-hidden="true" /></span><div><h2 id="certificados-perfil">Tus logros y constancias</h2><p>Celebra lo aprendido y descarga tus reconocimientos.</p></div></div>
        {certificados === false && <p role="status">No pudimos consultar tus constancias emitidas.</p>}
        {certificados === null && <p role="status">Cargando tus constancias…</p>}
        {progreso && certificados !== null && certificados !== false && constancias.length === 0 && <div className="perfil-sin-constancias"><GraduationCap size={34} aria-hidden="true" /><h3>Tu próximo logro comienza con una lección.</h3><p>Completa un módulo y aprueba su evaluación, si la tiene, para obtener tu constancia.</p><Link className="experiencia-boton" to="/contenidos">Seguir aprendiendo <ArrowRight size={17} aria-hidden="true" /></Link></div>}
        {constancias.length > 0 && <ul className="panel-alumno__certificados">{constancias.map(modulo => (
          <li key={modulo.id}>
            <span className="panel-alumno__fila"><FileText size={17} aria-hidden="true" /> {modulo.titulo}</span>
            <DescargarConstancia moduloId={modulo.id} emitida={emitidas.has(modulo.id)} />
          </li>
        ))}</ul>}
      </section>
      <p className="experiencia-credito">Fotografía de portada de <a href={portada.fuente} target="_blank" rel="noreferrer">Pexels</a>. Fotografías de módulos disponibles en los créditos del <Link to="/contenidos">temario</Link>.</p>
    </div>
  );
}
