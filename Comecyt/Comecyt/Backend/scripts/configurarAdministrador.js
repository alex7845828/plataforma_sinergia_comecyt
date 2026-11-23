import { pool } from "../config/database.js";
import { configurarAdministrador } from "../services/administrador.js";

try {
  await configurarAdministrador(pool);
  console.log("Cuenta administrativa agora configurada correctamente.");
} catch (error) {
  console.error("No se pudo configurar el administrador:", error.code || error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
