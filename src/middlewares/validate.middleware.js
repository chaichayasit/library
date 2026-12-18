/**
 * Lightweight request payload validation helpers.
 */

class AppError extends Error {
  constructor(message, statusCode = 400, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

function requireFields(body, fields) {
  const missing = [];
  for (const field of fields) {
    const val = body?.[field];
    if (val === undefined || val === null || String(val).trim() === '') {
      missing.push(field);
    }
  }
  if (missing.length > 0) {
    throw new AppError(`กรุณากรอกข้อมูลให้ครบถ้วน: ${missing.join(', ')}`, 400);
  }
}

function parsePositiveInt(value, fieldName = 'id') {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(`ค่าของ ${fieldName} ไม่ถูกต้อง`, 400);
  }
  return num;
}

module.exports = {
  AppError,
  requireFields,
  parsePositiveInt,
};
