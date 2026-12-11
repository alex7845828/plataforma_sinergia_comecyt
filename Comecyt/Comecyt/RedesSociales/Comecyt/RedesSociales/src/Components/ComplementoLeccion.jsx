import { useEffect, useState } from 'react';
import { useAuth } from '../context/auth';

export default function ComplementoLeccion({ modulo, numero }) {
  const { api } = useAuth();
  const [error, informar] = useState(false);
  const [recarga, actualizar] = useState(0);
  const [revision, mostrar] = useState(null);
  useEffect(() => {
    const control = new AbortController();
    informar(false);
    mostrar(null);
    api.get('/api/revisiones-leccion/publicada/' + modulo + '/' + numero, { signal: control.signal })
      .then(({ data }) => {
        if (control.signal.aborted) return;
        if (data !== null && (typeof data?.texto !== 'string' || !data.texto.trim() || !data.revision_id)) throw new Error('Complemento no válido');
        mostrar(data);
      }).catch(() => { if (!control.signal.aborted) informar(true); });
    return () => control.abort();
  }, [api, modulo, numero, recarga]);
  if (error) return <p role="status">No se pudo consultar la actualización de esta lección. <button onClick={() => actualizar(n => n + 1)}>Reintentar</button></p>;
  return revision && <section className="experiencia-tarjeta agora-panel">
    <h2>Complemento de la lección</h2>
    <p style={{ whiteSpace: 'pre-wrap' }}>{revision.texto}</p>
  </section>;
}
