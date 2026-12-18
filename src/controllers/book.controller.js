const bookService = require('../services/book.service');
const { requireFields, parsePositiveInt } = require('../middlewares/validate.middleware');

const listCategories = async (req, res, next) => {
  try {
    const data = await bookService.listCategories();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const createCategory = async (req, res, next) => {
  try {
    requireFields(req.body, ['code', 'name']);
    const data = await bookService.createCategory(req.body, req.user.id, req.ip);
    res.status(201).json({ success: true, message: 'เพิ่มหมวดหมู่สำเร็จ', data });
  } catch (err) {
    next(err);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'categoryId');
    requireFields(req.body, ['code', 'name']);
    const data = await bookService.updateCategory(id, req.body, req.user.id, req.ip);
    res.json({ success: true, message: 'แก้ไขหมวดหมู่สำเร็จ', data });
  } catch (err) {
    next(err);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'categoryId');
    await bookService.deleteCategory(id, req.user.id, req.ip);
    res.json({ success: true, message: 'ลบหมวดหมู่สำเร็จ' });
  } catch (err) {
    next(err);
  }
};

const listAnnouncements = async (req, res, next) => {
  try {
    const data = await bookService.listAnnouncements(true);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const listBooks = async (req, res, next) => {
  try {
    const data = await bookService.listBooks(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const getBookById = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'bookId');
    const data = await bookService.getBookById(id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const createBook = async (req, res, next) => {
  try {
    requireFields(req.body, ['title', 'author', 'categoryId']);
    const data = await bookService.createBook(req.body, req.user.id, req.ip);
    res.status(201).json({ success: true, message: 'เพิ่มหนังสือเรียบร้อยแล้ว', data });
  } catch (err) {
    next(err);
  }
};

const updateBook = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'bookId');
    requireFields(req.body, ['title', 'author', 'categoryId']);
    const data = await bookService.updateBook(id, req.body, req.user.id, req.ip);
    res.json({ success: true, message: 'แก้ไขข้อมูลหนังสือเรียบร้อยแล้ว', data });
  } catch (err) {
    next(err);
  }
};

const deleteBook = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'bookId');
    await bookService.deleteBook(id, req.user.id, req.ip);
    res.json({ success: true, message: 'ลบหนังสือเรียบร้อยแล้ว' });
  } catch (err) {
    next(err);
  }
};

const addCopy = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'bookId');
    const data = await bookService.addCopy(id, req.body || {}, req.user.id, req.ip);
    res.status(201).json({ success: true, message: 'เพิ่มเล่มหนังสือและสร้าง Barcode/QR สำเร็จ', data });
  } catch (err) {
    next(err);
  }
};

const updateCopyStatus = async (req, res, next) => {
  try {
    const copyId = parsePositiveInt(req.params.copyId, 'copyId');
    const data = await bookService.updateCopyStatus(copyId, req.body || {});
    res.json({ success: true, message: 'อัปเดตสถานะเล่มหนังสือสำเร็จ', data });
  } catch (err) {
    next(err);
  }
};

const lookupCopyByScan = async (req, res, next) => {
  try {
    const code = req.query.code || req.body?.code;
    const data = await bookService.lookupByScanCode(code);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const getCopyCodes = async (req, res, next) => {
  try {
    const copyId = parsePositiveInt(req.params.copyId, 'copyId');
    const data = await bookService.getCopyCodes(copyId);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listAnnouncements,
  listBooks,
  getBookById,
  createBook,
  updateBook,
  deleteBook,
  addCopy,
  updateCopyStatus,
  lookupCopyByScan,
  getCopyCodes,
};
