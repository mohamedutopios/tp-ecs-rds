const express = require('express');
const { pool } = require('../db/pool');

const router = express.Router();

// GET /books — liste avec filtres optionnels
// Query params : ?title=, ?author_id=, ?available=, ?year=, ?page=, ?limit=
router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const offset = (page - 1) * limit;

    const conditions = [];
    const params = [];

    if (req.query.title) {
      conditions.push('b.title LIKE ?');
      params.push(`%${req.query.title}%`);
    }
    if (req.query.author_id) {
      conditions.push('b.author_id = ?');
      params.push(parseInt(req.query.author_id, 10));
    }
    if (req.query.available !== undefined) {
      conditions.push('b.available = ?');
      params.push(req.query.available === 'true' ? 1 : 0);
    }
    if (req.query.year) {
      conditions.push('b.published_year = ?');
      params.push(parseInt(req.query.year, 10));
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM books b ${where}`,
      params
    );
    const total = countRows[0].total;

    const [rows] = await pool.query(
      `SELECT b.id, b.title, b.published_year, b.isbn, b.available,
              a.id AS author_id, a.name AS author_name
       FROM books b
       JOIN authors a ON a.id = b.author_id
       ${where}
       ORDER BY b.title
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
      results: rows,
    });
  } catch (err) {
    next(err);
  }
});

// GET /books/:id
router.get('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid book id' });

    const [rows] = await pool.query(
      `SELECT b.id, b.title, b.published_year, b.isbn, b.available,
              a.id AS author_id, a.name AS author_name, a.nationality AS author_nationality
       FROM books b
       JOIN authors a ON a.id = b.author_id
       WHERE b.id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Book not found' });
    }
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

// POST /books
router.post('/', async (req, res, next) => {
  try {
    const { title, author_id, published_year, isbn, available } = req.body;
    if (!title || !author_id) {
      return res.status(400).json({ error: 'title and author_id are required' });
    }

    const [authorCheck] = await pool.query('SELECT id FROM authors WHERE id = ?', [author_id]);
    if (authorCheck.length === 0) {
      return res.status(400).json({ error: `Author ${author_id} does not exist` });
    }

    const [result] = await pool.query(
      'INSERT INTO books (title, author_id, published_year, isbn, available) VALUES (?, ?, ?, ?, ?)',
      [title.trim(), author_id, published_year || null, isbn || null, available !== false]
    );

    const [created] = await pool.query(
      `SELECT b.id, b.title, b.published_year, b.isbn, b.available,
              a.id AS author_id, a.name AS author_name
       FROM books b JOIN authors a ON a.id = b.author_id
       WHERE b.id = ?`,
      [result.insertId]
    );

    res.status(201).json(created[0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'ISBN already exists' });
    }
    next(err);
  }
});

// PATCH /books/:id/availability — toggle disponibilité
router.patch('/:id/availability', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid book id' });

    const { available } = req.body;
    if (typeof available !== 'boolean') {
      return res.status(400).json({ error: 'available must be a boolean' });
    }

    const [result] = await pool.query(
      'UPDATE books SET available = ? WHERE id = ?',
      [available, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Book not found' });
    }

    res.json({ id, available, message: `Book is now ${available ? 'available' : 'unavailable'}` });
  } catch (err) {
    next(err);
  }
});

// DELETE /books/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: 'Invalid book id' });

    const [result] = await pool.query('DELETE FROM books WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Book not found' });
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
