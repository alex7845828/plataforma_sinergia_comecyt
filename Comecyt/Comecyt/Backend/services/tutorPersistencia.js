import {randomUUID} from 'node:crypto';
export const LIMITE_TUTOR=20;
export async function estadoTutor(db,id) {
 const [[uso]]=await db.query(`SELECT COUNT(*) AS usadas FROM consultas_tutor WHERE alumno_id=? AND creado_en>DATE_SUB(NOW(),INTERVAL 24 HOUR) AND (estado='respondido' OR (estado='pendiente' AND creado_en>DATE_SUB(NOW(),INTERVAL 40 SECOND)))`,[id]);
 const [[preferencia]]=await db.query('SELECT guardar_historial FROM preferencias_tutor WHERE alumno_id=?',[id]);
 return {restantes:Math.max(0,LIMITE_TUTOR-uso.usadas),limite:LIMITE_TUTOR,guardar_historial:Boolean(preferencia?.guardar_historial)};
}
export async function reservarConsulta(pool,{id,modulo,numero,modo}) {
 const db=await pool.getConnection();
 try{await db.beginTransaction();await db.query('SELECT alumno_id FROM ALUMNO WHERE alumno_id=? FOR UPDATE',[id]);
 const estado=await estadoTutor(db,id);
 const [[enCurso]]=await db.query(`SELECT COUNT(*) AS total FROM consultas_tutor WHERE alumno_id=? AND ((estado='pendiente' AND creado_en>DATE_SUB(NOW(),INTERVAL 40 SECOND)) OR creado_en>DATE_SUB(NOW(),INTERVAL 5 SECOND))`,[id]);
 if(!estado.restantes||enCurso.total){await db.rollback();return {error:!estado.restantes?'Has utilizado tus 20 consultas de las últimas 24 horas. Vuelve más tarde.':'Espera unos segundos antes de otra consulta.',status:429,codigo:!estado.restantes?'LIMITE_ALUMNO':'CONSULTA_EN_CURSO',reintentar_en:!estado.restantes?60:5};}
 const consulta_id=randomUUID();await db.query('INSERT INTO consultas_tutor(consulta_id,alumno_id,modulo_id,numero,modo) VALUES(?,?,?,?,?)',[consulta_id,id,modulo,numero,modo]);await db.commit();return {consulta_id,guardar_historial:estado.guardar_historial};
 }catch(e){await db.rollback();throw e;}finally{db.release();}
}
export async function terminarConsulta(db,id,{estado,pregunta=null,respuesta=null,guardar=false}) {
 // Relee la preferencia: desactivar historial durante una consulta evita guardar su texto.
 await db.query(`UPDATE consultas_tutor c LEFT JOIN preferencias_tutor p ON p.alumno_id=c.alumno_id SET c.estado=?,c.terminado_en=NOW(),c.pregunta=IF(? AND p.guardar_historial,?,NULL),c.respuesta=IF(? AND p.guardar_historial,?,NULL) WHERE c.consulta_id=? AND c.estado='pendiente'`,[estado,guardar,pregunta,guardar,respuesta,id]);
 // La limpieza no debe convertir una respuesta ya guardada en una consulta fallida.
 await db.query(`UPDATE consultas_tutor SET pregunta=NULL,respuesta=NULL WHERE creado_en<DATE_SUB(NOW(),INTERVAL 30 DAY) AND (pregunta IS NOT NULL OR respuesta IS NOT NULL)`).catch(error=>console.error('[TUTOR] Limpieza de historial pendiente:',error.code||'BASE_DE_DATOS'));
}
