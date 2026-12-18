const router = require('express').Router();
const reservationController = require('../controllers/reservation.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

router.get('/my', authenticate, reservationController.listMyReservations);
router.post('/', authenticate, reservationController.createReservation);
router.post('/:id/cancel', authenticate, reservationController.cancelReservation);

router.get('/', authenticate, authorize('staff', 'admin'), reservationController.listAllReservations);
router.post('/:id/approve', authenticate, authorize('staff', 'admin'), reservationController.approveReservation);
router.post('/:id/reject', authenticate, authorize('staff', 'admin'), reservationController.rejectReservation);

module.exports = router;
