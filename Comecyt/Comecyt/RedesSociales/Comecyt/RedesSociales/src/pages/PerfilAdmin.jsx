import { useEffect, useState } from "react";
import axios from "axios";
import { useAuth } from "../context/auth";
import "../Css/PerfilAdmin.css";

export default function PerfilAdmin() {
  const { token, API_URL, actualizarUsuario } = useAuth();
  const [admin, setAdmin] = useState(null);
  const [borrador, setBorrador] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [errorCarga, setErrorCarga] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    axios.post(`${API_URL}/api/admin/datos`, {}, {
      signal: controller.signal,
      headers: { Authorization: `Bearer ${token}` }
    }).then(({ data }) => setAdmin(data))
      .catch(() => { if (!controller.signal.aborted) setErrorCarga(true); });
    return () => controller.abort();
  }, [token, API_URL]);

  async function guardar(evento) {
    evento.preventDefault();
    setOcupado(true);
    setMensaje(null);
    try {
      const { data } = await axios.put(`${API_URL}/api/admin/actualizar`, {
        nombre: borrador.nombre.trim(), apellido: borrador.apellido.trim()
      }, { headers: { Authorization: `Bearer ${token}` } });
      setAdmin(data.user);
      actualizarUsuario({ nombre: data.user.nombre, apellido: data.user.apellido });
      setBorrador(null);
      setMensaje({ texto: "Datos actualizados correctamente." });
    } catch {
      setMensaje({ error: true, texto: "No pudimos actualizar tus datos. Intenta de nuevo." });
    } finally {
      setOcupado(false);
    }
  }

  if (!admin) return <p role={errorCarga ? "alert" : "status"}>{errorCarga ? "No se pudieron cargar los datos del administrador. Vuelve a iniciar sesión." : "Cargando perfil…"}</p>;

  return (
    <div className="perfil-admin-root">
      <section className="perfil-card" aria-labelledby="perfil-admin-titulo">
        <h2 id="perfil-admin-titulo">Perfil del administrador</h2>
        {mensaje && <p role={mensaje.error ? "alert" : "status"}>{mensaje.texto}</p>}
        <p>Cuenta administrativa única. El usuario y la contraseña de acceso son fijos.</p>
        {borrador ? <form className="perfil-form" onSubmit={guardar}>
          <label>Nombre<input value={borrador.nombre} onChange={e => setBorrador({ ...borrador, nombre: e.target.value })} required maxLength={100} /></label>
          <label>Apellido<input value={borrador.apellido} onChange={e => setBorrador({ ...borrador, apellido: e.target.value })} maxLength={100} /></label>
          <p><strong>Usuario:</strong> {admin.correo}</p>
          <button className="btn-guardar" disabled={ocupado}>{ocupado ? "Guardando…" : "Guardar cambios"}</button>
          <button type="button" className="btn-cancelar" disabled={ocupado} onClick={() => setBorrador(null)}>Cancelar</button>
        </form> : <div className="perfil-info">
          <p><strong>Nombre:</strong> {admin.nombre}</p>
          <p><strong>Apellido:</strong> {admin.apellido}</p>
          <p><strong>Usuario:</strong> {admin.correo}</p>
          <button type="button" className="btn-editar" onClick={() => { setMensaje(null); setBorrador({ nombre: admin.nombre || "", apellido: admin.apellido || "" }); }}>Editar datos</button>
        </div>}
      </section>
    </div>
  );
}
