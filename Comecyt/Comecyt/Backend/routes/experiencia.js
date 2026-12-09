import express from 'express';
import { readFileSync } from 'node:fs';
import { pool } from '../config/database.js';
import { verifyToken, verifyAlumno } from '../middleware/auth.js';
import { alumnoActual } from '../middleware/alumnoActual.js';
import { catalogo } from '../services/catalogo.js';
const materiales=JSON.parse(readFileSync(new URL('../../RedesSociales/Comecyt/RedesSociales/src/curso/repasoModulos.json',import.meta.url),'utf8'));
const simuladores=JSON.parse(readFileSync(new URL('../../RedesSociales/Comecyt/RedesSociales/src/curso/simuladoresRepaso.json',import.meta.url),'utf8'));
const router=express.Router();router.use(verifyToken,verifyAlumno,alumnoActual);
router.get('/recorrido', async (req, res) => {
  const [[estado]] = await pool.query('SELECT objetivo, correo_aprobado, proyecto FROM recorrido_alumno WHERE alumno_id=?', [req.alumno.alumno_id]);
  res.set('Cache-Control', 'no-store').json(estado ?? {});
});

router.put('/recorrido/diagnostico', async (req, res) => {
  const { objetivo, prioridad } = req.body ?? {};
  if (!['comunicar', 'emprender', 'trabajar', 'seguridad'].includes(objetivo) ||
      !['correo', 'seguridad'].includes(prioridad)) {
    return res.status(400).json({ error: 'Selecciona tu objetivo y una habilidad para practicar.' });
  }
  await pool.query('INSERT INTO recorrido_alumno (alumno_id, objetivo) VALUES (?, ?) ON DUPLICATE KEY UPDATE objetivo=VALUES(objetivo)', [req.alumno.alumno_id, objetivo]);
  res.json({ recomendado: prioridad === 'seguridad' ? 7 : { comunicar: 1, emprender: 2, trabajar: 8, seguridad: 7 }[objetivo] });
});

router.put('/recorrido/correo', async (req, res) => {
  const { destinatario, asunto, mensaje, adjunto } = req.body ?? {};
  const criterios = {
    destinatario: destinatario === 'taller@example.test',
    asunto: typeof asunto === 'string' && /inscripci[oó]n|registro/i.test(asunto) && asunto.length <= 100,
    mensaje: typeof mensaje === 'string' && mensaje.trim().length >= 20 && mensaje.length <= 500 && /\b(horario|fecha|cupo|requisitos)\b/i.test(mensaje),
    adjunto: adjunto === 'solicitud.pdf'
  };
  const aprobado = Object.values(criterios).every(Boolean);
  if (aprobado) {
    await pool.query('INSERT INTO recorrido_alumno (alumno_id, correo_aprobado) VALUES (?, TRUE) ON DUPLICATE KEY UPDATE correo_aprobado=TRUE', [req.alumno.alumno_id]);
  }
  res.json({ aprobado, criterios });
});

router.put('/recorrido/proyecto', async (req, res) => {
  const { anuncio, respuesta, organizacion } = req.body ?? {};
  if (![anuncio, respuesta, organizacion].every(texto => typeof texto === 'string' && texto.trim().length >= 20 && texto.length <= 500)) {
    return res.status(400).json({ error: 'Escribe entre 20 y 500 caracteres en cada entrega.' });
  }
  const [resultado] = await pool.query('UPDATE recorrido_alumno SET proyecto=? WHERE alumno_id=? AND correo_aprobado=TRUE', [JSON.stringify({ anuncio, respuesta, organizacion }), req.alumno.alumno_id]);
  if (!resultado.matchedRows && !resultado.affectedRows && !resultado.info?.includes('Rows matched: 1')) {
    return res.status(409).json({ error: 'Completa primero el laboratorio de correo.' });
  }
  res.json({ guardado: true });
});

const ejercicios = {
  diagnostico: { archivo: 'adjuntar', enlace: 'verificar', permiso: 'lector' },
  seguridad: { abrir: 'no', remitente: 'canal-oficial', reporte: 'reportar' },
  drive: { acceso: 'restringido', destinatario: 'equipo@example.test', permiso: 'lector' }
};

router.get('/ejercicios', async (req, res) => {
  const [resultados] = await pool.query('SELECT ejercicio, aprobado FROM ejercicios_alumno WHERE alumno_id=?', [req.alumno.alumno_id]);
  res.set('Cache-Control', 'no-store').json(resultados);
});

