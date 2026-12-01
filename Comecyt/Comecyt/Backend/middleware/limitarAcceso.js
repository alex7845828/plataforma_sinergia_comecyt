import { createHash } from 'node:crypto';
import { pool } from '../config/database.js';
export function limitarAcceso({ limite = 30, minutos = 15, ambito = 'login' } = {}) {
  return async (req, res, next) => {
    try {
      const clave = createHash('sha256').update(`${ambito}:${req.ip}`).digest('hex');
      await pool.query('DELETE FROM limites_acceso WHERE inicio < DATE_SUB(NOW(), INTERVAL 1 DAY)');
      await pool.query(`INSERT INTO limites_acceso(clave,intentos,inicio) VALUES(?,1,NOW())
        ON DUPLICATE KEY UPDATE intentos=IF(inicio < DATE_SUB(NOW(), INTERVAL ? MINUTE),1,intentos+1),
        inicio=IF(inicio < DATE_SUB(NOW(), INTERVAL ? MINUTE),NOW(),inicio)`, [clave,minutos,minutos]);
      const [[fila]]=await pool.query('SELECT intentos, TIMESTAMPDIFF(SECOND,inicio,NOW()) AS transcurrido FROM limites_acceso WHERE clave=?',[clave]);
      if(fila.intentos>limite) return res.set('Retry-After',String(Math.max(1,minutos*60-fila.transcurrido))).status(429).json({error:'Se realizaron muchos intentos. Espera unos minutos antes de volver a intentarlo.'});
      next();
    } catch(error){next(error);}
  };
}
