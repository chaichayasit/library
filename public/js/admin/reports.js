(async function () {
  const user = await window.adminLayout.initAdminLayout('reports', 'รายงานสถิติและการส่งออกข้อมูล');
  if (!user) return;

  const { escapeHtml, formatDateTime, statusBadge, showToast } = window.ui;

  function buildFilterQuery() {
    const params = new URLSearchParams();
    const startDate = document.getElementById('rep-start').value;
    const endDate = document.getElementById('rep-end').value;
    const status = document.getElementById('rep-status').value;
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    if (status) params.set('status', status);
    return params.toString();
  }

  function updateExportLinks(qs) {
    const suffix = qs ? `?${qs}` : '';
    document.getElementById('btn-export-excel').href = `/api/reports/export/excel${suffix}`;
    document.getElementById('btn-export-csv').href = `/api/reports/export/csv${suffix}`;
    document.getElementById('btn-export-pdf').href = `/api/reports/export/pdf${suffix}`;
  }

  async function loadReport() {
    const qs = buildFilterQuery();
    updateExportLinks(qs);

    try {
      const res = await window.api.get(`/api/reports/transactions${qs ? `?${qs}` : ''}`);
      const rows = res.data;
      document.getElementById('report-count').textContent = `พบ ${rows.length} รายการ`;

      const tbody = document.getElementById('report-tbody');
      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;">ไม่พบรายการในช่วงเวลาที่เลือก</td></tr>';
        return;
      }

      tbody.innerHTML = rows
        .map(
          (r) => `
          <tr>
            <td>#${r.id}</td>
            <td><code>${escapeHtml(r.member_code)}</code></td>
            <td>${escapeHtml(r.full_name)}</td>
            <td>${escapeHtml(r.title)}</td>
            <td><code>${escapeHtml(r.barcode)}</code></td>
            <td>${formatDateTime(r.borrow_date)}</td>
            <td>${formatDateTime(r.due_date)}</td>
            <td>${r.return_date ? formatDateTime(r.return_date) : '-'}</td>
            <td>${statusBadge(r.status)}</td>
            <td>${Number(r.fine_amount || 0).toFixed(2)} บ.</td>
          </tr>`
        )
        .join('');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  document.getElementById('report-filter-form').addEventListener('submit', (e) => {
    e.preventDefault();
    loadReport();
  });

  loadReport();
})();
