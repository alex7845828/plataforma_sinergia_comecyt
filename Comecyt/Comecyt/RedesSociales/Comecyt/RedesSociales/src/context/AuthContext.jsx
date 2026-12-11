import { AuthContext } from './auth';
import api, { API_URL } from './api';
import { limpiarSesion } from './limpiarSesion';
import { useCallback, useEffect, useState } from 'react';

function leerSesionSinConexion(token) {
    if (navigator.onLine || window.location.pathname !== '/repaso') return null;
    try {
        const segmento = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
        const bytes = Uint8Array.from(atob(segmento), letra => letra.charCodeAt(0));
        const datos = JSON.parse(new TextDecoder().decode(bytes));
        const usuario = JSON.parse(localStorage.getItem('user'));
        if (datos.rol === 'alumno' && datos.exp * 1000 > Date.now() &&
            usuario?.id === datos.id && usuario?.correo === datos.correo) {
            return { user: usuario, role: 'alumno', token };
        }
    } catch {
        return null;
    }
    return null;
}

function guardarIdentidad({ user, role, token }) {
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('role', role);
    localStorage.setItem('rol', role);
    localStorage.setItem('correo', user.correo);
    localStorage.setItem('token', token);
}

function leerIdentidad(data, token) {
    if (typeof token !== 'string' || !token ||
        !['alumno', 'docente', 'admin'].includes(data?.role) ||
        !Number.isInteger(data.user?.id) || typeof data.user?.correo !== 'string') {
        throw new Error('Identidad no válida');
    }
    return { user: data.user, role: data.role, token };
}

export function AuthProvider({ children }) {
    const [sesion, setSesion] = useState(null);
    const [loading, setLoading] = useState(true);
    const [errorSesion, setErrorSesion] = useState(false);
    const [revision, setRevision] = useState(0);

    const reintentarSesion = useCallback(() => {
        setLoading(true);
        setErrorSesion(false);
        setRevision(actual => actual + 1);
    }, []);

    const logout = useCallback(() => {
        limpiarSesion();
        setSesion(null);
        setErrorSesion(false);
        setLoading(false);
    }, []);

    useEffect(() => {
        const control = new AbortController();
        async function restaurar() {
            const guardado = localStorage.getItem('token');
            try {
                if (!guardado) {
                    setSesion(null);
                    return;
                }
                const local = leerSesionSinConexion(guardado);
                if (local) {
                    setSesion(local);
                    return;
                }
                const { data } = await api.get('/api/auth/sesion', { signal: control.signal, timeout: 8000 });
                if (control.signal.aborted || localStorage.getItem('token') !== guardado) return;
                const identidad = leerIdentidad(data, guardado);
                guardarIdentidad(identidad);
                setSesion(identidad);
            } catch (error) {
                if (control.signal.aborted || localStorage.getItem('token') !== guardado) return;
                const estado = error.response?.status;
                if (estado === 401 || estado === 403) logout();
                else setErrorSesion(true);
            } finally {
                if (!control.signal.aborted) setLoading(false);
            }
        }
        void restaurar();
        const cambio = evento => {
            if (evento.key === 'token' || evento.key === null) reintentarSesion();
        };
        window.addEventListener('storage', cambio);
        return () => {
            control.abort();
            window.removeEventListener('storage', cambio);
        };
    }, [revision, logout, reintentarSesion]);

    async function login(correo, contraseña, rol) {
        try {
            const { data } = await api.post('/api/auth/login', { correo, contraseña, rol });
            const identidad = leerIdentidad(data, data.token);
            guardarIdentidad(identidad);
            setSesion(identidad);
            setErrorSesion(false);
            return { success: true, role: identidad.role, user: identidad.user };
        } catch (error) {
            return {
                success: false,
                error: error.response?.data?.error || 'No pudimos conectar con ÁGORA. Intenta de nuevo.'
            };
        }
    }

    function actualizarUsuario(cambios) {
        if (!sesion) return;
        const actual = { ...sesion, user: { ...sesion.user, ...cambios } };
        guardarIdentidad(actual);
        setSesion(actual);
    }

    async function register(userData) {
        try {
            const { data } = await api.post('/api/auth/registrar', userData);
            return { success: true, data };
        } catch (error) {
            return { success: false, error: error.response?.data?.message || 'No pudimos crear tu cuenta. Intenta de nuevo.' };
        }
    }

    return (
        <AuthContext.Provider value={{
            user: sesion?.user ?? null, role: sesion?.role ?? null, token: sesion?.token ?? null,
            loading, errorSesion, reintentarSesion, login, logout, actualizarUsuario, register,
            isAuthenticated: Boolean(sesion?.token), API_URL, api
        }}>
            {children}
        </AuthContext.Provider>
    );
}
