const env = require('./config/env');
const app = require('./app');
const { testConnection, pool } = require('./config/database');
const { startReminderScheduler, stopReminderScheduler } = require('./jobs/reminder.job');
const { ensureSchemaAndAdmin, ensureBannersTable } = require('./scripts/initDb');
const logger = require('./utils/logger');

function logMySQLDiagnosis(err) {
  console.error('\n================ MySQL Connection Error ================');
  console.error(`Code    : ${err.code || 'UNKNOWN'}`);
  console.error(`Target  : ${env.db.user}@${env.db.host}:${env.db.port}/${env.db.name}`);
  console.error(`Message : ${err.message}`);

  if (err.code === 'ER_ACCESS_DENIED_ERROR') {
    console.error('สาเหตุ   : รหัสผ่านหรือชื่อผู้ใช้ MySQL ในไฟล์ .env (DB_USER / DB_PASSWORD) ไม่ถูกต้อง');
    console.error('แก้ไข   : ตรวจสอบไฟล์ .env ให้ตรงกับ MySQL ของคุณ (ถ้าใช้ MySQL ใน Docker ให้ใช้ DB_PORT=3307 และ DB_PASSWORD=LibraryRoot@2026)');
  } else if (err.code === 'ECONNREFUSED') {
    console.error('สาเหตุ   : ไม่สามารถเชื่อมต่อ MySQL ที่พอร์ตนี้ได้ (MySQL ยังไม่เปิดทำงาน หรือพอร์ตไม่ตรง)');
    console.error('แก้ไข   : เปิดบริการ MySQL หรือรัน Docker ด้วย docker compose up -d');
  } else if (err.code === 'ER_BAD_DB_ERROR') {
    console.error(`สาเหตุ   : ยังไม่มีฐานข้อมูล "${env.db.name}" ใน MySQL`);
    console.error('แก้ไข   : รันคำสั่ง npm run db:init เพื่อสร้างฐานข้อมูลและข้อมูลตัวอย่าง');
  }
  console.error('========================================================\n');
}

async function bootstrap() {
  try {
    try {
      await testConnection();
    } catch (err) {
      // Auto-initialize schema & admin account if database doesn't exist yet
      if (err.code === 'ER_BAD_DB_ERROR') {
        logger.warn(`Database "${env.db.name}" not found. Running automatic schema initialization...`);
        await ensureSchemaAndAdmin();
        await testConnection();
      } else {
        throw err;
      }
    }

    logger.info(`Connected to MySQL (${env.db.host}:${env.db.port}/${env.db.name})`);
    await ensureBannersTable();
    startReminderScheduler();

    const server = app.listen(env.port, '0.0.0.0', () => {
      logger.info(`Library System running at ${env.appUrl} (PORT ${env.port}, ENV ${env.nodeEnv})`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`\n❌ พอร์ต ${env.port} ถูกใช้งานอยู่แล้ว (EADDRINUSE)`);
        console.error('   วิธีแก้:');
        console.error('   1) หากกำลังรัน Docker container library-app อยู่ ให้หยุดก่อนด้วย: docker stop library-app');
        console.error('   2) หรือเปลี่ยน PORT=3001 และ APP_URL=http://localhost:3001 ในไฟล์ .env\n');
        stopReminderScheduler();
        pool.end().finally(() => process.exit(1));
        return;
      }
      logger.error('HTTP server error', err);
      process.exit(1);
    });

    const shutdown = async (signal) => {
      logger.info(`Received ${signal}, shutting down gracefully...`);
      stopReminderScheduler();
      server.close(async () => {
        await pool.end();
        logger.info('MySQL pool closed. Goodbye.');
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    logMySQLDiagnosis(err);
    process.exit(1);
  }
}

bootstrap();
