export async function prepararObservabilidad(db) {
 await db.query(`CREATE TABLE IF NOT EXISTS auditoria_acciones (
  accion_id BIGINT AUTO_INCREMENT PRIMARY KEY, actor_id INT NULL, rol VARCHAR(20) NOT NULL,
  metodo VARCHAR(10) NOT NULL, ruta VARCHAR(180) NOT NULL, estado SMALLINT NOT NULL,
  solicitud_id CHAR(36) NOT NULL, fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX fecha_accion(fecha)
 ) ENGINE=InnoDB`);
 await db.query(`CREATE TABLE IF NOT EXISTS respaldos_verificados (respaldo_id INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(100) NOT NULL, creado_en DATETIME NOT NULL, verificado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP, archivos INT NOT NULL, tablas INT NOT NULL)`);
}
export async function prepararSistema(db) {
 await prepararObservabilidad(db);
 // Elimina únicamente copias exactas de índices; conserva el primero y los índices de relaciones.
 for(const tabla of ['progreso_modulos','contenidos_completados']) {
  const [indices]=await db.query('SHOW INDEX FROM ??',[tabla]);const grupos=new Map();
  for(const i of indices){if(!grupos.has(i.Key_name))grupos.set(i.Key_name,{nombre:i.Key_name,unique:!i.Non_unique,columnas:[]});grupos.get(i.Key_name).columnas.push(i.Column_name);}
  const vistos=new Set();
  for(const i of grupos.values()){
   const firma=JSON.stringify([i.unique,i.columnas]);
   if(vistos.has(firma)&&i.nombre!=='PRIMARY')await db.query('ALTER TABLE ?? DROP INDEX ??',[tabla,i.nombre]);
   else vistos.add(firma);
  }
 }
 // Compatibilidad durante la transición: los ID son estables y el correo sigue disponible para las rutas antiguas.
 for(const tabla of ['progreso_modulos','contenidos_completados']) {
  const [col]=await db.query('SHOW COLUMNS FROM ?? LIKE ?',[tabla,'alumno_id']);
  if(!col.length)await db.query('ALTER TABLE ?? ADD COLUMN alumno_id INT NULL',[tabla]);
  const [[huerfanos]]=await db.query('SELECT COUNT(*) AS total FROM ?? p LEFT JOIN ALUMNO a ON a.correo=p.correo WHERE a.alumno_id IS NULL',[tabla]);
  if(huerfanos.total)throw Error(`Se requiere conciliar ${huerfanos.total} filas de ${tabla} antes de añadir su relación estable.`);
  await db.query('UPDATE ?? p JOIN ALUMNO a ON a.correo=p.correo SET p.alumno_id=a.alumno_id WHERE p.alumno_id IS NULL OR p.alumno_id<>a.alumno_id',[tabla]);
  const [fk]=await db.query('SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=? AND REFERENCED_TABLE_NAME IS NOT NULL',[tabla,'alumno_id']);
  if(!fk.length)await db.query('ALTER TABLE ?? ADD CONSTRAINT ?? FOREIGN KEY(alumno_id) REFERENCES ALUMNO(alumno_id) ON DELETE CASCADE',[tabla,'fk_'+tabla+'_alumno']);
  for(const evento of ['INSERT','UPDATE']){
   const nombre=`agora_${tabla}_${evento.toLowerCase()}`;
   const [existe]=await db.query('SELECT TRIGGER_NAME FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA=DATABASE() AND TRIGGER_NAME=?',[nombre]);
   if(!existe.length)await db.query(`CREATE TRIGGER ?? BEFORE ${evento} ON ?? FOR EACH ROW BEGIN DECLARE identificador INT; SET identificador=(SELECT alumno_id FROM ALUMNO WHERE correo=NEW.correo LIMIT 1); IF identificador IS NULL THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Alumno no disponible'; END IF; SET NEW.alumno_id=identificador; END`,[nombre,tabla]);
  }
 }
}
