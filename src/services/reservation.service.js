const env = require('../config/env');
const { query, withTransaction } = require('../config/database');
const { AppError } = require('../middlewares/validate.middleware');
const { addDays, toMySQLDateTime } = require('../utils/dateHelper');
const { recordAudit } = require('./audit.service');

async function createReservation(userId, bookId, staffNote = null) {
  return withTransaction(async (conn) => {
    const [bookRows] = await conn.execute('SELECT id, title FROM books WHERE id = ? LIMIT 1', [Number(bookId)]);
    if (!bookRows.length) throw new AppError('ไม่พบหนังสือที่ต้องการจอง', 404);

    const [activeRes] = await conn.execute(
      `SELECT COUNT(*) AS cnt FROM reservations WHERE user_id = ? AND status IN ('pending', 'approved')`,
      [userId]
    );
    if ((activeRes[0]?.cnt || 0) >= env.library.maxReserveLimit) {
      throw new AppError(`คุณมีรายการจองค้างอยู่ครบโควตาแล้ว (${env.library.maxReserveLimit} รายการ)`, 400);
    }

    const [dupRes] = await conn.execute(
      `SELECT id FROM reservations WHERE user_id = ? AND book_id = ? AND status IN ('pending', 'approved') LIMIT 1`,
      [userId, Number(bookId)]
    );
    if (dupRes.length) {
      throw new AppError('คุณได้ส่งคำขอจองหนังสือเล่มนี้ไว้แล้ว', 409);
    }

    const [insertRes] = await conn.execute(
      `INSERT INTO reservations (user_id, book_id, status, staff_note)
       VALUES (?, ?, 'pending', ?)`,
      [userId, Number(bookId), staffNote]
    );

    return {
      id: insertRes.insertId,
      bookTitle: bookRows[0].title,
      status: 'pending',
    };
  });
}

