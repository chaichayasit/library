const reservationService = require('../services/reservation.service');
const { requireFields, parsePositiveInt } = require('../middlewares/validate.middleware');

const createReservation = async (req, res, next) => {
  try {
    requireFields(req.body, ['bookId']);
    const data = await reservationService.createReservation(req.user.id, req.body.bookId, req.body.note || null);
    res.status(201).json({ success: true, message: 'ส่งคำขอจองหนังสือเรียบร้อยแล้ว รอเจ้าหน้าที่อนุมัติ', data });
  } catch (err) {
    next(err);
  }
};

const listMyReservations = async (req, res, next) => {
  try {
    const data = await reservationService.listReservations({ ...req.query, userId: req.user.id });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const listAllReservations = async (req, res, next) => {
  try {
    const data = await reservationService.listReservations(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const approveReservation = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'reservationId');
    const data = await reservationService.approveReservation(id, req.user.id, req.body || {}, req.ip);
    res.json({ success: true, message: 'อนุมัติคำขอจองหนังสือเรียบร้อยแล้ว', data });
  } catch (err) {
    next(err);
  }
};

const rejectReservation = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'reservationId');
    const data = await reservationService.rejectReservation(id, req.user.id, req.body?.staffNote, req.ip);
    res.json({ success: true, message: 'ปฏิเสธคำขอจองเรียบร้อยแล้ว', data });
  } catch (err) {
    next(err);
  }
};

const cancelReservation = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'reservationId');
    const data = await reservationService.cancelReservation(id, req.user);
    res.json({ success: true, message: 'ยกเลิกคำขอจองเรียบร้อยแล้ว', data });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createReservation,
  listMyReservations,
  listAllReservations,
  approveReservation,
  rejectReservation,
  cancelReservation,
};
