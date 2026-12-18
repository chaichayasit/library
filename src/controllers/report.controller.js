const reportService = require('../services/report.service');

const getDashboard = async (req, res, next) => {
  try {
    const data = await reportService.getDashboardStats();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const getReportPreview = async (req, res, next) => {
  try {
    const rows = await reportService.fetchReportRows(req.query);
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
};

const exportExcel = async (req, res, next) => {
  try {
    const buffer = await reportService.exportTransactionsExcel(req.query);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="library-report.xlsx"');
    res.send(Buffer.from(buffer));
  } catch (err) {
    next(err);
  }
};

const exportCsv = async (req, res, next) => {
  try {
    const buffer = await reportService.exportTransactionsCsv(req.query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="library-report.csv"');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};

const exportPdf = async (req, res, next) => {
  try {
    const buffer = await reportService.exportTransactionsPdf(req.query);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="library-report.pdf"');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDashboard,
  getReportPreview,
  exportExcel,
  exportCsv,
  exportPdf,
};