async function listReservations({ userId = null, status = '', page = 1, limit = 20 }) {
  const pageNum = Math.max(1, Number(page));
  const pageSize = Math.min(100, Math.max(1, Number(limit)));
  const offset = (pageNum - 1) * pageSize;

  const conditions = [];
  const params = [];

  if (userId) {
    conditions.push('r.user_id = ?');
    params.push(Number(userId));
  }
  if (status) {
    conditions.push('r.status = ?');
    params.push(status);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRows = await query(`SELECT COUNT(*) AS total FROM reservations r ${whereClause}`, params);
  const total = countRows[0]?.total || 0;

  const items = await query(
    `SELECT r.*,
            b.title, b.author, b.shelf_location,
            bc.barcode AS assigned_barcode,
            u.member_code, u.full_name, u.email,
            st.full_name AS approved_by_name,
            (SELECT COUNT(*) FROM book_copies c2 WHERE c2.book_id = r.book_id AND c2.status = 'available') AS available_copies
     FROM reservations r
     JOIN books b ON b.id = r.book_id
     JOIN users u ON u.id = r.user_id
     LEFT JOIN book_copies bc ON bc.id = r.copy_id
     LEFT JOIN users st ON st.id = r.approved_by
     ${whereClause}
     ORDER BY FIELD(r.status, 'pending', 'approved', 'fulfilled', 'rejected', 'expired', 'cancelled'), r.request_date DESC
     LIMIT ${pageSize} OFFSET ${offset}`,
    params
  );

  return {
    items,
    pagination: {
      page: pageNum,
      limit: pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  };
}

async function approveReservation(reservationId, staffId, { copyId = null, staffNote = null } = {}, ipAddress = null) {
  const result = await withTransaction(async (conn) => {
    const [resRows] = await conn.execute(
      `SELECT r.*, b.title
       FROM reservations r
       JOIN books b ON b.id = r.book_id
       WHERE r.id = ? LIMIT 1 FOR UPDATE`,
      [Number(reservationId)]
    );

    if (!resRows.length) throw new AppError('ไม่พบรายการจอง', 404);
    const reservation = resRows[0];
    if (reservation.status !== 'pending') {
      throw new AppError('รายการจองนี้ไม่อยู่ในสถานะรออนุมัติ', 400);
    }

    // Lock an available copy of the requested book
    let copyRows;
    if (copyId) {
      [copyRows] = await conn.execute(
        `SELECT * FROM book_copies WHERE id = ? AND book_id = ? AND status = 'available' LIMIT 1 FOR UPDATE`,
        [Number(copyId), reservation.book_id]
      );
    } else {
      [copyRows] = await conn.execute(
        `SELECT * FROM book_copies WHERE book_id = ? AND status = 'available' ORDER BY id ASC LIMIT 1 FOR UPDATE`,
        [reservation.book_id]
      );
    }

    if (!copyRows.length) {
      throw new AppError('ขณะนี้ไม่มีเล่มหนังสือว่างสำหรับอนุมัติการจอง', 409);
    }

    const copy = copyRows[0];
    const now = new Date();
    const expiresAt = addDays(now, env.library.reservationHoldDays);

    await conn.execute(
      `UPDATE book_copies SET status = 'reserved' WHERE id = ?`,
      [copy.id]
    );

    await conn.execute(
      `UPDATE reservations
       SET status = 'approved', copy_id = ?, approved_by = ?, approved_at = ?, expires_at = ?, staff_note = ?
       WHERE id = ?`,
      [copy.id, staffId, toMySQLDateTime(now), toMySQLDateTime(expiresAt), staffNote || 'อนุมัติการจองแล้ว กรุณามารับหนังสือภายในกำหนด', reservation.id]
    );

    await conn.execute(
      `INSERT INTO notifications (user_id, type, title, message, reference_id)
       VALUES (?, 'reservation_approved', ?, ?, ?)`,
      [
        reservation.user_id,
        'อนุมัติคำขอจองหนังสือแล้ว',
        `หนังสือ "${reservation.title}" (รหัสเล่ม ${copy.barcode}) ได้รับการอนุมัติการจองแล้ว กรุณามารับภายใน ${env.library.reservationHoldDays} วัน`,
        reservation.id,
      ]
    );

    return {
      id: reservation.id,
      status: 'approved',
      barcode: copy.barcode,
      expiresAt: expiresAt.toISOString(),
    };
  });

  await recordAudit({
    actorId: staffId,
    action: 'APPROVE_RESERVATION',
    entityType: 'reservation',
    entityId: reservationId,
    details: { barcode: result.barcode },
    ipAddress,
  });

  return result;
}

async function rejectReservation(reservationId, staffId, staffNote = 'ไม่สามารถอนุมัติคำขอจองได้ในขณะนี้', ipAddress = null) {
  await withTransaction(async (conn) => {
    const [resRows] = await conn.execute(
      `SELECT r.*, b.title FROM reservations r JOIN books b ON b.id = r.book_id WHERE r.id = ? LIMIT 1 FOR UPDATE`,
      [Number(reservationId)]
    );
    if (!resRows.length) throw new AppError('ไม่พบรายการจอง', 404);
    const reservation = resRows[0];
    if (reservation.status !== 'pending') {
      throw new AppError('สามารถปฏิเสธได้เฉพาะรายการที่รออนุมัติเท่านั้น', 400);
    }

    await conn.execute(
      `UPDATE reservations SET status = 'rejected', approved_by = ?, staff_note = ? WHERE id = ?`,
      [staffId, staffNote, reservation.id]
    );

    await conn.execute(
      `INSERT INTO notifications (user_id, type, title, message, reference_id)
       VALUES (?, 'reservation_rejected', ?, ?, ?)`,
      [
        reservation.user_id,
        'คำขอจองหนังสือไม่ผ่านการอนุมัติ',
        `คำขอจองหนังสือ "${reservation.title}" ถูกปฏิเสธ: ${staffNote}`,
        reservation.id,
      ]
    );
  });

  await recordAudit({
    actorId: staffId,
    action: 'REJECT_RESERVATION',
    entityType: 'reservation',
    entityId: reservationId,
    details: { staffNote },
    ipAddress,
  });

  return { id: Number(reservationId), status: 'rejected' };
}

async function cancelReservation(reservationId, user) {
  return withTransaction(async (conn) => {
    const [resRows] = await conn.execute('SELECT * FROM reservations WHERE id = ? LIMIT 1 FOR UPDATE', [Number(reservationId)]);
    if (!resRows.length) throw new AppError('ไม่พบรายการจอง', 404);
    const reservation = resRows[0];

    const isStaff = user.role === 'staff' || user.role === 'admin';
    if (!isStaff && reservation.user_id !== user.id) {
      throw new AppError('คุณไม่มีสิทธิ์ยกเลิกรายการจองนี้', 403);
    }

    if (!['pending', 'approved'].includes(reservation.status)) {
      throw new AppError('ไม่สามารถยกเลิกรายการจองในสถานะนี้ได้', 400);
    }

    await conn.execute(`UPDATE reservations SET status = 'cancelled' WHERE id = ?`, [reservation.id]);
    if (reservation.copy_id) {
      await conn.execute(`UPDATE book_copies SET status = 'available' WHERE id = ? AND status = 'reserved'`, [reservation.copy_id]);
    }

    return { id: reservation.id, status: 'cancelled' };
  });
}

module.exports = {
  createReservation,
  listReservations,
  approveReservation,
  rejectReservation,
  cancelReservation,
};
