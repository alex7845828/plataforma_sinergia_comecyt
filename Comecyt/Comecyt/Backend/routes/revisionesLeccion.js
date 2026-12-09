import express from 'express';
import { pool } from '../config/database.js';
import { verifyToken, verifyAdmin, verifyAlumno } from '../middleware/auth.js';
import { materialLeccion } from '../services/materialTutor.js';

const router = express.Router();
router.use(verifyToken);
router.get('/publicada/:modulo/:numero', verifyAlumno, async (req, res) => {
  const [[revision]] = await pool.query(
    'SELECT revision_id,texto,publicada_en FROM revisiones_leccion WHERE modulo_id=? AND numero=? AND publicada_en IS NOT NULL ORDER BY publicada_en DESC,revision_id DESC LIMIT 1',
    [req.params.modulo, req.params.numero]
  );
  res.set('Cache-Control', 'no-store').json(revision ?? null);
});

router.use(verifyAdmin);
router.get('/:modulo/:numero', async (req, res) => {
  const [revisiones] = await pool.query(
    'SELECT revision_id,texto,creada_en,publicada_en FROM revisiones_leccion WHERE modulo_id=? AND numero=? ORDER BY revision_id DESC',
    [req.params.modulo, req.params.numero]
  );
  res.set('Cache-Control', 'no-store').json(revisiones);
});

router.post('/:modulo/:numero', async (req, res) => {
  const { modulo, numero } = req.params;
  const texto = req.body?.texto;
  if (!materialLeccion(modulo, numero) || typeof texto !== 'string' || !texto.trim() || texto.length > 12000) {
    return res.status(400).json({ error: 'Selecciona una lección y escribe un complemento de hasta 12,000 caracteres.' });
  }
  const [resultado] = await pool.query(
    'INSERT INTO revisiones_leccion (modulo_id,numero,texto) VALUES (?,?,?)', [Number(modulo), Number(numero), texto.trim()]
  );
  res.status(201).json({ revision_id: resultado.insertId });
});

router.put('/:id/publicar', async (req, res) => {
  const esperada = req.body?.revision_vigente;
  if (esperada !== null && (!Number.isInteger(esperada) || esperada < 1)) {
    return res.status(400).json({ error: 'Actualiza el historial antes de publicar.' });
  }
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const [[borrador]] = await db.query('SELECT * FROM revisiones_leccion WHERE revision_id=?', [req.params.id]);
    if (!borrador) {
      await db.rollback();
      return res.status(404).json({ error: 'Revisión no encontrada.' });
    }
    await db.query('SELECT modulo_id FROM MODULO WHERE modulo_id=? FOR UPDATE', [borrador.modulo_id]);
    const [[vigente]] = await db.query(
      'SELECT revision_id FROM revisiones_leccion WHERE modulo_id=? AND numero=? AND publicada_en IS NOT NULL ORDER BY publicada_en DESC,revision_id DESC LIMIT 1 FOR UPDATE',
      [borrador.modulo_id, borrador.numero]
    );
    if (vigente?.revision_id === borrador.revision_id) {
      await db.commit();
      return res.json({ publicada: true, repetida: true });
    }
    if (borrador.publicada_en || (vigente?.revision_id ?? null) !== esperada) {
      await db.rollback();
      return res.status(409).json({ error: 'Otra publicación cambió esta lección. Actualiza el historial y revisa la versión vigente.' });
    }
    await db.query('UPDATE revisiones_leccion SET publicada_en=NOW(6) WHERE revision_id=? AND publicada_en IS NULL', [borrador.revision_id]);
    await db.commit();
    res.json({ publicada: true });
  } catch (error) {
    await db.rollback();
    throw error;
  } finally { db.release(); }
});

export default router;
