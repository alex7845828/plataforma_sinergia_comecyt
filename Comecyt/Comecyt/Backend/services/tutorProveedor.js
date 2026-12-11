export class ErrorTutor extends Error {
 constructor(codigo, mensaje, status=503){super(mensaje);this.codigo=codigo;this.status=status;}
}
function errorProveedor(status, retryAfter) {
 const segundos = Number(retryAfter);
 const fecha = Date.parse(retryAfter);
 const espera = Math.min(300, Math.max(1, Number.isFinite(segundos) && segundos > 0 ? Math.ceil(segundos) : Number.isFinite(fecha) ? Math.ceil((fecha - Date.now()) / 1000) : 60));
 if(status===401||status===403)return new ErrorTutor('CONFIGURACION_PROVEEDOR','La conexión del tutor necesita revisión por el administrador.');
 if(status===402)return new ErrorTutor('CUOTA_PROVEEDOR','El proveedor no tiene cuota disponible. Contacta al administrador.',429);
 if(status===429)return Object.assign(new ErrorTutor('CUOTA_PROVEEDOR','El proveedor está ocupado o su cuota se agotó. Tu pregunta se conserva; vuelve a intentarlo más tarde.',429),{reintentarEn:espera});
 return new ErrorTutor('PROVEEDOR_NO_DISPONIBLE','No se pudo conectar con el proveedor del tutor. Tu pregunta se conserva.');
}
// El router evita depender de un modelo gratuito que puede retirarse.
export async function consultarTutor(messages,{fetchImpl=fetch,timeoutMs=30000,signal,apiKey=process.env.OPENROUTER_API_KEY,model=process.env.OPENROUTER_MODEL?.trim()||'openrouter/free'}={}){
 if(!apiKey?.trim())throw new ErrorTutor('CONFIGURACION_PROVEEDOR','Falta configurar la conexión del tutor.');
 const cancelado=()=>new ErrorTutor('CONSULTA_CANCELADA','Consulta cancelada. Tu pregunta se conserva.',499);
 if(signal?.aborted)throw cancelado();
 const inicio=Date.now();
 for(let intento=0;intento<2;intento++){
  const control=new AbortController();let timer;let reintentable=true;
  const restante=Math.max(1,timeoutMs-(Date.now()-inicio));
  const limite=new Promise((_,reject)=>{timer=setTimeout(()=>{reject(new ErrorTutor('TIEMPO_AGOTADO','El tutor tardó demasiado. Tu pregunta se conserva; puedes reintentar.',504));control.abort();},Math.min(restante,intento===0?Math.ceil(timeoutMs/2):restante));});
  let cancelar;
  const cancelacion=new Promise((_,reject)=>{cancelar=()=>{control.abort();reject(cancelado());};signal?.addEventListener('abort',cancelar,{once:true});if(signal?.aborted)cancelar();});
  try{
   return await Promise.race([limite,cancelacion,(async()=>{
    const r=await fetchImpl('https://openrouter.ai/api/v1/chat/completions',{method:'POST',signal:control.signal,headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify({model:intento===0?model:'openrouter/free',stream:false,max_tokens:3000,messages})});
    if(!r.ok){reintentable=[404,408].includes(r.status)||r.status>=500;throw errorProveedor(r.status,r.headers?.get('retry-after'));}
    const data=await r.json();const texto=data?.choices?.[0]?.message?.content;
    if(data?.error){const status=Number(data.error.code)||503;reintentable=[404,408].includes(status)||status>=500;throw errorProveedor(status);}
    if(typeof texto!=='string'||!texto.trim())throw new ErrorTutor('RESPUESTA_VACIA','El modelo terminó sin enviar una respuesta visible. Tu pregunta se conserva; puedes reintentar.');
    const visible=texto.trim();
    return data.choices[0].finish_reason==='length'||visible.length>5000 ? visible.slice(0,4850)+'\n\nLa respuesta alcanzó su límite de extensión. Puedes pedirme que continúe.' : visible;
   })()]);
  }catch(error){
   if(signal?.aborted)throw cancelado();
   if(intento===1||!reintentable||Date.now()-inicio>=timeoutMs)throw error instanceof ErrorTutor?error:new ErrorTutor('CONEXION','No se pudo conectar con el tutor. Tu pregunta se conserva; puedes reintentar.');
  }finally{signal?.removeEventListener('abort',cancelar);clearTimeout(timer);control.abort();}
 }
}
