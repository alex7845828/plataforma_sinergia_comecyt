import { NavLink } from "react-router-dom";
import { BookOpen, ChartNoAxesColumn, GraduationCap, Presentation, ShieldCheck, Users } from "lucide-react";
import "../Css/AdminSidebar.css";

const enlaces = [
  { ruta: "/admin/inicio", texto: "Vista general", Icono: ChartNoAxesColumn },
  { ruta: "/admin/usuarios", texto: "Usuarios", Icono: Users },
  { ruta: "/admin/docentes", texto: "Docentes", Icono: Presentation },
  { ruta: "/admin/grupos", texto: "Grupos y acceso", Icono: BookOpen },
  { ruta: "/admin/revisiones", texto: "Publicar contenidos", Icono: BookOpen },
  { ruta: "/admin/sistema", texto: "Sistema", Icono: BookOpen },
  { ruta: "/admin/modulos", texto: "Módulos", Icono: BookOpen },
];

export default function AdminSidebar() {
  return <aside className="admin-sidebar">
    <div className="admin-sidebar__marca"><span><GraduationCap size={28} aria-hidden="true" /></span><div><strong>ÁGORA</strong><small>Gestión educativa</small></div></div>
    <p className="admin-sidebar__etiqueta">Administración</p>
    <nav aria-label="Navegación de administrador"><ul>{enlaces.map(enlace => <li key={enlace.ruta}><NavLink to={enlace.ruta} className={({ isActive }) => isActive ? "active" : ""}><enlace.Icono size={19} aria-hidden="true" />{enlace.texto}</NavLink></li>)}</ul></nav>
    <div className="admin-sidebar__nota"><ShieldCheck size={23} aria-hidden="true" /><div><strong>Tu espacio de gestión</strong><p>Conecta personas, contenidos y nuevas oportunidades.</p></div></div>
  </aside>;
}
