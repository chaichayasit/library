const cron = require('node-cron');
const notificationService = require('../services/notification.service');
const logger = require('../utils/logger');

let reminderTask = null;

/**
 * Schedule daily due-date & overdue reminder sweep at 08:00 AM (Asia/Bangkok).
 */
function startReminderScheduler() {
  if (reminderTask) return reminderTask;

  reminderTask = cron.schedule(
    '0 8 * * *',
    async () => {
      try {
        logger.info('Running scheduled due-date reminder sweep...');
        const summary = await notificationService.runDailyDueReminderSweep();
        logger.info('Scheduled reminder sweep completed', summary);
      } catch (err) {
        logger.error('Scheduled reminder sweep failed', err);
      }
    },
    {
      scheduled: true,
      timezone: 'Asia/Bangkok',
    }
  );

  logger.info('Due-date reminder cron job registered (daily 08:00 Asia/Bangkok)');
  return reminderTask;
}

function stopReminderScheduler() {
  if (reminderTask) {
    reminderTask.stop();
    reminderTask = null;
  }
}

module.exports = {
  startReminderScheduler,
  stopReminderScheduler,
};
