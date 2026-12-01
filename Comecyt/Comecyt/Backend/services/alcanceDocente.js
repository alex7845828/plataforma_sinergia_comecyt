export const esAdmin = usuario => (usuario?.rol || usuario?.role) === 'admin';
export async function alumnosAsignados(db, docenteId) {
  const [rows] = await db.query('SELECT DISTINCT ga.alumno_id FROM grupo_alumnos ga JOIN grupos_aprendizaje g ON g.grupo_id=ga.grupo_id WHERE g.docente_id=?',[docenteId]);
  return rows.map(r=>r.alumno_id);
}
export async function puedeAcompanar(db, usuario, alumnoId) {
  return esAdmin(usuario) || (await alumnosAsignados(db,usuario.id)).includes(Number(alumnoId));
}
export async function versionSesion(db,rol,id){
  const [[fila]]=await db.query('SELECT version FROM sesiones_version WHERE rol=? AND cuenta_id=?',[rol,id]);
  return fila?.version || 0;
}
