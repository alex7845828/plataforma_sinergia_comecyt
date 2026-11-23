export async function actualizarAlumno(db, id, { nombre, apellido, correo }) {
  const [[alumno]] = await db.query('SELECT correo FROM ALUMNO WHERE alumno_id = ? FOR UPDATE', [id]);
  if (!alumno) return { status: 404, error: 'Alumno no encontrado' };
  const [[duplicado]] = await db.query('SELECT alumno_id FROM ALUMNO WHERE correo = ? AND alumno_id <> ?', [correo, id]);
  if (duplicado) return { status: 409, error: 'Ese correo ya está en uso' };
  if (alumno.correo !== correo) {
    // Conserva las filas y sus fechas sin desactivar las claves foráneas.
    const [avances] = await db.query('SELECT id, modulo_id, progreso_actual, fecha_actualizacion FROM progreso_modulos WHERE correo = ? FOR UPDATE', [alumno.correo]);
    await db.query('DELETE FROM progreso_modulos WHERE correo = ?', [alumno.correo]);
    await db.query('UPDATE ALUMNO SET nombre = ?, apellido = ?, correo = ? WHERE alumno_id = ?', [nombre, apellido, correo, id]);
    for (const avance of avances) {
      await db.query('INSERT INTO progreso_modulos (id, correo, modulo_id, progreso_actual, fecha_actualizacion) VALUES (?, ?, ?, ?, ?)',
        [avance.id, correo, avance.modulo_id, avance.progreso_actual, avance.fecha_actualizacion]);
    }
    await db.query('UPDATE contenidos_completados SET correo = ? WHERE correo = ?', [correo, alumno.correo]);
  } else {
    await db.query('UPDATE ALUMNO SET nombre = ?, apellido = ? WHERE alumno_id = ?', [nombre, apellido, id]);
  }
  return { status: 200, message: 'Alumno actualizado correctamente' };
}

export async function eliminarAlumno(db, id) {
  const [[alumno]] = await db.query('SELECT correo FROM ALUMNO WHERE alumno_id = ? FOR UPDATE', [id]);
  if (!alumno) return { status: 404, error: 'Alumno no encontrado' };
  await db.query('DELETE FROM RESULTADO WHERE alumno_id = ?', [id]);
  await db.query('DELETE FROM CERTIFICADO WHERE alumno_id = ?', [id]);
  await db.query('DELETE FROM progreso_modulos WHERE correo = ?', [alumno.correo]);
  await db.query('DELETE FROM contenidos_completados WHERE correo = ?', [alumno.correo]);
  await db.query('DELETE FROM ALUMNO WHERE alumno_id = ?', [id]);
  return { status: 200, message: 'Alumno eliminado correctamente' };
}

export async function eliminarDocente(db, id) {
  const [[docente]] = await db.query('SELECT docente_id FROM DOCENTE WHERE docente_id = ? FOR UPDATE', [id]);
  if (!docente) return { status: 404, error: 'Docente no encontrado' };
  const [[vinculos]] = await db.query('SELECT (SELECT COUNT(*) FROM EVALUACION WHERE docente_id = ?) + (SELECT COUNT(*) FROM REPORTE WHERE docente_id = ?) AS total', [id, id]);
  if (Number(vinculos.total) > 0) return { status: 409, error: 'Este docente tiene evaluaciones o reportes vinculados. Se conserva su historial y no se puede eliminar.' };
  await db.query('DELETE FROM DOCENTE WHERE docente_id = ?', [id]);
  return { status: 200, message: 'Docente eliminado correctamente' };
}
