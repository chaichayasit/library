const router = require('express').Router();
const authController = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { authLimiter } = require('../middlewares/rateLimit.middleware');

router.get('/csrf-token', authController.getCsrfToken);
router.post('/register', authLimiter, authController.register);
router.post('/login', authLimiter, authController.login);
router.post('/logout', authController.logout);

router.get('/me', authenticate, authController.me);
router.put('/me', authenticate, authController.updateMe);
router.put('/password', authenticate, authController.changePassword);

module.exports = router;
