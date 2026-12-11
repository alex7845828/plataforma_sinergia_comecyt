import useEstadoAlerta from '../hooks/useEstadoAlerta';
import VenadoTutor from './VenadoTutor';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/auth';
import '../Css/TutorIA.css';
export default function TutorIA({moduloId,numero,evaluacion}) {
 const {user}=useAuth();
 if(evaluacion)return null;
 return <ConversacionTutor key={`${user?.id}:${moduloId}:${numero}`} moduloId={moduloId} numero={numero}/>;
}

function ConversacionTutor({moduloId,numero}) {
 const {api}=useAuth();
 const [abierto,setAbierto]=useState(false);
 const [mensajes,setMensajes]=useState([]);
 const [pregunta,setPregunta]=useState('');
 const [ocupado,setOcupado]=useState(false);
 const [error,setError]=useEstadoAlerta('', 'error');
 const [errorConexion,setErrorConexion]=useState('');
 const [errorHistorial,setErrorHistorial]=useState(false);
 const [recargaHistorial,setRecargaHistorial]=useState(0);
 const [estado,setEstado]=useState(null);
 const [modo,setModo]=useState('explicar');
 const [configurando,setConfigurando]=useState(false);
 const [conectando,setConectando]=useState(false);
 const [sinConexion,setSinConexion]=useState(!navigator.onLine);
 const [esperaHasta,setEsperaHasta]=useState(0);
 const [segundos,setSegundos]=useState(0);
 const control=useRef(null);
 const vida=useRef(null);
 const cambios=useRef(0);
 const entrada=useRef(null);
 const registro=useRef(null);
 const lanzador=useRef(null);
 const [pendiente,setPendiente]=useState('');
 const [recarga,setRecarga]=useState(0);
 const [ampliado,setAmpliado]=useState(false);
 const disponible=Boolean(estado?.disponible)&&!sinConexion&&!segundos&&!configurando&&!conectando;

 useEffect(()=>{
  const c=new AbortController();vida.current=c;
  return()=>{c.abort();control.current?.abort();control.current=null;};
 },[]);
 useEffect(()=>{
  const c=new AbortController();setErrorHistorial(false);
  const version=cambios.current;
  api.get(`/api/tutor/historial/${moduloId}/${numero}`,{signal:c.signal}).then(({data})=>{
   if(c.signal.aborted||cambios.current!==version||version>0)return;
   if(!Array.isArray(data?.consultas)||data.consultas.some(r=>typeof r.pregunta!=='string'||typeof r.respuesta!=='string'))throw new Error('Historial no válido');
   setMensajes(data.consultas.flatMap(r=>[{role:'user',content:r.pregunta},{role:'assistant',content:r.respuesta,id:r.consulta_id,valoracion:r.valoracion}]));
  }).catch(()=>{if(!c.signal.aborted&&cambios.current===version)setErrorHistorial(true);});
  return()=>c.abort();
 },[api,moduloId,numero,recargaHistorial]);

 useEffect(()=>{
  const c=new AbortController();setConectando(true);
  api.get('/api/tutor/estado',{signal:c.signal}).then(({data})=>{
   if(c.signal.aborted)return;
   if(typeof data?.disponible!=='boolean'||typeof data.configurado!=='boolean'||!Number.isInteger(data.restantes)||!Number.isInteger(data.limite))throw new Error('Estado no válido');
   setEstado(data);setErrorConexion('');
   const espera=Number(data.reintentar_en)||0;
   setEsperaHasta(espera?Date.now()+espera*1000:0);setSegundos(espera);
  }).catch(()=>{if(!c.signal.aborted)setErrorConexion('No pudimos comprobar la conexión del tutor. Tu pregunta se conserva.');})
   .finally(()=>{if(!c.signal.aborted)setConectando(false);});
  return()=>c.abort();
 },[api,recarga]);

 useEffect(()=>{
  const online=()=>{setSinConexion(false);setRecarga(r=>r+1);};
  const offline=()=>setSinConexion(true);
  const foco=()=>{if(document.visibilityState==='visible'&&!control.current)setRecarga(r=>r+1);};
  window.addEventListener('online',online);window.addEventListener('offline',offline);document.addEventListener('visibilitychange',foco);
  return()=>{window.removeEventListener('online',online);window.removeEventListener('offline',offline);document.removeEventListener('visibilitychange',foco);};
 },[]);
 useEffect(()=>{
  if(!esperaHasta)return;
  const timer=setInterval(()=>{
   const restante=Math.max(0,Math.ceil((esperaHasta-Date.now())/1000));setSegundos(restante);
   if(!restante){clearInterval(timer);setEsperaHasta(0);setRecarga(r=>r+1);}
  },1000);
  return()=>clearInterval(timer);
 },[esperaHasta]);
 function cerrar(){setAbierto(false);lanzador.current?.focus();}
 useEffect(()=>{if(abierto)entrada.current?.focus();},[abierto,estado?.configurado]);
 useEffect(()=>{if(registro.current)registro.current.scrollTop=registro.current.scrollHeight;},[mensajes,pendiente,ocupado]);
 useEffect(()=>{if(!abierto)return;const tecla=e=>{if(e.key==='Escape'){setAbierto(false);lanzador.current?.focus();}};window.addEventListener('keydown',tecla);return()=>window.removeEventListener('keydown',tecla);},[abierto]);
 async function enviar(texto){
  if(control.current||!texto.trim()||!disponible)return;
  cambios.current++;setErrorHistorial(false);setPendiente(texto);setPregunta(texto);setOcupado(true);setError('');
  const c=new AbortController();control.current=c;
  // El límite incluye las conversaciones largas recuperadas del historial.
  const historial=[];let longitud=0;
  for(const m of mensajes.slice(-10).reverse()){
   if(longitud+m.content.length>20000)break;
   historial.unshift({role:m.role,content:m.content});longitud+=m.content.length;
  }
  try{
   const {data}=await api.post('/api/tutor',{modulo_id:moduloId,numero,mensaje:texto,modo,historial},{signal:c.signal,timeout:40000});
   if(c.signal.aborted||control.current!==c)return;
   if(typeof data?.respuesta!=='string'||!data.respuesta.trim())throw new Error('Respuesta vacía');
   const fuentes=Array.isArray(data.fuentes)?data.fuentes.filter(f=>typeof f?.titulo==='string'&&typeof f.url==='string'&&(/^(https:\/\/)/.test(f.url)||/^\/modulo\/\d+\/contenido\/\d+$/.test(f.url))):[];
   setMensajes(m=>[...m,{role:'user',content:texto},{role:'assistant',content:data.respuesta,id:data.consulta_id,fuentes}]);setPregunta('');setRecarga(r=>r+1);
  }catch(e){
   if(!c.signal.aborted){
    setError(e.response?.data?.error||(e.code==='ECONNABORTED'?'La espera terminó. Tu pregunta se conserva; puedes reintentar.':'No se pudo conectar con el tutor. Tu pregunta se conserva.'));
    const espera=Math.min(300,Math.max(0,Number(e.response?.data?.reintentar_en)||0));
    if(espera){setEsperaHasta(Date.now()+espera*1000);setSegundos(espera);}
   }
  }finally{if(control.current===c){control.current=null;setOcupado(false);setPendiente('');}}
 }
 async function preferencia(guardar_historial){
  if(configurando||control.current)return;
  const c=vida.current;setConfigurando(true);setError('');cambios.current++;
  try{await api.put('/api/tutor/preferencias',{guardar_historial},{signal:c.signal});if(!c.signal.aborted)setEstado(e=>({...e,guardar_historial}));}
  catch{if(!c.signal.aborted)setError('No se pudo actualizar tu preferencia.');}
  finally{if(!c.signal.aborted)setConfigurando(false);}
 }
 async function nueva(){
  if(configurando||control.current)return;
  const c=vida.current;setConfigurando(true);cambios.current++;
  try{await api.delete(`/api/tutor/historial/${moduloId}/${numero}`,{signal:c.signal});if(!c.signal.aborted){setMensajes([]);setError('');}}
  catch{if(!c.signal.aborted)setError('No se pudo borrar el historial guardado. Intenta nuevamente.');}
  finally{if(!c.signal.aborted)setConfigurando(false);}
 }
 async function valorar(id,valoracion){
  const c=vida.current;
  try{await api.put(`/api/tutor/valoracion/${id}`,{valoracion},{signal:c.signal});if(!c.signal.aborted)setMensajes(m=>m.map(x=>x.id===id?{...x,valoracion}:x));}
  catch{if(!c.signal.aborted)setError('No pudimos guardar tu valoración.');}
 }
 return <aside className={`tutor-ia ${abierto?'tutor-ia--abierto':''} ${ampliado?'tutor-ia--ampliado':''}`} aria-label="Tutor de aprendizaje ÁGORA">
  {abierto&&<section className="tutor-ia__panel" aria-labelledby="titulo-tutor">
   <header className="tutor-ia__cabecera"><div className="tutor-ia__retrato"><VenadoTutor pensando={ocupado}/></div><div><span className="tutor-ia__eyebrow">TU COMPAÑERO DE APRENDIZAJE</span><h2 id="titulo-tutor">Tutor ÁGORA <span>✦</span></h2><p>{ocupado?'Pensando contigo…':'Un paso a la vez, juntos'}</p></div><button className="tutor-ia__ampliar" aria-pressed={ampliado} onClick={()=>setAmpliado(v=>!v)}>{ampliado?'Reducir':'Ampliar'}</button><button className="tutor-ia__cerrar" onClick={cerrar} aria-label="Cerrar tutor">×</button></header>
   <div className="tutor-ia__contenido" ref={registro}>
    {!mensajes.length&&<div className="tutor-ia__bienvenida"><span className="tutor-ia__saludo">¡Hola! Qué gusto acompañarte.</span><h3>Una pequeña pregunta abre grandes ideas.</h3><p>Exploramos juntos el material de esta lección.</p></div>}
    {!estado?<p role="status">{errorConexion?'Conexión no disponible.':'Comprobando conexión…'}</p>:!estado.configurado?<p role="status">El tutor necesita configurar su conexión.</p>:<>
     <label className="tutor-ia__modo">¿Cómo te ayudo?<select value={modo} disabled={ocupado} onChange={e=>setModo(e.target.value)}><option value="explicar">Explícame con un ejemplo</option><option value="pistas">Guíame con pistas</option><option value="revisar">Revisa mi respuesta</option></select></label>
     <div className="tutor-ia__atajos">{['Explícamelo más sencillo','Resume esta lección','Dame un ejemplo práctico'].map(t=><button key={t} disabled={ocupado||!disponible} onClick={()=>enviar(t)}>{t}<span>→</span></button>)}</div>
     <p className="tutor-ia__nota">{estado.restantes} de {estado.limite} consultas disponibles en las últimas 24 horas. La disponibilidad del proveedor puede variar.</p>
    </>}
    {errorHistorial&&<p role="status">No pudimos cargar el historial. Puedes hacer una nueva pregunta. <button className="tutor-ia__texto" disabled={ocupado||sinConexion} onClick={()=>setRecargaHistorial(n=>n+1)}>Reintentar historial</button></p>}
    {sinConexion&&<p role="status">Sin conexión a internet. Tu pregunta se conserva mientras permaneces en esta lección.</p>}
    {segundos>0&&<p role="status">Podrás volver a consultar en {segundos} segundos.</p>}
    {estado?.restantes===0&&<p role="status">Has alcanzado el límite de consultas. Puedes continuar con el material de la lección y comprobar la disponibilidad más tarde.</p>}
    {errorConexion&&<p role="status">{errorConexion}</p>}
    {(errorConexion||error||!estado?.disponible)&&<button className="tutor-ia__texto" disabled={ocupado||conectando||sinConexion} onClick={()=>setRecarga(r=>r+1)}>{conectando?'Comprobando conexión…':'Reintentar conexión'}</button>}
    <div role="log" aria-live="polite" aria-label="Conversación con el tutor">{mensajes.map((m,i)=><div className={'tutor-ia__mensaje '+m.role} key={`${m.role}-${m.id||i}`}><strong>{m.role==='user'?'TÚ':'✦ TUTOR ÁGORA'}</strong><p>{m.content}</p>{m.fuentes?.length>0&&<details><summary>Material de referencia</summary><ul>{m.fuentes.map(f=><li key={f.url}><a href={f.url} target={f.url.startsWith('https:')?'_blank':undefined} rel="noreferrer">{f.titulo}</a></li>)}</ul></details>}{m.id&&<div className="tutor-ia__valoracion" aria-label="Valorar respuesta"><button onClick={()=>valorar(m.id,1)} aria-pressed={m.valoracion===1}>Me ayudó</button><button onClick={()=>valorar(m.id,-1)} aria-pressed={m.valoracion===-1}>Necesita mejorar</button></div>}</div>)}</div>
    {ocupado&&<><div className="tutor-ia__mensaje user"><strong>TÚ</strong><p>{pendiente}</p></div><p role="status">Estoy preparando tu respuesta… Puede tardar hasta 30 segundos.</p><button className="tutor-ia__texto" onClick={()=>{control.current?.abort();control.current=null;setOcupado(false);setPendiente('');setError('Espera cancelada. Tu pregunta se conserva.');}}>Cancelar espera</button></>}
    {error&&<p className="tutor-ia__error" role="alert">{error}</p>}
   </div>
   {estado?.configurado&&<form className="tutor-ia__formulario" onSubmit={e=>{e.preventDefault();enviar(pregunta);}}><label htmlFor="pregunta-tutor">¿Qué quieres descubrir hoy?</label><div className="tutor-ia__entrada"><textarea ref={entrada} id="pregunta-tutor" value={pregunta} onChange={e=>setPregunta(e.target.value)} placeholder="Escribe tu duda aquí…" maxLength={1500} rows={2} disabled={ocupado}/><button className="tutor-ia__enviar" aria-label="Enviar pregunta" disabled={ocupado||!pregunta.trim()||!disponible}>↑</button></div><div className="tutor-ia__pie"><span>{pregunta.length}/1500</span><button className="tutor-ia__texto" type="button" disabled={ocupado||configurando||!mensajes.length} onClick={nueva}>Borrar conversación</button></div><label className="tutor-ia__guardar"><input type="checkbox" checked={estado.guardar_historial} disabled={ocupado||configurando} onChange={e=>preferencia(e.target.checked)}/> Guardar mis próximas conversaciones durante 30 días</label><details className="tutor-ia__opciones"><summary>Privacidad e historial</summary><p className="tutor-ia__privacidad">IA con OpenRouter · Puede equivocarse. Evita datos personales.<br/>{estado.guardar_historial?'Podrás retomar el historial en otro equipo.':'Solo se conserva el texto durante esta visita. Desactivar el guardado borra los textos almacenados.'}</p></details></form>}
  </section>}
  <button ref={lanzador} className="tutor-ia__lanzador" onClick={()=>setAbierto(!abierto)} aria-expanded={abierto} aria-label={abierto?'Cerrar Tutor ÁGORA':'Abrir Tutor ÁGORA: ¿tienes alguna duda?'}>{!abierto&&<span className="tutor-ia__burbuja"><span>¡Estoy aquí para ayudarte!</span><strong>¿Tienes alguna duda? <b>✦</b></strong></span>}<span className="tutor-ia__aura"/><VenadoTutor pensando={ocupado}/><span className="tutor-ia__insignia">{abierto?'×':'✦'}</span></button>
 </aside>;
}
