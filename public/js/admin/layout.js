/**
 * Shared Admin/Staff Backoffice Layout & Auth Guard
 */
(function () {
  async function initAdminLayout(activeNav, pageTitle) {
    let user = null;
    try {
      const res = await window.api.get('/api/auth/me');
      user = res.data;
    } catch (_) {
      window.location.href = '/login.html';
      return null;
    }

    if (!user || !['staff', 'admin'].includes(user.role)) {
      window.location.href = '/member.html';
      return null;
    }

    const sidebarSlot = document.getElementById('admin-sidebar-slot');
    const topbarSlot = document.getElementById('admin-topbar-slot');

    if (sidebarSlot) {
      sidebarSlot.innerHTML = `
        <aside class="admin-sidebar no-print">
          <div class="admin-brand">
            <h2>Library Backoffice</h2>
            <span>ระบบจัดการห้องสมุด (${window.ui.escapeHtml(user.role.toUpperCase())})</span>
          </div>
          <nav class="admin-nav">
            <a href="/admin/index.html" class="${activeNav === 'dashboard' ? 'active' : ''}">Dashboard สถิติ</a>
            <a href="/admin/borrow-return.html" class="${activeNav === 'borrow' ? 'active' : ''}">ยืม-คืน &amp; Barcode/QR</a>
            <a href="/admin/books.html" class="${activeNav === 'books' ? 'active' : ''}">จัดการหนังสือ &amp; พิมพ์รหัส</a>
            <a href="/admin/banners.html" class="${activeNav === 'banners' ? 'active' : ''}">จัดการ Banner หน้าแรก</a>
            <a href="/admin/members.html" class="${activeNav === 'members' ? 'active' : ''}">จัดการสมาชิก</a>
            <a href="/admin/reports.html" class="${activeNav === 'reports' ? 'active' : ''}">รายงาน &amp; ส่งออกข้อมูล</a>
            <a href="/index.html" style="margin-top:16px;border-top:1px solid rgba(255,255,255,0.15);padding-top:14px;">← กลับหน้าบ้านสมาชิก</a>
          </nav>
        </aside>
      `;
    }

    if (topbarSlot) {
      topbarSlot.innerHTML = `
        <header class="admin-topbar no-print">
          <h1 style="font-size:1.15rem;color:var(--primary);font-weight:600;">${window.ui.escapeHtml(pageTitle)}</h1>
          <div style="display:flex;align-items:center;gap:12px;">
            <span style="font-size:0.88rem;color:var(--text-muted);">${window.ui.escapeHtml(user.full_name)} (${window.ui.escapeHtml(user.member_code)})</span>
            <button id="admin-logout-btn" class="btn btn-outline btn-sm">ออกจากระบบ</button>
          </div>
        </header>
      `;

      document.getElementById('admin-logout-btn')?.addEventListener('click', async () => {
        await window.api.post('/api/auth/logout');
        window.location.href = '/login.html';
      });
    }

    return user;
  }

  window.adminLayout = { initAdminLayout };
})();
