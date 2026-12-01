import useProgresoAlumno from "../hooks/useProgresoAlumno";
import EstadoCurso from "../Components/common/EstadoCurso";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, ChartNoAxesColumn, CheckCircle2, GraduationCap, Search, LayoutGrid, List, Play, RefreshCw, Sparkles, Compass } from "lucide-react";
import DescargarConstancia from "../Components/common/DescargarConstancia";
import { useAuth } from "../context/auth";
import { TOTAL_CONTENIDOS } from "../curso/catalogo";
import "../Css/PanelAlumno.css";
import "../Css/InicioModulos.css";
import { PORTADAS_MODULOS } from "../curso/portadasModulos";

const normalizar = texto => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function Inicio() {
  const { user } = useAuth();
  const { datos, error, loading, recargar, modulos: seguimiento, retomar } = useProgresoAlumno();
  const [filtro, setFiltro] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [vista, setVista] = useState("cuadricula");
  const vistaPreviaDisponible = import.meta.env.DEV && ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
  const vistaPrevia = Boolean(datos?.modulos_vista_previa?.length);

  function cambiarVistaPrevia() {
    if (vistaPrevia) sessionStorage.removeItem("agora-vista-previa");
    else sessionStorage.setItem("agora-vista-previa", "1");
    recargar();
  }

  const modulos = seguimiento.map(m => ({ ...m, cantidad: m.progreso_actual ?? 0, constanciaDisponible: m.constancia_disponible, siguiente: m.siguiente_numero ?? 1 }));
  const completados = datos?.estadisticas.modulos_completados ?? 0;
  const vistos = datos?.estadisticas.contenidos_completados ?? 0;
  const porcentaje = datos?.estadisticas.porcentaje_general ?? 0;
  const recomendado = retomar;
  const ruta = modulo => `/modulo/${modulo.id}/contenido/${modulo.siguiente_numero ?? 1}`;
  const visibles = modulos.filter(m => normalizar(`${m.nombre} ${m.descripcion} Módulo ${m.numero}`).includes(normalizar(busqueda.trim())) && (!filtro || (filtro === 'sin-iniciar' ? !m.cantidad : filtro === 'terminados' ? m.contenidos_terminados : filtro === 'revision' ? m.requiere_revision : m.cantidad > 0 && !m.contenidos_terminados)));

  return (
    <div className="panel-alumno inicio-modulos">
      <header className="inicio-bienvenida">
        <div><p className="inicio-etiqueta"><span /> TU ESPACIO PARA CRECER</p><h1>Hola, {user?.nombre || "estudiante"}<span className="inicio-saludo">.</span></h1><p>Cada pequeño paso abre nuevas posibilidades. ¿Qué aprenderás hoy?</p></div>
        <Link to="/contenidos" className="inicio-enlace">Explorar el temario <ArrowRight size={17} aria-hidden="true" /></Link>
      </header>
      {(error || !datos) && (error
        ? <div className="panel-alumno__tarjeta" role="alert">{error} <button className="panel-alumno__boton" onClick={recargar}>Reintentar</button></div>
        : <p role="status">Cargando tu progreso…</p>)}
      {datos && !error && <>
        <section className="inicio-destacado" aria-label="Tu siguiente paso">
          <div className="inicio-destacado__texto"><p className="inicio-etiqueta"><Sparkles size={15} aria-hidden="true" /> APRENDE A TU RITMO</p><h2>{vistos ? "Sigamos donde lo dejaste." : "Tu próximo logro empieza aquí."}</h2><p>Herramientas para tu día a día, nuevas habilidades y un camino lleno de posibilidades.</p>
            {recomendado ? <Link className="panel-alumno__boton panel-alumno__boton--claro" to={ruta(recomendado)}>{vistos ? "Continuar aprendiendo" : "Comenzar mi aprendizaje"} <ArrowRight size={18} aria-hidden="true" /></Link> : <Link className="panel-alumno__boton panel-alumno__boton--claro" to="/contenidos">Repasar mis cursos <ArrowRight size={18} aria-hidden="true" /></Link>}
            <span className="inicio-destacado__nota"><BookOpen size={14} aria-hidden="true" /> {modulos.length} módulos para descubrir a tu ritmo</span>
          </div>
          {recomendado ? <Link className="inicio-retomar" to={ruta(recomendado)} aria-label={`Retomar ${recomendado.nombre}`}><img src={PORTADAS_MODULOS[recomendado.id].src} alt="" /><div className="inicio-retomar__contenido"><span className="inicio-retomar__etiqueta">TU SIGUIENTE PASO · MÓDULO {recomendado.numero}</span><h3>{recomendado.nombre}</h3><p>{recomendado.temas[(recomendado.siguiente_numero ?? 1) - 1]?.nombre || "Continúa con tu siguiente lección"}</p><span className="inicio-retomar__ir"><Play size={15} aria-hidden="true" /> Abrir lección <ArrowRight size={16} aria-hidden="true" /></span></div></Link> : <div className="inicio-logro"><GraduationCap size={58} aria-hidden="true" /><h3>Un camino de nuevos logros</h3><p>Vuelve a tus cursos para seguir practicando.</p></div>}
        </section>
        <section className="inicio-estadisticas" aria-label="Resumen de avance">
          <article><span className="inicio-estadisticas__icono"><ChartNoAxesColumn size={23} aria-hidden="true" /></span><div><h2>Avance general</h2><strong>{porcentaje}<small>%</small></strong><progress max={100} value={porcentaje} aria-label="Avance general" /></div></article>
          <article><span className="inicio-estadisticas__icono"><GraduationCap size={23} aria-hidden="true" /></span><div><h2>Módulos completados</h2><strong>{completados}<small> / {modulos.length}</small></strong><p>Tu recorrido de aprendizaje</p></div></article>
          <article><span className="inicio-estadisticas__icono"><BookOpen size={23} aria-hidden="true" /></span><div><h2>Contenidos completados</h2><strong>{vistos}<small> / {TOTAL_CONTENIDOS}</small></strong><p>Cada lección cuenta</p></div></article>
        </section>
        {vistaPreviaDisponible && <details className={`inicio-modo ${vistaPrevia ? 'inicio-modo--activo' : ''}`}><summary><Compass size={16} aria-hidden="true" />{vistaPrevia ? "Vista previa activa · No se guarda el avance" : "Aprendizaje con avance guardado"}<span>Cambiar modo</span></summary><div><p>{vistaPrevia ? "El avance y las evaluaciones de esta sesión no se guardan." : "Puedes explorar las lecciones sin modificar tus resultados al activar la vista previa."}</p><button type="button" className="panel-alumno__boton panel-alumno__boton--secundario" onClick={cambiarVistaPrevia} disabled={loading}>{vistaPrevia ? "Volver al modo de acreditación" : "Explorar en vista previa"}</button></div></details>}
        <section aria-labelledby="titulo-modulos">
          <div className="modulos-cabecera">
            <div className="modulos-cabecera__titulo"><div><p className="inicio-etiqueta">DESCUBRE, PRACTICA Y AVANZA</p><h2 id="titulo-modulos">Tu próximo descubrimiento</h2><p>Encuentra el tema que te inspira y hazlo parte de tu día.</p></div></div>
            <div className="modulos-controles">
              <label className="modulos-busqueda"><Search size={19} aria-hidden="true" /><input type="search" aria-label="Buscar un módulo" placeholder="Buscar un módulo…" value={busqueda} onChange={event => setBusqueda(event.target.value)} /></label>
              <select aria-label="Filtrar cursos por avance" value={filtro} onChange={e => setFiltro(e.target.value)}><option value="">Todos los cursos</option><option value="sin-iniciar">Sin iniciar</option><option value="en-progreso">En progreso</option><option value="terminados">Contenidos terminados</option><option value="revision">Requieren revisión</option></select><div className="modulos-vistas" role="group" aria-label="Presentación de módulos">
                <button type="button" aria-label="Vista de cuadrícula" aria-pressed={vista === "cuadricula"} onClick={() => setVista("cuadricula")}><LayoutGrid size={21} /></button>
                <button type="button" aria-label="Vista de lista" aria-pressed={vista === "lista"} onClick={() => setVista("lista")}><List size={21} /></button>
              </div>
            </div>
          </div>
          <div className="modulos-temario"><span role="status">{visibles.length} módulos disponibles{busqueda.trim() ? " para tu búsqueda" : ""}</span><Link to="/contenidos">Ver temario <ArrowRight size={16} aria-hidden="true" /></Link></div>
          <div className={`modulos-catalogo modulos-catalogo--${vista}`}>
            {visibles.map(modulo => {
              const portada = PORTADAS_MODULOS[modulo.id];
              const completo = modulo.contenidos_terminados;
              const progreso = Math.round(modulo.cantidad * 100 / modulo.fin);
              return (
                <article className="modulo-curso" key={modulo.id}>
                  <div className="modulo-curso__portada">
                    <img src={portada.src} alt={portada.alt} loading="lazy" width="900" height="600" style={{ objectPosition: portada.posicion || "center" }} />
                    <span className="modulo-curso__numero">Módulo {modulo.numero}</span>
                    {completo && <span className="modulo-curso__completo"><CheckCircle2 size={14} aria-hidden="true" /> <span className="modulo-curso__terminado">Contenidos terminados</span></span>}
                  </div>
                  <div className="modulo-curso__detalle"><div className="modulo-curso__texto"><h3>{modulo.nombre}</h3><p>{modulo.descripcion}</p></div><EstadoCurso modulo={modulo} />
                    <div className="modulo-curso__progreso"><progress max={modulo.fin} value={modulo.cantidad} aria-label={`Avance en ${modulo.nombre}`} /><strong>{progreso}%</strong></div>
                    <div className="modulo-curso__acciones"><span><BookOpen size={16} aria-hidden="true" /> {modulo.cantidad} de {modulo.fin} contenidos</span>
                    <Link className="panel-alumno__boton" to={ruta(modulo)} aria-label={`${completo ? "Repasar" : modulo.cantidad ? "Continuar" : "Empezar"}: ${modulo.nombre}`}>{completo ? <CheckCircle2 size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}{completo ? "Repasar" : modulo.cantidad ? "Continuar" : "Empezar"}</Link></div>
                  {!vistaPrevia && (modulo.constanciaDisponible || modulo.constancia_emitida) && <DescargarConstancia moduloId={modulo.id} emitida={modulo.constancia_emitida} />}
                  </div>
                </article>
              );
            })}
          </div>
          {!visibles.length && <div className="modulos-vacio"><Search size={28} aria-hidden="true" /><h3>No encontramos ese módulo</h3><p>Prueba con otro tema o vuelve a ver todos los cursos.</p><button type="button" className="panel-alumno__boton" onClick={() => { setBusqueda(""); setFiltro(""); }}>Ver todos los módulos</button></div>}
          <details className="modulos-creditos"><summary>Créditos de las fotografías</summary><p>Fotografías de Pexels, utilizadas bajo su <a href="https://www.pexels.com/license/" target="_blank" rel="noreferrer">licencia de uso</a>.</p><ul>{modulos.map(modulo => <li key={modulo.id}>{modulo.nombre}: <a href={PORTADAS_MODULOS[modulo.id].fuente} target="_blank" rel="noreferrer">Ver fotografía original</a></li>)}</ul></details>
        </section>
        <footer className="inicio-sincronizacion"><span>Avance consultado el {new Date(datos.actualizado_en).toLocaleString("es-MX", { timeZone: "America/Mexico_City", dateStyle: "short", timeStyle: "short" })}</span><button type="button" onClick={recargar} disabled={loading}><RefreshCw size={14} aria-hidden="true" />{loading ? "Actualizando…" : "Actualizar avance"}</button></footer>
      </>}
    </div>
  );
}
