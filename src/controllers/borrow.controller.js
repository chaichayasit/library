const borrowService = require('../services/borrow.service');
const { requireFields, parsePositiveInt } = require('../middlewares/validate.middleware');

const borrowBook = async (req, res, next) => {
  try {
    requireFields(req.body, ['memberIdentifier', 'scanCode']);
    const data = await borrowService.borrowBook(
      { ...req.body, staffId: req.user.id },
      req.ip
    );
    res.status(201).json({ success: true, message: 'บันทึกการยืมหนังสือสำเร็จ', data });
  } catch (err) {
    next(err);
  }
};

const returnBook = async (req, res, next) => {
  try {
    const data = await borrowService.returnBook(
      { ...req.body, staffId: req.user.id },
      req.ip
    );
    res.json({ success: true, message: 'บันทึกการคืนหนังสือสำเร็จ', data });
  } catch (err) {
    next(err);
  }
};

const renewBorrow = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'transactionId');
    const data = await borrowService.renewBorrow(id, req.user);
    res.json({ success: true, message: 'ต่ออายุการยืมเรียบร้อยแล้ว', data });
  } catch (err) {
    next(err);
  }
};

const listMyTransactions = async (req, res, next) => {
  try {
    const data = await borrowService.listTransactions({
      ...req.query,
      userId: req.user.id,
    });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const listAllTransactions = async (req, res, next) => {
  try {
    const data = await borrowService.listTransactions(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  borrowBook,
  returnBook,
  renewBorrow,
  listMyTransactions,
  listAllTransactions,
};
