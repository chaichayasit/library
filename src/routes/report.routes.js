const router = require('express').Router();
const reportController = require('../controllers/report.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

router.get('/dashboard', authenticate, authorize('staff', 'admin'), reportController.getDashboard);
router.get('/transactions', authenticate, authorize('staff', 'admin'), reportController.getReportPreview);
router.get('/export/excel', authenticate, authorize('staff', 'admin'), reportController.exportExcel);
router.get('/export/csv', authenticate, authorize('staff', 'admin'), reportController.exportCsv);
router.get('/export/pdf', authenticate, authorize('staff', 'admin'), reportController.exportPdf);

module.exports = router;
