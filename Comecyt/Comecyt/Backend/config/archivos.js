import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './seguridad.js';

const backend = fileURLToPath(new URL('../', import.meta.url));
const datos = process.env.AGORA_DATA_DIR?.trim();

export const directorioCertificados = path.resolve(
    process.env.CERTS_DIR || (datos ? path.join(datos, 'Certificados') : path.join(backend, 'Certificados'))
);
export const directorioAvatares = path.resolve(
    datos ? path.join(datos, 'public', 'avatars') : path.join(backend, 'public', 'avatars')
);
