import express from 'express';
import {randomBytes,createHash} from 'node:crypto';
import {pool} from '../config/database.js';
import {verifyToken,verifyAdmin,verifyDocenteOAdmin,verifyDocente,verifyAlumno} from '../middleware/auth.js';
import {alumnoActual} from '../middleware/alumnoActual.js';
import {esAdmin,puedeAcompanar} from '../services/alcanceDocente.js';
const router=express.Router();router.use(verifyToken);
router.get('/mi-retroalimentacion',verifyAlumno,alumnoActual,async(req,res)=>{
 const [r]=await pool.query("SELECT r.retroalimentacion_id,r.mensaje,r.creado_en,CONCAT(d.nombre,' ',d.apellido) AS docente FROM retroalimentacion_alumno r JOIN DOCENTE d ON d.docente_id=r.docente_id WHERE r.alumno_id=? ORDER BY r.creado_en DESC LIMIT 50",[req.alumno.alumno_id]);res.json(r);
});
router.use(verifyDocenteOAdmin);
router.get('/grupos',async(req,res)=>{
 const admin=esAdmin(req.user);const [grupos]=await pool.query(`SELECT g.*,CONCAT(d.nombre,' ',d.apellido) AS docente FROM grupos_aprendizaje g JOIN DOCENTE d ON d.docente_id=g.docente_id ${admin?'':'WHERE g.docente_id=?'} ORDER BY g.nombre`,admin?[]:[req.user.id]);
 const [alumnos]=await pool.query(`SELECT ga.grupo_id,a.alumno_id,a.nombre,a.apellido,a.correo FROM grupo_alumnos ga JOIN ALUMNO a ON a.alumno_id=ga.alumno_id JOIN grupos_aprendizaje g ON g.grupo_id=ga.grupo_id ${admin?'':'WHERE g.docente_id=?'} ORDER BY a.nombre`,admin?[]:[req.user.id]);
 res.json(grupos.map(g=>({...g,alumnos:alumnos.filter(a=>a.grupo_id===g.grupo_id)})));
});
router.get('/catalogos',verifyAdmin,async(req,res)=>{
 const [alumnos]=await pool.query('SELECT alumno_id,nombre,apellido,correo FROM ALUMNO ORDER BY nombre');const [docentes]=await pool.query('SELECT docente_id,nombre,apellido FROM DOCENTE ORDER BY nombre');res.json({alumnos,docentes});
});
router.post('/grupos',verifyAdmin,async(req,res)=>{
 const {nombre,docente_id}=req.body;if(typeof nombre!=='string'||!nombre.trim()||nombre.length>100||!Number.isInteger(Number(docente_id))||Number(docente_id)<1)return res.status(400).json({error:'Indica nombre y docente del grupo.'});
 const [[docente]]=await pool.query('SELECT docente_id FROM DOCENTE WHERE docente_id=?',[docente_id]);if(!docente)return res.status(404).json({error:'Docente no encontrado.'});
 const [r]=await pool.query('INSERT INTO grupos_aprendizaje(nombre,docente_id) VALUES(?,?)',[nombre.trim(),docente_id]);res.status(201).json({grupo_id:r.insertId});
});
router.put('/grupos/:id/alumnos',verifyAdmin,async(req,res)=>{
 const {alumnos}=req.body;if(!Array.isArray(alumnos)||alumnos.length>1000||alumnos.some(a=>!Number.isInteger(a)||a<1)||new Set(alumnos).size!==alumnos.length)return res.status(400).json({error:'La lista de alumnos no es válida.'});
 const db=await pool.getConnection();try{await db.beginTransaction();const [[grupo]]=await db.query('SELECT grupo_id FROM grupos_aprendizaje WHERE grupo_id=? FOR UPDATE',[req.params.id]);if(!grupo){await db.rollback();return res.status(404).json({error:'Grupo no encontrado.'});}
 if(alumnos.length){const [existen]=await db.query('SELECT alumno_id FROM ALUMNO WHERE alumno_id IN (?)',[alumnos]);if(existen.length!==alumnos.length){await db.rollback();return res.status(400).json({error:'Algún alumno ya no existe.'});}}
 await db.query('DELETE FROM grupo_alumnos WHERE grupo_id=?',[grupo.grupo_id]);if(alumnos.length)await db.query('INSERT INTO grupo_alumnos(grupo_id,alumno_id) VALUES ?',[alumnos.map(id=>[grupo.grupo_id,id])]);await db.commit();res.json({mensaje:'Grupo actualizado.'});
 }catch(error){await db.rollback();throw error;}finally{db.release();}
});
router.get('/alumnos/:id/retroalimentacion',async(req,res)=>{
 if(!await puedeAcompanar(pool,req.user,req.params.id))return res.status(403).json({error:'Alumno no asignado.'});
 const [r]=await pool.query("SELECT r.retroalimentacion_id,r.mensaje,r.creado_en,CONCAT(d.nombre,' ',d.apellido) AS docente FROM retroalimentacion_alumno r JOIN DOCENTE d ON d.docente_id=r.docente_id WHERE r.alumno_id=? ORDER BY r.creado_en DESC LIMIT 50",[req.params.id]);res.json(r);
});
router.post('/alumnos/:id/retroalimentacion',verifyDocente,async(req,res)=>{
 if(!await puedeAcompanar(pool,req.user,req.params.id))return res.status(403).json({error:'Alumno no asignado.'});const {mensaje}=req.body;
 if(typeof mensaje!=='string'||!mensaje.trim()||mensaje.length>2000)return res.status(400).json({error:'Escribe una orientación de hasta 2000 caracteres.'});
 await pool.query('INSERT INTO retroalimentacion_alumno(alumno_id,docente_id,mensaje) VALUES(?,?,?)',[req.params.id,req.user.id,mensaje.trim()]);res.status(201).json({mensaje:'Retroalimentación compartida con el alumno.'});
});
router.get('/recuperaciones',verifyAdmin,async(req,res)=>{
 const [r]=await pool.query("SELECT solicitud_id,rol,correo,estado,creado_en,expira_en FROM recuperaciones_acceso WHERE estado IN ('pendiente','emitido') ORDER BY creado_en DESC LIMIT 100");res.json(r);
});
router.post('/recuperaciones/:id/emitir',verifyAdmin,async(req,res)=>{
 const {verificacion}=req.body;if(typeof verificacion!=='string'||verificacion.trim().length<10||verificacion.length>500)return res.status(400).json({error:'Describe cómo verificaste la identidad, sin incluir documentos ni datos sensibles.'});
 const codigo=randomBytes(32).toString('hex');const hash=createHash('sha256').update(codigo).digest('hex');
 const [r]=await pool.query("UPDATE recuperaciones_acceso SET token_hash=?,expira_en=DATE_ADD(NOW(),INTERVAL 30 MINUTE),estado='emitido',responsable=?,verificacion=? WHERE solicitud_id=? AND estado IN ('pendiente','emitido')",[hash,req.user.correo,verificacion.trim(),req.params.id]);
 if(!r.affectedRows)return res.status(404).json({error:'Solicitud no disponible.'});res.set('Cache-Control','no-store').json({codigo,mensaje:'Código de un solo uso, válido durante 30 minutos. Compártelo por el canal verificado con la persona.'});
});
router.get('/proyectos', async (req, res) => {
  const alcance = esAdmin(req.user) ? '' : 'AND EXISTS (SELECT 1 FROM grupo_alumnos ga JOIN grupos_aprendizaje g ON g.grupo_id=ga.grupo_id WHERE ga.alumno_id=p.alumno_id AND g.docente_id=?)';
  const [proyectos] = await pool.query(
    'SELECT p.alumno_id,a.correo,p.proyecto FROM recorrido_alumno p JOIN ALUMNO a ON a.alumno_id=p.alumno_id WHERE p.proyecto IS NOT NULL ' + alcance + ' ORDER BY p.alumno_id',
    esAdmin(req.user) ? [] : [req.user.id]
  );
  res.set('Cache-Control', 'no-store').json(proyectos);
});
export default router;
