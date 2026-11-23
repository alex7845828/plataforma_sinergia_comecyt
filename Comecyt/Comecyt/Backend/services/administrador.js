import { ADMIN_USUARIO, ADMIN_PASSWORD_HASH } from "../config/administrador.js";

// Conserva los registros históricos; solo esta cuenta puede iniciar sesión como admin.
export async function configurarAdministrador(db) {
  const [existentes] = await db.query(
    "SELECT admin_id FROM ADMINISTRADOR WHERE usuario = ? ORDER BY admin_id LIMIT 1",
    [ADMIN_USUARIO]
  );
  let id = existentes[0]?.admin_id;
  if (id) {
    await db.query("UPDATE ADMINISTRADOR SET usuario = ?, contraseña = ? WHERE admin_id = ?", [ADMIN_USUARIO, ADMIN_PASSWORD_HASH, id]);
  } else {
    const [resultado] = await db.query(
      "INSERT INTO ADMINISTRADOR (nombre, apellido, usuario, contraseña) VALUES (?, ?, ?, ?)",
      ["Administrador", "ÁGORA", ADMIN_USUARIO, ADMIN_PASSWORD_HASH]
    );
    id = resultado.insertId;
  }
  const [administradores] = await db.query(
    "SELECT admin_id as id, nombre, apellido, usuario as correo, 'admin' as rol FROM ADMINISTRADOR WHERE admin_id = ?",
    [id]
  );
  return administradores[0];
}
