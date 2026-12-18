/**
 * Shared UI Helpers: Navbar state, Toast notifications, Escaping, Thai Date formatting
 */
(function () {
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatDate(dateStr) {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  function formatDateTime(dateStr) {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
  }

  function statusBadge(status) {
    const map = {
      available: ['ว่างพร้อมยืม', 'badge-success'],
      borrowed: ['กำลังยืม', 'badge-info'],
      reserved: ['ถูกจองแล้ว', 'badge-warning'],
      maintenance: ['ซ่อมบำรุง', 'badge-neutral'],
      returned: ['คืนแล้ว', 'badge-success'],
      overdue: ['เกินกำหนดคืน', 'badge-danger'],
      pending: ['รออนุมัติ', 'badge-warning'],
      approved: ['อนุมัติแล้ว', 'badge-success'],
      rejected: ['ไม่อนุมัติ', 'badge-danger'],
      fulfilled: ['รับหนังสือแล้ว', 'badge-info'],
      cancelled: ['ยกเลิก', 'badge-neutral'],
      expired: ['หมดอายุ', 'badge-neutral'],
      active: ['ใช้งานปกติ', 'badge-success'],
      suspended: ['ระงับการใช้งาน', 'badge-danger'],
    };
    const [label, cls] = map[status] || [status, 'badge-neutral'];
    return `<span class="badge ${cls}">${escapeHtml(label)}</span>`;
  }

  async function initPublicNavbar(activeKey) {
    const navSlot = document.getElementById('navbar-slot');
    if (!navSlot) return null;

    let currentUser = null;
    try {
      const res = await window.api.get('/api/auth/me');
      currentUser = res.data;
    } catch (_) {
      currentUser = null;
    }

    const isStaff = currentUser && (currentUser.role === 'staff' || currentUser.role === 'admin');

    navSlot.innerHTML = `
      <nav class="navbar">
        <div class="container navbar-inner">
          <a href="/index.html" class="brand">
            <div class="brand-icon">LIB</div>
            <div>
              <div>ห้องสมุดกลางดิจิทัล</div>
              <div style="font-size:0.72rem;font-weight:400;color:var(--text-muted)">Library Management System</div>
            </div>
          </a>

          <button class="mobile-menu-btn" id="mobile-menu-toggle" aria-label="Menu">☰</button>

          <ul class="nav-links" id="public-nav-links">
            <li><a href="/index.html" class="${activeKey === 'home' ? 'active' : ''}">หน้าแรก</a></li>
            <li><a href="/catalog.html" class="${activeKey === 'catalog' ? 'active' : ''}">ค้นหาหนังสือ</a></li>
            <li><a href="/member.html" class="${activeKey === 'member' ? 'active' : ''}">ประวัติและการจองของฉัน</a></li>
            ${isStaff ? `<li><a href="/admin/index.html">หลังบ้าน (เจ้าหน้าที่)</a></li>` : ''}
          </ul>

          <div class="nav-actions">
            ${
              currentUser
                ? `<a href="/member.html" class="btn btn-outline btn-sm">${escapeHtml(currentUser.full_name)}</a>
                   <button id="btn-logout" class="btn btn-primary btn-sm">ออกจากระบบ</button>`
                : `<a href="/login.html" class="btn btn-primary btn-sm">เข้าสู่ระบบ / สมัครสมาชิก</a>`
            }
          </div>
        </div>
      </nav>
    `;

    document.getElementById('mobile-menu-toggle')?.addEventListener('click', () => {
      document.getElementById('public-nav-links')?.classList.toggle('open');
    });

    document.getElementById('btn-logout')?.addEventListener('click', async () => {
      await window.api.post('/api/auth/logout');
      window.location.href = '/login.html';
    });

    return currentUser;
  }

  window.ui = {
    escapeHtml,
    formatDate,
    formatDateTime,
    showToast,
    statusBadge,
    initPublicNavbar,
  };
})();
