const memberService = require('../services/member.service');
const { requireFields, parsePositiveInt } = require('../middlewares/validate.middleware');

const listMembers = async (req, res, next) => {
  try {
    const data = await memberService.listMembers(req.query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const lookupMember = async (req, res, next) => {
  try {
    const data = await memberService.lookupMemberByCode(req.query.code);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const createMember = async (req, res, next) => {
  try {
    requireFields(req.body, ['fullName', 'email']);
    const data = await memberService.createMemberByStaff(req.body, req.user.id, req.ip);
    res.status(201).json({ success: true, message: 'สร้างบัญชีสมาชิกสำเร็จ', data });
  } catch (err) {
    next(err);
  }
};

const updateMember = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id, 'memberId');
    const data = await memberService.updateMember(id, req.body, req.user.id, req.ip);
    res.json({ success: true, message: 'อัปเดตข้อมูลสมาชิกสำเร็จ', data });
  } catch (err) {
    next(err);
  }
};

const getMyQrCard = async (req, res, next) => {
  try {
    const data = await memberService.getMemberQrCard(req.user.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  listMembers,
  lookupMember,
  createMember,
  updateMember,
  getMyQrCard,
};
