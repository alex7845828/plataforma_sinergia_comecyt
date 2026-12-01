import express from 'express';
import {pool} from '../config/database.js';
import {verifyToken,verifyAdmin} from '../middleware/auth.js';
import {consultarInformeAdmin} from '../services/informeAdmin.js';
import {consultarArchivoCertificado} from '../services/archivoCertificado.js';
const router=express.Router();router.use(verifyToken,verifyAdmin);
router.get('/',async(req,res,next)=>{
 try{
  const informe=await consultarInformeAdmin(pool);const incidencias=[];
  for(const [id,modulos] of informe.detalles)for(const m of modulos)if(m.requiere_revision)incidencias.push({tipo:'historial',alumno_id:id,modulo_id:m.modulo_id,detalle:`Lecciones pendientes: ${m.lecciones_pendientes.join(', ')}. Se necesita contrastar el respaldo anterior.`});
  const [certificados]=await pool.query('SELECT certificado_id,alumno_id,modulo_id,ruta_certificado FROM CERTIFICADO');
  for(const c of certificados)if(!(await consultarArchivoCertificado(c.ruta_certificado)).archivo_disponible)incidencias.push({tipo:'archivo',alumno_id:c.alumno_id,modulo_id:c.modulo_id,detalle:`Falta el PDF de la constancia ${c.certificado_id}. Recupera el archivo original del respaldo.`});
  const [respaldos]=await pool.query('SELECT nombre,creado_en,verificado_en,archivos,tablas FROM respaldos_verificados ORDER BY verificado_en DESC LIMIT 5');
  if(!respaldos.length||Date.now()-new Date(respaldos[0].verificado_en).getTime()>7*86400000)incidencias.push({tipo:'respaldo',detalle:'No hay un respaldo con restauración verificada en los últimos siete días.'});
  const [acciones]=await pool.query('SELECT actor_id,rol,metodo,ruta,estado,fecha FROM auditoria_acciones ORDER BY accion_id DESC LIMIT 40');
  const [migraciones]=await pool.query('SELECT version,aplicada_en FROM esquema_migraciones ORDER BY version');
  res.set('Cache-Control','no-store').json({incidencias,respaldos,acciones,migraciones,actualizado_en:new Date().toISOString()});
 }catch(e){next(e);}
});export default router;
