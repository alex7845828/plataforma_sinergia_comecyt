import {useCallback,useEffect,useState} from 'react';
import {useAuth} from '../context/auth';
export default function useExperiencia(){
 const {api,user}=useAuth();const [datos,setDatos]=useState(null);const [error,setError]=useState('');const [cargando,setCargando]=useState(true);
 const cargar=useCallback(async()=>{setCargando(true);try{const {data}=await api.get('/api/experiencia/perfil');setDatos(actual=>!actual||data.revision>=actual.revision?data:actual);setError('');return data;}catch(e){setError(e.response?.data?.error||'No pudimos sincronizar tus preferencias. Puedes volver a intentar.');return null;}finally{setCargando(false);}},[api]);
 useEffect(()=>{let activo=true;api.get('/api/experiencia/perfil').then(({data})=>{if(activo){setDatos(actual=>!actual||data.revision>=actual.revision?data:actual);setError('');}}).catch(()=>{if(activo)setError('No pudimos sincronizar tu cuenta. Intenta nuevamente.');}).finally(()=>{if(activo)setCargando(false);});return()=>{activo=false;};},[api,user?.id]);
 async function guardar(cambios){if(!datos){setError("Espera a que termine la sincronización y vuelve a intentar.");return false;}try{const {data}=await api.put('/api/experiencia/perfil',{revision:datos.revision,...cambios});setDatos(d=>({...d,...data}));window.dispatchEvent(new CustomEvent('agora:preferencias',{detail:data}));setError('');return true;}catch(e){setError(e.response?.data?.error||'No se pudieron guardar tus preferencias.');if(e.response?.status===409)await cargar();return false;}}
 useEffect(()=>{function sincronizar(evento){const data=evento.detail;if(data?.preferencias&&Number.isInteger(data.revision))setDatos(actual=>actual&&data.revision>=actual.revision?{...actual,...data}:actual);}window.addEventListener('agora:preferencias',sincronizar);return()=>window.removeEventListener('agora:preferencias',sincronizar);},[]);
 return {datos,error,cargando,cargar,guardar};
}
