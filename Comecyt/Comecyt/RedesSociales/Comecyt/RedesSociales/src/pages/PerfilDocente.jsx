import { useState } from "react";
import { Camera, KeyRound, Pencil, UserRound } from "lucide-react";
import { useAuth } from "../context/auth";
import useConsultaDocente from "../hooks/useConsultaDocente";
import { CabeceraDocente, EstadoConsultaDocente } from "../Components/docente/DocenteUI";
import { PORTADAS_MODULOS } from "../curso/portadasModulos";
import { toast } from "../services/alertas";

export default function PerfilDocente() {
  const consulta = useConsultaDocente("/api/docente/datos", "post");
  const { api, actualizarUsuario, logout } = useAuth();
  const [borrador, setBorrador] = useState(null);
  const [cambiarClave, setCambiarClave] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const docente = consulta.datos?.docente;
  async function guardarDatos(e) {
    e.preventDefault(); if (ocupado) return;
    setOcupado(true); setMensaje(null);
    try {
      const { data } = await api.put("/api/docente/actualizar", borrador);
      consulta.setDatos({ docente: data.docente });
      actualizarUsuario({ nombre: data.docente.nombre, apellido: data.docente.apellido, correo: data.docente.correo });
      localStorage.setItem("correo", data.docente.correo);
      setBorrador(null); setMensaje({ texto: "Tus datos se actualizaron correctamente." });
    } catch (error) { setMensaje({ error: true, texto: error.response?.data?.error || "No pudimos guardar tus datos." }); }
    finally { setOcupado(false); }
  }
  async function guardarClave(e) {
    e.preventDefault(); if (ocupado) return;
    const form = new FormData(e.currentTarget);
    const nueva = form.get("nueva_contrasena");
    if (nueva !== form.get("confirmacion")) { setMensaje({ error: true, texto: "Las contraseñas nuevas no coinciden." }); return; }
    setOcupado(true); setMensaje(null);
    try {
      await api.put("/api/docente/password", { password_actual: form.get("password_actual"), nueva_contrasena: nueva });
      logout();
      void toast.success("Contraseña actualizada. Ingresa nuevamente con tu nueva contraseña.");
    } catch (error) { setMensaje({ error: true, texto: error.response?.data?.error || "No pudimos actualizar tu contraseña." }); }
    finally { setOcupado(false); }
  }
  return <div className="docente-page"><CabeceraDocente titulo="Tu perfil docente" descripcion="Mantén tu información actualizada y cuida el acceso a tu cuenta." icono={UserRound} /><EstadoConsultaDocente {...consulta} />
    {mensaje && <p className={`docente-aviso${mensaje.error ? " docente-aviso--error" : ""}`} role={mensaje.error ? "alert" : "status"}>{mensaje.texto}</p>}
    {!consulta.cargando && !consulta.error && docente && <>
      <header className="experiencia-portada docente-perfil-portada"><img className="experiencia-portada__imagen" src={PORTADAS_MODULOS[8].src} alt="" width="900" height="600" /><span className="docente-iniciales" role="img" aria-label={`Iniciales de ${docente.nombre}`}>{[docente.nombre, docente.apellido].filter(Boolean).map(n => n[0]).join("").toUpperCase()}</span><div><p className="experiencia-etiqueta">Comunidad ÁGORA</p><h1>{docente.nombre} {docente.apellido}</h1><p>{docente.correo}</p></div></header>
      <div className="docente-doble"><section className="experiencia-tarjeta"><div className="docente-seccion-titulo"><h2><UserRound size={20} aria-hidden="true" /> Datos personales</h2></div>{borrador ? <form className="docente-formulario" onSubmit={guardarDatos}><label>Nombre<input value={borrador.nombre} onChange={e => setBorrador({ ...borrador, nombre: e.target.value })} autoComplete="given-name" required /></label><label>Apellidos<input value={borrador.apellido} onChange={e => setBorrador({ ...borrador, apellido: e.target.value })} autoComplete="family-name" required /></label><label>Correo electrónico<input type="email" value={borrador.correo} onChange={e => setBorrador({ ...borrador, correo: e.target.value })} autoComplete="email" required /></label><div className="docente-acciones"><button type="button" className="docente-boton docente-boton--secundario" disabled={ocupado} onClick={() => setBorrador(null)}>Cancelar</button><button className="docente-boton" disabled={ocupado}>{ocupado ? "Guardando…" : "Guardar datos"}</button></div></form> : <><dl className="docente-datos"><div><dt>Nombre</dt><dd>{docente.nombre}</dd></div><div><dt>Apellidos</dt><dd>{docente.apellido}</dd></div><div><dt>Correo electrónico</dt><dd>{docente.correo}</dd></div></dl><button type="button" className="docente-boton docente-boton--secundario" disabled={ocupado} onClick={() => { setMensaje(null); setBorrador({ nombre: docente.nombre, apellido: docente.apellido, correo: docente.correo }); }}><Pencil size={16} aria-hidden="true" /> Editar datos</button></>}</section>
      <section className="experiencia-tarjeta"><div className="docente-seccion-titulo"><h2><KeyRound size={20} aria-hidden="true" /> Seguridad de la cuenta</h2></div><p>Para cambiar tu contraseña, confirma primero la que utilizas actualmente.</p>{cambiarClave ? <form className="docente-formulario" onSubmit={guardarClave}><label>Contraseña actual<input type="password" name="password_actual" autoComplete="current-password" required /></label><label>Nueva contraseña<input type="password" name="nueva_contrasena" autoComplete="new-password" minLength={6} required /></label><label>Confirma la nueva contraseña<input type="password" name="confirmacion" autoComplete="new-password" minLength={6} required /></label><div className="docente-acciones"><button type="button" className="docente-boton docente-boton--secundario" disabled={ocupado} onClick={() => setCambiarClave(false)}>Cancelar</button><button className="docente-boton" disabled={ocupado}>{ocupado ? "Guardando…" : "Actualizar contraseña"}</button></div></form> : <button type="button" className="docente-boton docente-boton--secundario" disabled={ocupado} onClick={() => { setMensaje(null); setCambiarClave(true); }}><KeyRound size={16} aria-hidden="true" /> Cambiar contraseña</button>}</section></div>
      <p className="experiencia-credito"><Camera size={14} aria-hidden="true" /> Fotografía de <a href={PORTADAS_MODULOS[8].fuente} target="_blank" rel="noreferrer">Pexels</a>.</p>
    </>}
  </div>;
}
