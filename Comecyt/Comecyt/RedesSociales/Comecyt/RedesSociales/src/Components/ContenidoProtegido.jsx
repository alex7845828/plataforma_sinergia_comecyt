import { Component, lazy, Suspense, useMemo } from 'react';
import { Link } from 'react-router-dom';

export function CargaContenido({ cargar, propiedades }) {
  const Contenido = useMemo(() => lazy(cargar), [cargar]);
  return <Suspense fallback={<p role="status">Cargando lección…</p>}><Contenido {...propiedades}/></Suspense>;
}

// Un archivo que no descargó no debe dejar fuera de uso el menú y las demás lecciones.
export default class ContenidoProtegido extends Component {
  state = { error: false, intento: 0 };
  static getDerivedStateFromError() { return { error: true }; }
  render() {
    if (this.state.error) return <section className="recuperacion-pantalla" role="alert">
      <h2>No pudimos mostrar esta lección</h2>
      <p>Revisa tu conexión y vuelve a intentarlo. Tu avance confirmado permanece guardado.</p>
      <button onClick={() => this.setState(s => ({ error: false, intento: s.intento + 1 }))}>Reintentar lección</button>
      <button onClick={() => window.location.reload()}>Recargar página</button>
      <Link to="/temario">Volver al temario</Link>
    </section>;
    return <CargaContenido key={this.state.intento} cargar={this.props.cargar} propiedades={this.props.propiedades}/>;
  }
}
