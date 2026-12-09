import express from 'express';
import {pool} from '../config/database.js';
import {verifyToken,verifyAdmin} from '../middleware/auth.js';
import {consultarInformeAdmin} from '../services/informeAdmin.js';
import {consultarArchivoCertificado} from '../services/archivoCertificado.js';
const router=express.Router();router.use(verifyToken,verifyAdmin);
router.get('/',async(req,res,next)=>{
 try{
  const informe=await consultarInformeAdmin(pool);const incidencias=[];
  for(const [id,modulos] of informe.detalles)for(const m of modulos)if(m.requiere_revision)incidencias.push({tipo:m.constancia_version_anterior?'version-anterior':'historial',alumno_id:id,modulo_id:m.modulo_id,detalle:m.constancia_version_anterior?m.motivo_revision:`Lecciones pendientes: ${m.lecciones_pendientes.join(', ')}. Se necesita contrastar el respaldo anterior.`});
  const [certificados]=await pool.query('SELECT certificado_id,alumno_id,modulo_id,ruta_certificado FROM CERTIFICADO');
  for(const c of certificados)if(!(await consultarArchivoCertificado(c.ruta_certificado)).archivo_disponible)incidencias.push({tipo:'archivo',alumno_id:c.alumno_id,modulo_id:c.modulo_id,detalle:`Falta el PDF de la constancia ${c.certificado_id}. Recupera el archivo original del respaldo.`});
  const [respaldos]=await pool.query('SELECT nombre,creado_en,verificado_en,archivos,tablas FROM respaldos_verificados ORDER BY verificado_en DESC LIMIT 5');
  if(!respaldos.length||Date.now()-new Date(respaldos[0].verificado_en).getTime()>7*86400000)incidencias.push({tipo:'respaldo',detalle:'No hay un respaldo con restauración verificada en los últimos siete días.'});
  const [acciones]=await pool.query('SELECT actor_id,rol,metodo,ruta,estado,fecha FROM auditoria_acciones ORDER BY accion_id DESC LIMIT 40');
  const [migraciones]=await pool.query('SELECT version,aplicada_en FROM esquema_migraciones ORDER BY version');
  const [[metricasTutor]]=await pool.query(`SELECT COUNT(*) total, SUM(estado='respondido') respondidas, SUM(estado='fallido') fallidas, SUM(estado='pendiente' AND creado_en<DATE_SUB(NOW(),INTERVAL 40 SECOND)) interrumpidas, AVG(CASE WHEN estado='respondido' THEN TIMESTAMPDIFF(MICROSECOND,creado_en,terminado_en)/1000000 END) segundos_promedio, MAX(CASE WHEN estado='respondido' THEN terminado_en END) ultima_respuesta FROM consultas_tutor WHERE creado_en>DATE_SUB(NOW(),INTERVAL 24 HOUR)`);
  const tutor={...metricasTutor,configurado:Boolean(process.env.OPENROUTER_API_KEY?.trim()),modelo:process.env.OPENROUTER_MODEL?.trim()||'openrouter/free'};
  res.set('Cache-Control' ,'no-store').json({tutor,incidencias,respaldos,acciones,migraciones,actualizado_en:new Date().toISOString()});
 }catch(e){next(e);}
});export default router;
