const express = require('express');
const { pool } = require('../db/pool');

const router = express.Router();

// GET /authors — liste tous les auteurs
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, birth_year, nationality, created_at FROM authors ORDER BY name'
    );
    res.json({ count: rows.length, results: rows });
  } catch (err) {
    next(err);
  }
});

// GET /authors/:id — un auteur avec ses livres
router.get('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid author id' });

    const [authors] = await pool.query(
      'SELECT id, name, birth_year, nationality FROM authors WHERE id = ?',
      [id]
    );
    if (authors.length === 0) {
      return res.status(404).json({ error: 'Author not found' });
    }

    const [books] = await pool.query(
      'SELECT id, title, published_year, isbn, available FROM books WHERE author_id = ? ORDER BY published_year',
      [id]
    );

    res.json({ ...authors[0], books });
  } catch (err) {
    next(err);
  }
});

// POST /authors — créer un auteur
router.post('/', async (req, res, next) => {
  try {
    const { name, birth_year, nationality } = req.body;
    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'name is required (string)' });
    }

    const [result] = await pool.query(
      'INSERT INTO authors (name, birth_year, nationality) VALUES (?, ?, ?)',
      [name.trim(), birth_year || null, nationality || null]
    );

    const [created] = await pool.query(
      'SELECT id, name, birth_year, nationality, created_at FROM authors WHERE id = ?',
      [result.insertId]
    );

    res.status(201).json(created[0]);
  } catch (err) {
    next(err);
  }
});

// PUT /authors/:id — update
router.put('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid author id' });

    const { name, birth_year, nationality } = req.body;
    if (!name) return res.status(400).json({ error: 'name is required' });

    const [result] = await pool.query(
      'UPDATE authors SET name = ?, birth_year = ?, nationality = ? WHERE id = ?',
      [name, birth_year || null, nationality || null, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Author not found' });
    }

    const [updated] = await pool.query(
      'SELECT id, name, birth_year, nationality FROM authors WHERE id = ?',
      [id]
    );
    res.json(updated[0]);
  } catch (err) {
    next(err);
  }
});

// DELETE /authors/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid author id' });

    const [result] = await pool.query('DELETE FROM authors WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Author not found' });
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
