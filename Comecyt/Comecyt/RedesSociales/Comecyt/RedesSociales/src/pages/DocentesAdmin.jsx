import useEstadoAlerta from '../hooks/useEstadoAlerta';
import useAviso from '../hooks/useAviso';
// src/pages/DocentesAdmin.jsx
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/auth";
import { useLocation, useNavigate } from "react-router-dom";
import "../Css/DocentesAdmin.css";

export default function DocentesAdmin() {
  const { api } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [docentes, setDocentes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useEstadoAlerta('', 'error');

  const [editing, setEditing] = useState(null); // id del docente en edición
  const [form, setForm] = useState({
    nombre: "",
    apellido: "",
    correo: "",
  });

  const [confirmDelete, setConfirmDelete] = useState(null); // docente a borrar

  // 🔹 estado para CREAR docente
  const [showCreate, setShowCreate] = useState(false);
  const [creando, setCreando] = useState(false);
  const [errorCrear, setErrorCrear] = useState("");
  const [createForm, setCreateForm] = useState({
    nombre: "",
    apellido: "",
    correo: "",
    password: "",
    confirm: "",
  });
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  // 🔔 Toast notificaciones
  const [toast, setToast] = useAviso();

  const showToast = useCallback((message, type = "info") => {
    setToast({ visible: true, message, type });
    setTimeout(() => {
      setToast((t) => ({ ...t, visible: false }));
    }, 2500);
  }, [setToast]);

  const cargarDocentes = useCallback(async () => {
    try {
      const { data } = await api.get(
        "/api/admin/docentes"
      );
      setDocentes(data || []);
      setError("");

      if (!data || data.length === 0) {
        showToast("No hay docentes registrados todavía.", "info");
      } else {
        showToast("Lista de docentes cargada correctamente ✅", "success");
      }
    } catch (err) {
      console.error(err);
      setError("No se pudieron cargar los docentes.");
      showToast(
        "Error al cargar los docentes. Intenta nuevamente más tarde.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [api, showToast, setError]);

  useEffect(() => {
    cargarDocentes();
  }, [cargarDocentes]);

  const abrirEdicion = (d) => {
    setEditing(d.docente_id);
    setForm({
      nombre: d.nombre,
      apellido: d.apellido,
      correo: d.correo,
    });
  };

  useEffect(() => {
    const docente = docentes.find(d => d.docente_id === location.state?.editarDocente);
    if (docente) {
      setEditing(docente.docente_id);
      setForm({ nombre: docente.nombre, apellido: docente.apellido, correo: docente.correo });
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [docentes, location.state, location.pathname, navigate]);

  const cerrarEdicion = () => {
    setEditing(null);
    setForm({ nombre: "", apellido: "", correo: "" });
  };

  const guardarCambios = async (e) => {
    e.preventDefault();
    try {
      await api.put(
        `/api/admin/docentes/${editing}`,
        form
      );

      await cargarDocentes();
      cerrarEdicion();
      showToast("Datos del docente actualizados correctamente ✅", "success");
    } catch (err) {
      console.error(err);
      showToast("Error al actualizar el docente.", "error");
    }
  };

  const abrirConfirmacion = (d) => {
    setConfirmDelete(d);
  };

  const cerrarConfirmacion = () => {
    setConfirmDelete(null);
  };

  const eliminarDocente = async () => {
    if (!confirmDelete) return;
    try {
      await api.delete(
        `/api/admin/docentes/${confirmDelete.docente_id}`
      );

      setDocentes((prev) =>
        prev.filter((d) => d.docente_id !== confirmDelete.docente_id)
      );
      showToast("Docente eliminado correctamente.", "success");
      cerrarConfirmacion();
    } catch (err) {
      console.error(err);
      showToast(err.response?.data?.error || "Error al eliminar el docente.", "error");
    }
  };

  // ===== CREAR DOCENTE =====
  const abrirCrear = () => {
    setShowCreate(true);
    setErrorCrear("");
    setCreateForm({
      nombre: "",
      apellido: "",
      correo: "",
      password: "",
      confirm: "",
    });
    setShowPass(false);
    setShowConfirmPass(false);
  };

  const cerrarCrear = () => {
    if (creando) return;
    setShowCreate(false);
    setCreateForm({ nombre: "", apellido: "", correo: "", password: "", confirm: "" });
  };

  const crearDocente = async (e) => {
    e.preventDefault();

    if (creando) return;
    if (createForm.password !== createForm.confirm) {
      setErrorCrear("Las contraseñas no coinciden.");
      return;
    }

    setCreando(true);
    setErrorCrear("");
    try {
      await api.post("/api/admin/docentes", {
        nombre: createForm.nombre,
        apellido: createForm.apellido,
        correo: createForm.correo,
        contraseña: createForm.password,
      });

      setShowCreate(false);
      setCreateForm({ nombre: "", apellido: "", correo: "", password: "", confirm: "" });
      await cargarDocentes();
      showToast("Docente creado correctamente ✅", "success");
    } catch (err) {
      console.error(err);
      setErrorCrear(err.response?.data?.message || err.response?.data?.error || "No se pudo crear el docente. Verifica si ya aparece en la lista antes de reintentar.");
    } finally {
      setCreando(false);
    }
  };

  return (
    <div className="admin-page">
      {/* 🔔 TOAST GLOBAL */}
      {toast.visible && (
        <div className={`toast toast-${toast.type}`}>{toast.message}</div>
      )}

      <header className="admin-header">
        <div>
          <h1>Docentes registrados</h1>
          <p className="admin-sub">
            Consulta, crea, edita o elimina los docentes registrados y revisa
            cuántos reportes han generado.
          </p>
        </div>
        <button className="btn-primary btn-create" onClick={abrirCrear}>
          + Crear docente
        </button>
      </header>

      {loading ? (
        <p>Cargando docentes...</p>
      ) : error ? (
        <p className="error-msg">{error}</p>
      ) : (
        <div className="tabla-wrapper">
          <div className="tabla-scroll">
            <table className="tabla-docentes">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th>Reportes generados</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {docentes.map((d) => {
                  const total = Number(d.total_reportes || 0);
                  const many = total > 0;
                  return (
                    <tr key={d.docente_id}>
                      <td>{d.docente_id}</td>
                      <td>
                        {d.nombre} {d.apellido}
                      </td>
                      <td>{d.correo}</td>
                      <td>
                        <span
                          className={
                            many
                              ? "report-pill report-pill-positive"
                              : "report-pill report-pill-zero"
                          }
                        >
                          {total} {total === 1 ? "reporte" : "reportes"}
                        </span>
                      </td>
                      <td className="acciones-cell">
                        <button
                          className="btn-link"
                          type="button"
                          onClick={() => abrirEdicion(d)}
                        >
                          Editar
                        </button>
                        <button
                          className="btn-danger"
                          type="button"
                          onClick={() => abrirConfirmacion(d)}
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {docentes.length === 0 && (
                  <tr>
                    <td colSpan={5} className="empty-msg">
                      No hay docentes registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal CREAR docente */}
      {showCreate && (
        <div className="edit-overlay">
          <div className="edit-modal" role="dialog" aria-modal="true" aria-labelledby="titulo-crear-docente">
            <h2 id="titulo-crear-docente">Crear nuevo docente</h2>
            <p>Comparte la contraseña inicial con el docente por un medio privado.</p>
            {errorCrear && <p role="alert" className="error-msg">{errorCrear}</p>}
            <form onSubmit={crearDocente} className="edit-form">
              <div className="form-row">
                <label htmlFor="nuevo-docente-nombre">Nombre</label>
                <input id="nuevo-docente-nombre" maxLength={100}
                  type="text"
                  value={createForm.nombre}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, nombre: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="form-row">
                <label htmlFor="nuevo-docente-apellido">Apellido</label>
                <input id="nuevo-docente-apellido" maxLength={100}
                  type="text"
                  value={createForm.apellido}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, apellido: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="form-row">
                <label htmlFor="nuevo-docente-correo">Correo</label>
                <input id="nuevo-docente-correo" maxLength={150}
                  type="email"
                  value={createForm.correo}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, correo: e.target.value }))
                  }
                  required
                />
              </div>

              {/* Contraseña */}
              <div className="form-row pass-row">
                <label htmlFor="nuevo-docente-clave">Contraseña inicial (mínimo 6 caracteres)</label>
                <div className="pass-wrapper">
                  <input
                    id="nuevo-docente-clave" minLength={6} autoComplete="new-password"
                    className="pass-input"
                    type={showPass ? "text" : "password"}
                    value={createForm.password}
                    onChange={(e) =>
                      setCreateForm((f) => ({ ...f, password: e.target.value }))
                    }
                    required
                  />
                  <button
                    type="button"
                    className="pass-toggle"
                    aria-label={showPass ? "Ocultar contraseña" : "Mostrar contraseña"}
                    onClick={() => setShowPass((v) => !v)}
                  >
                    {showPass ? "🙈" : "👁"}
                  </button>
                </div>
              </div>

              {/* Confirmar contraseña */}
              <div className="form-row pass-row">
                <label htmlFor="nuevo-docente-confirmacion">Confirmar contraseña</label>
                <div className="pass-wrapper">
                  <input
                    id="nuevo-docente-confirmacion" minLength={6} autoComplete="new-password"
                    className="pass-input"
                    type={showConfirmPass ? "text" : "password"}
                    value={createForm.confirm}
                    onChange={(e) =>
                      setCreateForm((f) => ({ ...f, confirm: e.target.value }))
                    }
                    required
                  />
                  <button
                    type="button"
                    className="pass-toggle"
                    aria-label={showConfirmPass ? "Ocultar confirmación" : "Mostrar confirmación"}
                    onClick={() => setShowConfirmPass((v) => !v)}
                  >
                    {showConfirmPass ? "🙈" : "👁"}
                  </button>
                </div>
              </div>

              <div className="edit-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={cerrarCrear} disabled={creando}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={creando}>
                  {creando ? "Creando…" : "Crear docente"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de edición */}
      {editing && (
        <div className="edit-overlay">
          <div className="edit-modal">
            <h2>Editar docente #{editing}</h2>
            <form onSubmit={guardarCambios} className="edit-form">
              <div className="form-row">
                <label>Nombre</label>
                <input
                  type="text"
                  value={form.nombre}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, nombre: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="form-row">
                <label>Apellido</label>
                <input
                  type="text"
                  value={form.apellido}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, apellido: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="form-row">
                <label>Correo</label>
                <input
                  type="email"
                  value={form.correo}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, correo: e.target.value }))
                  }
                  required
                />
              </div>

              <div className="edit-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={cerrarEdicion}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">
                  Guardar cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de confirmación de borrado */}
      {confirmDelete && (
        <div className="confirm-overlay">
          <div className="confirm-modal">
            <h2>Eliminar docente</h2>
            <p>
              ¿Estás seguro de que quieres eliminar a{" "}
              <strong>
                {confirmDelete.nombre} {confirmDelete.apellido}
              </strong>
              ?
              <br />
              Esta acción puede afectar los registros relacionados.
            </p>
            <div className="confirm-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={cerrarConfirmacion}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={eliminarDocente}
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
