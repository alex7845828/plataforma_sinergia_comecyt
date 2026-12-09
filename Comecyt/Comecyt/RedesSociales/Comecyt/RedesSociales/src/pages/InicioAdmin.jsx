import useEstadoAlerta from '../hooks/useEstadoAlerta';
import useAviso from '../hooks/useAviso';
import {confirmar} from '../services/alertas';
import SaludoGestion from '../Components/common/SaludoGestion';
// src/pages/InicioAdmin.jsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "../Css/InicioAdmin.css";
import { ArrowRight, Award, BookOpen, ChartNoAxesColumn, GraduationCap, Presentation, Users } from "lucide-react";
import { PORTADAS_MODULOS } from "../curso/portadasModulos";


const API_URL = import.meta.env.VITE_API_URL || "";

export default function InicioAdmin() {
  const [resumen, setResumen] = useState(null);
  const [certificados, setCertificados] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useEstadoAlerta('', 'error');
  const navigate = useNavigate();
  const [intento, setIntento] = useState(0);
  const [actualizado, setActualizado] = useState(null);

  // ✅ NUEVO: Estado para cambiar entre vistas
  const [vista, setVista] = useState('dashboard'); // 'dashboard', 'alumnos', 'docentes'
  const [alumnos, setAlumnos] = useState([]);
  const [docentes, setDocentes] = useState([]);
  const [alumnoDetalle, setAlumnoDetalle] = useState(null);
  const [progresoDetalle, setProgresoDetalle] = useState([]);

  // 🔔 Toast notificaciones
  const [toast, setToast] = useAviso();

  const showToast = (message, type = "info") => {
    setToast({ visible: true, message, type });
    setTimeout(() => {
      setToast((t) => ({ ...t, visible: false }));
    }, 2500);
  };

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const config = { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }, signal: controller.signal };
    const cargar = async () => {
      try {
        if (vista === 'dashboard') {
          const rDash = await axios.get(`${API_URL}/api/admin/dashboard-resumen`, config);
          if (!['totalAlumnos', 'totalDocentes', 'totalModulos', 'totalCertificados'].every(campo => Number.isFinite(rDash.data?.[campo])) || !Array.isArray(rDash.data.resumenContenidos) || !Array.isArray(rDash.data.certificadosRecientes)) throw new Error('Respuesta incompleta');
          setResumen(rDash.data);
          setCertificados(rDash.data.certificadosRecientes);
          setActualizado(rDash.data.actualizado_en);
        } else {
          const ruta = vista === 'alumnos' ? 'alumnos-progreso' : 'docentes';
          const { data } = await axios.get(`${API_URL}/api/admin/${ruta}`, config);
          if (!Array.isArray(data)) throw new Error('Respuesta incompleta');
          if (vista === 'alumnos') setAlumnos(data); else setDocentes(data);
          setActualizado(new Date().toISOString());
        }
      } catch {
        if (!controller.signal.aborted) setError('No pudimos consultar los datos actualizados. Intenta nuevamente.');
      } finally { if (!controller.signal.aborted) setLoading(false); }
    };
    cargar();
    return () => controller.abort();
  }, [vista, intento, setError]);

  // ✅ NUEVO: Ver detalle de progreso de alumno
  const verDetalleAlumno = async (alumno) => {
    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    try {
      const res = await axios.get(`${API_URL}/api/admin/alumno/${alumno.alumno_id}/progreso`, config);
      setProgresoDetalle(res.data);
      setAlumnoDetalle(alumno);
    } catch (error) {
      console.error('Error:', error);
      showToast("Error al cargar detalle del alumno", "error");
    }
  };

  // ✅ NUEVO: Eliminar docente
  const eliminarDocente = async (id) => {
    if (!(await confirmar('¿Eliminar este docente?'))) return;

    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    try {
      await axios.delete(`${API_URL}/api/admin/docentes/${id}`, config);
      showToast("Docente eliminado correctamente", "success");
      setIntento(valor => valor + 1);
    } catch {
      showToast("Error al eliminar docente", "error");
    }
  };

  if (loading) {
    return (
      <div className="admin-page">
        {toast.visible && (
          <div className={`toast toast-${toast.type}`}>{toast.message}</div>
        )}
        <p role="status">Cargando información actualizada…</p>
      </div>
    );
  }

  if (error && vista === 'dashboard') {
    return (
      <div className="admin-page error-msg">
        {toast.visible && (
          <div className={`toast toast-${toast.type}`}>{toast.message}</div>
        )}
        {error}
      </div>
    );
  }

  const {
    totalAlumnos = null,
    totalDocentes = null,
    totalModulos = null,
    totalCertificados = null,
    resumenContenidos = [],
  } = resumen || {};

  const ultimosCertificados = certificados.slice(0, 8);

  return (
    <div className="admin-page admin-dashboard gestion-inicio">
      {/* 🔔 TOAST GLOBAL */}
      {toast.visible && (
        <div className={`toast toast-${toast.type}`}>{toast.message}</div>
      )}

      <SaludoGestion />
      <div className="admin-vistas" role="group" aria-label="Vista del panel">
        <button type="button" aria-pressed={vista === 'dashboard'} onClick={() => setVista('dashboard')}><ChartNoAxesColumn size={18} aria-hidden="true" /> Vista general</button>
        <button type="button" aria-pressed={vista === 'alumnos'} onClick={() => setVista('alumnos')}><Users size={18} aria-hidden="true" /> Alumnos</button>
        <button type="button" aria-pressed={vista === 'docentes'} onClick={() => setVista('docentes')}><Presentation size={18} aria-hidden="true" /> Docentes</button>
      </div>

      {error && <p className="admin-error" role="alert">{error}</p>}
      {/* ✅ VISTA DASHBOARD - TU CÓDIGO ORIGINAL */}
      {vista === 'dashboard' && (
        <>
          <header className="experiencia-portada admin-bienvenida">
            <img className="experiencia-portada__imagen" src={PORTADAS_MODULOS[8].src} alt="" width="900" height="600" />
            <div className="experiencia-portada__texto"><p className="experiencia-etiqueta"><GraduationCap size={18} aria-hidden="true" /> Gestión con propósito</p><h2>Impulsa el aprendizaje.<br />Conecta nuevas oportunidades.</h2><p>Da seguimiento a tu comunidad, organiza los módulos y acompaña cada logro desde un solo lugar.</p><button type="button" className="experiencia-boton experiencia-boton--claro" onClick={() => navigate('/admin/modulos')}>Gestionar módulos <ArrowRight size={18} aria-hidden="true" /></button></div>
            <span className="admin-bienvenida__sello"><ChartNoAxesColumn size={18} aria-hidden="true" /> Vista general de la plataforma</span>
          </header>

          {/* Tarjetas de resumen */}
          <div className="admin-seccion-titulo"><h2>Tu comunidad en cifras</h2><span>Un vistazo a la actividad de ÁGORA</span></div>
          <section className="admin-cards-grid" aria-label="Resumen de la plataforma">
            {[
              { titulo: 'Alumnos registrados', valor: totalAlumnos, foto: 5, Icono: Users, accion: 'Ver alumnos', onClick: () => setVista('alumnos') },
              { titulo: 'Docentes registrados', valor: totalDocentes, foto: 9, Icono: Presentation, accion: 'Ver docentes', onClick: () => setVista('docentes') },
              { titulo: 'Módulos de formación', valor: totalModulos, foto: 8, Icono: BookOpen, accion: 'Ver módulos', onClick: () => navigate('/admin/modulos') },
              { titulo: 'Certificados emitidos', valor: totalCertificados, foto: 1, Icono: Award, accion: 'Ver recientes', onClick: () => document.getElementById('certificados-recientes')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' }) }
            ].map(tarjeta => <article className="admin-estadistica" key={tarjeta.titulo}>
              <div className="admin-estadistica__portada"><span className="admin-estadistica__icono"><tarjeta.Icono size={20} aria-hidden="true" /></span><div><h3>{tarjeta.titulo}</h3><strong>{tarjeta.valor}</strong></div></div>
              <button type="button" onClick={tarjeta.onClick}>{tarjeta.accion}<ArrowRight size={16} aria-hidden="true" /></button>
            </article>)}
          </section>

          <div className="admin-main-grid">
            <section className="admin-card table-card">
              <h2 id="certificados-recientes" className="section-title"><Award size={20} aria-hidden="true" /> Últimos certificados emitidos</h2>
              {ultimosCertificados.length === 0 ? (
                <p className="empty-msg">Aún no hay certificados emitidos.</p>
              ) : (
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Alumno</th>
                      <th>Módulo</th>
                      <th>Fecha de emisión</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ultimosCertificados.map((c) => (
                      <tr key={c.certificado_id}>
                        <td>
                          {c.nombre} {c.apellido}
                        </td>
                        <td>{c.titulo_modulo ?? c.modulo_id}</td>
                        <td>
                          {c.fecha_emision
                            ? new Date(c.fecha_emision).toLocaleDateString()
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="admin-card table-card">
              <h2 className="section-title"><BookOpen size={20} aria-hidden="true" /> Contenidos por módulo</h2>
              {resumenContenidos.length === 0 ? (
                <p className="empty-msg">Aún no hay contenidos registrados.</p>
              ) : (
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Módulo</th>
                      <th>Contenidos</th>
                      <th>Evaluaciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumenContenidos.map((row) => (
                      <tr key={row.modulo_id}>
                        <td>{row.titulo_modulo}</td>
                        <td>{row.total_contenidos}</td>
                        <td>{row.total_evaluaciones}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </>
      )}

      {/* ✅ NUEVO: VISTA ALUMNOS */}
      {vista === 'alumnos' && !error && (
        <div>
          <header className="admin-header">
            <h1>Gestión de Alumnos</h1>
            <p className="admin-sub">
              Lista de alumnos registrados y su progreso en los módulos.
            </p>
          </header>

          <section className="admin-card table-card">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th style={{ textAlign: 'center' }}>Progreso General</th>
                  <th style={{ textAlign: 'center' }}>Módulos</th>
                  <th style={{ textAlign: 'center' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {alumnos.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '20px' }}>
                      No hay alumnos registrados
                    </td>
                  </tr>
                ) : alumnos.map((a) => (
                  <tr key={a.alumno_id}>
                    <td>{a.nombre} {a.apellido}</td>
                    <td>{a.correo}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span style={{
                        background: '#195744',
                        color: '#eaf2ec',
                        padding: '4px 12px',
                        borderRadius: '20px',
                        fontWeight: 'bold'
                      }}>
                        {a.progreso_general ?? "—"}%
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {a.modulos_completados ?? "—"}/{a.modulos_totales ?? "—"}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        onClick={() => verDetalleAlumno(a)}
                        className="admin-card-btn"
                        style={{ padding: '8px 16px' }}
                      >
                        Ver Detalle
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {/* ✅ NUEVO: VISTA DOCENTES */}
      {vista === 'docentes' && !error && (
        <div>
          <header className="admin-header">
            <h1>Gestión de Docentes</h1>
            <p className="admin-sub">
              Lista de docentes registrados en la plataforma.
            </p>
          </header>

          <section className="admin-card table-card">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th>Teléfono</th>
                  <th style={{ textAlign: 'center' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {docentes.length === 0 ? (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', padding: '20px' }}>
                      No hay docentes registrados
                    </td>
                  </tr>
                ) : docentes.map((d) => (
                  <tr key={d.docente_id}>
                    <td>{d.nombre} {d.apellido}</td>
                    <td>{d.correo}</td>
                    <td>{d.telefono || 'N/A'}</td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        onClick={() => navigate('/admin/docentes', { state: { editarDocente: d.docente_id } })}
                        style={{
                          padding: '6px 12px',
                          background: '#398560',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          marginRight: '8px'
                        }}
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => eliminarDocente(d.docente_id)}
                        style={{
                          padding: '6px 12px',
                          background: '#ff4444',
                          color: 'white',
                          border: 'none',
                          borderRadius: '6px',
                          cursor: 'pointer'
                        }}
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      <p className="experiencia-credito">Fotografías de Pexels. Fuentes disponibles en el <a href="/contenidos">temario de cursos</a>.</p>

      {/* ✅ NUEVO: Modal Detalle Alumno */}
      {alumnoDetalle && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }} onClick={() => setAlumnoDetalle(null)}>
          <div
            className="admin-card"
            style={{
              maxWidth: '600px',
              width: '90%',
              maxHeight: '80vh',
              overflow: 'auto'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ color: '#195744', marginBottom: '20px' }}>
              Progreso de {alumnoDetalle.nombre} {alumnoDetalle.apellido}
            </h2>
            {progresoDetalle.length === 0 ? (
              <p style={{ color: '#195744' }}>Este alumno no tiene progreso registrado</p>
            ) : progresoDetalle.map((p) => (
              <div key={p.modulo_id} style={{
                marginBottom: '15px',
                padding: '15px',
                background: '#eaf2ec',
                borderRadius: '8px',
                border: '1px solid #d5e2d9'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ fontWeight: 'bold', color: '#18312a' }}>{p.modulo_nombre}</span>
                  <span style={{ color: '#195744', fontWeight: 'bold' }}>{p.porcentaje}%</span>
                </div>
                <div style={{
                  background: '#dce5df',
                  height: '10px',
                  borderRadius: '5px',
                  overflow: 'hidden'
                }}>
                  <div style={{
                    width: `${p.porcentaje}%`,
                    height: '100%',
                    background: p.completado ? '#195744' : '#398560',
                    transition: 'width 0.3s'
                  }}></div>
                </div>
                {p.certificado_emitido ? (
                  <p style={{ color: '#195744', marginTop: '8px', fontSize: '14px' }}>
                    ✓ Certificado emitido {p.fecha_emision ? new Date(p.fecha_emision).toLocaleDateString('es-MX') : ''}
                  </p>
                ) : null}
              </div>
            ))}
            <button
              onClick={() => setAlumnoDetalle(null)}
              className="admin-card-btn"
              style={{ width: '100%', marginTop: '10px' }}
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
      <div className="admin-actualizacion"><span>{actualizado ? `Última consulta: ${new Date(actualizado).toLocaleString("es-MX", { timeZone: "America/Mexico_City" })} · Ciudad de México` : "Datos no disponibles"}</span><button type="button" className="btn-secondary" onClick={() => setIntento(valor => valor + 1)}>Actualizar datos</button></div>
    </div>
  );
}
