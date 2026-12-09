import {avisar} from '../services/alertas';
// src/pages/Temario.jsx
import { useNavigate } from "react-router-dom";
import useProgresoAlumno from "../hooks/useProgresoAlumno";
import EstadoCurso from "../Components/common/EstadoCurso";
import { TOTAL_CONTENIDOS } from "../curso/catalogo";
import { PORTADAS_MODULOS } from "../curso/portadasModulos";
import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, Circle, GraduationCap, Lock, Play, Trophy } from "lucide-react";
import "../Css/Temario.css";

function Temario() {
  const navigate = useNavigate();
  const { datos, modulos: MODULOS, error, loading, recargar, retomar } = useProgresoAlumno();
  const errorProgreso = Boolean(error);
  const modulosVistaPrevia = datos?.modulos_vista_previa ?? [];
  const completados = (datos?.contenidosCompletados ?? []).reduce((grupos, item) => { (grupos[item.modulo_id] ??= []).push(item); return grupos; }, {});

  const estaCompletado = (moduloId, contenidoId) => {
    return completados[moduloId]?.some(item => item.contenido_id === contenidoId) || false;
  };

  const estaBloqueado = (moduloId, contenidoId) => {
    return !modulosVistaPrevia.includes(moduloId) && contenidoId > 1 && !estaCompletado(moduloId, contenidoId) && Array.from({ length: contenidoId - 1 }, (_, i) => i + 1).some(n => !estaCompletado(moduloId, n));
  };

  const handleClick = (tema, moduloId) => {
    if (estaBloqueado(moduloId, tema.contenidoId)) {
      avisar("Contenido bloqueado. Debes completar los temas anteriores en orden.");
      return;
    }
    window.scrollTo(0, 0);
    navigate(`/modulo/${moduloId}/contenido/${tema.contenidoId}`);
  };

  const cantidadCompletados = seccion => seccion.temas.filter(tema => estaCompletado(seccion.moduloId, tema.contenidoId)).length;
  const totalCompletados = MODULOS.reduce((total, seccion) => total + cantidadCompletados(seccion), 0);
  const porcentajeGeneral = Math.round(totalCompletados * 100 / TOTAL_CONTENIDOS);
  const primerPendiente = retomar?.id ?? MODULOS[0]?.id;

  if (error) return <div className="temario-container"><p role="alert">{error}</p><button className="panel-alumno__boton" onClick={recargar}>Reintentar</button></div>;
  if (loading && !datos) return <div className="temario-container"><p role="status">Cargando tu temario y progreso…</p></div>;

  return (
    <div className="temario-container">
      <header className="temario-cabecera">
        <div>
          <p className="temario-etiqueta"><GraduationCap size={18} aria-hidden="true" /> Tu ruta de aprendizaje</p>
          <h1>Un nuevo tema, una nueva habilidad.</h1>
          <p>Explora el temario de cada curso y sigue construyendo tus habilidades digitales, paso a paso.</p>
        </div>
        <div className="temario-avance-general">
          <span>Tu avance general</span>
          <strong>{errorProgreso ? "—" : `${porcentajeGeneral}%`}</strong>
          {!errorProgreso && <progress max={TOTAL_CONTENIDOS} value={totalCompletados} aria-label="Avance general" />}
          <small>{errorProgreso ? "Avance no disponible" : `${totalCompletados} de ${TOTAL_CONTENIDOS} contenidos completados`}</small>
        </div>
      </header>

      {errorProgreso && <p className="temario-aviso" role="alert">No se pudo cargar tu avance. Recarga la página para consultar tu progreso actualizado.</p>}

      <div className="temario-separador"><h2>Explora tus cursos</h2><span>{MODULOS.length} módulos · {TOTAL_CONTENIDOS} contenidos</span></div>

      <div className="temario-cursos">
      {MODULOS.map(seccion => {
        const portada = PORTADAS_MODULOS[seccion.id];
        const cantidad = cantidadCompletados(seccion);
        const completo = cantidad === seccion.fin;
        const porcentaje = Math.round(cantidad * 100 / seccion.fin);
        const siguiente = seccion.temas.find(tema => !estaCompletado(seccion.moduloId, tema.contenidoId) && !estaBloqueado(seccion.moduloId, tema.contenidoId)) ?? seccion.temas[0];

        return (
        <article key={seccion.id} className="temario-curso" aria-labelledby={`temario-curso-${seccion.id}`}>
          <div className="temario-curso__portada">
            {portada && <img src={portada.src} alt="" loading="lazy" width="900" height="600" style={{ objectPosition: portada.posicion || "center" }} />}
            <span className="temario-curso__numero">Módulo {String(seccion.numero).padStart(2, "0")}</span>
            <div className="temario-curso__presentacion">
              <h2 id={`temario-curso-${seccion.id}`}>{seccion.titulo}</h2>
              <p>{seccion.descripcion}</p>
              <span><BookOpen size={15} aria-hidden="true" /> {seccion.fin} contenidos{seccion.temas.some(tema => tema.evaluacion) && " · Incluye evaluación"}</span>
            </div>
          </div>
          <div className="temario-curso__contenido">
            <div className="temario-curso__resumen"><EstadoCurso modulo={seccion} />
              <div className="temario-curso__estado">
                <span className={`temario-insignia${completo ? " temario-insignia--completo" : ""}`}>
                  {completo ? <CheckCircle2 size={15} aria-hidden="true" /> : <BookOpen size={15} aria-hidden="true" />}
                  {errorProgreso ? "Avance no disponible" : completo ? "Contenidos terminados" : cantidad ? "En progreso" : "Por descubrir"}
                </span>
                {!errorProgreso && <span>{cantidad} de {seccion.fin} completados</span>}
              </div>
              {!errorProgreso && <div className="temario-curso__progreso"><progress max={seccion.fin} value={cantidad} aria-label={`Avance en ${seccion.titulo}`} /><strong>{porcentaje}%</strong></div>}
              {modulosVistaPrevia.includes(seccion.id) && <p className="temario-vista-previa">Vista previa · Todas las lecciones disponibles</p>}
              <button type="button" className="temario-curso__continuar" onClick={() => handleClick(siguiente, seccion.moduloId)}>
                {completo ? <CheckCircle2 size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
                {completo ? "Repasar curso" : cantidad ? "Continuar aprendiendo" : "Comenzar curso"}<ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
            <details className="temario-lecciones" open={seccion.id === primerPendiente}>
              <summary><span>Temario del curso <small>{seccion.fin} contenidos</small></span><ChevronDown size={19} aria-hidden="true" /></summary>
              <ol className="temario-lecciones__lista">
            {seccion.temas.map((tema) => {
              const completado = estaCompletado(seccion.moduloId, tema.contenidoId);
              const bloqueado = estaBloqueado(seccion.moduloId, tema.contenidoId);

              return (
                <li key={tema.contenidoId}><button
                  type="button"
                  disabled={bloqueado}
                  className={`temario-leccion ${bloqueado ? 'bloqueado' : 'disponible'} ${completado ? 'completado' : ''}`}
                  onClick={() => handleClick(tema, seccion.moduloId)}
                >
                  <span className="temario-leccion__icono" aria-hidden="true">
                    {bloqueado ? (
                      <Lock size={16} />
                    ) : completado ? (
                      <CheckCircle2 size={18} />
                    ) : (
                      tema.evaluacion ? <Trophy size={18} /> : <Circle size={18} />
                    )}
                  </span>
                  <span className="temario-leccion__numero" aria-hidden="true">{String(tema.contenidoId).padStart(2, "0")}</span>
                  <span className="temario-leccion__nombre">
                    {tema.nombre}
                    <small>{completado ? "Completado" : bloqueado ? "Completa el contenido anterior" : tema.evaluacion ? "Evaluación de conocimientos" : "Disponible para ti"}</small>
                  </span>
                  {!bloqueado && <ArrowRight className="temario-leccion__flecha" size={16} aria-hidden="true" />}
                </button></li>
              );
            })}
              </ol>
            </details>
          </div>
        </article>
      );})}
      </div>
      <p className="temario-nota"><Lock size={15} aria-hidden="true" /> Completa los contenidos en orden para desbloquear el siguiente paso de tu aprendizaje.</p>
      <details className="temario-creditos"><summary>Créditos de las fotografías</summary><p>Fotografías de Pexels, utilizadas bajo su <a href="https://www.pexels.com/license/" target="_blank" rel="noreferrer">licencia de uso</a>.</p><ul>{MODULOS.filter(seccion => PORTADAS_MODULOS[seccion.id]).map(seccion => <li key={seccion.id}><a href={PORTADAS_MODULOS[seccion.id].fuente} target="_blank" rel="noreferrer">{seccion.titulo}: fotografía original</a></li>)}</ul></details>
    </div>
  );
}

export default Temario;
