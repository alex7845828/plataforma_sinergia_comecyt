import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/auth";
import { MODULOS } from "../curso/catalogo";

export default function useProgresoAlumno() {
  const { api, user } = useAuth();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [intento, setIntento] = useState(0);
  const recargar = useCallback(() => setIntento(i => i + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    api.get("/api/alumno/progreso", { signal: controller.signal }).then(({ data }) => {
      if (!Array.isArray(data.modulos) || !Array.isArray(data.contenidosCompletados) || !data.estadisticas || data.modulos.length !== MODULOS.length || MODULOS.some(m => !data.modulos.some(d => d.modulo_id === m.id && d.total_contenidos === m.fin && Number.isInteger(d.progreso_actual) && d.progreso_actual >= 0 && d.progreso_actual <= m.fin))) throw new Error("Catálogo incompleto");
      setDatos(data);
    }).catch(error => {
      if (!controller.signal.aborted) setError(error.response?.data?.error || "No pudimos consultar el avance. Intenta nuevamente.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, user?.correo, intento]);
  useEffect(() => {
    window.addEventListener("agora:progreso-guardado", recargar);
    window.addEventListener("focus", recargar);
    return () => { window.removeEventListener("agora:progreso-guardado", recargar); window.removeEventListener("focus", recargar); };
  }, [recargar]);
  const porId = new Map(datos?.modulos.map(m => [m.modulo_id, m]));
  const modulos = MODULOS.map(m => ({ ...m, ...porId.get(m.id) }));
  let ultimo;
  try { ultimo = JSON.parse(localStorage.getItem(`agora-ultimo-curso:${user?.correo}`)); } catch { /* Sin actividad local. */ }
  const retomar = modulos.find(m => m.id === ultimo && !m.contenidos_terminados) || modulos.find(m => m.id === datos?.ultima_actividad?.modulo_id && !m.contenidos_terminados) || modulos.find(m => !m.contenidos_terminados);
  return { datos, error, loading, recargar, modulos, retomar };
}
