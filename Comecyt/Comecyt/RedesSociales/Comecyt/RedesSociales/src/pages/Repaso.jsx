import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Gamepad2, Grid3X3, History, Layers, Link2, Search, Sparkles, Trophy, Zap } from 'lucide-react';
import { useAuth } from '../context/auth';
import { MODULOS } from '../curso/catalogo';
import { PORTADAS_MODULOS } from '../curso/portadasModulos';
import materiales from '../curso/repasoModulos.json';
import simuladores from '../curso/simuladoresRepaso.json';
import { SopaLetras, PreguntasRapidas, TarjetasMemoria, RelacionarConceptos, SimuladorPractico } from '../Components/JuegosRepaso';
import VenadoTutor from '../Components/VenadoTutor';
import '../Css/Repaso.css';

const juegos=[{id:'sopa',nombre:'Sopa de letras',detalle:'Encuentra las ideas clave',Icono:Grid3X3,Componente:SopaLetras},{id:'preguntas',nombre:'Reto rápido',detalle:'Decide y aprende del intento',Icono:Zap,Componente:PreguntasRapidas},{id:'tarjetas',nombre:'Tarjetas de memoria',detalle:'Recuerda antes de descubrir',Icono:Layers,Componente:TarjetasMemoria},{id:'parejas',nombre:'Conecta conceptos',detalle:'Une cada idea y su significado',Icono:Link2,Componente:RelacionarConceptos},{id:'simulador',nombre:'Simulador práctico',detalle:'Toma decisiones en una situación cotidiana',Icono:Sparkles,Componente:SimuladorPractico}];
const normalizar=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export default function Repaso(){const {user}=useAuth();return <EspacioRepaso key={user?.correo||'sesion'} identidad={user?.correo||'sesion'}/>;}
function EspacioRepaso({identidad}){
 const [params,setParams]=useSearchParams();const [busqueda,setBusqueda]=useState('');const [aviso,setAviso]=useState('');
 const {api}=useAuth();const [actividades,setActividades]=useState([]);const [cargando,setCargando]=useState(true);const [sincronizando,setSincronizando]=useState(false);const [pendientes,setPendientes]=useState(()=>{try{const p=JSON.parse(localStorage.getItem(`agora-repaso-pendiente:${identidad}`));return Array.isArray(p)?p.slice(0,50):[];}catch{return [];}});
 const [nivel,setNivel]=useState('guiado');
 const modulo=MODULOS.find(m=>m.id===Number(params.get('modulo')));
 const logros=actividades.map(a=>`${a.modulo_id}:${a.actividad}`);
 const proximas=actividades.filter(a=>new Date(a.proximo_repaso)<=new Date());
 async function cargar(){try{const {data}=await api.get('/api/experiencia/repaso');setActividades(data.actividades);setAviso('');}catch{setAviso('No pudimos consultar tu práctica guardada. Tus nuevos resultados quedarán pendientes de sincronizar.');}finally{setCargando(false);}}
 useEffect(()=>{let activo=true;api.get('/api/experiencia/repaso').then(({data})=>{if(activo)setActividades(data.actividades);}).catch(()=>{if(activo)setAviso('No pudimos consultar tu práctica guardada. Intenta nuevamente.');}).finally(()=>{if(activo)setCargando(false);});return()=>{activo=false;};},[api,identidad]);
 function guardarPendientes(eventos){setPendientes(eventos);try{localStorage.setItem(`agora-repaso-pendiente:${identidad}`,JSON.stringify(eventos));}catch{setAviso('No hay espacio para conservar el resultado local. Mantén esta página abierta y reintenta.');}}
 async function sincronizar(eventos=pendientes){if(sincronizando)return;setSincronizando(true);let restantes=[...eventos];try{for(const evento of eventos){await api.post('/api/experiencia/repaso',evento);restantes=restantes.filter(e=>e.evento_id!==evento.evento_id);guardarPendientes(restantes);}await cargar();setAviso('Tu práctica está sincronizada con tu cuenta.');}catch(e){setAviso(e.response?.data?.error||'Tu resultado se conserva pendiente. Reintenta cuando haya conexión.');}finally{setSincronizando(false);}}
 function completar(moduloId,juego,resultado={}){const evento={evento_id:crypto.randomUUID(),modulo_id:moduloId,actividad:juego,nivel,...resultado};const nuevos=[...pendientes,evento];guardarPendientes(nuevos);sincronizar(nuevos);}
 const visibles=MODULOS.filter(m=>normalizar(`${m.nombre} ${m.descripcion}`).includes(normalizar(busqueda)));
 return <div className="repaso-page">
  <header className="repaso-cabecera"><p className="repaso-kicker">APRENDE JUGANDO, A TU RITMO</p><h1>Practica y repasa<span>.</span></h1><p>Vuelve a las ideas importantes, prueba algo distinto y descubre cuánto recuerdas.</p></header>
  <div className="repaso-libre"><BookOpen size={17} aria-hidden="true"/><p>Práctica libre: no cambia tus calificaciones, intentos ni constancias. Tus actividades realizadas se sincronizan con tu cuenta. Los resultados de práctica no son calificaciones oficiales.</p></div>
  {aviso&&<p role="status" className="repaso-aviso">{aviso}</p>}
  <div className="repaso-seccion"><span>{cargando?'Consultando tu práctica…':`${logros.length} actividades guardadas en tu cuenta`}</span><button className="repaso-texto" disabled={sincronizando} onClick={()=>pendientes.length?sincronizar():cargar()}>{sincronizando?'Sincronizando…':pendientes.length?`Sincronizar ${pendientes.length} resultados pendientes`:'Actualizar resultados'}</button><label>Nivel<select value={nivel} onChange={e=>setNivel(e.target.value)}><option value="guiado">Guiado · con pistas</option><option value="reto">Reto · sin pistas iniciales</option></select></label></div>
  {!!proximas.length&&<div className="repaso-libre"><p>Hoy puedes reforzar {proximas.length} actividades. Repetirlas después de un tiempo te ayuda a recordar.</p><button className="repaso-boton" onClick={()=>setParams({modulo:String(proximas[0].modulo_id)})}>Repasar ahora</button></div>}
  {!modulo?<>
   <section className="repaso-hero"><div><p className="repaso-kicker"><Sparkles size={14} aria-hidden="true"/> UN POCO CADA DÍA</p><h2>Juega con lo que sabes.<br/>Descubre lo que puedes.</h2><p>Once módulos, cinco formas de practicar y muchas pequeñas victorias. Elige un tema para comenzar.</p><div className="repaso-hero__datos"><span><Gamepad2 size={17}/> 55 actividades</span><span><Trophy size={17}/> {logros.length} realizadas</span><span>Sin presión ni cronómetro</span></div></div><div className="repaso-hero__mascota"><VenadoTutor/><span>¿Repasamos juntos?</span></div></section>
   <div className="repaso-seccion"><div><p className="repaso-kicker">ELIGE TU PRÓXIMO RETO</p><h2>Un módulo, nuevas conexiones</h2></div><label className="repaso-busqueda"><Search size={18}/><input type="search" aria-label="Buscar módulo para repasar" value={busqueda} onChange={e=>setBusqueda(e.target.value)} placeholder="¿Qué quieres repasar?"/></label></div>
   <p role="status" className="repaso-conteo">{visibles.length} {visibles.length===1?'módulo disponible':'módulos disponibles'}</p>
   <div className="repaso-modulos">{visibles.map(m=><article key={m.id}><div className="repaso-modulo__imagen"><img src={PORTADAS_MODULOS[m.id].src} alt="" loading="lazy"/><span>Módulo {m.numero}</span></div><div className="repaso-modulo__texto"><h3>{m.nombre}</h3><p>{materiales[m.id].consejo}</p><span className="repaso-modulo__logros"><CheckCircle2 size={14}/>{logros.filter(l=>l.startsWith(`${m.id}:`)).length} de 5 actividades realizadas</span><button className="repaso-boton" onClick={()=>{setParams({modulo:String(m.id)});setAviso('');window.scrollTo(0,0);}}>Vamos a practicar <ArrowRight size={16}/></button></div></article>)}</div>
   {!visibles.length&&<div className="repaso-final"><h3>No encontramos ese tema</h3><p>Prueba otro nombre o vuelve a explorar los módulos.</p><button className="repaso-boton" onClick={()=>setBusqueda('')}>Ver todos</button></div>}
  </>:<>
   <div className="repaso-seccion repaso-seccion--modulo"><button className="repaso-texto" onClick={()=>{setParams({});setAviso('');}}><ArrowLeft size={16}/> Todos los módulos</button><label>Cambiar de módulo<select aria-label="Cambiar módulo de repaso" value={modulo.id} onChange={e=>{setParams({modulo:e.target.value});setAviso('');}}>{MODULOS.map(m=><option key={m.id} value={m.id}>{m.numero}. {m.nombre}</option>)}</select></label></div>
   <Actividades key={`${modulo.id}:${nivel}`} modulo={modulo} logros={logros} nivel={nivel} resultados={actividades.filter(a=>a.modulo_id===modulo.id)} alCompletar={(juego,resultado)=>completar(modulo.id,juego,resultado)}/>
  </>}
 </div>;
}
function Actividades({modulo,logros,alCompletar,nivel,resultados}){
 const [actividad,setActividad]=useState('sopa');const material=materiales[modulo.id];const juego=juegos.find(j=>j.id===actividad);
 return <section className="repaso-actividades" aria-labelledby="repaso-modulo-titulo"><header className="repaso-modulo-cabecera"><span className="repaso-kicker">MÓDULO {modulo.numero} · PRÁCTICA LIBRE</span><h2 id="repaso-modulo-titulo">{modulo.nombre}</h2><p>{material.consejo}</p><Link to={`/modulo/${modulo.id}/contenido/1`}>Volver a la lección <ArrowRight size={15}/></Link></header>
  <div className="repaso-selector" role="group" aria-label="Elegir actividad de repaso">{juegos.map(j=><button key={j.id} aria-pressed={actividad===j.id} onClick={()=>setActividad(j.id)}><j.Icono size={19}/><span>{j.nombre}</span>{logros.includes(`${modulo.id}:${j.id}`)&&<CheckCircle2 className="repaso-hecho" size={14} aria-label="Actividad realizada"/>}</button>)}<button aria-pressed={actividad==='historia'} onClick={()=>setActividad('historia')}><History size={19}/><span>En el tiempo</span></button></div>
  <div className="repaso-juego" key={actividad}>{juego?<><header><p className="repaso-kicker">{juego.detalle}</p><h3>{juego.nombre}</h3></header><juego.Componente material={material} simulador={simuladores[modulo.id]} nivel={nivel} alCompletar={resultado=>alCompletar(actividad,resultado)}/></>:<div className="repaso-historia"><p className="repaso-kicker">PEQUEÑOS HITOS, GRANDES CAMBIOS</p><h3>Una mirada en el tiempo</h3><ol><li><span>{material.historia.fecha}</span><div><h4>Un momento para recordar</h4><p>{material.historia.texto}</p><a href={material.historia.fuente} target="_blank" rel="noreferrer">Consultar fuente original ↗</a></div></li><li><span>Tu turno</span><div><h4>Del dato a la práctica</h4><p>{material.practica}</p></div></li></ol><div className="repaso-destacado"><LightbulbIcon/><p><strong>Quédate con esta idea</strong>{material.consejo}</p></div></div>}</div>
  {!!resultados.length&&<div className="repaso-proximos"><h3>Tu próximo repaso</h3>{resultados.map(r=><div key={r.actividad}><strong>{juegos.find(j=>j.id===r.actividad)?.nombre}</strong><p>{r.total?`${r.aciertos} de ${r.total} decisiones correctas. `:"Actividad realizada. "}Sugerido: {new Date(r.proximo_repaso).toLocaleDateString("es-MX")}</p>{r.reforzar.length>0&&<details><summary>Ideas para reforzar</summary><ul>{r.reforzar.map((t,i)=><li key={i}>{t}</li>)}</ul></details>}</div>)}</div>}
  <aside className="repaso-mini"><Sparkles size={22}/><div><h3>Llévalo a la vida diaria</h3><p>{material.practica}</p><small>Usa ejemplos ficticios. No publiques ni compartas datos personales.</small></div></aside>
 </section>;
}
function LightbulbIcon(){return <Sparkles size={22} aria-hidden="true"/>;}
