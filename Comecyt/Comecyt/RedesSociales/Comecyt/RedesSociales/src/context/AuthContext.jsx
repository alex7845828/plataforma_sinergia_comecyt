import { AuthContext } from "./auth";
import api from "./api";
import { limpiarSesion } from "./limpiarSesion";
import { useState, useEffect } from 'react';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || "";

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [role, setRole] = useState(null);
    const [token, setToken] = useState(null);
    const [loading, setLoading] = useState(true);

useEffect(() => {
        let activo=true;
        const control=new AbortController();
        async function restaurar(){
            const guardado=localStorage.getItem('token');
            if(!guardado){setLoading(false);return;}
            try{
                const {data}=await api.get('/api/auth/sesion',{signal:control.signal});
                if(!activo)return;
                localStorage.setItem('user',JSON.stringify(data.user));
                localStorage.setItem('role',data.role);localStorage.setItem('rol',data.role);localStorage.setItem('correo',data.user.correo);
                setToken(guardado);setRole(data.role);setUser(data.user);
                axios.defaults.headers.common.Authorization=`Bearer ${guardado}`;
            }catch{
                if(!activo)return;
                // Repaso descargado usa solo recursos locales; la API sigue verificando cada token.
                if(!navigator.onLine&&window.location.pathname==='/repaso'){
                    try{
                        const payload=JSON.parse(decodeURIComponent(escape(atob(guardado.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))));
                        const cache=JSON.parse(localStorage.getItem('user'));
                        if(payload.rol==='alumno'&&payload.exp*1000>Date.now()&&cache?.id===payload.id){setToken(guardado);setRole('alumno');setUser(cache);return;}
                    }catch{/* Una sesión local dañada requiere iniciar sesión. */}
                }
                limpiarSesion();delete axios.defaults.headers.common.Authorization;
                setToken(null);setRole(null);setUser(null);
            }finally{if(activo)setLoading(false);}
        }
        void restaurar();
        const cambio=evento=>{if(evento.key==='token')window.location.reload();};
        window.addEventListener('storage',cambio);
        return()=>{activo=false;control.abort();window.removeEventListener('storage',cambio);};
    }, []);

    const login = async (correo, contraseña, rol) => {
        try {

            const response = await axios.post(`${API_URL}/api/auth/login`, {
                correo,
                contraseña,
                rol
            });

            const { token, user, role } = response.data;


            localStorage.setItem("token", token);
            localStorage.setItem("role", role || user.rol);
            localStorage.setItem("rol", role || user.rol);
            localStorage.setItem("correo", user.correo);
            localStorage.setItem("user", JSON.stringify(user));

            setToken(token);
            setRole(role || user.rol);
            setUser(user);

            axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;


            return {
                success: true,
                role: role || user.rol,
                user: user
            };

        } catch (error) {
            console.error('❌ [LOGIN] Error:', error.response?.data || error.message);
            return {
                success: false,
                error: error.response?.data?.error || 'Error al iniciar sesión'
            };
        }
    };

    const actualizarUsuario = cambios => {
        if (!user) return;
        const actualizado = { ...user, ...cambios };
        localStorage.setItem("user", JSON.stringify(actualizado));
        setUser(actualizado);
    };

    const logout = () => {
        console.log('👋 [LOGOUT] Cerrando sesión');
        limpiarSesion();
        delete axios.defaults.headers.common['Authorization'];
        setToken(null);
        setRole(null);
        setUser(null);
    };

    const register = async (userData) => {
        try {
            const response = await axios.post(`${API_URL}/api/auth/registrar`, userData);
            return { success: true, data: response.data };
        } catch (error) {
            console.error('❌ [REGISTER] Error:', error);
            return {
                success: false,
                error: error.response?.data?.message || 'Error al registrar'
            };
        }
    };

    const value = {
        user,
        role,
        token,
        loading,
        login,
        logout,
        actualizarUsuario,
        register,
        isAuthenticated: !!token,
        API_URL,
        api // ✅ NUEVO: Exporta la instancia de axios configurada
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};
