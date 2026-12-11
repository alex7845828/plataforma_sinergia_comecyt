import {crearDisponibilidadTutor} from '../services/disponibilidadTutor.js';
import {instruccionesTutor} from '../services/tutorInstrucciones.js';
import express from 'express';
import {consultarTutor} from '../services/tutorProveedor.js';
import {pool} from '../config/database.js';
import {verifyToken,verifyAlumno} from '../middleware/auth.js';
import {alumnoActual} from '../middleware/alumnoActual.js';
import {materialLeccion,materialTutorVigente} from '../services/materialTutor.js';
import {estadoTutor,reservarConsulta,terminarConsulta} from '../services/tutorPersistencia.js';
const modos={explicar:'Explica con pasos breves y un ejemplo cotidiano.',pistas:'Guía con una pista y una pregunta; ayuda al alumno a razonar antes de revelar la solución.',revisar:'Da retroalimentación específica: qué está bien, qué debe corregir y cómo comprobarlo.'};
export function crearRouterTutor({db=pool,consultar=consultarTutor}={}) {
 const router=express.Router();let activos=0;let ultimoFallo=null;const disponibilidad=crearDisponibilidadTutor();
 router.use(verifyToken,verifyAlumno,alumnoActual);
 router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
 router.get('/estado',async(req,res)=>{
 const estado=await estadoTutor(db,req.alumno.alumno_id);
 const configurado=Boolean(process.env.OPENROUTER_API_KEY?.trim());
 const pausa=disponibilidad.estado();
 res.json({...estado,configurado,disponible:configurado&&estado.restantes>0&&!pausa.reintentar_en,
 estado:!configurado?'sin_configurar':pausa.reintentar_en?'pausa_proveedor':estado.restantes?'listo_para_consultar':'limite_alumno',
 nota:configurado?'La respuesta depende de la disponibilidad y cuota del proveedor.':'Falta configurar la conexión del tutor.',
 ...pausa,ultimo_fallo:ultimoFallo});
 });
 router.put('/preferencias',async(req,res)=>{if(typeof req.body?.guardar_historial!=='boolean')return res.status(400).json({error:'Preferencia no válida.'});const id=req.alumno.alumno_id;const cx=await db.getConnection();try{await cx.beginTransaction();await cx.query('INSERT INTO preferencias_tutor(alumno_id,guardar_historial) VALUES(?,?) ON DUPLICATE KEY UPDATE guardar_historial=VALUES(guardar_historial)',[id,req.body?.guardar_historial]);if(!req.body?.guardar_historial)await cx.query('UPDATE consultas_tutor SET pregunta=NULL,respuesta=NULL WHERE alumno_id=?',[id]);await cx.commit();res.json({guardar_historial:req.body?.guardar_historial});}catch(e){await cx.rollback();throw e;}finally{cx.release();}});
 router.get('/historial/:modulo/:numero',async(req,res)=>{if(!materialLeccion(req.params.modulo,req.params.numero))return res.status(404).json({error:'Lección no encontrada.'});const [rows]=await db.query(`SELECT consulta_id,pregunta,respuesta,valoracion,creado_en FROM consultas_tutor WHERE alumno_id=? AND modulo_id=? AND numero=? AND estado='respondido' AND pregunta IS NOT NULL AND creado_en>DATE_SUB(NOW(),INTERVAL 30 DAY) ORDER BY creado_en DESC LIMIT 30`,[req.alumno.alumno_id,req.params.modulo,req.params.numero]);res.json({consultas:rows.reverse()});});
 router.delete('/historial/:modulo/:numero',async(req,res)=>{await db.query('UPDATE consultas_tutor SET pregunta=NULL,respuesta=NULL WHERE alumno_id=? AND modulo_id=? AND numero=?',[req.alumno.alumno_id,req.params.modulo,req.params.numero]);res.json({borrado:true});});
 router.put('/valoracion/:id',async(req,res)=>{if(![1,-1].includes(req.body?.valoracion))return res.status(400).json({error:'Valoración no válida.'});const [r]=await db.query("UPDATE consultas_tutor SET valoracion=? WHERE consulta_id=? AND alumno_id=? AND estado='respondido'",[req.body?.valoracion,req.params.id,req.alumno.alumno_id]);res.status(r.affectedRows?200:404).json(r.affectedRows?{guardado:true}:{error:'Respuesta no encontrada.'});});
 router.get('/aprendizaje',async(req,res)=>{const [rows]=await db.query('SELECT modulo_id,numero,favorito,nota,actualizado_en FROM apuntes_lecciones WHERE alumno_id=? ORDER BY actualizado_en DESC',[req.alumno.alumno_id]);res.json({lecciones:rows});});
 router.put('/aprendizaje/:modulo/:numero',async(req,res)=>{if(!materialLeccion(req.params.modulo,req.params.numero))return res.status(404).json({error:'Lección no encontrada.'});if(typeof req.body?.favorito!=='boolean'||typeof req.body?.nota!=='string'||req.body?.nota.length>3000)return res.status(400).json({error:'Escribe una nota de hasta 3000 caracteres.'});await db.query('INSERT INTO apuntes_lecciones(alumno_id,modulo_id,numero,favorito,nota) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE favorito=VALUES(favorito),nota=VALUES(nota)',[req.alumno.alumno_id,req.params.modulo,req.params.numero,req.body?.favorito,req.body?.nota]);res.json({guardado:true});});
 router.post('/',async(req,res)=>{
 const {modulo_id,numero,mensaje,historial=[],modo='explicar'}=req.body||{};const material=materialLeccion(modulo_id,numero);
 if(!material||!Object.hasOwn(modos,modo)||typeof mensaje!=='string'||!mensaje.trim()||mensaje.length>1500||!Array.isArray(historial)||historial.length>10||historial.some(m=>!m||!['user','assistant'].includes(m.role)||typeof m.content!=='string'||m.content.length>5000)||historial.reduce((total,m)=>total+m.content.length,0)>20000)return res.status(400).json({error:'Revisa la pregunta y selecciona una lección de aprendizaje. El tutor no está disponible en exámenes.'});
 if(!process.env.OPENROUTER_API_KEY?.trim())return res.status(503).json({error:'Falta configurar la conexión del tutor.'});
 const pausa=disponibilidad.estado();
 if(pausa.reintentar_en)return res.set('Retry-After',String(pausa.reintentar_en)).status(503).json({error:'El proveedor del tutor está temporalmente en pausa. Tu pregunta se conserva.',codigo:pausa.codigo,reintentar_en:pausa.reintentar_en});
 if(activos>=3)return res.set('Retry-After','5').status(429).json({error:'El tutor está atendiendo otras consultas. Intenta en unos segundos.',codigo:'TUTOR_OCUPADO',reintentar_en:5});
 activos++;let reserva;const inicio=Date.now();const control=new AbortController();const desconectar=()=>{if(!res.writableEnded)control.abort();};res.on('close',desconectar);
 try{const materialVigente=await materialTutorVigente(db,material);
 reserva=await reservarConsulta(db,{id:req.alumno.alumno_id,modulo:material.modulo_id,numero:material.numero,modo});if(reserva.error)return res.set('Retry-After',String(reserva.reintentar_en)).status(reserva.status).json(reserva);
 if(control.signal.aborted)throw Object.assign(new Error('Consulta cancelada.'),{codigo:'CONSULTA_CANCELADA',status:499});
 let respuesta;
 try{respuesta=await consultar([{role:'system',content:instruccionesTutor(materialVigente,modo)},...historial.map(m=>({role:m.role,content:m.content})),{role:'user',content:mensaje.trim()}],{signal:control.signal});disponibilidad.exito();}
 catch(error){disponibilidad.fallo(error);throw error;}
 if(typeof respuesta!=='string'||!respuesta.trim())throw Object.assign(new Error('El proveedor no envió una respuesta visible. Tu pregunta se conserva.'),{codigo:'RESPUESTA_VACIA',status:503});
 await terminarConsulta(db,reserva.consulta_id,{estado:'respondido',pregunta:mensaje.trim(),respuesta,guardar:reserva.guardar_historial});ultimoFallo=null;console.info('[TUTOR]',JSON.stringify({estado:'respondido',duracion_ms:Date.now()-inicio}));
 if(!res.destroyed)res.json({respuesta,consulta_id:reserva.consulta_id,fuente:material.titulo,fuentes:materialVigente.fuentes,revision:material.revision,revision_publicada:materialVigente.complemento_publicado?.revision_id??null});
 }catch(error){
 if(reserva?.consulta_id)await terminarConsulta(db,reserva.consulta_id,{estado:'fallido'}).catch(e=>console.error('[TUTOR] No se pudo finalizar la consulta:',e.code||'BASE_DE_DATOS'));
 if(error.codigo!=='CONSULTA_CANCELADA')ultimoFallo={codigo:error.codigo||'CONEXION',fecha:new Date().toISOString()};
 const pausa=disponibilidad.estado();
 if(!res.destroyed){
 if(pausa.reintentar_en)res.set('Retry-After',String(pausa.reintentar_en));
 res.status(error.status||503).json({error:error.codigo?error.message:'No se pudo obtener o guardar la respuesta. Tu pregunta se conserva; inténtalo más tarde.',codigo:error.codigo||'CONEXION',reintentar_en:pausa.reintentar_en});
 }
 }finally{res.removeListener('close',desconectar);activos--;}
 });return router;
}
export default crearRouterTutor();
