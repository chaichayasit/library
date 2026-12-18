const env = require('../config/env');
const { query, withTransaction } = require('../config/database');
const { AppError } = require('../middlewares/validate.middleware');
const { addDays, toMySQLDateTime, calculateFine } = require('../utils/dateHelper');
const { parseCopyScanCode } = require('../utils/codeGenerator');
const { recordAudit } = require('./audit.service');

/**
 * Borrow a book copy atomically with row-level locks to prevent race conditions.
 */
async function borrowBook({ memberIdentifier, scanCode, days = env.library.defaultBorrowDays, staffId, reservationId = null, notes = null }, ipAddress = null) {
  const barcode = parseCopyScanCode(scanCode);
  if (!barcode) {
    throw new AppError('กรุณาระบุรหัส Barcode หรือ QR Code ของเล่มหนังสือ', 400);
  }

  const borrowDays = Math.max(1, Math.min(30, Number(days) || env.library.defaultBorrowDays));

  const txResult = await withTransaction(async (conn) => {
    // 1. Lock member row
    const cleanMember = String(memberIdentifier).trim();
    const [userRows] = await conn.execute(
      `SELECT id, member_code, full_name, status, max_borrow_limit
       FROM users
       WHERE id = ? OR member_code = ? OR email = ?
       LIMIT 1 FOR UPDATE`,
      [Number(cleanMember) || 0, cleanMember.toUpperCase(), cleanMember.toLowerCase()]
    );

    if (!userRows.length) {
      throw new AppError(`ไม่พบสมาชิกรหัส "${cleanMember}"`, 404);
    }

    const member = userRows[0];
    if (member.status !== 'active') {
      throw new AppError('สมาชิกนี้ถูกระงับสิทธิ์การยืมชั่วคราว', 403);
    }

    // 2. Check active borrow count & overdue items
    const [activeRows] = await conn.execute(
      `SELECT COUNT(*) AS cnt,
              SUM(CASE WHEN due_date < NOW() THEN 1 ELSE 0 END) AS overdue_cnt
       FROM borrow_transactions
       WHERE user_id = ? AND status IN ('borrowed', 'overdue')`,
      [member.id]
    );

    const activeCount = Number(activeRows[0]?.cnt || 0);
    const overdueCount = Number(activeRows[0]?.overdue_cnt || 0);

    if (overdueCount > 0) {
      throw new AppError('สมาชิกมีหนังสือค้างส่งเกินกำหนด กรุณาคืนหนังสือก่อนทำการยืมใหม่', 400);
    }
    if (activeCount >= member.max_borrow_limit) {
      throw new AppError(`สมาชิกยืมหนังสือครบโควตาสูงสุดแล้ว (${member.max_borrow_limit} เล่ม)`, 400);
    }

    // 3. Lock physical book copy
    const [copyRows] = await conn.execute(
      `SELECT bc.*, b.title
       FROM book_copies bc
       JOIN books b ON b.id = bc.book_id
       WHERE bc.barcode = ? OR bc.qr_code_value = ?
       LIMIT 1 FOR UPDATE`,
      [barcode, String(scanCode).trim()]
    );

    if (!copyRows.length) {
      throw new AppError(`ไม่พบเล่มหนังสือรหัส "${barcode}"`, 404);
    }

    const copy = copyRows[0];
    let linkedReservationId = reservationId ? Number(reservationId) : null;

    if (copy.status === 'borrowed') {
      throw new AppError(`หนังสือเล่มนี้ (${copy.barcode}) กำลังถูกยืมอยู่`, 409);
    }
    if (copy.status === 'maintenance') {
      throw new AppError(`หนังสือเล่มนี้ (${copy.barcode}) อยู่ระหว่างซ่อมบำรุง`, 409);
    }

    // If copy is reserved, verify it belongs to this member's approved reservation
    if (copy.status === 'reserved') {
      const [resRows] = await conn.execute(
        `SELECT id, user_id FROM reservations
         WHERE copy_id = ? AND status = 'approved'
         LIMIT 1 FOR UPDATE`,
        [copy.id]
      );
      if (!resRows.length || resRows[0].user_id !== member.id) {
        throw new AppError(`หนังสือเล่มนี้ (${copy.barcode}) ถูกจองไว้โดยสมาชิกท่านอื่น`, 409);
      }
      linkedReservationId = resRows[0].id;
    }

    // 4. Create transaction & update copy status
    const now = new Date();
    const dueDate = addDays(now, borrowDays);

    const [insertRes] = await conn.execute(
      `INSERT INTO borrow_transactions (user_id, copy_id, staff_id, reservation_id, borrow_date, due_date, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, 'borrowed', ?)`,
      [member.id, copy.id, staffId, linkedReservationId, toMySQLDateTime(now), toMySQLDateTime(dueDate), notes]
    );

    await conn.execute(`UPDATE book_copies SET status = 'borrowed' WHERE id = ?`, [copy.id]);

    if (linkedReservationId) {
      await conn.execute(`UPDATE reservations SET status = 'fulfilled' WHERE id = ?`, [linkedReservationId]);
    }

    return {
      transactionId: insertRes.insertId,
      member: { id: member.id, member_code: member.member_code, full_name: member.full_name },
      copy: { id: copy.id, barcode: copy.barcode, title: copy.title },
      borrowDate: now.toISOString(),
      dueDate: dueDate.toISOString(),
    };
  });

  await recordAudit({
    actorId: staffId,
    action: 'BORROW_BOOK',
    entityType: 'borrow_transaction',
    entityId: txResult.transactionId,
    details: { member: txResult.member.member_code, barcode: txResult.copy.barcode },
    ipAddress,
  });

  return txResult;
}

