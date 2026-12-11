import useEstadoAlerta from '../hooks/useEstadoAlerta';

import { useRef, useState } from "react";

import { Link, useLocation, useNavigate } from "react-router-dom";

import {
  ArrowRight, CircleAlert, CircleCheck,
  GraduationCap, LifeBuoy, Presentation, ShieldCheck
} from "lucide-react";

import { useAuth } from "../context/auth";

import CampoClave from "../Components/common/CampoClave";

import MarcoAcceso from "../Components/common/MarcoAcceso";

const perfiles = [
  { id: "alumno", nombre: "Alumno", detalle: "Cursos, actividades y avance", icono: GraduationCap, destino: "/inicio" },
  { id: "docente", nombre: "Docente", detalle: "Grupos y calificaciones", icono: Presentation, destino: "/docente/inicio" },
  { id: "admin", nombre: "Administrador", detalle: "Usuarios y gestión de la plataforma", icono: ShieldCheck, destino: "/admin/inicio" }
];

export default function Acceso() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { state, search } = useLocation();
  const encabezado = useRef(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useEstadoAlerta('', 'error');
  async function ingresar(evento) {
    evento.preventDefault();
    if (cargando) return;
    const formulario = evento.currentTarget;
    const campos = new FormData(formulario);
    const usuario = campos.get("usuario").trim();
    const contraseña = campos.get("contraseña");
    if (!usuario || !contraseña) {
      setError("Completa tus datos para iniciar sesión.");
      return;
    }
    setError("");
    setCargando(true);
    try {
      const resultado = await login(usuario, contraseña);
      if (!resultado.success) {
        setError(resultado.error || "No pudimos iniciar sesión. Intenta de nuevo.");
        return;
      }
      const destino = perfiles.find(item => item.id === resultado.role)?.destino ?? "/inicio";
      const retorno = state?.desde;
      const ruta = typeof retorno === 'string' && /^\/(?!\/)/.test(retorno) &&
        !retorno.includes('\\') ? retorno : destino;
      navigate(ruta, { replace: true });
    } catch {
      setError("No pudimos conectar con ÁGORA. Intenta de nuevo.");
    } finally {
      setCargando(false);
    }
  }

  return (
    <MarcoAcceso tituloId="titulo-acceso" rotarEscenas>
      <h2 id="titulo-acceso" ref={encabezado} tabIndex={-1}>Ingresa a ÁGORA</h2>
      <p className="acceso-agora__indicacion">Escribe tus datos. Te llevaremos directamente a tu espacio.</p>
      {new URLSearchParams(search).get('sesion')==='vencida' && <p className="acceso-agora__alerta" role="status">Tu sesión terminó. Ingresa nuevamente para continuar; tu avance guardado se conserva.</p>}
      {state?.registro && <div className="acceso-agora__alerta acceso-agora__alerta--exito" role="status"><CircleCheck size={20} aria-hidden="true" /><span>Tu cuenta está lista. Ya puedes iniciar sesión.</span></div>}


        <form className="acceso-agora__formulario" onSubmit={ingresar} aria-busy={cargando} noValidate>
          {error && <div className="acceso-agora__alerta" role="alert"><CircleAlert size={20} aria-hidden="true" /><span>{error}</span></div>}
          <label htmlFor="acceso-usuario">Correo electrónico o usuario</label>
          <input id="acceso-usuario" name="usuario" type="text" autoComplete="username"
            autoCapitalize="none" spellCheck={false} placeholder="Tu correo o nombre de usuario" required />
          <CampoClave id="acceso-clave" name="contraseña" etiqueta="Contraseña" autoComplete="current-password" />
          <button className="acceso-agora__enviar" type="submit" disabled={cargando}>
            {cargando ? "Iniciando sesión…" : "Iniciar sesión"} <ArrowRight size={19} aria-hidden="true" />
          </button>
          <Link to="/recuperar">¿Olvidaste tu contraseña?</Link>
          <Link className="acceso-agora__registro" to="/registro?rol=alumno">Crear una cuenta de alumno</Link>
        </form>
      <footer className="acceso-agora__pie">
        <a href="https://wa.me/527121265349" target="_blank" rel="noopener noreferrer"><LifeBuoy size={17} aria-hidden="true" /> Ayuda por WhatsApp</a>
      </footer>
    </MarcoAcceso>
  );
}
