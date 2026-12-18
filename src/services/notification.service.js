const env = require('../config/env');
const { query, withTransaction } = require('../config/database');
const logger = require('../utils/logger');

async function listUserNotifications(userId, limit = 30) {
  const safeLimit = Math.min(100, Math.max(1, Number(limit)));
  const items = await query(
    `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ${safeLimit}`,
    [userId]
  );
  const unreadRows = await query(
    `SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND is_read = 0`,
    [userId]
  );
  return {
    items,
    unreadCount: unreadRows[0]?.unread || 0,
  };
}

async function markRead(notificationId, userId) {
  await query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [Number(notificationId), userId]);
  return { success: true };
}

async function markAllRead(userId) {
  await query('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [userId]);
  return { success: true };
}

/**
 * Optional external notification hook (LINE Notify / Discord / Email Relay).
 */
async function dispatchExternalWebhook(payload) {
  if (!env.notifyWebhookUrl) return false;
  try {
    const res = await fetch(env.notifyWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch (err) {
    logger.warn('External webhook delivery failed', { error: err.message });
    return false;
  }
}

/**
 * Daily automated sweep:
 * 1. Flag overdue transactions (due_date < NOW())
 * 2. Create overdue notifications (avoid duplicate on same day)
 * 3. Create due-soon notifications (within DUE_SOON_REMINDER_DAYS)
 * 4. Expire uncollected approved reservations past expires_at & free the copy
 */
async function runDailyDueReminderSweep() {
  let summary = { overdueMarked: 0, dueSoonNotified: 0, overdueNotified: 0, expiredReservations: 0 };

  await withTransaction(async (conn) => {
    // 1. Mark active borrows past due date as 'overdue'
    const [overdueUpdate] = await conn.execute(
      `UPDATE borrow_transactions
       SET status = 'overdue'
       WHERE status = 'borrowed' AND due_date < NOW()`
    );
    summary.overdueMarked = overdueUpdate.affectedRows || 0;

    // 2. Notify overdue items not yet notified today
    const [overdueRows] = await conn.execute(
      `SELECT bt.id, bt.user_id, bt.due_date, b.title, bc.barcode, u.full_name, u.email
       FROM borrow_transactions bt
       JOIN book_copies bc ON bc.id = bt.copy_id
       JOIN books b ON b.id = bc.book_id
       JOIN users u ON u.id = bt.user_id
       WHERE bt.status = 'overdue'
         AND NOT EXISTS (
           SELECT 1 FROM notifications n
           WHERE n.reference_id = bt.id
             AND n.type = 'overdue'
             AND DATE(n.created_at) = CURDATE()
         )`
    );

    for (const row of overdueRows) {
      const msg = `หนังสือ "${row.title}" (${row.barcode}) เกินกำหนดคืนแล้ว กรุณานำส่งคืนที่เคาน์เตอร์ห้องสมุดโดยเร็ว`;
      await conn.execute(
        `INSERT INTO notifications (user_id, type, title, message, reference_id)
         VALUES (?, 'overdue', ?, ?, ?)`,
        [row.user_id, 'แจ้งเตือนหนังสือเกินกำหนดคืน', msg, row.id]
      );
      summary.overdueNotified++;
    }

    // 3. Notify due-soon items (due within N days) not yet notified for due_soon
    const [dueSoonRows] = await conn.execute(
      `SELECT bt.id, bt.user_id, bt.due_date, b.title, bc.barcode
       FROM borrow_transactions bt
       JOIN book_copies bc ON bc.id = bt.copy_id
       JOIN books b ON b.id = bc.book_id
       WHERE bt.status = 'borrowed'
         AND bt.due_date >= NOW()
         AND bt.due_date <= DATE_ADD(NOW(), INTERVAL ? DAY)
         AND NOT EXISTS (
           SELECT 1 FROM notifications n
           WHERE n.reference_id = bt.id AND n.type = 'due_soon'
         )`,
      [env.library.dueSoonReminderDays]
    );

    for (const row of dueSoonRows) {
      const dueStr = new Date(row.due_date).toLocaleDateString('th-TH');
      const msg = `หนังสือ "${row.title}" (${row.barcode}) จะครบกำหนดคืนในวันที่ ${dueStr} กรุณาเตรียมส่งคืนหรือต่ออายุล่วงหน้า`;
      await conn.execute(
        `INSERT INTO notifications (user_id, type, title, message, reference_id)
         VALUES (?, 'due_soon', ?, ?, ?)`,
        [row.user_id, 'แจ้งเตือนใกล้ครบกำหนดคืนหนังสือ', msg, row.id]
      );
      summary.dueSoonNotified++;
    }

    // 4. Expire approved reservations whose hold window elapsed
    const [expiredRes] = await conn.execute(
      `SELECT id, copy_id FROM reservations WHERE status = 'approved' AND expires_at < NOW() FOR UPDATE`
    );
    for (const r of expiredRes) {
      await conn.execute(`UPDATE reservations SET status = 'expired' WHERE id = ?`, [r.id]);
      if (r.copy_id) {
        await conn.execute(`UPDATE book_copies SET status = 'available' WHERE id = ? AND status = 'reserved'`, [r.copy_id]);
      }
      summary.expiredReservations++;
    }
  });

  if (summary.overdueNotified > 0 || summary.dueSoonNotified > 0) {
    await dispatchExternalWebhook({ event: 'daily_reminder_sweep', summary });
  }

  return summary;
}

module.exports = {
  listUserNotifications,
  markRead,
  markAllRead,
  runDailyDueReminderSweep,
};
