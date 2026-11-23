import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/auth";

function validar(ruta, data) {
  if (ruta === "/api/docente/panel") return data?.resumen && ["totalAlumnos", "totalModulos", "totalCertificados"].every(c => Number.isFinite(data.resumen[c])) && ["alumnos", "modulos", "calificaciones", "top5"].every(c => Array.isArray(data[c]));
  if (ruta === "/api/docente/datos") return Boolean(data?.docente?.docente_id);
  return Array.isArray(data);
}

export default function useConsultaDocente(ruta, method = "get") {
  const { api } = useAuth();
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [actualizado, setActualizado] = useState(null);
  const [intento, setIntento] = useState(0);
  const recargar = useCallback(() => setIntento(i => i + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setError("");
    api.request({ url: ruta, method, signal: controller.signal }).then(({ data }) => {
      if (!validar(ruta, data)) throw new Error("Respuesta incompleta");
      setDatos(data);
      setActualizado(data.resumen?.actualizado_en || new Date().toISOString());
    }).catch(error => {
      if (!controller.signal.aborted) setError([401, 403].includes(error.response?.status) ? "Tu sesión no permite consultar esta información. Vuelve a iniciar sesión." : "No pudimos consultar los datos actualizados. Intenta nuevamente.");
    }).finally(() => { if (!controller.signal.aborted) setCargando(false); });
    return () => controller.abort();
  }, [api, ruta, method, intento]);
  return { datos, setDatos, cargando, error, actualizado, recargar };
}
