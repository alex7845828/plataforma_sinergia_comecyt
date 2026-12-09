import axios from "axios";
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "", timeout: 20000 });
api.interceptors.request.use(config => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (sessionStorage.getItem("agora-vista-previa") === "1") config.headers["X-Agora-Vista-Previa"] = "1";
  return config;
});
api.interceptors.response.use(response => {
  if (response.config.method === 'post' && response.data?.success && response.data.guardado !== false && response.config.url?.includes('/progreso/actualizar')) window.dispatchEvent(new Event('agora:progreso-guardado'));
  return response;
}, error => {
 if(error.response?.data?.codigo==='SESION_VENCIDA' && window.location.pathname!=='/login'){
  for(const clave of ['token','user','role','rol','correo'])localStorage.removeItem(clave);
  window.location.replace('/login?sesion=vencida');
 }
 return Promise.reject(error);
});
export default api;
