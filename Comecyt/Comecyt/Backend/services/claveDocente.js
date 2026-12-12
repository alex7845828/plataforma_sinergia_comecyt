import bcrypt from 'bcryptjs';

export async function cambiarClaveDocente(db, docenteId, actual, nueva) {
  if (typeof actual !== 'string' || !actual || Buffer.byteLength(actual) > 72 ||
      typeof nueva !== 'string' || nueva.length < 6 || Buffer.byteLength(nueva) > 72) {
    return { status: 400, error: 'Indica la contraseña actual y una nueva de al menos 6 caracteres y máximo 72 bytes.' };
  }
  const [[docente]] = await db.query('SELECT contraseña FROM DOCENTE WHERE docente_id = ?', [docenteId]);
  if (!docente) return { status: 404, error: 'Docente no encontrado' };
  if (!await bcrypt.compare(actual, docente.contraseña)) return { status: 401, error: 'La contraseña actual es incorrecta.' };
  const hash = await bcrypt.hash(nueva, 12);
  const [resultado] = await db.query('UPDATE DOCENTE SET contraseña = ? WHERE docente_id = ? AND contraseña = ?', [hash, docenteId, docente.contraseña]);
  if (!resultado.affectedRows) return { status: 409, error: 'La contraseña cambió durante la operación. Intenta nuevamente.' };
  await db.query(
    "INSERT INTO sesiones_version (rol, cuenta_id, version) VALUES ('docente', ?, 1) ON DUPLICATE KEY UPDATE version = version + 1",
    [docenteId]
  );
  return { status: 200, mensaje: 'Contraseña actualizada correctamente' };
}
