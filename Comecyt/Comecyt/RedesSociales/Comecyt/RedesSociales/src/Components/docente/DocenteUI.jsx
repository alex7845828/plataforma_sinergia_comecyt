import { createElement } from "react";
import { RefreshCw, Search } from "lucide-react";
import { fechaDocente } from "./utilidades";

export function CabeceraDocente({ titulo, descripcion, icono }) {
  return <header className="docente-header"><span className="experiencia-icono">{createElement(icono, { size: 26, "aria-hidden": true })}</span><div><p className="experiencia-etiqueta">Tu espacio docente</p><h1>{titulo}</h1><p>{descripcion}</p></div></header>;
}
export function ActualizacionDocente({ fecha, recargar }) {
  return <div className="docente-actualizacion"><span>Última consulta: {fechaDocente(fecha, true)} · Ciudad de México</span><button type="button" className="docente-boton docente-boton--secundario" onClick={recargar}><RefreshCw size={15} aria-hidden="true" /> Actualizar</button></div>;
}
export function EstadoConsultaDocente({ cargando, error, recargar }) {
  if (cargando) return <p className="docente-estado" role="status">Consultando información actualizada…</p>;
  if (error) return <div className="docente-aviso docente-aviso--error" role="alert"><p>{error}</p><button type="button" className="docente-boton" onClick={recargar}>Reintentar</button></div>;
  return null;
}
export function BusquedaDocente({ valor, cambiar, etiqueta = "Buscar por nombre o correo" }) {
  return <label className="docente-busqueda"><Search size={18} aria-hidden="true" /><input type="search" aria-label={etiqueta} placeholder={etiqueta} value={valor} onChange={e => cambiar(e.target.value)} /></label>;
}
