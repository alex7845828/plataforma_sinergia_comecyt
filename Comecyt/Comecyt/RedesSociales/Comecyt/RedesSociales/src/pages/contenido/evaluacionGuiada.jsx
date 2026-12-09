import useEstadoAlerta from '../../hooks/useEstadoAlerta';
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/auth";
import ApoyoAprendizaje from "../../Components/ApoyoAprendizaje";
import "../../Css/LeccionesGuiadas.css";

export default function EvaluacionGuiada({ moduloId, numeroModulo, tituloModulo, onComplete, vistaPrevia }) {
  const { api } = useAuth();
  const endpoint = `/api/alumno/modulo/${moduloId}/evaluacion`;
  const [examen, setExamen] = useState(null);
  const [respuestas, setRespuestas] = useState({});
  const [resultado, setResultado] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [completada, setCompletada] = useState(false);
  const [error, setError] = useEstadoAlerta('', 'error');
  const [intentoCarga, setIntentoCarga] = useState(0);
  const solicitud = useRef(null);
  const enviando = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    api.get(endpoint, { signal: controller.signal }).then(({ data }) => {
      setExamen(data);
      if (data.puntaje !== null) setResultado({ puntaje: data.puntaje, aprobado: data.aprobado, intentos: data.intentos });
    }).catch(error => { if (!controller.signal.aborted) setError(error.response?.data?.error || "No pudimos consultar la evaluación. Intenta nuevamente."); });
    return () => controller.abort();
  }, [api, endpoint, intentoCarga, setError]);
  async function enviar(e) {
    e.preventDefault(); if (enviando.current) return;
    enviando.current = true; setOcupado(true); setError("");
    if (!solicitud.current) solicitud.current = crypto.randomUUID();
    try {
      const opciones = examen.preguntas.map((_, i) => respuestas[i]);
      const { data } = await api.post(endpoint, { respuestas: opciones, solicitud_id: solicitud.current });
      setResultado(data);
      setExamen(prev => ({ ...prev, intentos: data.intentos }));
      if (data.aprobado && !vistaPrevia) setCompletada(await onComplete());
    } catch (error) { if (Number.isInteger(error.response?.data?.intentos)) setExamen(prev => ({ ...prev, intentos: error.response.data.intentos, max_intentos: error.response.data.max_intentos })); setError(error.response?.data?.error || "No se confirmó el guardado. Reintenta con las mismas respuestas; el envío no se contará dos veces."); }
    finally { enviando.current = false; setOcupado(false); }
  }
  async function completar() {
    if (enviando.current) return;
    enviando.current = true; setOcupado(true);
    try { setCompletada(await onComplete()); }
    finally { enviando.current = false; setOcupado(false); }
  }
  const agotados = examen?.max_intentos && examen.intentos >= examen.max_intentos;
  return <article className="leccion-guiada"><header className="leccion-guiada__cabecera"><p>Módulo {numeroModulo} · {tituloModulo}</p><h1>Evaluación final</h1></header>
    {moduloId >= 6 && <ApoyoAprendizaje moduloId={moduloId} evaluacion mostrarVideo={false} />}
    <div className="leccion-guiada__contenido"><section className="leccion-guiada__tarjeta"><h2>Instrucciones</h2><div className="leccion-guiada__cuerpo">{examen && <><p>Responde los {examen.preguntas.length} reactivos. Para aprobar necesitas al menos {examen.minimo}%.</p><p>Escala: {examen.puntaje_maximo} puntos. {examen.max_intentos ? `Intentos registrados: ${examen.intentos} de ${examen.max_intentos}.` : "Puedes repetir la evaluación para mejorar tu resultado."}</p></>}{error && <p role="alert" className="leccion-guiada__feedback leccion-guiada__feedback--revisar">{error}</p>}{!examen && (error ? <button className="leccion-guiada__boton" onClick={() => setIntentoCarga(i => i + 1)}>Reintentar consulta</button> : <p role="status">Cargando evaluación…</p>)}</div></section>
    {examen && resultado && <section className="leccion-guiada__tarjeta"><h2>Resultado registrado{vistaPrevia ? " en práctica" : ""}</h2><div className="leccion-guiada__cuerpo"><p role="status">Obtuviste {resultado.puntaje} de {examen.puntaje_maximo} puntos ({Math.round(resultado.puntaje * 100 / examen.puntaje_maximo)}%). {resultado.aprobado ? "Evaluación aprobada." : "Repasa los contenidos antes de volver a intentar."}</p>{resultado.aprobado && vistaPrevia ? <p>Esta práctica no acredita el curso ni modifica tu avance.</p> : resultado.aprobado ? <button className="leccion-guiada__boton" onClick={completar} disabled={ocupado || completada}>{completada ? "Avance guardado" : ocupado ? "Confirmando…" : "Confirmar avance del módulo"}</button> : agotados ? <p>Agotaste tus intentos. Solicita revisión a tu docente. Tus resultados se conservan.</p> : <button className="leccion-guiada__boton" onClick={() => { solicitud.current = null; setRespuestas({}); setResultado(null); setError(""); }}>Intentar de nuevo</button>}</div></section>}
    {examen && !resultado && <section className="leccion-guiada__tarjeta"><h2>Cuestionario</h2><form className="leccion-guiada__cuerpo" onSubmit={enviar}>{examen.preguntas.map(({ enunciado, opciones }, i) => <fieldset className="leccion-guiada__pregunta" key={i} disabled={ocupado || agotados}><legend>{i + 1}. {enunciado}</legend>{opciones.map((opcion, j) => <label className="leccion-guiada__opcion" key={j}><input type="radio" name={`pregunta-${i}`} checked={respuestas[i] === j} onChange={() => { solicitud.current = null; setRespuestas(prev => ({ ...prev, [i]: j })); }} />{opcion}</label>)}</fieldset>)}<p>{Object.keys(respuestas).length} de {examen.preguntas.length} contestadas</p>{agotados ? <p>El límite de intentos requiere revisión del docente.</p> : <button className="leccion-guiada__boton" disabled={ocupado || Object.keys(respuestas).length !== examen.preguntas.length}>{ocupado ? "Guardando evaluación…" : error ? "Reintentar envío" : "Finalizar evaluación"}</button>}</form></section>}
    </div></article>;
}
