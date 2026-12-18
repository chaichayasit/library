const router = require('express').Router();
const notificationController = require('../controllers/notification.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

router.get('/my', authenticate, notificationController.listMyNotifications);
router.post('/read-all', authenticate, notificationController.markAllRead);
router.post('/:id/read', authenticate, notificationController.markRead);
router.post('/run-sweep', authenticate, authorize('staff', 'admin'), notificationController.triggerReminderSweep);

module.exports = router;
