export async function prepararGestion(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS grupos_aprendizaje (
    grupo_id INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(100) NOT NULL,
    docente_id INT NOT NULL, creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (docente_id) REFERENCES DOCENTE(docente_id) ON DELETE RESTRICT
  ) ENGINE=InnoDB`);
  await db.query(`CREATE TABLE IF NOT EXISTS grupo_alumnos (
    grupo_id INT NOT NULL, alumno_id INT NOT NULL, creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(grupo_id, alumno_id), FOREIGN KEY(grupo_id) REFERENCES grupos_aprendizaje(grupo_id) ON DELETE CASCADE,
    FOREIGN KEY(alumno_id) REFERENCES ALUMNO(alumno_id) ON DELETE CASCADE
  ) ENGINE=InnoDB`);
  await db.query(`CREATE TABLE IF NOT EXISTS retroalimentacion_alumno (
    retroalimentacion_id INT AUTO_INCREMENT PRIMARY KEY, alumno_id INT NOT NULL, docente_id INT NOT NULL,
    mensaje VARCHAR(2000) NOT NULL, creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(alumno_id) REFERENCES ALUMNO(alumno_id) ON DELETE CASCADE,
    FOREIGN KEY(docente_id) REFERENCES DOCENTE(docente_id) ON DELETE RESTRICT
  ) ENGINE=InnoDB`);
  await db.query(`CREATE TABLE IF NOT EXISTS recuperaciones_acceso (
    solicitud_id INT AUTO_INCREMENT PRIMARY KEY, rol VARCHAR(12) NOT NULL, cuenta_id INT NOT NULL,
    correo VARCHAR(150) NOT NULL, estado VARCHAR(15) NOT NULL DEFAULT 'pendiente',
    token_hash CHAR(64) DEFAULT NULL, expira_en DATETIME DEFAULT NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP, resuelto_en DATETIME DEFAULT NULL,
    responsable VARCHAR(150) DEFAULT NULL, verificacion VARCHAR(500) DEFAULT NULL,
    UNIQUE KEY(token_hash), KEY(estado, creado_en)
  ) ENGINE=InnoDB`);
  await db.query(`CREATE TABLE IF NOT EXISTS sesiones_version (
    rol VARCHAR(12) NOT NULL, cuenta_id INT NOT NULL, version INT NOT NULL DEFAULT 0,
    PRIMARY KEY(rol, cuenta_id)
  ) ENGINE=InnoDB`);
  await db.query(`CREATE TABLE IF NOT EXISTS limites_acceso (
    clave CHAR(64) PRIMARY KEY, intentos INT NOT NULL DEFAULT 0, inicio DATETIME NOT NULL
  ) ENGINE=InnoDB`);
}
