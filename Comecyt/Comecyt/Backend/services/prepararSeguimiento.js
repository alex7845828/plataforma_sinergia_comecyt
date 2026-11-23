export async function prepararSeguimiento(db) {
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
