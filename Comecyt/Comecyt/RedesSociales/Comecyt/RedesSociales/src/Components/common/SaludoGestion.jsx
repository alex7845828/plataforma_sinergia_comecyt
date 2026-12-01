import { useAuth } from '../../context/auth';

export default function SaludoGestion({ docente = false }) {
  const { user } = useAuth();
  return <header className="gestion-saludo">
    <p>{docente ? 'ACOMPAÑAR PARA CRECER' : 'TU ESPACIO PARA CONECTAR OPORTUNIDADES'}</p>
    <h1>Hola, {user?.nombre || (docente ? 'docente' : 'administrador')}<span>.</span></h1>
    <div>{docente ? 'Cada avance cuenta. Acompaña el próximo paso de tus alumnos.' : 'Personas, aprendizajes y nuevos logros. Tu comunidad, en un solo lugar.'}</div>
  </header>;
}
