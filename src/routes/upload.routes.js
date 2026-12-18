const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const router = require('express').Router();
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { AppError } = require('../middlewares/validate.middleware');

const MIME_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const ALLOWED_FOLDERS = new Set(['books', 'banners']);

router.post('/', authenticate, authorize('staff', 'admin'), (req, res, next) => {
  try {
    const folder = ALLOWED_FOLDERS.has(req.body?.folder) ? req.body.folder : 'books';
    const dataUrl = String(req.body?.dataUrl || '');

    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
      throw new AppError('รูปแบบไฟล์รูปภาพไม่ถูกต้อง (รองรับ JPG, PNG, WebP, GIF)', 400);
    }

    const mime = match[1].toLowerCase();
    const ext = MIME_EXT[mime];
    if (!ext) {
      throw new AppError('รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WebP หรือ GIF เท่านั้น', 400);
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 4 * 1024 * 1024) {
      throw new AppError('ขนาดไฟล์รูปภาพต้องไม่เกิน 4 MB', 400);
    }

    const uploadDir = path.resolve(__dirname, `../../public/uploads/${folder}`);
    fs.mkdirSync(uploadDir, { recursive: true });

    const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(uploadDir, filename), buffer);

    res.status(201).json({
      success: true,
      message: 'อัปโหลดรูปภาพสำเร็จ',
      data: { url: `/uploads/${folder}/${filename}` },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