router.put('/ejercicios/:tipo', async (req, res) => {
  const { tipo } = req.params;
  if (!Object.hasOwn(ejercicios, tipo)) return res.sendStatus(404);
  const esperado = ejercicios[tipo];
  const campos = Object.keys(esperado);
  if (campos.some(campo => typeof req.body?.[campo] !== 'string' || !req.body[campo].trim() || req.body[campo].length > 150)) {
    return res.status(400).json({ error: 'Completa todos los campos.' });
  }
  const errores = campos.filter(campo => req.body[campo].trim().toLowerCase() !== esperado[campo]);
  const aprobado = errores.length === 0;
  await pool.query('INSERT INTO ejercicios_alumno (alumno_id, ejercicio, aprobado) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE aprobado=GREATEST(aprobado, VALUES(aprobado))', [req.alumno.alumno_id, tipo, aprobado]);
  res.json({ aprobado, errores, recomendado: tipo === 'diagnostico' ? ({ archivo: 1, enlace: 7, permiso: 8 }[errores[0]] ?? 8) : null });
});
const base={avatar:{tipo:'neutro'},meta_semanal:3,tamano_texto:'normal',favoritos:[]};
const ids=new Set(catalogo.map(m=>m.id));
function avatarValido(a){
 if(!a||!['neutro','hombre','mujer','foto'].includes(a.tipo))return false;
 if(a.tipo!=='foto')return Object.keys(a).every(k=>k==='tipo');
 const match=typeof a.src==='string'&&a.src.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+=*)$/);if(!match)return false;
 const buf=Buffer.from(match[2],'base64');if(buf.length>512*1024||buf.length<12)return false;
 return match[1]==='png'?buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):match[1]==='jpeg'?buf[0]===255&&buf[1]===216&&buf[2]===255:buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP';
}
router.get('/perfil',async(req,res)=>{
 const id=req.alumno.alumno_id;
 const [[r]]=await pool.query('SELECT preferencias,revision FROM experiencia_alumno WHERE alumno_id=?',[id]);
 const [apuntes]=await pool.query('SELECT modulo_id,texto,actualizado_en FROM apuntes_alumno WHERE alumno_id=?',[id]);
 const [[semana]]=await pool.query('SELECT COUNT(*) AS realizadas, COUNT(DISTINCT DATE(fecha)) AS dias FROM practica_alumno WHERE alumno_id=? AND fecha>=DATE_SUB(NOW(),INTERVAL 7 DAY)',[id]);
 res.set('Cache-Control','no-store').json({preferencias:r?{...base,...JSON.parse(r.preferencias)}:base,revision:r?.revision??0,apuntes,semana});
});
router.put('/perfil',async(req,res)=>{
 const {revision,...cambios}=req.body||{};
 const permitidas=['avatar','meta_semanal','tamano_texto','favoritos'];
 if(!Number.isInteger(revision)||Object.keys(cambios).some(k=>!permitidas.includes(k))||
 ('avatar'in cambios&&!avatarValido(cambios.avatar))||('meta_semanal'in cambios&&(!Number.isInteger(cambios.meta_semanal)||cambios.meta_semanal<1||cambios.meta_semanal>21))||
 ('tamano_texto'in cambios&&!['normal','grande'].includes(cambios.tamano_texto))||('favoritos'in cambios&&(!Array.isArray(cambios.favoritos)||cambios.favoritos.length>11||cambios.favoritos.some(id=>!ids.has(id)))))return res.status(400).json({error:'Revisa las preferencias y el formato de la imagen (máximo 512 KB).'});
 const db=await pool.getConnection();try{await db.beginTransaction();await db.query('INSERT IGNORE INTO experiencia_alumno(alumno_id,preferencias) VALUES(?,?)',[req.alumno.alumno_id,JSON.stringify(base)]);
 const [[r]]=await db.query('SELECT preferencias,revision FROM experiencia_alumno WHERE alumno_id=? FOR UPDATE',[req.alumno.alumno_id]);
 if(r.revision!==revision){await db.rollback();return res.status(409).json({error:'Tus preferencias cambiaron en otro dispositivo. Actualiza y vuelve a intentar.'});}
 const preferencias={...JSON.parse(r.preferencias),...cambios};if(preferencias.favoritos)preferencias.favoritos=[...new Set(preferencias.favoritos)];
 await db.query('UPDATE experiencia_alumno SET preferencias=?,revision=revision+1 WHERE alumno_id=?',[JSON.stringify(preferencias),req.alumno.alumno_id]);await db.commit();res.json({preferencias,revision:revision+1});
 }catch(e){await db.rollback();throw e;}finally{db.release();}
});
router.put('/apuntes/:modulo',async(req,res)=>{
 const modulo=Number(req.params.modulo);if(!ids.has(modulo)||typeof req.body.texto!=='string'||req.body.texto.length>10000)return res.status(400).json({error:'Selecciona un módulo y escribe hasta 10 000 caracteres.'});
 await pool.query('INSERT INTO apuntes_alumno(alumno_id,modulo_id,texto) VALUES(?,?,?) ON DUPLICATE KEY UPDATE texto=VALUES(texto)',[req.alumno.alumno_id,modulo,req.body.texto]);res.json({guardado:true});
});
router.get('/repaso',async(req,res)=>{
 const [eventos]=await pool.query('SELECT modulo_id,actividad,nivel,aciertos,total,reforzar,fecha FROM practica_alumno WHERE alumno_id=? ORDER BY fecha DESC LIMIT 500',[req.alumno.alumno_id]);
 const grupos=new Map();for(const e of eventos){const k=`${e.modulo_id}:${e.actividad}`;if(!grupos.has(k))grupos.set(k,{...e,repeticiones:0,reforzar:JSON.parse(e.reforzar)});grupos.get(k).repeticiones++;}
 const actividades=[...grupos.values()].map(e=>{const dias=e.total&&e.aciertos/e.total<.75?1:[1,3,7,14][Math.min(e.repeticiones-1,3)];return {...e,proximo_repaso:new Date(new Date(e.fecha).getTime()+dias*86400000).toISOString()};});
 res.set('Cache-Control','no-store').json({actividades});
});
router.post('/repaso',async(req,res)=>{
 const {evento_id,modulo_id,actividad,nivel='guiado',respuestas}=req.body||{};
 if(typeof evento_id!=='string'||!/^[a-f0-9-]{36}$/i.test(evento_id)||!ids.has(modulo_id)||!['sopa','preguntas','tarjetas','parejas','simulador','memorama'].includes(actividad)||!['guiado','reto'].includes(nivel))return res.status(400).json({error:'La actividad no es válida.'});
 let aciertos=null,total=null,reforzar=[];
 if(actividad==='preguntas'||actividad==='simulador'){
  const m=materiales[modulo_id];const preguntas=actividad==='simulador'?simuladores[modulo_id].pasos:[...m.conceptos.slice(0,3).map((c,i)=>({correcta:i,opciones:m.conceptos,explicacion:c.definicion,pregunta:c.palabra})),m.caso];
  if(!Array.isArray(respuestas)||respuestas.length!==preguntas.length||respuestas.some((r,i)=>!Number.isInteger(r)||r<0||r>=preguntas[i].opciones.length))return res.status(400).json({error:'Completa todas las decisiones antes de guardar.'});
  total=preguntas.length;aciertos=respuestas.filter((r,i)=>r===preguntas[i].correcta).length;reforzar=preguntas.filter((p,i)=>p.correcta!==respuestas[i]).map(p=>p.explicacion);
 }
 async function respuestaRepetida() {
   const [[anterior]] = await pool.query(
     'SELECT alumno_id,modulo_id,actividad,nivel,aciertos,total,reforzar FROM practica_alumno WHERE evento_id=?',
     [evento_id]
   );
   const igual = anterior && anterior.alumno_id === req.alumno.alumno_id &&
     anterior.modulo_id === modulo_id && anterior.actividad === actividad &&
     anterior.nivel === nivel && anterior.aciertos === aciertos && anterior.total === total &&
     anterior.reforzar === JSON.stringify(reforzar);
   return res.status(igual ? 200 : 409).json(igual
     ? { repetido: true, guardado: true, aciertos, total, reforzar }
     : { error: 'El identificador ya corresponde a otra práctica.' });
 }
 try {
   await pool.query('INSERT INTO practica_alumno(evento_id,alumno_id,modulo_id,actividad,nivel,aciertos,total,reforzar) VALUES(?,?,?,?,?,?,?,?)',
     [evento_id,req.alumno.alumno_id,modulo_id,actividad,nivel,aciertos,total,JSON.stringify(reforzar)]);
 } catch (error) {
   if (error.code === 'ER_DUP_ENTRY') return respuestaRepetida();
   throw error;
 }
 res.status(201).json({guardado:true,aciertos,total,reforzar});
});
export default router;
