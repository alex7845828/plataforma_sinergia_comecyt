import CabeceraPanel from "../Components/common/CabeceraPanel";
// src/layout/DashboardLayout.jsx
import { useEffect, useState } from "react";
import { Outlet, Link, NavLink, useNavigate, useParams, useLocation } from "react-router-dom";
import axios from "axios";
import { House, FileText, BookOpen, Gamepad2, UserRound, ChartNoAxesColumn, Users, Presentation, Search, Compass } from "lucide-react";
import { useAuth } from "../context/auth";
import "../Css/DashboardLayout.css";

const API_URL = import.meta.env.VITE_API_URL || "";

function DashboardLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, role } = useAuth();
  const { id } = useParams();
  const correo = user?.correo || "Usuario";
  const rol = role || "alumno";

  // Estado para validar el progreso en silencio (sin cambiar el diseño)
  const [progreso, setProgreso] = useState(0);

  useEffect(() => {
    // ✅ AGREGADO: Si no hay sesión, regresa al login
    if (!localStorage.getItem("token") || correo === "Usuario") {
      navigate("/");
      return;
    }

    const obtenerProgreso = async () => {
      // Solo cargar progreso si es alumno
      if (rol === "alumno" && correo !== "Usuario") {
        try {
          const res = await axios.post(`${API_URL}/api/alumno/progreso`, { correo });
          // Buscamos el avance del Módulo 1
          const mod1 = res.data.modulos.find(m => m.modulo_id === 1);
          if (mod1) setProgreso(mod1.progreso_actual);
        } catch {
          console.error("Error al sincronizar progreso");
        }
      }
    };
    obtenerProgreso();
  }, [correo, id, rol, navigate]);


  return (
    <div className={`dashboard-layout ${rol === "alumno" ? "dashboard-layout--alumno" : ""}`}>
      <CabeceraPanel />

      <div className="dashboard-body">
        {/* SIDEBAR - Ahora muestra menú según rol */}
        <aside className="dashboard-sidebar">
          {rol === "alumno" && <p className="sidebar-alumno-titulo">MI ESPACIO</p>}
          <nav className="sidebar-nav" aria-label="Navegación del alumno">
            {/* ✅ MENÚ PARA ALUMNOS */}
            {rol === 'alumno' && (
              <>
                <div className="sidebar-grupo" role="group" aria-labelledby="menu-comenzar">
                  <p id="menu-comenzar" className="sidebar-grupo__titulo">Comenzar</p>
                  <NavLink to="/inicio" className="nav-item"><House size={18} aria-hidden="true" /> Inicio</NavLink>
                  <NavLink to="/presentacion" className="nav-item"><FileText size={18} aria-hidden="true" /> Presentación</NavLink>
                </div>
                <div className="sidebar-grupo" role="group" aria-labelledby="menu-aprender">
                  <p id="menu-aprender" className="sidebar-grupo__titulo">Aprender y practicar</p>
                  <NavLink to="/contenidos" className={({isActive}) => `nav-item${isActive || pathname.startsWith('/modulo/') ? ' active' : ''}`} aria-current={pathname.startsWith('/modulo/') ? 'page' : undefined}><BookOpen size={18} aria-hidden="true" /> Contenidos</NavLink>
                  <NavLink to="/buscar" className="nav-item"><Search size={18} aria-hidden="true" /> Buscar lecciones</NavLink>
                  <NavLink to="/repaso" className="nav-item"><Gamepad2 size={18} aria-hidden="true" /> Practica y repasa</NavLink>
                </div>
                <div className="sidebar-grupo" role="group" aria-labelledby="menu-progreso">
                  <p id="menu-progreso" className="sidebar-grupo__titulo">Mi aprendizaje</p>
                  <NavLink to="/recorrido" className="nav-item"><Compass size={18} aria-hidden="true" /> Mis habilidades</NavLink>
                  <NavLink to="/perfil" className="nav-item"><UserRound size={18} aria-hidden="true" /> Mi perfil</NavLink>
                </div>
              </>
            )}

            {/* ✅ MENÚ PARA DOCENTES */}
            {rol === 'docente' && (
              <>
                <Link to="/docente/inicio" className="nav-item">
                  <ChartNoAxesColumn size={18} aria-hidden="true" /> Dashboard
                </Link>
                <Link to="/docente/alumnos" className="nav-item">
                  <Users size={18} aria-hidden="true" /> Mis Alumnos
                </Link>
                <Link to="/perfil" className="nav-item">
                  <UserRound size={18} aria-hidden="true" /> Mi perfil
                </Link>
              </>
            )}

            {/* ✅ MENÚ PARA ADMIN */}
            {rol === 'admin' && (
              <>
                <Link to="/admin/inicio" className="nav-item">
                  <ChartNoAxesColumn size={18} aria-hidden="true" /> Dashboard
                </Link>
                <Link to="/admin/usuarios" className="nav-item">
                  <Users size={18} aria-hidden="true" /> Alumnos
                </Link>
                <Link to="/admin/docentes" className="nav-item">
                  <Presentation size={18} aria-hidden="true" /> Docentes
                </Link>
                <Link to="/admin/modulos" className="nav-item">
                  <BookOpen size={18} aria-hidden="true" /> Módulos
                </Link>
              </>
            )}
          </nav>


        </aside>

        {/* CONTENIDO PRINCIPAL */}
        <main className="dashboard-content">
          <Outlet context={{ progreso, correo, rol }} />
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
