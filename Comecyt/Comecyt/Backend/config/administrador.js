// Cuenta administrativa única. La contraseña se conserva únicamente como hash bcrypt.
export const ADMIN_USUARIO = "agora";
export const ADMIN_PASSWORD_HASH = "$2b$12$VwmZsDcIJBL4CjBgkNvnWeEzDWikRErzrn0/UY.eYRcb.okCX7qs2";
export const ADMIN_VERSION = "agora-unico-2026-11";

export function esSesionAdminAutorizada(user) {
  return user?.correo === ADMIN_USUARIO && user?.adminVersion === ADMIN_VERSION;
}
