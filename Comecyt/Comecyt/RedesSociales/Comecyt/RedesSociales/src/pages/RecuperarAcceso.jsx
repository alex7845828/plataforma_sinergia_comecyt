import useEstadoAlerta from '../hooks/useEstadoAlerta';
import {Link} from 'react-router-dom';
import {useState} from 'react';
import api from '../context/api';
import MarcoAcceso from '../Components/common/MarcoAcceso';
import CampoClave from '../Components/common/CampoClave';
export default function RecuperarAcceso(){
 const [modo,cambiar]=useState(false),[aviso,informar]=useEstadoAlerta('', 'info'),[error,setError]=useEstadoAlerta('', 'error'),[ocupado,bloquear]=useState(false),[listo,setListo]=useState(false);
 async function enviar(e){
  e.preventDefault();if(ocupado)return;const forma=e.currentTarget;const datos=Object.fromEntries(new FormData(forma));setError('');informar('');
  if(modo){datos.codigo=datos.codigo.trim();if(datos.contraseña!==datos.confirmacion){setError('Las contraseñas no coinciden. Revisa ambos campos.');return;}if(new TextEncoder().encode(datos.contraseña).length>72){setError('La contraseña es demasiado larga. Usa hasta 72 bytes; las letras con acento y símbolos pueden ocupar más de uno.');return;}delete datos.confirmacion;}
  bloquear(true);
  try{const {data}=await api.post('/api/auth/'+(modo?'restablecer':'recuperacion'),datos);if(typeof data?.mensaje!=='string')throw new Error('Respuesta inválida');informar(data.mensaje);if(modo){forma.reset();setListo(true);}}
  catch(err){setError(err.response?.data?.error||'No pudimos conectar. Tus datos siguen aquí; vuelve a intentarlo.');}finally{bloquear(false);}
 }
 return <MarcoAcceso tituloId="titulo-recuperar"><h2 id="titulo-recuperar">{listo?'Tu contraseña está actualizada':'Recupera tu acceso'}</h2><p className="acceso-agora__indicacion">{modo?'Usa el código temporal que te entregó el responsable de la plataforma.':'Escribe el correo con el que te registraste. Identificaremos tu cuenta automáticamente.'}</p>
 {error&&<p className="acceso-agora__alerta" role="alert">{error}</p>}{aviso&&<p className="acceso-agora__alerta acceso-agora__alerta--exito" role="status">{aviso}</p>}
 {!listo&&<><form className="acceso-agora__formulario" onSubmit={enviar} key={String(modo)} aria-busy={ocupado}><fieldset disabled={ocupado} style={{border:0,padding:0,margin:0,display:'grid',gap:12,minWidth:0}}>
 {modo?<><label htmlFor="codigo">Código temporal</label><input id="codigo" name="codigo" required minLength={32} maxLength={128} autoComplete="one-time-code" spellCheck={false}/><CampoClave id="nueva-clave" name="contraseña" etiqueta="Nueva contraseña" autoComplete="new-password" minLength={8}/><CampoClave id="confirmar-clave" name="confirmacion" etiqueta="Confirma tu contraseña" autoComplete="new-password" minLength={8}/><small>Usa al menos 8 caracteres. El código solo puede utilizarse una vez.</small></>:<><label htmlFor="correo-recuperar">Correo electrónico</label><input id="correo-recuperar" name="correo" type="email" required maxLength={150} autoComplete="email" autoCapitalize="none"/><p>Después de solicitar la recuperación, contacta al responsable para verificar tu identidad y recibir el código. No se envía un correo automático.</p></>}
 <button className="acceso-agora__enviar" disabled={ocupado}>{ocupado?'Procesando…':modo?'Guardar nueva contraseña':'Solicitar recuperación'}</button></fieldset></form><button className="acceso-agora__volver" disabled={ocupado} onClick={()=>{cambiar(!modo);informar('');setError('');}}>{modo?'Volver a solicitar recuperación':'Ya tengo un código'}</button></>}
 <p><Link to="/login">Volver a iniciar sesión</Link></p><details><summary>Ayuda para recuperar mi cuenta</summary><p>Si olvidaste tu correo o utilizas una cuenta administrativa, contacta al responsable de la instalación. El acceso administrativo se recupera mediante su procedimiento de renovación de clave.</p><a href="https://wa.me/527121265349" target="_blank" rel="noreferrer">Contactar por WhatsApp</a></details></MarcoAcceso>;
}
