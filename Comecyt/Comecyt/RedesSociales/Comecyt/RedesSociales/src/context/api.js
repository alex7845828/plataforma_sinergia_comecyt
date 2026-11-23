import axios from "axios";
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "" });
api.interceptors.request.use(config => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (sessionStorage.getItem("agora-vista-previa") === "1") config.headers["X-Agora-Vista-Previa"] = "1";
  return config;
});
api.interceptors.response.use(response => {
  if (response.config.method === 'post' && response.data?.success && response.data.guardado !== false && response.config.url?.includes('/progreso/actualizar')) window.dispatchEvent(new Event('agora:progreso-guardado'));
  return response;
});
export default api;
