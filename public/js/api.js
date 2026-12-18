/**
 * Shared API Client with automatic CSRF token attachment & JSON error handling.
 */
(function () {
  function getCookie(name) {
    const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
    return match ? decodeURIComponent(match[2]) : '';
  }

  async function ensureCsrf() {
    let token = getCookie('csrf_token');
    if (!token) {
      await fetch('/api/auth/csrf-token', { credentials: 'same-origin' });
      token = getCookie('csrf_token');
    }
    return token;
  }

  async function request(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = { ...(options.headers || {}) };

    if (!(options.body instanceof FormData) && method !== 'GET') {
      headers['Content-Type'] = 'application/json';
    }

    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const csrf = await ensureCsrf();
      if (csrf) headers['X-CSRF-Token'] = csrf;
    }

    const res = await fetch(url, {
      ...options,
      method,
      headers,
      credentials: 'same-origin',
    });

    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.text();

    if (!res.ok) {
      const err = new Error(data?.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อระบบ');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  window.api = {
    get: (url) => request(url, { method: 'GET' }),
    post: (url, body) => request(url, { method: 'POST', body: JSON.stringify(body || {}) }),
    put: (url, body) => request(url, { method: 'PUT', body: JSON.stringify(body || {}) }),
    patch: (url, body) => request(url, { method: 'PATCH', body: JSON.stringify(body || {}) }),
    delete: (url) => request(url, { method: 'DELETE' }),
  };
})();
