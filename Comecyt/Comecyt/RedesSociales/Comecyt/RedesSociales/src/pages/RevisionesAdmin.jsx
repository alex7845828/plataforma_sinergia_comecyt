import useEstadoAlerta from '../hooks/useEstadoAlerta';
import { useEffect, useState } from 'react';
import catalogo from '../curso/catalogo.json';
import { useAuth } from '../context/auth';

const opciones = catalogo.flatMap(modulo => modulo.lecciones.flatMap((leccion, indice) =>
  leccion.evaluacion ? [] : [{ id: modulo.id + '/' + (indice + 1), titulo: modulo.titulo + ' · ' + leccion.nombre }]
));
const base = '/api/revisiones-leccion/';

export default function RevisionesAdmin() {
  const { api } = useAuth();
  const [leccion, elegir] = useState(opciones[0].id);
  const [texto, escribir] = useState('');
  const [revisiones, mostrar] = useState([]);
  const [ocupado, bloquear] = useState(false);
  const [recarga, actualizar] = useState(0);
  const [aviso, avisar] = useEstadoAlerta('', 'info');
  useEffect(() => {
    const control = new AbortController();
    api.get(base + leccion, { signal: control.signal }).then(({ data }) => mostrar(data))
      .catch(() => { if (!control.signal.aborted) avisar('No se pudo cargar el historial.'); });
    return () => control.abort();
  }, [api, leccion, recarga, avisar]);

  async function guardar(revision) {
    bloquear(true);
    avisar('');
    try {
      if (revision) await api.put(base + revision + '/publicar', { revision_vigente: publicada?.revision_id ?? null });
      else {
        await api.post(base + leccion, { texto });
        escribir('');
      }
      avisar(revision ? 'Complemento publicado.' : 'Borrador guardado.');
      const { data } = await api.get(base + leccion);
      mostrar(data);
    } catch (error) {
      avisar(error.response?.data?.error || 'No fue posible completar la operación. Consulta el historial antes de reintentar.');
    } finally {
      bloquear(false);
    }
  }

  const publicada = revisiones.filter(r => r.publicada_en).sort((a, b) =>
    Date.parse(b.publicada_en) - Date.parse(a.publicada_en) || b.revision_id - a.revision_id
  )[0];

  return <section className="experiencia-tarjeta agora-panel">
    <h1>Publicar contenidos</h1>
    <label>Lección<select value={leccion} disabled={ocupado || Boolean(texto)} onChange={e => {
      mostrar([]);
      avisar('');
      elegir(e.target.value);
    }}>
      {opciones.map(opcion => <option key={opcion.id} value={opcion.id}>{opcion.titulo}</option>)}
    </select></label>
    <form onSubmit={e => { e.preventDefault(); void guardar(); }}>
      <label>Complemento de la lección<textarea value={texto} onChange={e => escribir(e.target.value)} required maxLength={12000} /></label>
      <button disabled={ocupado || !texto.trim()}>Guardar borrador</button>
      <button type="button" disabled={ocupado || !texto} onClick={() => escribir('')}>Limpiar editor</button>
    </form>
    <p role="status">{aviso}</p>
    <h2>Historial de revisiones</h2>
    <button disabled={ocupado} onClick={() => actualizar(n => n + 1)}>Actualizar historial</button>
    {revisiones.map(revision => <details key={revision.revision_id}>
      <summary>Revisión {revision.revision_id} · {revision.revision_id === publicada?.revision_id ? 'Vigente' : revision.publicada_en ? 'Publicada anteriormente' : 'Borrador'}</summary>
      <p style={{ whiteSpace: 'pre-wrap' }}>{revision.texto}</p>
      {!revision.publicada_en && <button disabled={ocupado} onClick={() => guardar(revision.revision_id)}>Publicar revisión</button>}
    </details>)}
  </section>;
}
