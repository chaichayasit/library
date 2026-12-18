(async function () {
  const user = await window.adminLayout.initAdminLayout('borrow', 'เคาน์เตอร์ยืม-คืน, สแกน Barcode/QR และอนุมัติการจอง');
  if (!user) return;

  const { escapeHtml, formatDate, formatDateTime, statusBadge, showToast } = window.ui;
  let html5QrScanner = null;
  let scannerOpen = false;

  // Desk Tabs
  document.querySelectorAll('[data-desk-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-desk-tab]').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.desk-panel').forEach((p) => (p.style.display = 'none'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.deskTab).style.display = 'block';
    });
  });

  // Camera Scanner Toggle (html5-qrcode)
  document.getElementById('btn-toggle-camera').addEventListener('click', async () => {
    const readerEl = document.getElementById('qr-reader');
    const btn = document.getElementById('btn-toggle-camera');

    if (scannerOpen && html5QrScanner) {
      await html5QrScanner.stop();
      readerEl.style.display = 'none';
      btn.textContent = 'เปิดกล้องสแกน QR / Barcode';
      scannerOpen = false;
      return;
    }

    readerEl.style.display = 'block';
    btn.textContent = 'ปิดกล้องสแกน';
    scannerOpen = true;

    html5QrScanner = new Html5Qrcode('qr-reader');
    try {
      await html5QrScanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 180 } },
        async (decodedText) => {
          showToast(`สแกนพบ: ${decodedText}`, 'info');
          if (/^(MEM|STF|ADM)-/i.test(decodedText)) {
            document.getElementById('borrow-member').value = decodedText;
            checkMember(decodedText);
          } else {
            document.getElementById('borrow-scan').value = decodedText;
            document.getElementById('return-scan').value = decodedText;
            lookupBookScan(decodedText);
          }
        },
        () => {}
      );
    } catch (err) {
      showToast('ไม่สามารถเปิดกล้องได้ (ต้องใช้งานผ่าน HTTPS หรือ localhost)', 'warning');
      readerEl.style.display = 'none';
      btn.textContent = 'เปิดกล้องสแกน QR / Barcode';
      scannerOpen = false;
    }
  });

  async function checkMember(code) {
    const box = document.getElementById('member-preview');
    try {
      const res = await window.api.get(`/api/members/lookup?code=${encodeURIComponent(code)}`);
      const m = res.data;
      box.innerHTML = `<span style="color:var(--success);">✓ ${escapeHtml(m.full_name)} (${escapeHtml(m.member_code)}) • กำลังยืม ${m.active_borrows}/${m.max_borrow_limit} เล่ม</span>`;
    } catch (err) {
      box.innerHTML = `<span style="color:var(--danger);">✕ ${escapeHtml(err.message)}</span>`;
    }
  }

  async function lookupBookScan(code) {
    const box = document.getElementById('book-preview');
    const scanResult = document.getElementById('scan-lookup-result');
    try {
      const res = await window.api.get(`/api/books/scan?code=${encodeURIComponent(code)}`);
      const { copy, activeTransaction } = res.data;
      box.innerHTML = `<span style="color:var(--primary);">✓ ${escapeHtml(copy.title)} (${escapeHtml(copy.barcode)})</span> ${statusBadge(copy.status)}`;
      scanResult.innerHTML = `
        <div style="background:var(--primary-soft);padding:12px;border-radius:var(--radius-md);font-size:0.9rem;">
          <strong>ผลการสแกน:</strong> ${escapeHtml(copy.title)} | Barcode: <code>${escapeHtml(copy.barcode)}</code> | สถานะ: ${statusBadge(copy.status)}
          ${
            activeTransaction
              ? `<div style="margin-top:4px;">ผู้กำลังยืม: <strong>${escapeHtml(activeTransaction.full_name)}</strong> (${escapeHtml(activeTransaction.member_code)}) กำหนดคืน ${formatDate(activeTransaction.due_date)}</div>`
              : ''
          }
        </div>`;
      return res.data;
    } catch (err) {
      box.innerHTML = `<span style="color:var(--danger);">✕ ${escapeHtml(err.message)}</span>`;
      return null;
    }
  }

  document.getElementById('btn-check-member').addEventListener('click', () => {
    const code = document.getElementById('borrow-member').value.trim();
    if (code) checkMember(code);
  });

  document.getElementById('btn-check-book').addEventListener('click', () => {
    const code = document.getElementById('borrow-scan').value.trim();
    if (code) lookupBookScan(code);
  });

  document.getElementById('btn-preview-return').addEventListener('click', async () => {
    const code = document.getElementById('return-scan').value.trim();
    if (!code) return;
    const data = await lookupBookScan(code);
    const preview = document.getElementById('return-preview-box');
    if (data && data.activeTransaction) {
      const tx = data.activeTransaction;
      preview.innerHTML = `
        <div class="card" style="background:var(--bg-subtle);padding:12px;">
          <div><strong>หนังสือ:</strong> ${escapeHtml(data.copy.title)} (${escapeHtml(data.copy.barcode)})</div>
          <div><strong>ผู้ยืม:</strong> ${escapeHtml(tx.full_name)} (${escapeHtml(tx.member_code)})</div>
          <div><strong>กำหนดคืน:</strong> ${formatDate(tx.due_date)}</div>
        </div>`;
    } else {
      preview.innerHTML = '<div style="color:var(--warning);">ไม่พบรายการค้างยืมสำหรับรหัสนี้</div>';
    }
  });

  document.getElementById('borrow-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await window.api.post('/api/transactions/borrow', {
        memberIdentifier: document.getElementById('borrow-member').value.trim(),
        scanCode: document.getElementById('borrow-scan').value.trim(),
        days: Number(document.getElementById('borrow-days').value),
        notes: document.getElementById('borrow-notes').value.trim(),
      });
      showToast(res.message, 'success');
      document.getElementById('borrow-scan').value = '';
      document.getElementById('book-preview').textContent = '';
      loadActiveTransactions();
      loadReservations();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('return-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await window.api.post('/api/transactions/return', {
        scanCode: document.getElementById('return-scan').value.trim(),
        conditionStatus: document.getElementById('return-condition').value || null,
        finePaid: document.getElementById('return-fine-paid').value === 'true',
      });
      const d = res.data;
      showToast(`${res.message}${d.fineAmount > 0 ? ` (ค่าปรับ ${d.fineAmount} บาท)` : ''}`, 'success');
      document.getElementById('return-scan').value = '';
      document.getElementById('return-preview-box').innerHTML = '';
      loadActiveTransactions();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  async function loadReservations() {
    const res = await window.api.get('/api/reservations?limit=50');
    const tbody = document.getElementById('admin-res-tbody');
    if (!res.data.items.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;">ไม่มีรายการจอง</td></tr>';
      return;
    }

    tbody.innerHTML = res.data.items
      .map(
        (r) => `
        <tr>
          <td><strong>${escapeHtml(r.full_name)}</strong><div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(r.member_code)}</div></td>
          <td>${escapeHtml(r.title)}</td>
          <td>${r.available_copies} เล่ม</td>
          <td>${formatDateTime(r.request_date)}</td>
          <td>${statusBadge(r.status)}</td>
          <td>${r.assigned_barcode ? `<code>${escapeHtml(r.assigned_barcode)}</code>` : '-'}</td>
          <td style="white-space:nowrap;">
            ${
              r.status === 'pending'
                ? `<button class="btn btn-accent btn-sm btn-approve-res" data-id="${r.id}">อนุมัติ</button>
                   <button class="btn btn-danger btn-sm btn-reject-res" data-id="${r.id}">ปฏิเสธ</button>`
                : r.status === 'approved'
                ? `<button class="btn btn-primary btn-sm btn-fulfill-res" data-member="${escapeHtml(r.member_code)}" data-barcode="${escapeHtml(r.assigned_barcode)}">ส่งยืมเล่มนี้</button>`
                : '-'
            }
          </td>
        </tr>`
      )
      .join('');

    tbody.querySelectorAll('.btn-approve-res').forEach((btn) =>
      btn.addEventListener('click', async () => {
        try {
          const r = await window.api.post(`/api/reservations/${btn.dataset.id}/approve`);
          showToast(`${r.message} (${r.data.barcode})`, 'success');
          loadReservations();
        } catch (err) {
          showToast(err.message, 'error');
        }
      })
    );

    tbody.querySelectorAll('.btn-reject-res').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const note = prompt('เหตุผลที่ปฏิเสธ:', 'ไม่มีเล่มว่างพร้อมให้บริการ');
        if (note === null) return;
        try {
          await window.api.post(`/api/reservations/${btn.dataset.id}/reject`, { staffNote: note });
          showToast('ปฏิเสธคำขอจองแล้ว', 'info');
          loadReservations();
        } catch (err) {
          showToast(err.message, 'error');
        }
      })
    );

    tbody.querySelectorAll('.btn-fulfill-res').forEach((btn) =>
      btn.addEventListener('click', () => {
        document.querySelector('[data-desk-tab="desk-borrow"]').click();
        document.getElementById('borrow-member').value = btn.dataset.member;
        document.getElementById('borrow-scan').value = btn.dataset.barcode;
        checkMember(btn.dataset.member);
        lookupBookScan(btn.dataset.barcode);
      })
    );
  }

  async function loadActiveTransactions() {
    const res = await window.api.get('/api/transactions?status=active&limit=50');
    const tbody = document.getElementById('admin-active-tx-tbody');
    if (!res.data.items.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;">ไม่มีรายการค้างยืม</td></tr>';
      return;
    }

    tbody.innerHTML = res.data.items
      .map(
        (t) => `
        <tr>
          <td><strong>${escapeHtml(t.full_name)}</strong><div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(t.member_code)}</div></td>
          <td>${escapeHtml(t.title)}</td>
          <td><code>${escapeHtml(t.barcode)}</code></td>
          <td>${formatDate(t.borrow_date)}</td>
          <td>${formatDate(t.due_date)}</td>
          <td>${statusBadge(t.status)}</td>
          <td>
            <button class="btn btn-accent btn-sm btn-quick-return" data-tx-id="${t.id}">รับคืน</button>
          </td>
        </tr>`
      )
      .join('');

    tbody.querySelectorAll('.btn-quick-return').forEach((btn) =>
      btn.addEventListener('click', async () => {
        try {
          const r = await window.api.post('/api/transactions/return', { transactionId: Number(btn.dataset.txId), finePaid: true });
          showToast(`${r.message}${r.data.fineAmount > 0 ? ` (ค่าปรับ ${r.data.fineAmount} บาท)` : ''}`, 'success');
          loadActiveTransactions();
        } catch (err) {
          showToast(err.message, 'error');
        }
      })
    );
  }

  await Promise.all([loadReservations(), loadActiveTransactions()]);
})();
