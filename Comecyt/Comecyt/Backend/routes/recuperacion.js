import express from 'express';
import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import { pool } from '../config/database.js';
import { limitarAcceso } from '../middleware/limitarAcceso.js';
const router=express.Router();
const generico={mensaje:'Si los datos corresponden a una cuenta, administración recibirá la solicitud. Contacta al responsable para verificar tu identidad y obtener un código temporal.'};
router.post('/recuperacion',limitarAcceso({limite:20,minutos:60,ambito:'recuperacion'}),async(req,res)=>{
 const correo=typeof req.body.correo==='string'?req.body.correo.trim().toLowerCase():'';
 if(!correo||correo.length>150)return res.status(400).json({error:'Indica el correo de tu cuenta.'});
 // La respuesta pública es idéntica exista o no la cuenta; no revela su rol.
 for(const [rol,tabla,columna] of [['alumno','ALUMNO','alumno_id'],['docente','DOCENTE','docente_id']]){
 const [[cuenta]]=await pool.query(`SELECT ${columna} AS id FROM ${tabla} WHERE correo=?`,[correo]);
 if(cuenta){const [[existe]]=await pool.query("SELECT solicitud_id FROM recuperaciones_acceso WHERE rol=? AND cuenta_id=? AND estado IN ('pendiente','emitido') AND (estado='pendiente' OR expira_en>NOW()) LIMIT 1",[rol,cuenta.id]);
 if(!existe)await pool.query('INSERT INTO recuperaciones_acceso(rol,cuenta_id,correo) VALUES(?,?,?)',[rol,cuenta.id,correo]);}
 }
 res.status(202).json(generico);
});
router.post('/restablecer',limitarAcceso({limite:30,minutos:60,ambito:'restablecer'}),async(req,res)=>{
 const {codigo,contraseña}=req.body;
 if(typeof codigo!=='string'||codigo.length<32||codigo.length>128||typeof contraseña!=='string'||contraseña.length<8||Buffer.byteLength(contraseña)>72)return res.status(400).json({error:'Escribe el código completo y una contraseña de al menos 8 caracteres y hasta 72 bytes.'});
 const hash=createHash('sha256').update(codigo.trim()).digest('hex');const db=await pool.getConnection();
 try{await db.beginTransaction();const [[solicitud]]=await db.query("SELECT * FROM recuperaciones_acceso WHERE token_hash=? AND estado='emitido' AND expira_en>NOW() FOR UPDATE",[hash]);
 if(!solicitud){await db.rollback();return res.status(400).json({error:'El código no es válido, ya fue usado o venció.'});}
 const tabla=solicitud.rol==='alumno'?'ALUMNO':'DOCENTE',columna=solicitud.rol==='alumno'?'alumno_id':'docente_id';
 const [actualizado]=await db.query(`UPDATE ${tabla} SET contraseña=? WHERE ${columna}=? AND correo=?`,[await bcrypt.hash(contraseña,12),solicitud.cuenta_id,solicitud.correo]);
 if(!actualizado.affectedRows){await db.rollback();return res.status(409).json({error:'La cuenta cambió. Solicita un código nuevo.'});}
 await db.query("UPDATE recuperaciones_acceso SET estado='usado',resuelto_en=NOW(),token_hash=NULL WHERE solicitud_id=?",[solicitud.solicitud_id]);
 await db.query('INSERT INTO sesiones_version(rol,cuenta_id,version) VALUES(?,?,1) ON DUPLICATE KEY UPDATE version=version+1',[solicitud.rol,solicitud.cuenta_id]);
 await db.commit();res.json({mensaje:'Contraseña actualizada. Inicia sesión con tu nueva contraseña.'});
 }catch(error){await db.rollback();throw error;}finally{db.release();}
});
export default router;
