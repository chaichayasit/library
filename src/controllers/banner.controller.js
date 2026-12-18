const bannerService = require('../services/banner.service');
const { requireFields, parsePositiveInt } = require('../middlewares/validate.middleware');

const listActiveBanners = async (req, res, next) => {
  try {
    const data = await bannerService.listActiveBanners();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const listAllBanners = async (req, res, next) => {
  try {
    const data = await bannerService.listAllBanners();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const createBanner = async (req, res, next) => {
  try {
    requireFields(req.body, ['title', 'imageUrl']);
    const data = await bannerService.createBanner(req.body, req.user.id, req.ip);
    res.status(201).json({ success: true, message: 'เพิ่ม Banner เรียบร้อยแล้ว', data });
  } catch (err) {
    next(err);
  }
};

const updateBanner = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'bannerId');
    requireFields(req.body, ['title', 'imageUrl']);
    const data = await bannerService.updateBanner(id, req.body, req.user.id, req.ip);
    res.json({ success: true, message: 'อัปเดต Banner เรียบร้อยแล้ว', data });
  } catch (err) {
    next(err);
  }
};

const deleteBanner = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'bannerId');
    await bannerService.deleteBanner(id, req.user.id, req.ip);
    res.json({ success: true, message: 'ลบ Banner เรียบร้อยแล้ว' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listActiveBanners,
  listAllBanners,
  createBanner,
  updateBanner,
  deleteBanner,
};
