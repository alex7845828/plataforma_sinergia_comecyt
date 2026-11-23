import { createElement } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GraduationCap, LogOut, MessageCircle, Presentation, ShieldCheck } from "lucide-react";
import { useAuth } from "../../context/auth";
import "../../Css/CabeceraPanel.css";

const perfiles = {
  alumno: { etiqueta: "Alumno", panel: "Mi aprendizaje", ruta: "/perfil", icono: GraduationCap },
  docente: { etiqueta: "Docente", panel: "Panel docente", ruta: "/docente/perfil", icono: Presentation },
  admin: { etiqueta: "Administrador", panel: "Administración", ruta: "/admin/adminPerfil", icono: ShieldCheck },
};

export default function CabeceraPanel() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const perfil = perfiles[role] || perfiles.alumno;
  const nombre = [user?.nombre, user?.apellido].map(parte => String(parte ?? "").trim()).filter(Boolean).join(" ") || perfil.etiqueta;
  const iniciales = nombre.split(/\s+/).slice(0, 2).map(parte => parte[0]).join("").toUpperCase();
  return <header className="cabecera-panel">
    <div className="cabecera-panel__marca"><span>{createElement(perfil.icono, { size: 23, "aria-hidden": true })}</span><div><strong>ÁGORA <span>· COMECYT</span></strong><small>{perfil.panel}</small></div></div>
    <div className="cabecera-panel__acciones">
      <a className="cabecera-panel__contacto" href="https://wa.me/527121265349" target="_blank" rel="noopener noreferrer" aria-label="Ayuda y contacto por WhatsApp (abre en otra pestaña)" title="Ayuda y contacto por WhatsApp"><MessageCircle size={19} aria-hidden="true" /><span>Ayuda y contacto</span></a>
      <Link className="cabecera-panel__identidad" to={perfil.ruta} aria-label={`Ver el perfil de ${nombre}`} title="Ver mi perfil"><span className="cabecera-panel__avatar" aria-hidden="true">{iniciales}</span><span className="cabecera-panel__usuario"><strong>{nombre}</strong><small>{perfil.etiqueta}</small></span></Link>
      <button type="button" className="cabecera-panel__salir" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={() => { logout(); navigate("/login", { replace: true }); }}><LogOut size={20} strokeWidth={1.8} aria-hidden="true" /></button>
    </div>
  </header>;
}
