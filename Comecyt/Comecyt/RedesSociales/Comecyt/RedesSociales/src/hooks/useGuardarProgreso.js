import { useRef, useState } from 'react';
import { useAuth } from '../context/auth';
import { toast } from '../services/alertas';

export const useGuardarProgreso = (numContenido, moduloId) => {
  const { api } = useAuth();
  const [cargandoProgreso, setCargandoProgreso] = useState(false);
  const [estadoGuardado, setEstadoGuardado] = useState('pendiente');
  const [errorGuardado, setErrorGuardado] = useState('');
  const pendiente = useRef(null);
  const completarContenido = () => {
    if (pendiente.current) return pendiente.current;
    setCargandoProgreso(true); setEstadoGuardado('guardando'); setErrorGuardado('');
    pendiente.current = api.post('/api/alumno/progreso/actualizar', { modulo_id: moduloId, contenido_id: numContenido }).then(({data}) => {
      if (data?.success !== true) throw new Error('El servidor no confirmó el avance.');
      setEstadoGuardado(data.guardado === false ? 'vista-previa' : 'guardado');
      if (data.guardado !== false) toast.success('Progreso guardado');
      return true;
    }).catch(error => {
      const mensaje = error.response?.data?.error || 'No se guardó el avance. Puedes reintentar.';
      setErrorGuardado(mensaje); setEstadoGuardado('error'); toast.error(mensaje); return false;
    }).finally(() => { pendiente.current = null; setCargandoProgreso(false); });
    return pendiente.current;
  };
  return { cargandoProgreso, completarContenido, estadoGuardado, errorGuardado };
};

// ✅ HOOK SECUNDARIO - Para Inicio.jsx y temario
export const useCourseProgress = () => {
    const [progress, setProgress] = useState({});
    const [cargandoProgreso, setCargandoProgreso] = useState(false);
    const [modoLibre, setModoLibre] = useState(false);
    const { api, user } = useAuth();

    // ===== Validar acceso a un contenido específico =====
    const puedeAccederContenido = async (moduloId, contenidoId) => {
        try {
            const res = await api.get(`/api/alumno/modulo/${moduloId}/contenido/${contenidoId}`);
            return { puede: true, contenido: res.data };
        } catch (err) {
            if (err.response?.status === 403) {
                return {
                    puede: false,
                    mensaje: err.response.data.mensaje,
                    requerido: err.response.data.contenido_requerido
                };
            }
            throw err;
        }
    };

    // ===== Cargar qué contenidos están completados desde BD =====
    const cargarContenidosCompletados = async (moduloId) => {
        if (!user?.correo) return null;

        setCargandoProgreso(true);
        try {
            const res = await api.post(`/api/alumno/progreso`, { correo: user.correo });
            const modulos = res.data.modulos || [];
            const modulo = modulos.find((m) => m.modulo_id === moduloId);

            // Marcar en estado local solo los que la BD dice que están completos
            const completados = {};
            for (const item of res.data.contenidosCompletados ?? []) {
              if (item.modulo_id === moduloId) completados[`m${moduloId}_c${item.contenido_id}`] = true;
            }
            setModoLibre(res.data.modulos_vista_previa?.includes(moduloId) ?? false);
            setProgress(prev => ({ ...Object.fromEntries(Object.entries(prev).filter(([key]) => !key.startsWith(`m${moduloId}_`))), ...completados }));

            return modulo;
        } catch (err) {
            console.error("Error al cargar progreso:", err);
            return null;
        } finally {
            setCargandoProgreso(false);
        }
    };

    // ===== COMPLETAR CONTENIDO - SOLO CUANDO TERMINA TIMER + CLICK =====
    const completarContenidoBackend = async (moduloId, contenidoId) => {
        if (!user?.correo) return { success: false };

        try {
            const res = await api.post(`/api/alumno/progreso/actualizar`, {
                correo: user.correo,
                modulo_id: moduloId,
                contenido_id: contenidoId,
            });

            if (res.data?.success !== true) return { success: false };
            if (res.data.guardado === false) return { success: true, guardado: false, vista_previa: true };

            // Actualiza estado local solo si el backend confirma
            const key = `m${moduloId}_c${contenidoId}`;
            setProgress(prev => ({ ...prev, [key]: true }));

            console.log('✅ Contenido completado:', res.data.progreso_actual);
            return { success: true, progreso: res.data.progreso_actual };
        } catch (err) {
            console.error("❌ Error al completar:", err);
            return { success: false };
        }
    };

    // ===== FUNCIONES DE LECTURA =====
    const isActivityCompleted = (module, content) => {
        const key = `m${module}_c${content}`;
        return progress[key] === true;
    };

    const getModuleProgress = (module) => {
        const moduleKeys = Object.keys(progress).filter(key =>
            key.startsWith(`m${module}_`) && progress[key] === true
        );
        return moduleKeys.length;
    };

    return {
        // Estado
        progress,
        cargandoProgreso,
        modoLibre,

        // Validación
        puedeAccederContenido,
        cargarContenidosCompletados,

        // Acciones
        completarContenidoBackend,

        // Lectura
        isActivityCompleted,
        getModuleProgress
    };
};