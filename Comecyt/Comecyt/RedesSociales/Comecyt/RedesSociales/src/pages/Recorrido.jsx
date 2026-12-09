import useEstadoAlerta from '../hooks/useEstadoAlerta';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/auth';
import '../Css/PerfilExperiencia.css';

const entregas = {
  anuncio: 'Redacta un anuncio para un negocio ficticio',
  respuesta: 'Responde a una consulta por correo',
  organizacion: 'Explica cómo organizarías y compartirías tus documentos'
};
const consejos = {
  destinatario: 'Revisa la dirección del taller.',
  asunto: 'Incluye la palabra inscripción o registro en el asunto.',
  mensaje: 'Escribe una consulta concreta sobre horario, fecha, cupo o requisitos.',
  adjunto: 'Selecciona solicitud.pdf.'
};

import EjerciciosRecorrido from './EjerciciosRecorrido.jsx';

export default function Recorrido() {
  const { api } = useAuth();
  const [estado, setEstado] = useState(null);
  const [aviso, setAviso] = useEstadoAlerta('', 'info');
  const [ocupado, setOcupado] = useState(false);
  const [recomendado, setRecomendado] = useState(null);
  const [resultado, setResultado] = useState(null);
  const ruta = '/api/experiencia/recorrido';

  useEffect(() => {
    const control = new AbortController();
    api.get(ruta, { signal: control.signal })
      .then(({ data }) => setEstado(data))
      .catch(() => { if (!control.signal.aborted) setAviso('No se pudo cargar tu recorrido. Recarga para reintentar.'); });
    return () => control.abort();
  }, [api, setAviso]);

  async function enviar(evento, modulo) {
    evento.preventDefault();
    const valores = Object.fromEntries(new FormData(evento.currentTarget));
    setOcupado(true);
    setAviso('');
    try {
      const { data } = await api.put(ruta + '/' + modulo, valores);
      if (modulo === 'diagnostico') setRecomendado(data.recomendado);
      if (modulo === 'correo') {
        setResultado(data);
        if (data.aprobado) setEstado(actual => ({ ...actual, correo_aprobado: true }));
      }
      if (modulo === 'proyecto') setAviso('Proyecto guardado en tu cuenta.');
    } catch (error) {
      setAviso(error.response?.data?.error || 'No se pudo guardar. Puedes volver a intentarlo.');
    } finally {
      setOcupado(false);
    }
  }

  return <section className="plan-personal experiencia-tarjeta agora-panel">
    <h1>Mis habilidades</h1>
    <p role="status">{aviso || (!estado ? 'Cargando…' : '')}</p>
    {estado && <>
      <EjerciciosRecorrido />
      <h2>Diagnóstico de entrada</h2>
      <form onSubmit={evento => enviar(evento, 'diagnostico')}>
        <label>¿Cuál es tu objetivo?
          <select name="objetivo" defaultValue={estado.objetivo || 'comunicar'}>
            <option value="comunicar">Comunicarme</option>
            <option value="emprender">Emprender</option>
            <option value="trabajar">Trabajar con herramientas digitales</option>
            <option value="seguridad">Protegerme en internet</option>
          </select>
        </label>
        <label>¿Qué quieres practicar primero?
          <select name="prioridad"><option value="correo">Preparar un correo</option><option value="seguridad">Reconocer mensajes sospechosos</option></select>
        </label>
        <button disabled={ocupado}>Obtener recomendación</button>
      </form>
      {recomendado && <Link to={'/modulo/' + recomendado}>Abrir módulo recomendado</Link>}
      <h2>Laboratorio de correo</h2>
      <p>Escribe al taller en taller@example.test para consultar su horario o requisitos de inscripción. Adjunta solicitud.pdf. El envío es simulado.</p>
      <form onSubmit={evento => enviar(evento, 'correo')}>
        <label>Para<input name="destinatario" type="email" required maxLength={150} /></label>
        <label>Asunto<input name="asunto" required maxLength={100} /></label>
        <label>Mensaje<textarea name="mensaje" required maxLength={500} /></label>
        <label>Adjunto<select name="adjunto"><option value="">Sin adjunto</option><option>solicitud.pdf</option><option>foto.jpg</option></select></label>
        <button disabled={ocupado}>Comprobar correo</button>
      </form>
      {resultado && <div role="status">{resultado.aprobado ? 'Cumpliste los cuatro criterios.' : <ul>{Object.entries(resultado.criterios).filter(([, correcto]) => !correcto).map(([campo]) => <li key={campo}>{consejos[campo]}</li>)}</ul>}</div>}
      <h2>Pasaporte de habilidades</h2>
      <p>{estado.correo_aprobado ? 'Demostrada · Preparar un correo con un archivo adjunto.' : 'Completa el laboratorio para registrar tu primera habilidad.'}</p>
      <h2>Proyecto integrador</h2>
      {estado.correo_aprobado ? <form onSubmit={evento => enviar(evento, 'proyecto')}>
        {Object.entries(entregas).map(([campo, etiqueta]) => <label key={campo}>{etiqueta}
          <textarea name={campo} required minLength={20} maxLength={500} defaultValue={estado.proyecto ? JSON.parse(estado.proyecto)[campo] : ''} />
        </label>)}
        <button disabled={ocupado}>Guardar proyecto</button>
      </form> : <p>Completa el laboratorio de correo para empezar.</p>}
    </>}
  </section>;
}
