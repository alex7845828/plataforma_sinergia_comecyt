import {useEffect,useState} from 'react';
import {useAuth} from '../context/auth';
import '../Css/PreferenciasLectura.css';

const CLAVE_LOCAL='agora-lectura';
function leer(clave){
 try {const valor=JSON.parse(localStorage.getItem(clave));return {grande:valor?.grande===true,contraste:valor?.contraste===true};}
 catch {return {grande:false,contraste:false};}
}
function guardar(clave,valor){try{localStorage.setItem(clave,JSON.stringify(valor));}catch{/* La preferencia sigue activa durante esta visita. */}}

export default function PreferenciasLectura(){
 const {api,role,user}=useAuth();
 const alumno=role==='alumno'&&Boolean(user?.alumno_id||user?.id||user?.correo);
 const claveCuenta=alumno?`agora-lectura-alumno:${user.alumno_id||user.id||user.correo}`:null;
 const [valor,setValor]=useState(()=>leer(CLAVE_LOCAL));
 const [revision,setRevision]=useState(null);
 const [ocupado,setOcupado]=useState(false);
 const [error,setError]=useState('');

 useEffect(()=>{
  document.documentElement.classList.toggle('lectura-grande',valor.grande);
  document.documentElement.classList.toggle('lectura-contraste',valor.contraste);
  guardar(CLAVE_LOCAL,{grande:alumno?false:valor.grande,contraste:valor.contraste});
 },[valor,alumno,claveCuenta]);

 useEffect(()=>{
  let activo=true;
  setRevision(null);
  setError('');
  setValor(actual=>({...actual,grande:claveCuenta?leer(claveCuenta).grande:leer(CLAVE_LOCAL).grande}));
  if(claveCuenta){
   api.get('/api/experiencia/perfil').then(({data})=>{
    if(!activo)return;
    setRevision(data.revision);
    guardar(claveCuenta,{grande:data.preferencias?.tamano_texto==='grande'});
    setValor(actual=>({...actual,grande:data.preferencias?.tamano_texto==='grande'}));
   }).catch(()=>{if(activo)setError('No pudimos sincronizar el tamaño de texto. Puedes volver a intentarlo.');});
  }
  return()=>{activo=false;};
 },[api,claveCuenta]);

 useEffect(()=>{
  if(!claveCuenta)return;
  function sincronizar(evento){
   const dato=evento.detail;
   if(dato?.preferencias?.tamano_texto){
    setRevision(dato.revision??null);
    guardar(claveCuenta,{grande:dato.preferencias.tamano_texto==='grande'});
    setValor(actual=>({...actual,grande:dato.preferencias.tamano_texto==='grande'}));
    setError('');
   }
  }
  window.addEventListener('agora:preferencias',sincronizar);
  return()=>window.removeEventListener('agora:preferencias',sincronizar);
 },[claveCuenta]);

 async function cambiarTamano(grande){
  if(!claveCuenta){setValor(actual=>({...actual,grande}));setError('');return;}
  const anterior=valor.grande;
  setValor(actualValor=>({...actualValor,grande}));
  setOcupado(true);
  try{
   let actual=revision;
   if(actual===null){const {data}=await api.get('/api/experiencia/perfil');actual=data.revision;}
   let respuesta;
   try{respuesta=await api.put('/api/experiencia/perfil',{revision:actual,tamano_texto:grande?'grande':'normal'});}
   catch(error){
    if(error.response?.status!==409)throw error;
    const {data}=await api.get('/api/experiencia/perfil');
    respuesta=await api.put('/api/experiencia/perfil',{revision:data.revision,tamano_texto:grande?'grande':'normal'});
   }
   setRevision(respuesta.data.revision);
   guardar(claveCuenta,{grande});
   setValor(actualValor=>({...actualValor,grande}));
   window.dispatchEvent(new CustomEvent('agora:preferencias',{detail:respuesta.data}));
   setError('');
  }catch(error){setValor(actualValor=>({...actualValor,grande:anterior}));setError(error.response?.data?.error||'No pudimos guardar el tamaño de texto. Intenta de nuevo.');}
  finally{setOcupado(false);}
 }

 return <details className="preferencias-lectura"><summary>Lectura</summary><div>
  <label><input type="checkbox" checked={valor.grande} disabled={ocupado} onChange={evento=>cambiarTamano(evento.target.checked)}/> Texto grande</label>
  <label><input type="checkbox" checked={valor.contraste} onChange={evento=>setValor(actual=>({...actual,contraste:evento.target.checked}))}/> Alto contraste</label>
  <button type="button" disabled={ocupado} onClick={()=>{setValor(actual=>({...actual,contraste:false}));cambiarTamano(false);}}>Restablecer</button>
  <p>{claveCuenta?'El tamaño de texto se guarda en tu cuenta. El contraste se aplica en este dispositivo.':'Se aplica en este dispositivo.'}</p>
  {error&&<p role="alert">{error}</p>}
 </div></details>;
}
