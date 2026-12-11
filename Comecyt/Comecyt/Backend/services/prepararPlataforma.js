import {prepararSeguimiento} from './prepararSeguimiento.js';
import {prepararGestion} from './prepararGestion.js';
import {prepararExperiencia} from './prepararExperiencia.js';
import {prepararTutor} from './prepararTutor.js';
import { prepararSistema } from './prepararSistema.js';
export async function prepararPlataforma(pool){
 const db=await pool.getConnection();
 let bloqueoAdquirido = false;
 try {
 const [[r]]=await db.query("SELECT GET_LOCK('agora_preparacion',30) AS adquirido");
 if(r.adquirido!==1) throw Object.assign(new Error('No se pudo adquirir el bloqueo de actualización.'), {code:'AGORA_MIGRACION_OCUPADA'});
 bloqueoAdquirido = true;
 await db.query("CREATE TABLE IF NOT EXISTS esquema_migraciones (version VARCHAR(100) PRIMARY KEY, aplicada_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP)");
 await db.query("CREATE TABLE IF NOT EXISTS recorrido_alumno (alumno_id INT PRIMARY KEY, objetivo VARCHAR(20), correo_aprobado BOOLEAN NOT NULL DEFAULT FALSE, proyecto VARCHAR(2000), FOREIGN KEY (alumno_id) REFERENCES ALUMNO(alumno_id) ON DELETE CASCADE)");
 await db.query("CREATE TABLE IF NOT EXISTS ejercicios_alumno (alumno_id INT NOT NULL, ejercicio VARCHAR(30) NOT NULL, aprobado BOOLEAN NOT NULL, PRIMARY KEY(alumno_id, ejercicio), FOREIGN KEY(alumno_id) REFERENCES ALUMNO(alumno_id) ON DELETE CASCADE)");
 await db.query(`CREATE TABLE IF NOT EXISTS revisiones_leccion (
   revision_id INT AUTO_INCREMENT PRIMARY KEY,
   modulo_id INT NOT NULL, numero INT NOT NULL, texto TEXT NOT NULL,
   creada_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP, publicada_en DATETIME NULL,
   INDEX leccion_publicada (modulo_id, numero, publicada_en, revision_id)
 ) ENGINE=InnoDB`);
 const [precision] = await db.query("SHOW COLUMNS FROM revisiones_leccion LIKE 'publicada_en'");
 if (precision[0].Type.toLowerCase() !== 'datetime(6)') {
   await db.query('ALTER TABLE revisiones_leccion MODIFY publicada_en DATETIME(6) NULL');
 }
 for(const preparar of [prepararSeguimiento,prepararGestion,prepararExperiencia,prepararTutor,prepararSistema]){
  await preparar(db);
  await db.query("INSERT IGNORE INTO esquema_migraciones (version) VALUES (?)", [preparar.name]);
 }
 await db.query("INSERT IGNORE INTO esquema_migraciones (version) VALUES (?)", ["recorrido_alumno_v1"]);
 } finally {
   if (!bloqueoAdquirido) {
     db.release();
   } else {
     try {
       await db.query("SELECT RELEASE_LOCK('agora_preparacion')");
       db.release();
     } catch {
       // Cerrar la sesión impide devolver al pool una conexión que aún tenga el bloqueo.
       db.destroy();
     }
   }
 }
}
