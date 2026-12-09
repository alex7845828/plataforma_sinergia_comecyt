import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { videosRepaso } from '../curso/apoyosAprendizaje';

function crearCartas(conceptos) {
  return conceptos.flatMap((concepto, pareja) => [
    { id: pareja + '-palabra', pareja, texto: concepto.palabra, tipo: 'Concepto' },
    { id: pareja + '-definicion', pareja, texto: concepto.definicion, tipo: 'Significado' }
  ]).sort(() => Math.random() - 0.5);
}

export function Memorama({ material, alCompletar }) {
  const [cartas, setCartas] = useState(() => crearCartas(material.conceptos));
  const [abiertas, setAbiertas] = useState([]);
  const [aciertos, setAciertos] = useState([]);
  const [intentos, setIntentos] = useState(0);
  const [mensaje, setMensaje] = useState('Encuentra cada concepto y su significado.');
  const resultadoRegistrado = useRef(false);

  useEffect(() => {
    if (aciertos.length !== material.conceptos.length || resultadoRegistrado.current) return;
    resultadoRegistrado.current = true;
    alCompletar?.();
  }, [aciertos.length, material.conceptos.length, alCompletar]);

  useEffect(() => {
    if (abiertas.length !== 2) return;
    const [primera, segunda] = abiertas.map(id => cartas.find(carta => carta.id === id));
    const pareja = primera.pareja === segunda.pareja;
    const espera = window.setTimeout(() => {
      if (pareja) {
        setAciertos(actual => [...actual, primera.pareja]);
        setMensaje('¡Encontraste una pareja! ' + material.conceptos[primera.pareja].definicion);
      } else {
        setMensaje('No coinciden todavía. Prueba otra combinación.');
      }
      setAbiertas([]);
    }, pareja ? 450 : 1200);
    return () => window.clearTimeout(espera);
  }, [abiertas, cartas, material]);

  function elegir(carta) {
    if (abiertas.length === 2 || abiertas.includes(carta.id) || aciertos.includes(carta.pareja)) return;
    setAbiertas(actual => [...actual, carta.id]);
    if (abiertas.length === 1) setIntentos(actual => actual + 1);
  }

  function reiniciar() {
    resultadoRegistrado.current = false;
    setAbiertas([]);
    setAciertos([]);
    setIntentos(0);
    setCartas(crearCartas(material.conceptos));
    setMensaje('Tablero nuevo. Encuentra cada pareja.');
  }

  const terminado = aciertos.length === material.conceptos.length;
  return <div className="memorama">
    <div className="memorama__barra"><p>Encuentra el concepto y su significado. Tómate tu tiempo.</p>
      <span>{aciertos.length} / {material.conceptos.length} parejas · {intentos} intentos</span>
    </div>
    <div className="memorama__tablero" aria-label="Tablero de memorama">
      {cartas.map((carta, indice) => {
        const visible = abiertas.includes(carta.id) || aciertos.includes(carta.pareja);
        return <button type="button" key={carta.id}
          className={visible ? 'memorama__carta memorama__carta--visible' : 'memorama__carta'}
          aria-label={visible ? carta.tipo + ': ' + carta.texto : 'Descubrir carta ' + (indice + 1)}
          aria-pressed={visible} disabled={aciertos.includes(carta.pareja)}
          onClick={() => elegir(carta)}>
          {visible ? <><small>{carta.tipo}</small><span>{carta.texto}</span></> : <><span aria-hidden="true">✦</span><small>Carta {indice + 1}</small></>}
        </button>;
      })}
    </div>
    <p className="repaso-feedback" role="status">{terminado ? '¡Completaste el memorama! Puedes jugar otra vez.' : mensaje}</p>
    <button type="button" className="repaso-boton repaso-boton--suave" onClick={reiniciar}><RotateCcw size={16} /> Jugar de nuevo</button>
  </div>;
}

export function VideoRepaso({ moduloId }) {
  const video = moduloId === 5 ? null : videosRepaso[moduloId];
  if (!video?.id) return <div className="repaso-video"><h3>Explora los videos de este módulo</h3>
    <p>Encuentra los recursos audiovisuales disponibles dentro de las lecciones.</p>
    <a href={'/modulo/' + moduloId + '/contenido/1'}>Ir a la primera lección</a>
  </div>;
  return <div className="repaso-video">
    <h3>{video.titulo}</h3>
    {video.autor && <p>Recurso de {video.autor}</p>}
    <p>{video.antes}</p>
    <div className="repaso-video__marco"><iframe src={'https://www.youtube-nocookie.com/embed/' + video.id}
      title={video.titulo} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div>
    <p>{video.durante}</p>
    <a href={'https://www.youtube.com/watch?v=' + video.id} target="_blank" rel="noreferrer">Abrir video en YouTube ↗</a>
    <p className="repaso-video__nota">El video requiere conexión a internet y depende de su disponibilidad en YouTube.</p>
  </div>;
}
