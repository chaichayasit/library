(async function () {
  const user = await window.adminLayout.initAdminLayout('members', 'จัดการข้อมูลสมาชิกและสิทธิ์การใช้งาน');
  if (!user) return;

  const { escapeHtml, statusBadge, showToast } = window.ui;
  const modal = document.getElementById('member-modal');

  async function loadMembers() {
    const search = document.getElementById('member-search-input').value.trim();
    const status = document.getElementById('member-status-filter').value;
    const res = await window.api.get(`/api/members?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}&limit=50`);
    const tbody = document.getElementById('members-tbody');

    if (!res.data.items.length) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;">ไม่พบข้อมูลสมาชิก</td></tr>';
      return;
    }

    tbody.innerHTML = res.data.items
      .map(
        (m) => `
        <tr>
          <td><code>${escapeHtml(m.member_code)}</code></td>
          <td><strong>${escapeHtml(m.full_name)}</strong></td>
          <td>${escapeHtml(m.email)}<div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(m.phone || '-')}</div></td>
          <td>${escapeHtml(m.department || '-')}</td>
          <td><span class="badge badge-neutral">${escapeHtml(m.role)}</span></td>
          <td>${m.active_borrows} / ${m.max_borrow_limit} เล่ม</td>
          <td>${statusBadge(m.status)}</td>
          <td style="white-space:nowrap;">
            <button class="btn btn-outline btn-sm btn-edit-member" data-member='${escapeHtml(JSON.stringify(m))}'>แก้ไข / สถานะ</button>
          </td>
        </tr>`
      )
      .join('');

    tbody.querySelectorAll('.btn-edit-member').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = JSON.parse(btn.dataset.member);
        document.getElementById('member-modal-title').textContent = `แก้ไขสมาชิก: ${m.member_code}`;
        document.getElementById('m-id').value = m.id;
        document.getElementById('m-fullname').value = m.full_name;
        document.getElementById('m-email').value = m.email;
        document.getElementById('m-email').disabled = true;
        document.getElementById('m-phone').value = m.phone || '';
        document.getElementById('m-dept').value = m.department || '';
        document.getElementById('m-role').value = m.role;
        document.getElementById('m-status').value = m.status;
        document.getElementById('m-limit').value = m.max_borrow_limit;
        document.getElementById('m-password-group').style.display = 'none';
        modal.classList.add('open');
      });
    });
  }

  document.getElementById('btn-open-add-member').addEventListener('click', () => {
    document.getElementById('member-modal-title').textContent = 'เพิ่มสมาชิก / เจ้าหน้าที่ใหม่';
    document.getElementById('member-form').reset();
    document.getElementById('m-id').value = '';
    document.getElementById('m-email').disabled = false;
    document.getElementById('m-password-group').style.display = 'block';
    modal.classList.add('open');
  });

  document.getElementById('close-member-modal').addEventListener('click', () => modal.classList.remove('open'));
  document.getElementById('member-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    loadMembers();
  });

  document.getElementById('member-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('m-id').value;
    const payload = {
      fullName: document.getElementById('m-fullname').value.trim(),
      email: document.getElementById('m-email').value.trim(),
      phone: document.getElementById('m-phone').value.trim(),
      department: document.getElementById('m-dept').value.trim(),
      role: document.getElementById('m-role').value,
      status: document.getElementById('m-status').value,
      maxBorrowLimit: Number(document.getElementById('m-limit').value),
      password: document.getElementById('m-password').value,
    };

    try {
      if (id) {
        await window.api.put(`/api/members/${id}`, payload);
        showToast('อัปเดตข้อมูลสมาชิกสำเร็จ', 'success');
      } else {
        await window.api.post('/api/members', payload);
        showToast('เพิ่มสมาชิกสำเร็จ', 'success');
      }
      modal.classList.remove('open');
      loadMembers();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  loadMembers();
})();
