export async function prepararTutor(db) {
 await db.query(`CREATE TABLE IF NOT EXISTS preferencias_tutor (
 alumno_id INT PRIMARY KEY, guardar_historial BOOLEAN NOT NULL DEFAULT FALSE,
 FOREIGN KEY (alumno_id) REFERENCES ALUMNO(alumno_id) ON DELETE CASCADE) ENGINE=InnoDB`);
 await db.query(`CREATE TABLE IF NOT EXISTS consultas_tutor (
 consulta_id CHAR(36) PRIMARY KEY, alumno_id INT NOT NULL, modulo_id INT NOT NULL, numero INT NOT NULL,
 modo VARCHAR(20) NOT NULL, estado VARCHAR(24) NOT NULL DEFAULT 'pendiente',
 pregunta TEXT NULL, respuesta TEXT NULL, valoracion TINYINT NULL,
 creado_en DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), terminado_en DATETIME(3) NULL,
 INDEX tutor_cuota (alumno_id, creado_en), INDEX tutor_historial (alumno_id, modulo_id, numero),
 FOREIGN KEY (alumno_id) REFERENCES ALUMNO(alumno_id) ON DELETE CASCADE,
 FOREIGN KEY (modulo_id) REFERENCES MODULO(modulo_id) ON DELETE CASCADE) ENGINE=InnoDB`);
 await db.query(`CREATE TABLE IF NOT EXISTS apuntes_lecciones (
 alumno_id INT NOT NULL, modulo_id INT NOT NULL, numero INT NOT NULL,
 favorito BOOLEAN NOT NULL DEFAULT FALSE, nota TEXT NULL,
 actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY (alumno_id, modulo_id, numero),
 FOREIGN KEY (alumno_id) REFERENCES ALUMNO(alumno_id) ON DELETE CASCADE,
 FOREIGN KEY (modulo_id) REFERENCES MODULO(modulo_id) ON DELETE CASCADE) ENGINE=InnoDB`);
}
