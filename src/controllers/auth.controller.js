const env = require('../config/env');
const authService = require('../services/auth.service');
const { requireFields } = require('../middlewares/validate.middleware');
const { ensureCsrfCookie } = require('../middlewares/csrf.middleware');

function setAuthCookie(res, token) {
  res.cookie('access_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.auth.cookieSecure,
    maxAge: 8 * 60 * 60 * 1000,
    path: '/',
  });
}

const getCsrfToken = (req, res) => {
  const token = ensureCsrfCookie(req, res);
  res.json({ success: true, csrfToken: token });
};

const register = async (req, res, next) => {
  try {
    requireFields(req.body, ['fullName', 'email', 'password']);
    const { user, token } = await authService.registerMember(req.body, req.ip);
    setAuthCookie(res, token);
    ensureCsrfCookie(req, res);
    res.status(201).json({ success: true, message: 'สมัครสมาชิกสำเร็จ', data: { user } });
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    requireFields(req.body, ['identifier', 'password']);
    const { user, token } = await authService.login(req.body, req.ip);
    setAuthCookie(res, token);
    ensureCsrfCookie(req, res);
    res.json({ success: true, message: 'เข้าสู่ระบบสำเร็จ', data: { user } });
  } catch (err) {
    next(err);
  }
};

const logout = (req, res) => {
  res.clearCookie('access_token', { path: '/' });
  res.json({ success: true, message: 'ออกจากระบบเรียบร้อยแล้ว' });
};

const me = async (req, res, next) => {
  try {
    const profile = await authService.getProfile(req.user.id);
    res.json({ success: true, data: profile });
  } catch (err) {
    next(err);
  }
};

const updateMe = async (req, res, next) => {
  try {
    requireFields(req.body, ['fullName']);
    const profile = await authService.updateProfile(req.user.id, req.body);
    res.json({ success: true, message: 'อัปเดตข้อมูลส่วนตัวเรียบร้อยแล้ว', data: profile });
  } catch (err) {
    next(err);
  }
};

const changePassword = async (req, res, next) => {
  try {
    requireFields(req.body, ['currentPassword', 'newPassword']);
    await authService.changePassword(req.user.id, req.body);
    res.json({ success: true, message: 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getCsrfToken,
  register,
  login,
  logout,
  me,
  updateMe,
  changePassword,
};
