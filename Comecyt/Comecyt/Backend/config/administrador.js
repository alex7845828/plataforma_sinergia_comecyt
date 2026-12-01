import './seguridad.js';
import {createHash} from 'node:crypto';
// Cuenta administrativa única. La contraseña se conserva únicamente como hash bcrypt.
export const ADMIN_USUARIO = "agora";
const HASH_INICIAL = "$2b$12$VwmZsDcIJBL4CjBgkNvnWeEzDWikRErzrn0/UY.eYRcb.okCX7qs2";
export const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH?.trim() || HASH_INICIAL;
if (!/^\$2[aby]\$\d{2}\$.{53}$/.test(ADMIN_PASSWORD_HASH)) throw Error('ADMIN_PASSWORD_HASH debe ser un hash bcrypt válido.');
export const ADMIN_VERSION = process.env.ADMIN_PASSWORD_HASH ? createHash('sha256').update(ADMIN_PASSWORD_HASH).digest('hex').slice(0,24) : 'agora-unico-2026-11';

export function esSesionAdminAutorizada(user) {
  return user?.correo === ADMIN_USUARIO && user?.adminVersion === ADMIN_VERSION;
}
