import useEstadoAlerta from '../hooks/useEstadoAlerta';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/auth';

const base = '/api/gestion';

export default function GruposAdmin() {
  const { api } = useAuth();
  const [datos, mostrar] = useState(null);
  const [aviso, avisar] = useEstadoAlerta('', 'info');
  const [codigo, mostrarCodigo] = useState('');
  const [ocupado, bloquear] = useState(false);

  const consultar = useCallback(async (signal) => {
    const [grupos, catalogos, recuperaciones] = await Promise.all(
      ['grupos', 'catalogos', 'recuperaciones'].map(ruta => api.get(base + '/' + ruta, { signal }))
    );
    mostrar({ grupos: grupos.data, ...catalogos.data, recuperaciones: recuperaciones.data });
  }, [api]);

  useEffect(() => {
    const control = new AbortController();
    consultar(control.signal).catch(() => { if (!control.signal.aborted) avisar('No se pudo cargar la gestión académica.'); });
    return () => control.abort();
  }, [consultar, avisar]);

  async function guardar(evento, metodo, ruta, convertir) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    bloquear(true);
    avisar('');
    mostrarCodigo('');
    try {
      const { data } = await api[metodo](base + ruta, convertir(new FormData(formulario)));
      if (data.codigo) mostrarCodigo(data.codigo);
      avisar(data.mensaje || 'Cambios guardados.');
      try {
        await consultar();
      } catch {
        avisar('Cambios guardados. Recarga la página para actualizar la lista.');
      }
    } catch (error) {
      avisar(error.response?.data?.error || 'No se guardaron los cambios.');
    } finally {
      bloquear(false);
    }
  }

  return <section className="experiencia-tarjeta agora-panel">
    <h1>Grupos y recuperación de acceso</h1>
    <p role="status">{aviso}</p>
    {datos && <>
      <h2>Crear grupo</h2>
      <form onSubmit={e => guardar(e, 'post', '/grupos', valores => Object.fromEntries(valores))}>
        <label>Nombre<input name="nombre" required maxLength={100} /></label>
        <label>Docente<select name="docente_id" required defaultValue=""><option value="">Selecciona un docente</option>
          {datos.docentes.map(d => <option key={d.docente_id} value={d.docente_id}>{d.nombre} {d.apellido}</option>)}
        </select></label>
        <button disabled={ocupado}>Crear grupo</button>
      </form>
      {datos.grupos.map(g => <details key={g.grupo_id}>
        <summary>{g.nombre} · {g.docente}</summary>
        <form key={g.alumnos.map(a => a.alumno_id).join(',')} onSubmit={e => guardar(e, 'put', '/grupos/' + g.grupo_id + '/alumnos', valores => ({ alumnos: valores.getAll('alumno').map(Number) }))}>
          {datos.alumnos.map(a => <label key={a.alumno_id} style={{ display: 'flex', alignItems: 'center' }}>
            <input type="checkbox" name="alumno" value={a.alumno_id} defaultChecked={g.alumnos.some(actual => actual.alumno_id === a.alumno_id)} />
            {a.nombre} {a.apellido} · {a.correo}
          </label>)}
          <button disabled={ocupado}>Guardar integrantes</button>
        </form>
      </details>)}
      <h2>Solicitudes de recuperación</h2>
      {codigo && <p>Código temporal de un solo uso. <code>{codigo}</code> <button onClick={() => mostrarCodigo('')}>Ocultar</button></p>}
      {!datos.recuperaciones.length && <p>No hay solicitudes pendientes.</p>}
      {datos.recuperaciones.map(r => <details key={r.solicitud_id}>
        <summary>{r.correo} · {r.rol} · {r.estado}</summary>
        <form onSubmit={e => guardar(e, 'post', '/recuperaciones/' + r.solicitud_id + '/emitir', valores => Object.fromEntries(valores))}>
          <label>¿Cómo verificaste la identidad? No incluyas documentos ni datos sensibles.
            <textarea name="verificacion" required minLength={10} maxLength={500} />
          </label>
          <button disabled={ocupado}>Emitir código temporal</button>
        </form>
      </details>)}
    </>}
  </section>;
}
