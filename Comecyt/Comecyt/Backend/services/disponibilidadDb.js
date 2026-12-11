import { setTimeout as esperar } from 'node:timers/promises';

const fallosTransitorios = new Set([
  'ECONNREFUSED', 'ECONNRESET', 'EHOSTUNREACH', 'ENETUNREACH', 'EAI_AGAIN',
  'ETIMEDOUT', 'PROTOCOL_CONNECTION_LOST', 'PROTOCOL_SEQUENCE_TIMEOUT',
  'ER_CON_COUNT_ERROR', 'ER_LOCK_WAIT_TIMEOUT', 'ER_LOCK_DEADLOCK', 'AGORA_MIGRACION_OCUPADA',
]);

export async function prepararConReintentos(preparar, pausa = esperar) {
  const intervalos = [1000, 2000, 4000, 8000];
  for (let intento = 0; ; intento++) {
    try {
      return await preparar();
    } catch (error) {
      const espera = intervalos[intento];
      if (!espera || !fallosTransitorios.has(error.code)) throw error;
      console.warn('MySQL no está listo. Se reintentará el arranque:', error.code);
      await pausa(espera);
    }
  }
}

export async function baseLista(pool) {
  const [filas] = await pool.query({
    sql: 'SELECT 1 FROM MODULO m JOIN CONTENIDO c ON c.modulo_id = m.modulo_id LIMIT 1',
    timeout: 2000,
  });
  return filas.length > 0;
}
