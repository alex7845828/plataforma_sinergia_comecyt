import useEstadoAlerta from '../hooks/useEstadoAlerta';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/auth';

import TutorIA from '../Components/TutorIA.jsx';

const casos = [
  ['diagnostico', 'Diagnóstico práctico', 'Resuelve tres situaciones para encontrar tu próximo módulo.', [
    ['archivo', '¿Cómo envías un PDF junto con un correo?', ['Pegar el nombre', 'Adjuntar'], ['pegar', 'adjuntar']],
    ['enlace', 'Un mensaje urgente pide iniciar sesión. ¿Qué haces primero?', ['Abrir', 'Verificar por otro canal'], ['abrir', 'verificar']],
    ['permiso', 'Una compañera solo necesita ver un informe. ¿Qué acceso eliges?', ['Lector', 'Editor'], ['lector', 'editor']]
  ]],
  ['seguridad', 'Laboratorio de seguridad', 'Una supuesta notificación de soporte te pide abrir un enlace para evitar el cierre de tu cuenta.', [
    ['abrir', 'Abrir el enlace recibido', ['Sí', 'No'], ['si', 'no']],
    ['remitente', 'Comprobar el aviso', ['En el sitio oficial', 'Respondiendo al mensaje sospechoso'], ['canal-oficial', 'responder']],
    ['reporte', 'Acción en la bandeja simulada', ['Reenviar', 'Reportar como sospechoso'], ['reenviar', 'reportar']]
  ]],
  ['drive', 'Laboratorio de Drive', 'Comparte informe.pdf con equipo@example.test para que pueda leerlo sin editarlo.', [
    ['acceso', 'Acceso general', ['Restringido', 'Cualquiera con el enlace'], ['restringido', 'publico']],
    ['destinatario', 'Agregar persona'],
    ['permiso', 'Rol', ['Lector', 'Editor'], ['lector', 'editor']]
  ]]
];

export default function EjerciciosRecorrido() {
  const { api } = useAuth();
  const [resultados, actualizar] = useState({});
  const [mensajes, cargarMensajes] = useState([]);
  const [ocupado, bloquear] = useState(null);
  const [tutoria, elegirTutor] = useState(null);
  const [aviso, avisar] = useEstadoAlerta('', 'info');
  useEffect(() => {
    const control = new AbortController();
    api.get('/api/experiencia/ejercicios', { signal: control.signal }).then(({ data }) => {
      actualizar(Object.fromEntries(data.map(item => [item.ejercicio, { completado: Boolean(item.aprobado) }])));
    }).catch(() => { if (!control.signal.aborted) avisar('No se pudo cargar el historial de ejercicios.'); });
    api.get('/api/gestion/mi-retroalimentacion', { signal: control.signal }).then(({ data }) => {
      cargarMensajes(data);
    }).catch(() => { if (!control.signal.aborted) avisar('No se pudo cargar la retroalimentación.'); });
    return () => control.abort();
  }, [api, avisar]);

  async function comprobar(evento, tipo) {
    evento.preventDefault();
    const respuestas = Object.fromEntries(new FormData(evento.currentTarget));
    bloquear(tipo);
    avisar('');
    try {
      const { data } = await api.put('/api/experiencia/ejercicios/' + tipo, respuestas);
      actualizar(actual => ({
        ...actual,
        [tipo]: { ...data, completado: actual[tipo]?.completado || data.aprobado }
      }));
    } catch (error) {
      avisar(error.response?.data?.error || 'No se pudo guardar el intento.');
    } finally {
      bloquear(null);
    }
  }

  return <div className="agora-panel">
    <p role="status">{aviso}</p>
    {casos.map(([tipo, titulo, escena, campos]) => {
      const resultado = resultados[tipo];
      return <details key={tipo}>
        <summary>{titulo}{resultado?.completado ? ' · Completado' : ''}</summary>
        <p>{escena}</p>
        {tipo !== 'diagnostico' && <>
          <details><summary>Ver pista sin conexión al tutor</summary>
            <p>{tipo === 'drive' ? 'El permiso mínimo debe permitir la lectura únicamente a la persona indicada.' : 'Comprueba el mensaje usando un canal que conozcas y que no provenga del propio aviso.'}</p>
          </details>
          <button type="button" onClick={() => elegirTutor(tutoria === tipo ? null : tipo)}>
            {tutoria === tipo ? 'Ocultar tutor' : 'Consultar tutor del módulo'}
          </button>
        </>}
        <form onSubmit={evento => comprobar(evento, tipo)}>
          {campos.map(([nombre, etiqueta, etiquetas, valores]) => <label key={nombre}>{etiqueta}
            {valores ? <select required name={nombre} defaultValue="">
              <option value="" disabled>Selecciona una opción</option>
              {valores.map((valor, indice) => <option key={valor} value={valor}>{etiquetas[indice]}</option>)}
            </select> : <input type="email" name={nombre} required maxLength={150} />}
          </label>)}
          <button disabled={Boolean(ocupado)}>Comprobar</button>
        </form>
        <div role="status">
          {resultado?.aprobado && <p>Completaste el ejercicio correctamente.</p>}
          {Boolean(resultado?.errores?.length) && <p>Revisa {campos.filter(([nombre]) => resultado.errores.includes(nombre)).map(([, etiqueta]) => etiqueta).join(' · ')}</p>}
          {resultado?.recomendado && <Link to={'/modulo/' + resultado.recomendado}>Abrir módulo recomendado</Link>}
        </div>
      </details>;
    })}
    {tutoria && <TutorIA key={tutoria} moduloId={tutoria === 'drive' ? 8 : 7} numero={1} />}
    <h2>Retroalimentación docente</h2>
    {mensajes.length ? mensajes.map(mensaje => <article key={mensaje.retroalimentacion_id}><strong>{mensaje.docente}</strong><p>{mensaje.mensaje}</p></article>) : <p>Todavía no tienes retroalimentación.</p>}
  </div>;
}
