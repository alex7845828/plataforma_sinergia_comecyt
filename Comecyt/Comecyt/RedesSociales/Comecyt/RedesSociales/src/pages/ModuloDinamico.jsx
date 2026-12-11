import '../Css/LeccionesGuiadas.css';
import '../Css/RetosModulo.css';
import ContenidoProtegido from '../Components/ContenidoProtegido.jsx';
import ComplementoLeccion from '../Components/ComplementoLeccion.jsx';
import TutorIA from '../Components/TutorIA';
import { useEffect, useState } from "react";
import { Link, Navigate, useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/auth";
import { useGuardarProgreso } from "../hooks/useGuardarProgreso";
import { MODULOS } from "../curso/catalogo";

import DescargarConstancia from "../Components/common/DescargarConstancia";
import ApoyoAprendizaje from "../Components/ApoyoAprendizaje";

const archivos = import.meta.glob("./contenido/*.jsx");
const archivosDelCurso = new Set(MODULOS.flatMap(modulo => modulo.temas.map(tema => tema.archivo)));
const componentes = Object.fromEntries([...archivosDelCurso].map(archivo => [archivo, archivos[`./contenido/${archivo}`]]));

export default function ModuloDinamico() {
    const { id, contenidoId } = useParams();
    if (Number(id) === 7 && Number(contenidoId) === 7) return <Navigate to="/modulo/7/contenido/6" replace />;
    const modulo = MODULOS.find(item => item.id === Number(id));
    const tema = modulo?.temas[Number(contenidoId ?? 1) - 1];

    if (!tema) {
        return <p>Lección no encontrada. <Link to="/temario">Volver al temario</Link></p>;
    }

    return <Leccion key={`${modulo.id}/${tema.contenidoId}`} modulo={modulo} tema={tema} />;
}

function Leccion({ modulo, tema }) {
    const { api, user, loading } = useAuth();
    const navigate = useNavigate();
    const moduloId = modulo.id;
    const numContenido = tema.contenidoId;
    const esUltimaLeccion = numContenido === modulo.fin;
    const cargarContenido = componentes[tema.archivo];
    const [recarga, setRecarga] = useState(0);
    const [acceso, setAcceso] = useState(null);
    const [temaCompletado, setTemaCompletado] = useState(false);
    const { completarContenido, cargandoProgreso, estadoGuardado, errorGuardado } = useGuardarProgreso(numContenido, moduloId);

    useEffect(() => {
        window.scrollTo(0, 0);
        if (!user) return;

        const controller = new AbortController();
        setAcceso(null);
        api.get(`/api/alumno/modulo/${moduloId}/contenido/${numContenido}`, { signal: controller.signal })
            .then(({ data }) => {
                if (controller.signal.aborted) return;
                if (Number(data?.modulo_id) !== moduloId || Number(data?.numero) !== numContenido || typeof data.completado !== 'boolean' || typeof data.vista_previa !== 'boolean') throw new Error('La respuesta no corresponde a esta lección.');
                setAcceso({ permitido: true, vistaPrevia: data.vista_previa === true });
                setTemaCompletado(data.completado === true);
                if (!data.vista_previa) {
                    try { localStorage.setItem(`agora-ultimo-curso:${user.correo}`, JSON.stringify(moduloId)); } catch { /* La preferencia local no condiciona el acceso. */ }
                }
            })
            .catch(error => {
                if (!controller.signal.aborted) {
                    setAcceso({ permitido: false, reintentable: ![403,404].includes(error.response?.status), mensaje: error.response?.data?.error || "No se pudo abrir la lección." });
                }
            });
        return () => controller.abort();
    }, [api, user, moduloId, numContenido, recarga]);

    if (loading) return <div className="cargando-container">Cargando...</div>;
    if (!user) return null;
    if (!acceso) return <div className="cargando-container">Cargando lección...</div>;
    if (!acceso.permitido) return <section className="recuperacion-pantalla" role="alert"><h2>No pudimos abrir la lección</h2><p>{acceso.mensaje}</p>{acceso.reintentable && <button onClick={() => setRecarga(n => n + 1)}>Reintentar carga</button>} <Link to="/temario">Volver al temario</Link></section>;

    const manejarRetoCompletado = async () => {
        if (temaCompletado) return true;
        if (!acceso.vistaPrevia && (cargandoProgreso || !(await completarContenido()))) return false;
        setTemaCompletado(true);
        return true;
    };

    const irAlSiguiente = () => {
        navigate(esUltimaLeccion ? "/temario" : `/modulo/${moduloId}/contenido/${numContenido + 1}`);
    };

    return (
        <div className={`modulo-dinamico-wrapper ${moduloId === 5 ? "retos-modulo" : ""}`} style={{ paddingBottom: '40px' }}>

            {acceso.vistaPrevia && <p role="status" style={{ textAlign: "center" }}>Vista previa · El avance y los intentos de esta sesión no se guardan.</p>}
            {estadoGuardado === 'guardando' && <p role="status">Guardando avance…</p>}
            {estadoGuardado === 'guardado' && <p role="status">Avance guardado correctamente.</p>}
            {estadoGuardado === 'error' && <div role="alert"><p>{errorGuardado}</p><button disabled={cargandoProgreso} onClick={manejarRetoCompletado}>Reintentar guardado</button></div>}
            {moduloId === 5 && <ApoyoAprendizaje moduloId={moduloId} numContenido={numContenido} evaluacion={tema.evaluacion === true} />}
            <MarcoLeccion adaptar={moduloId >= 1 && moduloId <= 4 && !tema.evaluacion}>
                <ContenidoProtegido cargar={cargarContenido} propiedades={{ onComplete: manejarRetoCompletado, navigate, moduloId, numContenido, numeroModulo: modulo.numero, tituloModulo: modulo.titulo, vistaPrevia: acceso.vistaPrevia, completada: temaCompletado }}/>
            </MarcoLeccion>
            {!tema.evaluacion && <ComplementoLeccion key={moduloId + ":" + numContenido} modulo={moduloId} numero={numContenido} />}
            <TutorIA moduloId={moduloId} numero={numContenido} evaluacion={tema.evaluacion === true} />
            {esUltimaLeccion && temaCompletado && !acceso.vistaPrevia && (
                <div style={{ display: "grid", justifyContent: "center", marginTop: 24 }}>
                    <DescargarConstancia moduloId={moduloId} />
                </div>
            )}

            {(temaCompletado || acceso.vistaPrevia) && (
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: '30px' }}>
                    <button
                        onClick={irAlSiguiente}
                        style={{
                            padding: '14px 32px',
                            background: 'linear-gradient(135deg, #22c55e 0%, #15803d 100%)',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            fontSize: '16px',
                            fontWeight: 'bold',
                            cursor: 'pointer',
                            boxShadow: '0 4px 12px rgba(34, 197, 94, 0.3)',
                            transition: 'transform 0.2s ease'
                        }}
                        onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.03)'}
                        onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
                    >
                        {esUltimaLeccion ? "Volver al temario" : "Siguiente lección →"}
                    </button>
                </div>
            )}
        </div>
    );
}

function MarcoLeccion({ adaptar, children }) {
    return adaptar ? <div className="leccion-guiada leccion-guiada--adaptada">{children}</div> : children;
}
