import express from 'express';
import { readFileSync } from 'node:fs';
import { pool } from '../config/database.js';
import { verifyToken, verifyAlumno } from '../middleware/auth.js';
import { alumnoActual } from '../middleware/alumnoActual.js';
import { catalogo } from '../services/catalogo.js';
const materiales=JSON.parse(readFileSync(new URL('../../RedesSociales/Comecyt/RedesSociales/src/curso/repasoModulos.json',import.meta.url),'utf8'));
const simuladores=JSON.parse(readFileSync(new URL('../../RedesSociales/Comecyt/RedesSociales/src/curso/simuladoresRepaso.json',import.meta.url),'utf8'));
const router=express.Router();router.use(verifyToken,verifyAlumno,alumnoActual);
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
 if(typeof evento_id!=='string'||!/^[a-f0-9-]{36}$/i.test(evento_id)||!ids.has(modulo_id)||!['sopa','preguntas','tarjetas','parejas','simulador'].includes(actividad)||!['guiado','reto'].includes(nivel))return res.status(400).json({error:'La actividad no es válida.'});
 let aciertos=null,total=null,reforzar=[];
 if(actividad==='preguntas'||actividad==='simulador'){
  const m=materiales[modulo_id];const preguntas=actividad==='simulador'?simuladores[modulo_id].pasos:[...m.conceptos.slice(0,3).map((c,i)=>({correcta:i,opciones:m.conceptos,explicacion:c.definicion,pregunta:c.palabra})),m.caso];
  if(!Array.isArray(respuestas)||respuestas.length!==preguntas.length||respuestas.some((r,i)=>!Number.isInteger(r)||r<0||r>=preguntas[i].opciones.length))return res.status(400).json({error:'Completa todas las decisiones antes de guardar.'});
  total=preguntas.length;aciertos=respuestas.filter((r,i)=>r===preguntas[i].correcta).length;reforzar=preguntas.filter((p,i)=>p.correcta!==respuestas[i]).map(p=>p.explicacion);
 }
 const [[anterior]]=await pool.query('SELECT alumno_id,modulo_id,actividad FROM practica_alumno WHERE evento_id=?',[evento_id]);
 if(anterior)return res.status(anterior.alumno_id===req.alumno.alumno_id&&anterior.modulo_id===modulo_id&&anterior.actividad===actividad?200:409).json({repetido:true});
 try{await pool.query('INSERT INTO practica_alumno(evento_id,alumno_id,modulo_id,actividad,nivel,aciertos,total,reforzar) VALUES(?,?,?,?,?,?,?,?)',[evento_id,req.alumno.alumno_id,modulo_id,actividad,nivel,aciertos,total,JSON.stringify(reforzar)]);}catch(e){if(e.code==='ER_DUP_ENTRY')return res.status(409).json({error:'Esta actividad ya fue enviada. Actualiza tus resultados.'});throw e;}
 res.status(201).json({guardado:true,aciertos,total,reforzar});
});
export default router;
