const formatTime = () => new Date().toISOString();

const logger = {
  info(message, meta = null) {
    console.log(`[${formatTime()}] [INFO] ${message}`, meta ? JSON.stringify(meta) : '');
  },
  warn(message, meta = null) {
    console.warn(`[${formatTime()}] [WARN] ${message}`, meta ? JSON.stringify(meta) : '');
  },
  error(message, err = null) {
    console.error(`[${formatTime()}] [ERROR] ${message}`, err ? (err.stack || err.message || err) : '');
  },
};

module.exports = logger;
