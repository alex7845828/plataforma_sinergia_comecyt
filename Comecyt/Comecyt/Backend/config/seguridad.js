import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });
export const JWT_SECRET = process.env.JWT_SECRET?.trim();
if (!JWT_SECRET) throw new Error('Configura JWT_SECRET antes de iniciar el servidor. No se permite una clave de sesión predeterminada.');
