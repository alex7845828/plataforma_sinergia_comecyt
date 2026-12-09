import {createHmac,timingSafeEqual} from 'node:crypto';
export function origenPermitido(origin){
 if(!origin)return true;
 const permitidos=new Set(['https://comecyt.vercel.app','https://comecyt-wb2i.vercel.app',...(process.env.CORS_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean)]);
 if(permitidos.has(origin))return true;
 try{const url=new URL(origin);return process.env.NODE_ENV!=='production'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&['http:','https:'].includes(url.protocol);}catch{return false;}
}
export function cabecerasSeguras(req,res,next){
 res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()'});
 if(req.path.startsWith('/api/'))res.set('Cache-Control','no-store');
 next();
}
export function verificarWebhook(req,res,next){
 const secret=process.env.WHATSAPP_APP_SECRET;
 if(!secret)return res.status(503).json({error:'El webhook necesita configurar su firma.'});
 const firma=req.get('x-hub-signature-256')||'';
 if(!/^sha256=[a-f0-9]{64}$/.test(firma)||!Buffer.isBuffer(req.rawBody))return res.sendStatus(403);
 const esperada=createHmac('sha256',secret).update(req.rawBody).digest();
 if(!timingSafeEqual(Buffer.from(firma.slice(7),'hex'),esperada))return res.sendStatus(403);
 next();
}
