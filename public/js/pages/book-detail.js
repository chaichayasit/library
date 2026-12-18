(async function () {
  const currentUser = await window.ui.initPublicNavbar('catalog');
  const { escapeHtml, statusBadge, showToast } = window.ui;

  const bookId = new URLSearchParams(window.location.search).get('id');
  const container = document.getElementById('book-detail-container');

  if (!bookId) {
    container.innerHTML = '<p>ไม่พบรหัสหนังสือ</p>';
    return;
  }

  async function loadDetail() {
    try {
      const res = await window.api.get(`/api/books/${bookId}`);
      const b = res.data;

      container.innerHTML = `
        <div class="grid-3" style="align-items:start;">
          ${
            b.cover_url
              ? `<img src="${escapeHtml(b.cover_url)}" alt="${escapeHtml(b.title)}" style="width:100%;height:300px;object-fit:cover;border-radius:var(--radius-md);border:1px solid var(--border);" />`
              : `<div class="book-cover-placeholder" style="height:260px;">
                  <span class="book-cover-code">${escapeHtml(b.category_code)} • ชั้นวาง ${escapeHtml(b.shelf_location || '-')}</span>
                  <div>
                    <div class="book-cover-title" style="font-size:1.15rem;-webkit-line-clamp:4;">${escapeHtml(b.title)}</div>
                    <div style="font-size:0.88rem;margin-top:6px;color:var(--text-muted);">${escapeHtml(b.author)}</div>
                  </div>
                 </div>`
          }

          <div style="grid-column:span 2;">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px;">
              <span class="badge badge-info">${escapeHtml(b.category_name)}</span>
              ${
                Number(b.available_copies) > 0
                  ? `<span class="badge badge-success">ว่างพร้อมยืม ${b.available_copies} จาก ${b.total_copies} เล่ม</span>`
                  : `<span class="badge badge-warning">ไม่มีเล่มว่างในขณะนี้ (จองคิวได้)</span>`
              }
            </div>

            <h1 style="font-size:1.55rem;color:var(--primary);margin-bottom:10px;">${escapeHtml(b.title)}</h1>
            <p style="color:var(--text-muted);margin-bottom:16px;">${escapeHtml(b.description || 'ไม่มีคำอธิบายเพิ่มเติม')}</p>

            <div class="grid-2" style="background:var(--bg-subtle);padding:14px;border-radius:var(--radius-md);margin-bottom:18px;font-size:0.9rem;">
              <div><strong>ผู้แต่ง:</strong> ${escapeHtml(b.author)}</div>
              <div><strong>ISBN:</strong> ${escapeHtml(b.isbn || '-')}</div>
              <div><strong>สำนักพิมพ์:</strong> ${escapeHtml(b.publisher || '-')}</div>
              <div><strong>ปีที่พิมพ์:</strong> ${escapeHtml(b.publish_year || '-')}</div>
              <div><strong>ตำแหน่งชั้นวาง:</strong> ${escapeHtml(b.shelf_location || '-')}</div>
              <div><strong>จำนวนทั้งหมด:</strong> ${b.total_copies} เล่ม</div>
            </div>

            <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;">
              <input type="text" id="reserve-note" class="form-control" style="max-width:300px;" placeholder="หมายเหตุถึงบรรณารักษ์ (ถ้ามี)" />
              <button id="btn-reserve" class="btn btn-accent">ส่งคำขอจองหนังสือเล่มนี้</button>
            </div>
            <div style="font-size:0.8rem;color:var(--text-muted);margin-top:8px;">
              * หลังส่งคำขอจอง เจ้าหน้าที่จะตรวจสอบและอนุมัติ จากนั้นท่านสามารถนำบัตรสมาชิก QR มารับหนังสือที่เคาน์เตอร์ได้
            </div>
          </div>
        </div>
      `;

      const tbody = document.getElementById('copies-tbody');
      if (!b.copies.length) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">ยังไม่มีรายการเล่มหนังสือในระบบ</td></tr>';
      } else {
        const condMap = { good: 'ดีมาก', fair: 'พอใช้', damaged: 'ชำรุด' };
        tbody.innerHTML = b.copies
          .map(
            (c) => `
            <tr>
              <td><code>${escapeHtml(c.barcode)}</code></td>
              <td><code>${escapeHtml(c.qr_code_value)}</code></td>
              <td>${escapeHtml(condMap[c.condition_status] || c.condition_status)}</td>
              <td>${statusBadge(c.status)}</td>
              <td>${escapeHtml(c.notes || '-')}</td>
            </tr>`
          )
          .join('');
      }

      document.getElementById('btn-reserve').addEventListener('click', async () => {
        if (!currentUser) {
          showToast('กรุณาเข้าสู่ระบบก่อนทำการจองหนังสือ', 'warning');
          setTimeout(() => (window.location.href = '/login.html'), 900);
          return;
        }
        try {
          const note = document.getElementById('reserve-note').value.trim();
          const r = await window.api.post('/api/reservations', { bookId: Number(bookId), note });
          showToast(r.message, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    } catch (err) {
      container.innerHTML = `<p style="color:var(--danger);">${escapeHtml(err.message)}</p>`;
    }
  }

  loadDetail();
})();
