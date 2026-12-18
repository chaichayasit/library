const notificationService = require('../services/notification.service');
const { parsePositiveInt } = require('../middlewares/validate.middleware');

const listMyNotifications = async (req, res, next) => {
  try {
    const data = await notificationService.listUserNotifications(req.user.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const markRead = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'notificationId');
    await notificationService.markRead(id, req.user.id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

const markAllRead = async (req, res, next) => {
  try {
    await notificationService.markAllRead(req.user.id);
    res.json({ success: true, message: 'อ่านการแจ้งเตือนทั้งหมดแล้ว' });
  } catch (err) {
    next(err);
  }
};

const triggerReminderSweep = async (req, res, next) => {
  try {
    const summary = await notificationService.runDailyDueReminderSweep();
    res.json({ success: true, message: 'ตรวจสอบและส่งแจ้งเตือนวันคืนเรียบร้อยแล้ว', data: summary });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listMyNotifications,
  markRead,
  markAllRead,
  triggerReminderSweep,
};
