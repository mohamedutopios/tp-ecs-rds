const express = require('express');
const { pool } = require('../db/pool');

const router = express.Router();

// GET /health — utilisé par ECS Express Mode pour le health check
// Retourne 200 si l'API tourne ET la DB répond
router.get('/health', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 AS ok');
    res.json({
      status: 'UP',
      database: rows[0].ok === 1 ? 'UP' : 'DOWN',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      env: process.env.APP_ENV || 'unknown',
    });
  } catch (err) {
    res.status(503).json({
      status: 'DOWN',
      database: 'DOWN',
      error: err.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// GET /stats — statistiques globales pour vérifier que les données sont là
router.get('/stats', async (req, res, next) => {
  try {
    const [authors] = await pool.query('SELECT COUNT(*) AS count FROM authors');
    const [books] = await pool.query('SELECT COUNT(*) AS count FROM books');
    const [available] = await pool.query('SELECT COUNT(*) AS count FROM books WHERE available = 1');

    const [topAuthors] = await pool.query(
      `SELECT a.name, COUNT(b.id) AS book_count
       FROM authors a
       LEFT JOIN books b ON b.author_id = a.id
       GROUP BY a.id
       ORDER BY book_count DESC
       LIMIT 5`
    );

    res.json({
      authors: authors[0].count,
      books: books[0].count,
      available_books: available[0].count,
      borrowed_books: books[0].count - available[0].count,
      top_authors: topAuthors,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
