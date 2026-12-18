const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const { query } = require('../config/database');

async function getDashboardStats() {
  const [kpiRows] = await Promise.all([
    query(`
      SELECT
        (SELECT COUNT(*) FROM books) AS total_titles,
        (SELECT COUNT(*) FROM book_copies) AS total_copies,
        (SELECT COUNT(*) FROM book_copies WHERE status = 'available') AS available_copies,
        (SELECT COUNT(*) FROM users WHERE role = 'member' AND status = 'active') AS active_members,
        (SELECT COUNT(*) FROM borrow_transactions WHERE status IN ('borrowed', 'overdue')) AS active_borrows,
        (SELECT COUNT(*) FROM borrow_transactions WHERE status = 'overdue' OR (status = 'borrowed' AND due_date < NOW())) AS overdue_borrows,
        (SELECT COUNT(*) FROM reservations WHERE status = 'pending') AS pending_reservations,
        (SELECT COALESCE(SUM(fine_amount), 0) FROM borrow_transactions WHERE fine_paid = 1) AS total_fines_collected
    `),
  ]);

  const monthlyTrends = await query(`
    SELECT
      DATE_FORMAT(borrow_date, '%Y-%m') AS month_key,
      COUNT(*) AS borrow_count,
      SUM(CASE WHEN status = 'returned' THEN 1 ELSE 0 END) AS return_count
    FROM borrow_transactions
    WHERE borrow_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
    GROUP BY DATE_FORMAT(borrow_date, '%Y-%m')
    ORDER BY month_key ASC
  `);

  const categoryStats = await query(`
    SELECT c.name AS category_name, COUNT(bt.id) AS borrow_count
    FROM categories c
    LEFT JOIN books b ON b.category_id = c.id
    LEFT JOIN book_copies bc ON bc.book_id = b.id
    LEFT JOIN borrow_transactions bt ON bt.copy_id = bc.id
    GROUP BY c.id, c.name
    ORDER BY borrow_count DESC
  `);

  const topBooks = await query(`
    SELECT b.id, b.title, b.author, c.name AS category_name, COUNT(bt.id) AS borrow_count
    FROM books b
    JOIN categories c ON c.id = b.category_id
    LEFT JOIN book_copies bc ON bc.book_id = b.id
    LEFT JOIN borrow_transactions bt ON bt.copy_id = bc.id
    GROUP BY b.id
    ORDER BY borrow_count DESC, b.id ASC
    LIMIT 5
  `);

  const overdueList = await query(`
    SELECT bt.id, bt.borrow_date, bt.due_date,
           GREATEST(0, DATEDIFF(CURDATE(), DATE(bt.due_date))) AS overdue_days,
           bc.barcode, b.title,
           u.member_code, u.full_name, u.phone, u.email
    FROM borrow_transactions bt
    JOIN book_copies bc ON bc.id = bt.copy_id
    JOIN books b ON b.id = bc.book_id
    JOIN users u ON u.id = bt.user_id
    WHERE bt.status = 'overdue' OR (bt.status = 'borrowed' AND bt.due_date < NOW())
    ORDER BY bt.due_date ASC
    LIMIT 20
  `);

  return {
    kpis: kpiRows[0],
    monthlyTrends,
    categoryStats,
    topBooks,
    overdueList,
  };
}

