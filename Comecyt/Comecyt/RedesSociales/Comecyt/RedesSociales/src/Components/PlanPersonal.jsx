import useEstadoAlerta from '../hooks/useEstadoAlerta';
import {useState} from 'react';
import {Link} from 'react-router-dom';
import {useAuth} from '../context/auth';
import {MODULOS} from '../curso/catalogo';
export default function PlanPersonal({experiencia,siguiente}){
 const {api}=useAuth();const {datos,cargando,guardar}=experiencia;const [modulo,setModulo]=useState(1);const [borradores,setBorradores]=useState({});const [aviso,setAviso]=useEstadoAlerta('', 'info');const [ocupado,setOcupado]=useState(false);
 if(!datos)return null;const p=datos.preferencias;const nota=borradores[modulo]??datos.apuntes.find(n=>n.modulo_id===modulo)?.texto??'';
 async function anotar(){setOcupado(true);try{await api.put(`/api/experiencia/apuntes/${modulo}`,{texto:nota});setAviso('Apunte guardado en tu cuenta.');}catch(e){setAviso(e.response?.data?.error||'No pudimos guardar el apunte. Tu texto se conserva.');}finally{setOcupado(false);}}
 return <section className="experiencia-tarjeta plan-personal"><h2>Tu plan de aprendizaje</h2><p>En los últimos 7 días realizaste <strong>{datos.semana.realizadas} prácticas</strong> en {datos.semana.dias} días. Tu meta es {p.meta_semanal} prácticas por semana.</p><progress max={p.meta_semanal} value={Math.min(datos.semana.realizadas,p.meta_semanal)} aria-label="Meta semanal de práctica"/>
 {siguiente&&<Link className="perfil-enlace" to={`/modulo/${siguiente.id}/contenido/${siguiente.siguiente_contenido||1}`}>Tu siguiente paso: {siguiente.nombre}</Link>}
 <div className="plan-personal__opciones"><label>Meta semanal<select value={p.meta_semanal} disabled={cargando||ocupado} onChange={async e=>{setOcupado(true);await guardar({meta_semanal:Number(e.target.value)});setOcupado(false);}}>{[1,2,3,5,7,10,14,21].map(n=><option key={n} value={n}>{n} prácticas</option>)}</select></label><label>Lectura<select value={p.tamano_texto} disabled={cargando||ocupado} onChange={async e=>{setOcupado(true);await guardar({tamano_texto:e.target.value});setOcupado(false);}}><option value="normal">Tamaño normal</option><option value="grande">Texto ampliado</option></select></label></div>
 <details><summary>Mis módulos favoritos</summary><div className="plan-personal__favoritos">{MODULOS.map(m=><label key={m.id}><input type="checkbox" checked={p.favoritos.includes(m.id)} disabled={ocupado} onChange={async e=>{setOcupado(true);await guardar({favoritos:e.target.checked?[...p.favoritos,m.id]:p.favoritos.filter(id=>id!==m.id)});setOcupado(false);}}/>{m.nombre}</label>)}</div></details>
 {!!p.favoritos.length&&<nav aria-label="Módulos favoritos">{p.favoritos.map(id=><Link key={id} to={`/modulo/${id}/contenido/1`}>{MODULOS.find(m=>m.id===id)?.nombre}</Link>)}</nav>}
 <h3>Mis apuntes privados</h3><p>Guarda tus ideas por módulo para consultarlas desde cualquier equipo. Evita escribir contraseñas o información sensible.</p><label>Módulo<select value={modulo} onChange={e=>{setModulo(Number(e.target.value));setAviso('');}}>{MODULOS.map(m=><option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label><label>Apunte<textarea rows={5} value={nota} maxLength={10000} onChange={e=>setBorradores({...borradores,[modulo]:e.target.value})}/></label><span>{nota.length}/10000</span><button className="panel-alumno__boton" disabled={ocupado} onClick={anotar}>{ocupado?'Guardando…':'Guardar apunte'}</button>{aviso&&<p role="status">{aviso}</p>}
 </section>;
}
