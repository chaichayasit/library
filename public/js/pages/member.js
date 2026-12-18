(async function () {
  const currentUser = await window.ui.initPublicNavbar('member');
  if (!currentUser) {
    window.location.href = '/login.html';
    return;
  }

  const { escapeHtml, formatDate, formatDateTime, statusBadge, showToast } = window.ui;

  // Tabs switching
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => (p.style.display = 'none'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).style.display = 'block';
    });
  });

  // Load Member Profile + QR Card
  try {
    const cardRes = await window.api.get('/api/members/me/card');
    const u = cardRes.data;
    document.getElementById('member-name').textContent = u.full_name;
    document.getElementById('member-meta').textContent = `รหัสสมาชิก: ${u.member_code} | ${u.email} | หน่วยงาน: ${u.department || '-'} | โควตายืมสูงสุด ${u.max_borrow_limit} เล่ม`;
    document.getElementById('member-status-badge').innerHTML = statusBadge(u.status);
    document.getElementById('member-qr-img').src = u.qrDataUrl;
    document.getElementById('member-code-text').textContent = u.member_code;
  } catch (err) {
    showToast(err.message, 'error');
  }

  async function loadBorrows() {
    const res = await window.api.get('/api/transactions/my?limit=50');
    const items = res.data.items;
    const activeCount = items.filter((t) => t.status === 'borrowed' || t.status === 'overdue').length;
    document.getElementById('stat-active').textContent = activeCount;

    const tbody = document.getElementById('my-borrows-tbody');
    if (!items.length) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;">ยังไม่มีประวัติการยืม-คืนหนังสือ</td></tr>';
      return;
    }

    tbody.innerHTML = items
      .map((t) => {
        const canRenew = t.status === 'borrowed' && t.renew_count < 1 && new Date(t.due_date) >= new Date();
        return `
          <tr>
            <td><a href="/book-detail.html?id=${t.book_id}"><strong>${escapeHtml(t.title)}</strong></a></td>
            <td><code>${escapeHtml(t.barcode)}</code></td>
            <td>${formatDate(t.borrow_date)}</td>
            <td>${formatDate(t.due_date)}</td>
            <td>${t.return_date ? formatDate(t.return_date) : '-'}</td>
            <td>${Number(t.fine_amount) > 0 ? `${Number(t.fine_amount).toFixed(2)} บ.` : '-'}</td>
            <td>${statusBadge(t.status)}</td>
            <td>
              ${
                canRenew
                  ? `<button class="btn btn-outline btn-sm btn-renew" data-id="${t.id}">ต่ออายุ +7 วัน</button>`
                  : '-'
              }
            </td>
          </tr>`;
      })
      .join('');

    tbody.querySelectorAll('.btn-renew').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const r = await window.api.post(`/api/transactions/${btn.dataset.id}/renew`);
          showToast(r.message, 'success');
          loadBorrows();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  async function loadReservations() {
    const res = await window.api.get('/api/reservations/my?limit=50');
    const items = res.data.items;
    document.getElementById('stat-reserves').textContent = items.filter((r) => ['pending', 'approved'].includes(r.status)).length;

    const tbody = document.getElementById('my-reservations-tbody');
    if (!items.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;">ยังไม่มีรายการจองหนังสือ</td></tr>';
      return;
    }

    tbody.innerHTML = items
      .map((r) => {
        const canCancel = ['pending', 'approved'].includes(r.status);
        return `
          <tr>
            <td><a href="/book-detail.html?id=${r.book_id}"><strong>${escapeHtml(r.title)}</strong></a></td>
            <td>${formatDateTime(r.request_date)}</td>
            <td>${r.assigned_barcode ? `<code>${escapeHtml(r.assigned_barcode)}</code>` : '-'}</td>
            <td>${r.expires_at ? formatDateTime(r.expires_at) : '-'}</td>
            <td>${statusBadge(r.status)}</td>
            <td>${escapeHtml(r.staff_note || '-')}</td>
            <td>
              ${canCancel ? `<button class="btn btn-outline btn-sm btn-cancel-res" data-id="${r.id}">ยกเลิก</button>` : '-'}
            </td>
          </tr>`;
      })
      .join('');

    tbody.querySelectorAll('.btn-cancel-res').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const r = await window.api.post(`/api/reservations/${btn.dataset.id}/cancel`);
          showToast(r.message, 'success');
          loadReservations();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  async function loadNotifications() {
    const res = await window.api.get('/api/notifications/my');
    const { items, unreadCount } = res.data;
    document.getElementById('stat-notifs').textContent = unreadCount;

    const list = document.getElementById('my-notifications-list');
    if (!items.length) {
      list.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:20px;">ไม่มีการแจ้งเตือน</div>';
      return;
    }

    list.innerHTML = items
      .map(
        (n) => `
        <div class="card" style="padding:14px;border-left:4px solid ${n.type === 'overdue' ? 'var(--danger)' : 'var(--primary)'};background:${n.is_read ? '#fff' : 'var(--primary-soft)'};">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong>${escapeHtml(n.title)}</strong>
            <span style="font-size:0.78rem;color:var(--text-muted);">${formatDateTime(n.created_at)}</span>
          </div>
          <p style="font-size:0.9rem;color:var(--text-main);margin:6px 0;">${escapeHtml(n.message)}</p>
          ${!n.is_read ? `<button class="btn btn-outline btn-sm btn-mark-read" data-id="${n.id}">รับทราบ</button>` : ''}
        </div>`
      )
      .join('');

    list.querySelectorAll('.btn-mark-read').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await window.api.post(`/api/notifications/${btn.dataset.id}/read`);
        loadNotifications();
      });
    });
  }

  document.getElementById('btn-read-all').addEventListener('click', async () => {
    await window.api.post('/api/notifications/read-all');
    loadNotifications();
  });

  await Promise.all([loadBorrows(), loadReservations(), loadNotifications()]);
})();
