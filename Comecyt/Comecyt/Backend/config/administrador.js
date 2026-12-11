import './seguridad.js';
import {createHash} from 'node:crypto';
// Cuenta administrativa única. La contraseña se conserva únicamente como hash bcrypt.
export const ADMIN_USUARIO = "agora";
const HASH_INICIAL = "$2b$12$VwmZsDcIJBL4CjBgkNvnWeEzDWikRErzrn0/UY.eYRcb.okCX7qs2";
const hashConfigurado = process.env.ADMIN_PASSWORD_HASH?.trim();
if (process.env.NODE_ENV === 'production' && !hashConfigurado) {
  throw new Error('Configura ADMIN_PASSWORD_HASH antes de iniciar el servidor en producción.');
}
export const ADMIN_PASSWORD_HASH = hashConfigurado || HASH_INICIAL;
if (!/^\$2[aby]\$(?:0[4-9]|[12]\d|3[01])\$[./A-Za-z0-9]{53}$/.test(ADMIN_PASSWORD_HASH)) {
  throw new Error('ADMIN_PASSWORD_HASH debe ser un hash bcrypt válido.');
}
export const ADMIN_VERSION = hashConfigurado
  ? createHash('sha256').update(ADMIN_PASSWORD_HASH).digest('hex').slice(0, 24)
  : 'agora-unico-2026-11';

export function esSesionAdminAutorizada(user) {
  return user?.correo === ADMIN_USUARIO && user?.adminVersion === ADMIN_VERSION;
}
