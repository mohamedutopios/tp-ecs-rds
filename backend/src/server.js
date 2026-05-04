require('dotenv').config();

const express = require('express');
const morgan = require('morgan');
const cors = require('cors');

const { waitForDatabase } = require('./db/pool');
const { init: initDb } = require('./db/init');
const errorHandler = require('./middleware/errorHandler');

const authorsRoutes = require('./routes/authors');
const booksRoutes = require('./routes/books');
const healthRoutes = require('./routes/health');

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

// Middlewares globaux
app.use(express.json({ limit: '1mb' }));
app.use(cors());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Route racine — descripteur de l'API
app.get('/', (req, res) => {
  res.json({
    name: 'Library API',
    version: '1.0.0',
    env: process.env.APP_ENV || 'dev',
    endpoints: {
      health: 'GET /health',
      stats: 'GET /stats',
      authors: {
        list: 'GET /authors',
        get: 'GET /authors/:id',
        create: 'POST /authors',
        update: 'PUT /authors/:id',
        delete: 'DELETE /authors/:id',
      },
      books: {
        list: 'GET /books?title=&author_id=&available=&year=&page=&limit=',
        get: 'GET /books/:id',
        create: 'POST /books',
        toggle: 'PATCH /books/:id/availability',
        delete: 'DELETE /books/:id',
      },
    },
  });
});

// Routes métier
app.use('/', healthRoutes);
app.use('/authors', authorsRoutes);
app.use('/books', booksRoutes);

// 404
app.use((req, res) => {
  res.status(404).json({ error: 'Not found', path: req.path });
});

// Gestion d'erreurs centralisée
app.use(errorHandler);

// Démarrage
async function start() {
  console.log('[server] Starting Library API...');
  console.log(`[server] Environment: ${process.env.APP_ENV || 'dev'}`);
  console.log(`[server] DB host: ${process.env.DB_HOST || 'localhost'}`);

  try {
    await waitForDatabase();

    // Initialisation auto du schéma si demandé
    if (process.env.INIT_DB_ON_START === 'true') {
      console.log('[server] INIT_DB_ON_START=true, initializing schema...');
      await initDb();
    }

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`[server] Listening on port ${PORT}`);
    });
  } catch (err) {
    console.error('[server] Startup failed:', err.message);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('[server] SIGTERM received, shutting down...');
  process.exit(0);
});

start();
