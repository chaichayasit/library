require('dotenv').config();

const toInt = (val, fallback) => {
  const parsed = parseInt(val, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: toInt(process.env.PORT, 3000),
  appUrl: process.env.APP_URL || 'http://localhost:3000',

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: toInt(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    name: process.env.DB_NAME || 'library_db',
    connectionLimit: toInt(process.env.DB_CONNECTION_LIMIT, 15),
  },

  auth: {
    jwtSecret: process.env.JWT_SECRET || 'dev_library_secret_change_in_production_2026',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
    cookieSecure: process.env.COOKIE_SECURE === 'true',
  },

  library: {
    defaultBorrowDays: toInt(process.env.DEFAULT_BORROW_DAYS, 7),
    maxBorrowLimit: toInt(process.env.MAX_BORROW_LIMIT, 5),
    maxReserveLimit: toInt(process.env.MAX_RESERVE_LIMIT, 3),
    reservationHoldDays: toInt(process.env.RESERVATION_HOLD_DAYS, 3),
    finePerDay: toInt(process.env.FINE_PER_DAY, 5),
    dueSoonReminderDays: toInt(process.env.DUE_SOON_REMINDER_DAYS, 2),
  },

  notifyWebhookUrl: process.env.NOTIFY_WEBHOOK_URL || '',
};

if (env.nodeEnv === 'production' && env.auth.jwtSecret.includes('dev_library_secret')) {
  throw new Error('JWT_SECRET must be set to a strong secret in production!');
}

module.exports = env;