/**
 * Return a borrowed book copy by Barcode/QR or Transaction ID.
 */
async function returnBook({ scanCode = '', transactionId = null, finePaid = true, conditionStatus = null, notes = null, staffId }, ipAddress = null) {
  const barcode = parseCopyScanCode(scanCode);

  const result = await withTransaction(async (conn) => {
    let txRows;
    if (transactionId) {
      [txRows] = await conn.execute(
        `SELECT bt.*, bc.barcode, bc.book_id, b.title, u.member_code, u.full_name
         FROM borrow_transactions bt
         JOIN book_copies bc ON bc.id = bt.copy_id
         JOIN books b ON b.id = bc.book_id
         JOIN users u ON u.id = bt.user_id
         WHERE bt.id = ? AND bt.status IN ('borrowed', 'overdue')
         LIMIT 1 FOR UPDATE`,
        [Number(transactionId)]
      );
    } else if (barcode) {
      [txRows] = await conn.execute(
        `SELECT bt.*, bc.barcode, bc.book_id, b.title, u.member_code, u.full_name
         FROM borrow_transactions bt
         JOIN book_copies bc ON bc.id = bt.copy_id
         JOIN books b ON b.id = bc.book_id
         JOIN users u ON u.id = bt.user_id
         WHERE (bc.barcode = ? OR bc.qr_code_value = ?) AND bt.status IN ('borrowed', 'overdue')
         ORDER BY bt.id DESC LIMIT 1 FOR UPDATE`,
        [barcode, String(scanCode).trim()]
      );
    } else {
      throw new AppError('กรุณาระบุรหัส Barcode / QR Code หรือเลขที่รายการยืม', 400);
    }

    if (!txRows.length) {
      throw new AppError('ไม่พบรายการค้างยืมสำหรับหนังสือเล่มนี้', 404);
    }

    const tx = txRows[0];
    const now = new Date();
    const { overdueDays, fineAmount } = calculateFine(tx.due_date, now, env.library.finePerDay);

    await conn.execute(
      `UPDATE borrow_transactions
       SET return_date = ?, fine_amount = ?, fine_paid = ?, status = 'returned',
           notes = COALESCE(?, notes)
       WHERE id = ?`,
      [toMySQLDateTime(now), fineAmount, fineAmount > 0 ? (finePaid ? 1 : 0) : 1, notes, tx.id]
    );

    const newCopyStatus = conditionStatus === 'damaged' ? 'maintenance' : 'available';
    await conn.execute(
      `UPDATE book_copies
       SET status = ?, condition_status = COALESCE(?, condition_status)
       WHERE id = ?`,
      [newCopyStatus, conditionStatus || null, tx.copy_id]
    );

    return {
      transactionId: tx.id,
      barcode: tx.barcode,
      title: tx.title,
      member: { member_code: tx.member_code, full_name: tx.full_name },
      returnDate: now.toISOString(),
      overdueDays,
      fineAmount,
      finePaid: fineAmount > 0 ? Boolean(finePaid) : true,
    };
  });

  await recordAudit({
    actorId: staffId,
    action: 'RETURN_BOOK',
    entityType: 'borrow_transaction',
    entityId: result.transactionId,
    details: { barcode: result.barcode, overdueDays: result.overdueDays, fineAmount: result.fineAmount },
    ipAddress,
  });

  return result;
}

