import { useCallback, useEffect, useRef, useState } from 'react';

function leerLista(clave) {
  const texto = localStorage.getItem(clave);
  if (!texto) return [];
  const lista = JSON.parse(texto);
  if (!Array.isArray(lista)) throw Error('Formato local no válido.');
  return lista;
}

export default function usePracticaSincronizada(api, identidad, setAviso) {
  const clave = 'agora-repaso-pendiente:' + identidad;
  const historial = 'agora-repaso-historial:' + identidad;
  const [pendientes, setPendientes] = useState(() => {
    try { return leerLista(clave); } catch { return []; }
  });
  const cola = useRef(pendientes);
  const enviando = useRef(false);
  const [actividades, setActividades] = useState(() => {
    try { return leerLista(historial); } catch { return []; }
  });
  const [cargando, setCargando] = useState(true);
  const [sincronizando, setSincronizando] = useState(false);
  const peticion = useRef(null);

  const actualizarCola = useCallback(transformar => {
    // Vuelve a leer antes de cada escritura para conservar lo agregado en otra pestaña.
    const persistida = leerLista(clave);
    const fusion = [...new Map([...persistida, ...cola.current].map(e => [e.evento_id, e])).values()];
    const siguiente = transformar(fusion);
    // Solo muestra el resultado como pendiente cuando ya quedó guardado en disco.
    localStorage.setItem(clave, JSON.stringify(siguiente));
    cola.current = siguiente;
    setPendientes(siguiente);
    return siguiente;
  }, [clave]);

  const cargar = useCallback(async () => {
    if (!navigator.onLine) {
      setCargando(false);
      setAviso('Sin conexión. Puedes practicar y guardar resultados pendientes en este equipo.');
      return;
    }
    try {
      const { data } = await api.get('/api/experiencia/repaso');
      setActividades(data.actividades);
      try { localStorage.setItem(historial, JSON.stringify(data.actividades)); } catch { /* El historial también está en el servidor. */ }
    } catch (error) {
      setAviso(error.response?.data?.error || 'No se pudo consultar el historial. Puedes seguir practicando.');
    } finally { setCargando(false); }
  }, [api, historial, setAviso]);

  const sincronizar = useCallback(async () => {
    if (enviando.current || !navigator.onLine) return;
    enviando.current = true;
    setSincronizando(true);
    const controller = new AbortController();
    peticion.current = controller;
    async function enviarCola() {
      // Otra pestaña pudo enviar resultados mientras esperábamos el bloqueo.
      cola.current = leerLista(clave);
      setPendientes(cola.current);
      while (cola.current.length && !controller.signal.aborted) {
        const evento = cola.current[0];
        await api.post('/api/experiencia/repaso', evento, { signal: controller.signal });
        actualizarCola(eventos => eventos.filter(e => e.evento_id !== evento.evento_id));
      }
    }
    try {
      if (navigator.locks) await navigator.locks.request(clave, { signal: controller.signal }, enviarCola);
      else await enviarCola();
      if (!controller.signal.aborted) {
        await cargar();
        setAviso('Tu práctica está sincronizada con tu cuenta.');
      }
    } catch (error) {
      if (!controller.signal.aborted) setAviso(error.response?.data?.error || 'Los resultados siguen pendientes. Reintenta cuando haya conexión.');
    } finally {
      enviando.current = false;
      setSincronizando(false);
    }
  }, [api, clave, cargar, actualizarCola, setAviso]);

  const completar = useCallback(async (moduloId, actividad, nivel, resultado = {}) => {
    try {
      const guardar = () => actualizarCola(eventos => [...eventos, {
        ...resultado, evento_id: crypto.randomUUID(), modulo_id: moduloId, actividad, nivel
      }]);
      // El envío ya usa este candado. Compartirlo evita que otra pestaña borre un logro recién guardado.
      if (navigator.locks) await navigator.locks.request(clave, guardar);
      else guardar();
      setAviso('Resultado guardado en este equipo. Pendiente de sincronizar.');
      void sincronizar();
    } catch { setAviso('No se guardó el resultado en este equipo. Libera espacio o habilita el almacenamiento y vuelve a realizar la actividad.'); }
  }, [actualizarCola, clave, sincronizar, setAviso]);

  useEffect(() => {
    void cargar();
    void sincronizar();
    const reconectar = () => { void sincronizar(); };
    const desconectar = () => setAviso('Sin conexión. Puedes continuar practicando en este equipo.');
    const cambioEnOtraPestana = event => {
      if (event.key === clave) {
        try {
          const lista = leerLista(clave);
          cola.current = lista;
          setPendientes(lista);
          if (lista.length && navigator.onLine) void sincronizar();
        } catch { setAviso('No se pudo leer la práctica guardada. Revisa el almacenamiento de este navegador.'); }
      }
      if (event.key === historial) {
        try { setActividades(leerLista(historial)); }
        catch { setAviso('No se pudo actualizar el historial de práctica de otra pestaña.'); }
      }
    };
    window.addEventListener('online', reconectar);
    window.addEventListener('offline', desconectar);
    window.addEventListener('storage', cambioEnOtraPestana);
    return () => {
      peticion.current?.abort();
      window.removeEventListener('online', reconectar);
      window.removeEventListener('offline', desconectar);
      window.removeEventListener('storage', cambioEnOtraPestana);
    };
  }, [cargar, sincronizar, setAviso, clave, historial]);
  return { actividades, pendientes, cargando, sincronizando, cargar, sincronizar, completar };
}
