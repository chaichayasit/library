const router = require('express').Router();
const borrowController = require('../controllers/borrow.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

router.get('/my', authenticate, borrowController.listMyTransactions);
router.post('/:id/renew', authenticate, borrowController.renewBorrow);

router.get('/', authenticate, authorize('staff', 'admin'), borrowController.listAllTransactions);
router.post('/borrow', authenticate, authorize('staff', 'admin'), borrowController.borrowBook);
router.post('/return', authenticate, authorize('staff', 'admin'), borrowController.returnBook);

module.exports = router;
