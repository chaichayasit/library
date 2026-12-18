const router = require('express').Router();
const authRoutes = require('./auth.routes');
const bookRoutes = require('./book.routes');
const memberRoutes = require('./member.routes');
const borrowRoutes = require('./borrow.routes');
const reservationRoutes = require('./reservation.routes');
const notificationRoutes = require('./notification.routes');
const reportRoutes = require('./report.routes');
const bannerRoutes = require('./banner.routes');
const uploadRoutes = require('./upload.routes');

router.get('/health', (req, res) => {
  res.json({ success: true, status: 'ok', timestamp: new Date().toISOString() });
});

router.use('/auth', authRoutes);
router.use('/', bookRoutes);
router.use('/members', memberRoutes);
router.use('/transactions', borrowRoutes);
router.use('/reservations', reservationRoutes);
router.use('/notifications', notificationRoutes);
router.use('/reports', reportRoutes);
router.use('/banners', bannerRoutes);
router.use('/uploads', uploadRoutes);

module.exports = router;