/**
 * Renew an active borrow transaction by +7 days (max 1 renewal if not overdue or reserved).
 */
async function renewBorrow(transactionId, actorUser) {
  return withTransaction(async (conn) => {
    const [rows] = await conn.execute(
      `SELECT bt.*, bc.book_id, b.title
       FROM borrow_transactions bt
       JOIN book_copies bc ON bc.id = bt.copy_id
       JOIN books b ON b.id = bc.book_id
       WHERE bt.id = ? LIMIT 1 FOR UPDATE`,
      [Number(transactionId)]
    );

    if (!rows.length) throw new AppError('ไม่พบรายการยืม', 404);
    const tx = rows[0];

    const isStaff = actorUser.role === 'staff' || actorUser.role === 'admin';
    if (!isStaff && tx.user_id !== actorUser.id) {
      throw new AppError('คุณไม่มีสิทธิ์ต่ออายุรายการยืมนี้', 403);
    }

    if (tx.status !== 'borrowed') {
      throw new AppError('สามารถต่ออายุได้เฉพาะรายการที่กำลังยืมและยังไม่เกินกำหนดเท่านั้น', 400);
    }
    if (new Date(tx.due_date) < new Date()) {
      throw new AppError('หนังสือเลยกำหนดคืนแล้ว ไม่สามารถต่ออายุออนไลน์ได้ กรุณาติดต่อเจ้าหน้าที่', 400);
    }
    if (tx.renew_count >= 1) {
      throw new AppError('รายการนี้ต่ออายุครบจำนวนครั้งที่กำหนดแล้ว (สูงสุด 1 ครั้ง)', 400);
    }

    // Block renewal if another member has a pending reservation for this book
    const [pendingRes] = await conn.execute(
      `SELECT COUNT(*) AS cnt FROM reservations WHERE book_id = ? AND status = 'pending'`,
      [tx.book_id]
    );
    if ((pendingRes[0]?.cnt || 0) > 0) {
      throw new AppError('มีสมาชิกท่านอื่นกำลังรอคิวจองหนังสือเล่มนี้ จึงไม่สามารถต่ออายุได้', 400);
    }

    const newDueDate = addDays(tx.due_date, env.library.defaultBorrowDays);
    await conn.execute(
      `UPDATE borrow_transactions SET due_date = ?, renew_count = renew_count + 1 WHERE id = ?`,
      [toMySQLDateTime(newDueDate), tx.id]
    );

    return {
      transactionId: tx.id,
      title: tx.title,
      newDueDate: newDueDate.toISOString(),
    };
  });
}

async function listTransactions({ userId = null, status = '', search = '', page = 1, limit = 20 }) {
  const pageNum = Math.max(1, Number(page));
  const pageSize = Math.min(100, Math.max(1, Number(limit)));
  const offset = (pageNum - 1) * pageSize;

  const conditions = [];
  const params = [];

  if (userId) {
    conditions.push('bt.user_id = ?');
    params.push(Number(userId));
  }
  if (status) {
    if (status === 'active') {
      conditions.push("bt.status IN ('borrowed', 'overdue')");
    } else {
      conditions.push('bt.status = ?');
      params.push(status);
    }
  }
  if (search.trim()) {
    const term = `%${search.trim()}%`;
    conditions.push('(b.title LIKE ? OR bc.barcode LIKE ? OR u.member_code LIKE ? OR u.full_name LIKE ?)');
    params.push(term, term, term, term);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRows = await query(
    `SELECT COUNT(*) AS total
     FROM borrow_transactions bt
     JOIN book_copies bc ON bc.id = bt.copy_id
     JOIN books b ON b.id = bc.book_id
     JOIN users u ON u.id = bt.user_id
     ${whereClause}`,
    params
  );
  const total = countRows[0]?.total || 0;

  const items = await query(
    `SELECT bt.*,
            bc.barcode, bc.qr_code_value,
            b.id AS book_id, b.title, b.author, b.shelf_location,
            u.member_code, u.full_name, u.email, u.phone,
            s.full_name AS staff_name,
            GREATEST(0, DATEDIFF(CURDATE(), DATE(bt.due_date))) AS current_overdue_days
     FROM borrow_transactions bt
     JOIN book_copies bc ON bc.id = bt.copy_id
     JOIN books b ON b.id = bc.book_id
     JOIN users u ON u.id = bt.user_id
     LEFT JOIN users s ON s.id = bt.staff_id
     ${whereClause}
     ORDER BY bt.created_at DESC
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

module.exports = {
  borrowBook,
  returnBook,
  renewBorrow,
  listTransactions,
};
