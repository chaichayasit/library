const router = require('express').Router();
const bookController = require('../controllers/book.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');

// Public catalog endpoints
router.get('/categories', bookController.listCategories);
router.post('/categories', authenticate, authorize('staff', 'admin'), bookController.createCategory);
router.put('/categories/:id', authenticate, authorize('staff', 'admin'), bookController.updateCategory);
router.delete('/categories/:id', authenticate, authorize('staff', 'admin'), bookController.deleteCategory);
router.get('/announcements', bookController.listAnnouncements);
router.get('/books', bookController.listBooks);
router.get('/books/scan', authenticate, authorize('staff', 'admin'), bookController.lookupCopyByScan);
router.get('/books/:id', bookController.getBookById);

// Staff & Admin management endpoints
router.post('/books', authenticate, authorize('staff', 'admin'), bookController.createBook);
router.put('/books/:id', authenticate, authorize('staff', 'admin'), bookController.updateBook);
router.delete('/books/:id', authenticate, authorize('staff', 'admin'), bookController.deleteBook);

router.post('/books/:id/copies', authenticate, authorize('staff', 'admin'), bookController.addCopy);
router.patch('/copies/:copyId', authenticate, authorize('staff', 'admin'), bookController.updateCopyStatus);
router.get('/copies/:copyId/codes', authenticate, authorize('staff', 'admin'), bookController.getCopyCodes);

module.exports = router;