async function fetchReportRows({ startDate = '', endDate = '', status = '' }) {
  const conditions = [];
  const params = [];

  if (startDate) {
    conditions.push('DATE(bt.borrow_date) >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('DATE(bt.borrow_date) <= ?');
    params.push(endDate);
  }
  if (status) {
    conditions.push('bt.status = ?');
    params.push(status);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return query(
    `SELECT bt.id, u.member_code, u.full_name, b.title, bc.barcode,
            bt.borrow_date, bt.due_date, bt.return_date, bt.status, bt.fine_amount
     FROM borrow_transactions bt
     JOIN users u ON u.id = bt.user_id
     JOIN book_copies bc ON bc.id = bt.copy_id
     JOIN books b ON b.id = bc.book_id
     ${whereClause}
     ORDER BY bt.borrow_date DESC
     LIMIT 1000`,
    params
  );
}

async function exportTransactionsExcel(filters) {
  const rows = await fetchReportRows(filters);
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Borrow Return Report');

  sheet.columns = [
    { header: 'รหัสรายการ', key: 'id', width: 12 },
    { header: 'รหัสสมาชิก', key: 'member_code', width: 18 },
    { header: 'ชื่อสมาชิก', key: 'full_name', width: 26 },
    { header: 'ชื่อหนังสือ', key: 'title', width: 38 },
    { header: 'Barcode เล่ม', key: 'barcode', width: 18 },
    { header: 'วันที่ยืม', key: 'borrow_date', width: 20 },
    { header: 'กำหนดคืน', key: 'due_date', width: 20 },
    { header: 'วันที่คืนจริง', key: 'return_date', width: 20 },
    { header: 'สถานะ', key: 'status', width: 14 },
    { header: 'ค่าปรับ (บาท)', key: 'fine_amount', width: 14 },
  ];

  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };

  for (const r of rows) {
    sheet.addRow({
      ...r,
      borrow_date: r.borrow_date ? new Date(r.borrow_date).toLocaleString('th-TH') : '-',
      due_date: r.due_date ? new Date(r.due_date).toLocaleString('th-TH') : '-',
      return_date: r.return_date ? new Date(r.return_date).toLocaleString('th-TH') : '-',
      fine_amount: Number(r.fine_amount || 0),
    });
  }

  return workbook.xlsx.writeBuffer();
}

async function exportTransactionsCsv(filters) {
  const rows = await fetchReportRows(filters);
  const header = ['ID', 'Member Code', 'Member Name', 'Book Title', 'Barcode', 'Borrow Date', 'Due Date', 'Return Date', 'Status', 'Fine (THB)'];
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  const lines = [header.map(escape).join(',')];
  for (const r of rows) {
    lines.push([
      r.id,
      r.member_code,
      r.full_name,
      r.title,
      r.barcode,
      r.borrow_date ? new Date(r.borrow_date).toISOString() : '',
      r.due_date ? new Date(r.due_date).toISOString() : '',
      r.return_date ? new Date(r.return_date).toISOString() : '',
      r.status,
      Number(r.fine_amount || 0).toFixed(2),
    ].map(escape).join(','));
  }
  // Prepend UTF-8 BOM so Microsoft Excel opens Thai characters cleanly
  return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf8');
}

async function exportTransactionsPdf(filters) {
  const rows = await fetchReportRows(filters);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).fillColor('#1E3A5F').text('Library Borrow-Return Transaction Report', { align: 'left' });
    doc.fontSize(10).fillColor('#475569').text(`Generated: ${new Date().toISOString()} | Total Records: ${rows.length}`);
    doc.moveDown(1);

    rows.slice(0, 60).forEach((r, idx) => {
      const bDate = r.borrow_date ? new Date(r.borrow_date).toISOString().slice(0, 10) : '-';
      const dDate = r.due_date ? new Date(r.due_date).toISOString().slice(0, 10) : '-';
      doc
        .fontSize(9)
        .fillColor('#0F172A')
        .text(`${idx + 1}. [${r.status.toUpperCase()}] ${r.barcode} | ${r.member_code} | Borrow: ${bDate} | Due: ${dDate} | Fine: ${Number(r.fine_amount || 0).toFixed(2)} THB`);
      doc.moveDown(0.2);
    });

    if (rows.length > 60) {
      doc.moveDown(0.5).fontSize(9).fillColor('#64748B').text(`... Showing first 60 of ${rows.length} rows. Use Excel/CSV export for full dataset.`);
    }

    doc.end();
  });
}

module.exports = {
  getDashboardStats,
  fetchReportRows,
  exportTransactionsExcel,
  exportTransactionsCsv,
  exportTransactionsPdf,
};
