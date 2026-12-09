import { NavLink, Outlet } from "react-router-dom";
import { Award, BookOpenCheck, ChevronLeft, ChevronRight, GraduationCap, LayoutDashboard, UserRound, Users } from "lucide-react";
import { useState } from "react";
import CabeceraPanel from "../Components/common/CabeceraPanel";
import "../Css/ExperienciaAlumno.css";
import "../Css/DocenteLayout.css";
import '../Css/GestionModerna.css';

const enlaces = [
  { ruta: "/docente/inicio", texto: "Vista general", Icono: LayoutDashboard },
  { ruta: "/docente/alumnos", texto: "Alumnos", Icono: Users },
  { ruta: "/docente/proyectos", texto: "Proyectos", Icono: BookOpenCheck },
  { ruta: "/docente/calificaciones", texto: "Calificaciones", Icono: BookOpenCheck },
  { ruta: "/docente/certificados", texto: "Certificados", Icono: Award },
  { ruta: "/docente/perfil", texto: "Mi perfil", Icono: UserRound },
];
export default function DocenteLayout() {
  const [compacto, setCompacto] = useState(false);
  return <div className={`docente-layout agora-gestion${compacto ? " docente-layout--compacto" : ""}`}>
    <CabeceraPanel />
    <aside className="docente-sidebar">
      <div className="docente-marca"><GraduationCap size={31} aria-hidden="true" /><div><strong>ÁGORA</strong><small>Acompañar para crecer</small></div></div>
      <button type="button" className="docente-contraer" aria-label={compacto ? "Expandir menú" : "Contraer menú"} aria-expanded={!compacto} onClick={() => setCompacto(v => !v)}>{compacto ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}</button>
      <nav aria-label="Navegación del docente">{enlaces.map(enlace => <NavLink key={enlace.ruta} to={enlace.ruta} aria-label={enlace.texto} title={compacto ? enlace.texto : undefined}><enlace.Icono size={20} aria-hidden="true" /><span>{enlace.texto}</span></NavLink>)}</nav>

    </aside>
    <div className="docente-cuerpo">
      <main className="docente-contenido experiencia-alumno"><Outlet /></main>
    </div>
  </div>;
}
