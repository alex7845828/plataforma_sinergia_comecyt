import { pool } from '../config/database.js';
import { prepararPlataforma } from '../services/prepararPlataforma.js';
try { await prepararPlataforma(pool); console.log('Seguimiento preparado; se conservan los datos existentes.'); }
catch (error) { console.error(error.code || error.message); process.exitCode = 1; }
finally { await pool.end(); }
