import {randomUUID} from 'node:crypto';
import {pool} from '../config/database.js';
export function auditoria(req,res,next) {
 const id=randomUUID();res.setHeader('X-Request-Id',id);
 res.once('finish',()=>{
  if(!req.user||!['POST','PUT','PATCH','DELETE'].includes(req.method)||!req.originalUrl.startsWith('/api/'))return;
  const ruta=req.originalUrl.split('?')[0].replace(/\/[^/]+@[^/]+/g,'/[correo]').slice(0,180);
  // Guarda quién realizó la operación y su resultado; nunca claves, mensajes ni cuerpos de formularios.
  pool.query('INSERT INTO auditoria_acciones(actor_id,rol,metodo,ruta,estado,solicitud_id) VALUES(?,?,?,?,?,?)',
   [req.user.id??null,req.user.rol||req.user.role||'desconocido',req.method,ruta,res.statusCode,id]).catch(e=>console.error('No se registró auditoría:',e.code));
 });next();
}
