const mysql = require('mysql2/promise');
const env = require('./env');

const baseDbConfig = {
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  charset: 'utf8mb4',
  timezone: '+07:00',
  allowPublicKeyRetrieval: true,
};

const pool = mysql.createPool({
  ...baseDbConfig,
  database: env.db.name,
  waitForConnections: true,
  connectionLimit: env.db.connectionLimit,
  queueLimit: 0,
});

/**
 * Create a standalone MySQL connection (used by CLI/bootstrap scripts).
 */
async function createDbConnection(overrides = {}) {
  return mysql.createConnection({
    ...baseDbConfig,
    ...overrides,
  });
}

/**
 * Execute a parameterized query using the connection pool.
 */
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * Run a callback inside an atomic MySQL transaction.
 * Automatically commits on success and rolls back on error.
 */
async function withTransaction(callback) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Verify database connectivity on startup.
 */
async function testConnection() {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
    return true;
  } finally {
    conn.release();
  }
}

module.exports = {
  pool,
  createDbConnection,
  query,
  withTransaction,
  testConnection,
};
