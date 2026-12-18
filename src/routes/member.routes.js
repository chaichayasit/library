const router = require('express').Router();
const memberController = require('../controllers/member.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

router.get('/me/card', authenticate, memberController.getMyQrCard);
router.get('/lookup', authenticate, authorize('staff', 'admin'), memberController.lookupMember);
router.get('/', authenticate, authorize('staff', 'admin'), memberController.listMembers);
router.post('/', authenticate, authorize('staff', 'admin'), memberController.createMember);
router.put('/:id', authenticate, authorize('staff', 'admin'), memberController.updateMember);

module.exports = router;
