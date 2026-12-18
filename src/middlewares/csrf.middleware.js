const crypto = require('crypto');
const env = require('../config/env');

const CSRF_COOKIE_NAME = 'csrf_token';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Issue a CSRF cookie if missing and return the token for client fetch headers.
 */
function ensureCsrfCookie(req, res) {
  let token = req.cookies && req.cookies[CSRF_COOKIE_NAME];
  if (!token || typeof token !== 'string' || token.length < 32) {
    token = crypto.randomBytes(32).toString('hex');
    res.cookie(CSRF_COOKIE_NAME, token, {
      httpOnly: false, // Readable by frontend JS to send in X-CSRF-Token header
      sameSite: 'lax',
      secure: env.auth.cookieSecure,
      path: '/',
    });
  }
  return token;
}

/**
 * Double-Submit Cookie CSRF verification middleware.
 * Protects all state-changing API routes (POST, PUT, PATCH, DELETE).
 */
function verifyCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    ensureCsrfCookie(req, res);
    return next();
  }

  // Allow Bearer-token API clients without cookie auth if explicitly using Authorization header
  if (!req.cookies?.access_token && req.headers.authorization?.startsWith('Bearer ')) {
    return next();
  }

  const cookieToken = req.cookies && req.cookies[CSRF_COOKIE_NAME];
  const headerToken = req.headers['x-csrf-token'];

  if (!cookieToken || !headerToken || cookieToken.length !== headerToken.length) {
    return res.status(403).json({
      success: false,
      message: 'CSRF Token ไม่ถูกต้องหรือหมดอายุ กรุณารีเฟรชหน้าเว็บแล้วลองใหม่',
    });
  }

  const valid = crypto.timingSafeEqual(
    Buffer.from(cookieToken, 'utf8'),
    Buffer.from(headerToken, 'utf8')
  );

  if (!valid) {
    return res.status(403).json({
      success: false,
      message: 'การตรวจสอบความปลอดภัย CSRF ล้มเหลว',
    });
  }

  next();
}

module.exports = {
  ensureCsrfCookie,
  verifyCsrf,
};
