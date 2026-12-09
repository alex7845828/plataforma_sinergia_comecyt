import useEstadoAlerta from '../hooks/useEstadoAlerta';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import catalogo from '../curso/catalogo.json';

async function descargar({ modulo, numero, leccion }) {
  const { default: materiales } = await import('../curso/materialTutor.json');
  const material = materiales[modulo.id + ':' + numero];
  if (!material) throw Error('Lectura no disponible.');
  const texto = [
    leccion.nombre, modulo.titulo, '',
    'Objetivos', (material.objetivos ?? []).join('\n'), '',
    'Lectura', (material.bloques ?? []).flat(Infinity).join('\n\n'), '',
    'Práctica', typeof material.practica === 'string' ? material.practica : Object.values(material.practica ?? {}).flat(Infinity).join('\n')
  ].join('\n');
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = 'Agora-' + modulo.id + '-' + numero + '.txt';
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const normalizar = texto => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const lecciones = catalogo.flatMap(modulo => modulo.lecciones.flatMap((leccion, indice) =>
  leccion.evaluacion ? [] : [{ modulo, leccion, numero: indice + 1 }]
));

export default function BuscarLecciones() {
  const [aviso, avisar] = useEstadoAlerta('', 'info');
  const [consulta, cambiar] = useState('');
  const palabras = normalizar(consulta.trim()).split(/\s+/).filter(Boolean);
  const resultados = palabras.length ? lecciones.filter(({ modulo, leccion }) => {
    const texto = normalizar(modulo.titulo + ' ' + leccion.nombre);
    return palabras.every(palabra => texto.includes(palabra));
  }) : [];
  return <section className="experiencia-tarjeta agora-panel">
    <h1>Buscar lecciones</h1>
    <p role="status">{aviso}</p>
    <label>Nombre de la lección o del módulo<input type="search" value={consulta} onChange={e => cambiar(e.target.value)} /></label>
    {!!palabras.length && <p role="status">{resultados.length} resultados</p>}
    <ul>{resultados.map(({ modulo, leccion, numero }) => <li key={modulo.id + ':' + numero}>
      <Link to={'/modulo/' + modulo.id + '/contenido/' + numero}>{leccion.nombre}</Link> · {modulo.titulo}{' '}
      <button type="button" onClick={() => descargar({ modulo, leccion, numero })
        .then(() => avisar('Lectura preparada para descargar.'))
        .catch(() => avisar('No se pudo descargar la lectura.'))}>Descargar lectura</button>
    </li>)}</ul>
  </section>;
}
