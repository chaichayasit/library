const { createDbConnection } = require('../config/database');
const logger = require('../utils/logger');
const { ensureSchemaAndAdmin } = require('./initDb');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForMySQL(maxRetries = 30) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const conn = await createDbConnection();
      await conn.ping();
      await conn.end();
      logger.info(`MySQL is ready (attempt ${attempt}/${maxRetries})`);
      return;
    } catch (err) {
      logger.warn(`Waiting for MySQL (${attempt}/${maxRetries}): ${err.message}`);
      await sleep(2000);
    }
  }
  throw new Error('Timed out waiting for MySQL to become ready');
}

async function boot() {
  try {
    await waitForMySQL();
    await ensureSchemaAndAdmin();
    require('../server');
  } catch (err) {
    logger.error('Docker bootstrap failed', err);
    process.exit(1);
  }
}

boot();
