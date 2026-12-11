import axios, { AxiosError } from 'axios';
import { limpiarSesion } from './limpiarSesion';

export const API_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const origenApi = new URL(API_URL || window.location.origin, window.location.origin).origin;
const api = axios.create({ baseURL: API_URL, timeout: 20000 });

function perteneceAApi(config) {
    if (!config) return false;
    const url = new URL(config.url || '/', config.baseURL || window.location.origin);
    return url.origin === origenApi && /^\/(?:api|avatars|certificados)(?:\/|$)/.test(url.pathname);
}

function prepararPeticion(config) {
    if (!perteneceAApi(config)) return config;
    const token = localStorage.getItem('token');
    if (token) config.headers.set('Authorization', 'Bearer ' + token);
    if (sessionStorage.getItem('agora-vista-previa') === '1') {
        config.headers.set('X-Agora-Vista-Previa', '1');
    }
    return config;
}

function procesarRespuesta(response) {
    if (!perteneceAApi(response.config)) return response;
    if (response.headers['content-type']?.includes('text/html')) {
        throw new AxiosError('ÁGORA recibió una página en lugar de una respuesta de la API.', 'ERR_BAD_RESPONSE', response.config);
    }
    if (response.config.method === 'post' && response.data?.success &&
        response.data.guardado !== false && response.config.url?.includes('/progreso/actualizar')) {
        window.dispatchEvent(new Event('agora:progreso-guardado'));
    }
    return response;
}

function procesarError(error) {
    if (error.response?.data?.codigo === 'SESION_VENCIDA' && perteneceAApi(error.config)) {
        const enviado = error.config.headers?.get('Authorization');
        const actual = localStorage.getItem('token');
        if (actual && enviado === 'Bearer ' + actual) {
            limpiarSesion();
            window.location.replace('/login?sesion=vencida');
        }
    }
    return Promise.reject(error);
}

// Las lecciones antiguas importan Axios directamente. Ambas entradas aplican las mismas reglas.
axios.defaults.baseURL = API_URL;
axios.defaults.timeout = 20000;
for (const cliente of [api, axios]) {
    cliente.interceptors.request.use(prepararPeticion);
    cliente.interceptors.response.use(procesarRespuesta, procesarError);
}
export default api;
