const mysql = require('mysql2/promise');

const config = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'library',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 10000,
};

const pool = mysql.createPool(config);

/**
 * Vérifie la connexion à la base avec retries.
 * Utile au démarrage de l'app : RDS peut être disponible mais la connexion
 * peut échouer pendant quelques secondes.
 */
async function waitForDatabase(maxAttempts = 10, delayMs = 3000) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const conn = await pool.getConnection();
      await conn.ping();
      conn.release();
      console.log(`[db] Connected to ${config.host}:${config.port}/${config.database}`);
      return;
    } catch (err) {
      console.warn(`[db] Connection attempt ${attempt}/${maxAttempts} failed: ${err.code || err.message}`);
      if (attempt === maxAttempts) {
        throw new Error(`Cannot connect to database after ${maxAttempts} attempts`);
      }
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
}

module.exports = { pool, waitForDatabase };
