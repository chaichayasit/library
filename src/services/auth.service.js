const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query, withTransaction } = require('../config/database');
const { AppError } = require('../middlewares/validate.middleware');
const { recordAudit } = require('./audit.service');

function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, memberCode: user.member_code },
    env.auth.jwtSecret,
    { expiresIn: env.auth.jwtExpiresIn }
  );
}

async function generateMemberCode(conn, role = 'member') {
  const prefix = role === 'admin' ? 'ADM' : role === 'staff' ? 'STF' : 'MEM';
  const year = new Date().getFullYear();
  const [rows] = await conn.execute(
    'SELECT COUNT(*) AS cnt FROM users WHERE member_code LIKE ?',
    [`${prefix}-${year}-%`]
  );
  const seq = String((rows[0]?.cnt || 0) + 1).padStart(4, '0');
  return `${prefix}-${year}-${seq}`;
}

async function registerMember({ fullName, email, password, phone = null, department = null }, ipAddress = null) {
  if (String(password).length < 6) {
    throw new AppError('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร', 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await withTransaction(async (conn) => {
    const [existing] = await conn.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [normalizedEmail]);
    if (existing.length) {
      throw new AppError('อีเมลนี้ถูกใช้งานแล้ว', 409);
    }

    const memberCode = await generateMemberCode(conn, 'member');
    const [result] = await conn.execute(
      `INSERT INTO users (member_code, full_name, email, password_hash, phone, department, role, status, max_borrow_limit)
       VALUES (?, ?, ?, ?, ?, ?, 'member', 'active', ?)`,
      [memberCode, fullName.trim(), normalizedEmail, passwordHash, phone, department, env.library.maxBorrowLimit]
    );

    const [created] = await conn.execute(
      'SELECT id, member_code, full_name, email, role, status, max_borrow_limit, phone, department FROM users WHERE id = ?',
      [result.insertId]
    );
    return created[0];
  });

  await recordAudit({
    actorId: user.id,
    action: 'REGISTER',
    entityType: 'user',
    entityId: user.id,
    details: { member_code: user.member_code },
    ipAddress,
  });

  const token = signToken(user);
  return { user, token };
}

async function login({ identifier, password }, ipAddress = null) {
  const cleanId = String(identifier).trim();
  const rows = await query(
    `SELECT id, member_code, full_name, email, password_hash, role, status, max_borrow_limit, phone, department
     FROM users
     WHERE email = ? OR member_code = ?
     LIMIT 1`,
    [cleanId.toLowerCase(), cleanId.toUpperCase()]
  );

  if (!rows.length) {
    throw new AppError('อีเมล/รหัสสมาชิก หรือรหัสผ่านไม่ถูกต้อง', 401);
  }

  const user = rows[0];
  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    throw new AppError('อีเมล/รหัสสมาชิก หรือรหัสผ่านไม่ถูกต้อง', 401);
  }

  if (user.status === 'suspended') {
    throw new AppError('บัญชีของคุณถูกระงับการใช้งาน กรุณาติดต่อเจ้าหน้าที่ห้องสมุด', 403);
  }

  delete user.password_hash;
  const token = signToken(user);

  await recordAudit({
    actorId: user.id,
    action: 'LOGIN',
    entityType: 'user',
    entityId: user.id,
    ipAddress,
  });

  return { user, token };
}

async function getProfile(userId) {
  const rows = await query(
    `SELECT id, member_code, full_name, email, phone, department, role, status, max_borrow_limit, created_at
     FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );
  if (!rows.length) throw new AppError('ไม่พบข้อมูลผู้ใช้', 404);
  return rows[0];
}

async function updateProfile(userId, { fullName, phone, department }) {
  await query(
    `UPDATE users SET full_name = ?, phone = ?, department = ? WHERE id = ?`,
    [fullName.trim(), phone || null, department || null, userId]
  );
  return getProfile(userId);
}

async function changePassword(userId, { currentPassword, newPassword }) {
  if (String(newPassword).length < 6) {
    throw new AppError('รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร', 400);
  }
  const rows = await query('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [userId]);
  if (!rows.length) throw new AppError('ไม่พบผู้ใช้', 404);

  const match = await bcrypt.compare(currentPassword, rows[0].password_hash);
  if (!match) {
    throw new AppError('รหัสผ่านปัจจุบันไม่ถูกต้อง', 400);
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, userId]);
  return { updated: true };
}

module.exports = {
  registerMember,
  login,
  getProfile,
  updateProfile,
  changePassword,
};
