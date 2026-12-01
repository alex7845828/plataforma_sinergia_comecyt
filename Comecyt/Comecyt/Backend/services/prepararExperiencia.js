export async function prepararExperiencia(db) {
 await db.query(`CREATE TABLE IF NOT EXISTS experiencia_alumno (
 alumno_id INT NOT NULL PRIMARY KEY, preferencias MEDIUMTEXT NOT NULL, revision INT NOT NULL DEFAULT 0,
 actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY (alumno_id) REFERENCES ALUMNO(alumno_id) ON DELETE CASCADE) ENGINE=InnoDB`);
 await db.query(`CREATE TABLE IF NOT EXISTS apuntes_alumno (
 alumno_id INT NOT NULL, modulo_id INT NOT NULL, texto TEXT NOT NULL,
 actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY(alumno_id, modulo_id), FOREIGN KEY (alumno_id) REFERENCES ALUMNO(alumno_id) ON DELETE CASCADE,
 FOREIGN KEY (modulo_id) REFERENCES MODULO(modulo_id) ON DELETE CASCADE) ENGINE=InnoDB`);
 await db.query(`CREATE TABLE IF NOT EXISTS practica_alumno (
 evento_id CHAR(36) NOT NULL PRIMARY KEY, alumno_id INT NOT NULL, modulo_id INT NOT NULL,
 actividad VARCHAR(20) NOT NULL, nivel VARCHAR(12) NOT NULL, aciertos INT NULL, total INT NULL,
 reforzar TEXT NOT NULL, fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 INDEX practica_por_alumno(alumno_id,fecha),
 FOREIGN KEY (alumno_id) REFERENCES ALUMNO(alumno_id) ON DELETE CASCADE,
 FOREIGN KEY (modulo_id) REFERENCES MODULO(modulo_id) ON DELETE CASCADE) ENGINE=InnoDB`);
}
