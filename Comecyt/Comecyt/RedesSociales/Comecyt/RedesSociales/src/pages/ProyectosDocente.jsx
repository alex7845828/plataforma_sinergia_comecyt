import useEstadoAlerta from '../hooks/useEstadoAlerta';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/auth';

export default function ProyectosDocente() {
  const { api } = useAuth();
  const [proyectos, actualizar] = useState(null);
  const [aviso, avisar] = useEstadoAlerta('', 'info');
  const [ocupado, bloquear] = useState(false);
  useEffect(() => {
    const control = new AbortController();
    api.get('/api/gestion/proyectos', { signal: control.signal })
      .then(({ data }) => actualizar(data))
      .catch(() => { if (!control.signal.aborted) avisar('No se pudieron consultar los proyectos.'); });
    return () => control.abort();
  }, [api, avisar]);

  async function revisar(evento, alumnoId) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const mensaje = new FormData(formulario).get('mensaje');
    bloquear(true);
    try {
      await api.post('/api/gestion/alumnos/' + alumnoId + '/retroalimentacion', { mensaje: 'Proyecto integrador · ' + mensaje.trim() });
      formulario.reset();
      avisar('Retroalimentación guardada.');
    } catch {
      avisar('No se pudo guardar. Reintenta sin perder tu texto.');
    } finally {
      bloquear(false);
    }
  }

  return <section className="experiencia-tarjeta agora-panel">
    <h1>Proyectos integradores</h1>
    <p role="status">{aviso || (!proyectos ? 'Consultando proyectos…' : '')}</p>
    {proyectos?.length === 0 && <p>Tu grupo todavía no ha enviado proyectos.</p>}
    {proyectos?.map(({ alumno_id, correo, proyecto }) => {
      const entrega = JSON.parse(proyecto);
      return <article key={alumno_id}>
        <h2>{correo}</h2>
        <dl><dt>Anuncio</dt><dd>{entrega.anuncio}</dd><dt>Respuesta</dt><dd>{entrega.respuesta}</dd><dt>Organización</dt><dd>{entrega.organizacion}</dd></dl>
        <form onSubmit={evento => revisar(evento, alumno_id)}>
          <label>Retroalimentación<textarea name="mensaje" required minLength={10} maxLength={1900} /></label>
          <button disabled={ocupado}>Guardar retroalimentación</button>
        </form>
      </article>;
    })}
  </section>;
}
