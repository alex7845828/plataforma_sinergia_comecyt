import { stat } from 'node:fs/promises';
import path from 'node:path';
import { directorioCertificados } from '../config/archivos.js';

export async function consultarArchivoCertificado(ruta, directorio = directorioCertificados) {
  const nombre = typeof ruta === 'string' ? ruta.split(/[/\\]/).pop() : '';
  if (!nombre || !/\.pdf$/i.test(nombre)) return { ruta_archivo: null, archivo_disponible: false };
  try {
    const archivo = await stat(path.join(directorio, nombre));
    if (!archivo.isFile()) throw new Error('No es un archivo');
    return { ruta_archivo: `/certificados/${encodeURIComponent(nombre)}`, archivo_disponible: true };
  } catch { return { ruta_archivo: null, archivo_disponible: false }; }
}
