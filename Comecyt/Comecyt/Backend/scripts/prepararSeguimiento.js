import { pool } from '../config/database.js';
import { prepararSeguimiento } from '../services/prepararSeguimiento.js';
try { await prepararSeguimiento(pool); console.log('Seguimiento preparado; se conservan los datos existentes.'); }
catch (error) { console.error(error.code || error.message); process.exitCode = 1; }
finally { await pool.end(); }
