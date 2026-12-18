(async function () {
  const user = await window.adminLayout.initAdminLayout('dashboard', 'Dashboard ภาพรวมและสถิติห้องสมุด');
  if (!user) return;

  const { escapeHtml, formatDate, showToast } = window.ui;

  async function loadDashboard() {
    try {
      const res = await window.api.get('/api/reports/dashboard');
      const { kpis, monthlyTrends, categoryStats, topBooks, overdueList } = res.data;

      document.getElementById('kpi-grid').innerHTML = `
        <div class="kpi-card">
          <div class="kpi-label">หนังสือทั้งหมด / พร้อมยืม</div>
          <div class="kpi-value">${kpis.available_copies} / ${kpis.total_copies}</div>
          <div class="kpi-sub">${kpis.total_titles} รายชื่อหนังสือในระบบ</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">กำลังยืมอยู่ขณะนี้</div>
          <div class="kpi-value">${kpis.active_borrows}</div>
          <div class="kpi-sub">จากสมาชิกที่ใช้งาน ${kpis.active_members} คน</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">เกินกำหนดคืน / รออนุมัติจอง</div>
          <div class="kpi-value" style="color:${Number(kpis.overdue_borrows) > 0 ? 'var(--danger)' : 'var(--primary)'};">
            ${kpis.overdue_borrows} / ${kpis.pending_reservations}
          </div>
          <div class="kpi-sub">เกินกำหนด / คำขอจองรออนุมัติ</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">ยอดค่าปรับสะสม</div>
          <div class="kpi-value" style="color:var(--accent);">${Number(kpis.total_fines_collected || 0).toFixed(0)} ฿</div>
          <div class="kpi-sub">ค่าปรับที่ชำระแล้ว</div>
        </div>
      `;

      // Monthly Borrow/Return Chart
      new Chart(document.getElementById('monthly-chart'), {
        type: 'bar',
        data: {
          labels: monthlyTrends.map((m) => m.month_key),
          datasets: [
            { label: 'ยอดการยืม', data: monthlyTrends.map((m) => Number(m.borrow_count)), backgroundColor: '#1E3A5F' },
            { label: 'ยอดการคืน', data: monthlyTrends.map((m) => Number(m.return_count)), backgroundColor: '#0F766E' },
          ],
        },
        options: { responsive: true, plugins: { legend: { position: 'bottom' } } },
      });

      // Category Doughnut Chart
      new Chart(document.getElementById('category-chart'), {
        type: 'doughnut',
        data: {
          labels: categoryStats.map((c) => c.category_name),
          datasets: [
            {
              data: categoryStats.map((c) => Number(c.borrow_count)),
              backgroundColor: ['#1E3A5F', '#0F766E', '#3B82F6', '#D97706', '#64748B'],
            },
          ],
        },
        options: { responsive: true, plugins: { legend: { position: 'bottom' } } },
      });

      // Top Books
      document.getElementById('top-books-tbody').innerHTML = topBooks.length
        ? topBooks
            .map(
              (b) => `
              <tr>
                <td><strong>${escapeHtml(b.title)}</strong><div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(b.author)}</div></td>
                <td>${escapeHtml(b.category_name)}</td>
                <td><strong>${b.borrow_count}</strong></td>
              </tr>`
            )
            .join('')
        : '<tr><td colspan="3" style="text-align:center;">ยังไม่มีข้อมูล</td></tr>';

      // Overdue Table
      document.getElementById('overdue-tbody').innerHTML = overdueList.length
        ? overdueList
            .map(
              (o) => `
              <tr>
                <td><strong>${escapeHtml(o.full_name)}</strong><div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(o.member_code)} • ${escapeHtml(o.phone || '-')}</div></td>
                <td>${escapeHtml(o.title)}<br><code>${escapeHtml(o.barcode)}</code></td>
                <td>${formatDate(o.due_date)}</td>
                <td><span class="badge badge-danger">${o.overdue_days} วัน</span></td>
              </tr>`
            )
            .join('')
        : '<tr><td colspan="4" style="text-align:center;color:var(--success);">ไม่มีรายการเกินกำหนดคืน</td></tr>';
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  document.getElementById('btn-run-reminders').addEventListener('click', async () => {
    try {
      const r = await window.api.post('/api/notifications/run-sweep');
      const s = r.data;
      showToast(`ส่งแจ้งเตือนใกล้ครบกำหนด ${s.dueSoonNotified} รายการ, เกินกำหนด ${s.overdueNotified} รายการ`, 'success');
      loadDashboard();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  loadDashboard();
})();
