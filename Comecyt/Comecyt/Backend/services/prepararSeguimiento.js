export async function prepararSeguimiento(db) {
  const [columnas] = await db.query("SHOW COLUMNS FROM ALUMNO LIKE 'avatar'");
  if (!columnas.length) await db.query('ALTER TABLE ALUMNO ADD COLUMN avatar VARCHAR(255) DEFAULT NULL');
  await db.query("UPDATE ALUMNO a JOIN usuarios u ON u.correo = a.correo SET a.avatar = u.avatar WHERE a.avatar IS NULL AND u.rol = 'alumno' AND u.avatar LIKE '/avatars/%'");
  await db.query(`CREATE TABLE IF NOT EXISTS intentos_evaluacion (
    solicitud_id CHAR(36) NOT NULL PRIMARY KEY,
    alumno_id INT NOT NULL, evaluacion_id INT NOT NULL, resultado_id INT NOT NULL,
    respuestas_hash CHAR(64) NOT NULL, creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY resultado_unico (resultado_id),
    FOREIGN KEY (resultado_id) REFERENCES RESULTADO(resultado_id) ON DELETE CASCADE,
    FOREIGN KEY (alumno_id) REFERENCES ALUMNO(alumno_id) ON DELETE CASCADE,
    FOREIGN KEY (evaluacion_id) REFERENCES EVALUACION(evaluacion_id) ON DELETE CASCADE
  ) ENGINE=InnoDB`);
  await db.query(`CREATE TABLE IF NOT EXISTS ampliaciones_evaluacion (
    ampliacion_id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    alumno_id INT NOT NULL, evaluacion_id INT NOT NULL,
    responsable VARCHAR(255) NOT NULL, rol VARCHAR(20) NOT NULL,
    motivo VARCHAR(500) NOT NULL, fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (alumno_id) REFERENCES ALUMNO(alumno_id) ON DELETE CASCADE,
    FOREIGN KEY (evaluacion_id) REFERENCES EVALUACION(evaluacion_id) ON DELETE CASCADE
  ) ENGINE=InnoDB`);
}
