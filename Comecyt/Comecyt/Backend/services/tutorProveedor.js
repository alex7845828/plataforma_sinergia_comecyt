export class ErrorTutor extends Error {
 constructor(codigo, mensaje, status=503){super(mensaje);this.codigo=codigo;this.status=status;}
}
export async function consultarTutor(messages,{fetchImpl=fetch,timeoutMs=30000,apiKey=process.env.OPENROUTER_API_KEY}={}){
 const control=new AbortController();let timer;
 const limite=new Promise((_,reject)=>{timer=setTimeout(()=>{control.abort();reject(new ErrorTutor('TIEMPO_AGOTADO','El tutor tardó demasiado. Tu pregunta se conserva; puedes reintentar.',504));},timeoutMs);});
 try{
 return await Promise.race([limite,(async()=>{
 const r=await fetchImpl('https://openrouter.ai/api/v1/chat/completions',{method:'POST',signal:control.signal,headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify({model:'recursive/flint-v1.0:free',stream:false,max_tokens:3000,messages})});
 if(!r.ok)throw new ErrorTutor(r.status===429?'CUOTA_PROVEEDOR':'PROVEEDOR_NO_DISPONIBLE',r.status===429?'El proveedor gratuito está ocupado o su cuota se agotó. Inténtalo más tarde.':'No se pudo conectar con el proveedor del tutor.',r.status===429?429:503);
 const data=await r.json();const texto=data.choices?.[0]?.message?.content;
 if(data.error||typeof texto!=='string'||!texto.trim())throw new ErrorTutor('RESPUESTA_VACIA','El modelo terminó sin enviar una respuesta visible. Puedes reintentar.');
 return texto.trim().slice(0,5000);
 })()]);
 }finally{clearTimeout(timer);control.abort();}
}
