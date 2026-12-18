const router = require('express').Router();
const bannerController = require('../controllers/banner.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

router.get('/', bannerController.listActiveBanners);
router.get('/all', authenticate, authorize('staff', 'admin'), bannerController.listAllBanners);
router.post('/', authenticate, authorize('staff', 'admin'), bannerController.createBanner);
router.put('/:id', authenticate, authorize('staff', 'admin'), bannerController.updateBanner);
router.delete('/:id', authenticate, authorize('staff', 'admin'), bannerController.deleteBanner);

module.exports = router;
