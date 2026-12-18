(async function () {
  const existingUser = await window.ui.initPublicNavbar('login');
  if (existingUser) {
    window.location.href = existingUser.role === 'member' ? '/member.html' : '/admin/index.html';
    return;
  }

  const { showToast } = window.ui;

  document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-auth-tab]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const target = btn.dataset.authTab;
      document.getElementById('login-panel').style.display = target === 'login-panel' ? 'block' : 'none';
      document.getElementById('register-panel').style.display = target === 'register-panel' ? 'block' : 'none';
    });
  });

  document.querySelectorAll('.demo-fill').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('login-identifier').value = btn.dataset.email;
      document.getElementById('login-password').value = btn.dataset.pass || 'Library@2026';
    });
  });

  document.getElementById('login-panel').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await window.api.post('/api/auth/login', {
        identifier: document.getElementById('login-identifier').value.trim(),
        password: document.getElementById('login-password').value,
      });
      showToast(res.message, 'success');
      const role = res.data.user.role;
      window.location.href = role === 'staff' || role === 'admin' ? '/admin/index.html' : '/member.html';
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('register-panel').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await window.api.post('/api/auth/register', {
        fullName: document.getElementById('reg-fullname').value.trim(),
        email: document.getElementById('reg-email').value.trim(),
        phone: document.getElementById('reg-phone').value.trim(),
        department: document.getElementById('reg-dept').value.trim(),
        password: document.getElementById('reg-password').value,
      });
      showToast(res.message, 'success');
      window.location.href = '/member.html';
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
})();
