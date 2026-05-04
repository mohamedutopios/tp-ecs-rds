/**
 * Script d'initialisation du schéma : crée les tables si elles n'existent pas
 * et insère un jeu de données de test.
 *
 * Idempotent : peut être lancé plusieurs fois sans risque.
 *
 * Lancement :
 *   - En local : npm run init-db
 *   - Au démarrage de l'app si INIT_DB_ON_START=true
 */

const { pool, waitForDatabase } = require('./pool');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS authors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  birth_year INT,
  nationality VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
`;

const SCHEMA_BOOKS = `
CREATE TABLE IF NOT EXISTS books (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  author_id INT NOT NULL,
  published_year INT,
  isbn VARCHAR(20) UNIQUE,
  available BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (author_id) REFERENCES authors(id) ON DELETE CASCADE,
  INDEX idx_author (author_id),
  INDEX idx_title (title)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
`;

const SEED_AUTHORS = `
INSERT IGNORE INTO authors (id, name, birth_year, nationality) VALUES
  (1, 'Victor Hugo', 1802, 'French'),
  (2, 'Albert Camus', 1913, 'French'),
  (3, 'George Orwell', 1903, 'British'),
  (4, 'Haruki Murakami', 1949, 'Japanese'),
  (5, 'Chimamanda Ngozi Adichie', 1977, 'Nigerian');
`;

const SEED_BOOKS = `
INSERT IGNORE INTO books (id, title, author_id, published_year, isbn, available) VALUES
  (1, 'Les Misérables', 1, 1862, '978-2253096344', TRUE),
  (2, 'Notre-Dame de Paris', 1, 1831, '978-2253096351', TRUE),
  (3, 'L''Étranger', 2, 1942, '978-2070360024', TRUE),
  (4, 'La Peste', 2, 1947, '978-2070360420', FALSE),
  (5, '1984', 3, 1949, '978-0451524935', TRUE),
  (6, 'Animal Farm', 3, 1945, '978-0451526342', TRUE),
  (7, 'Norwegian Wood', 4, 1987, '978-0375704024', TRUE),
  (8, 'Kafka on the Shore', 4, 2002, '978-1400079278', TRUE),
  (9, 'Half of a Yellow Sun', 5, 2006, '978-1400095209', TRUE),
  (10, 'Americanah', 5, 2013, '978-0307455925', FALSE);
`;

async function init() {
  await waitForDatabase();

  console.log('[init-db] Creating tables...');
  await pool.query(SCHEMA);
  await pool.query(SCHEMA_BOOKS);

  console.log('[init-db] Seeding authors...');
  await pool.query(SEED_AUTHORS);

  console.log('[init-db] Seeding books...');
  await pool.query(SEED_BOOKS);

  const [authors] = await pool.query('SELECT COUNT(*) AS count FROM authors');
  const [books] = await pool.query('SELECT COUNT(*) AS count FROM books');

  console.log(`[init-db] Done. Authors: ${authors[0].count}, Books: ${books[0].count}`);
}

if (require.main === module) {
  init()
    .then(() => process.exit(0))
    .catch(err => {
      console.error('[init-db] Failed:', err);
      process.exit(1);
    });
}

module.exports = { init };
