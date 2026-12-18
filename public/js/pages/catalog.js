(async function () {
  await window.ui.initPublicNavbar('catalog');
  const { escapeHtml } = window.ui;

  const params = new URLSearchParams(window.location.search);
  let state = {
    search: params.get('search') || '',
    categoryId: params.get('categoryId') || '',
    availableOnly: params.get('available') || '',
    page: Number(params.get('page')) || 1,
  };

  const searchInput = document.getElementById('search-input');
  const categorySelect = document.getElementById('category-select');
  const availableSelect = document.getElementById('available-select');

  searchInput.value = state.search;
  availableSelect.value = state.availableOnly;

  // Populate category dropdown
  try {
    const catRes = await window.api.get('/api/categories');
    categorySelect.innerHTML =
      '<option value="">ทั้งหมดทุกหมวดหมู่</option>' +
      catRes.data.map((c) => `<option value="${c.id}">${escapeHtml(c.code)} - ${escapeHtml(c.name)}</option>`).join('');
    categorySelect.value = state.categoryId;
  } catch (_) {}

  async function loadCatalog() {
    const query = new URLSearchParams({
      search: state.search,
      categoryId: state.categoryId,
      availableOnly: state.availableOnly,
      page: state.page,
      limit: 12,
    });

    const grid = document.getElementById('books-grid');
    grid.innerHTML = '<div class="card">กำลังสืบค้นข้อมูล...</div>';

    try {
      const res = await window.api.get(`/api/books?${query.toString()}`);
      const { items, pagination } = res.data;

      document.getElementById('catalog-summary').textContent = `พบทั้งหมด ${pagination.total} เรื่อง (หน้า ${pagination.page} จาก ${pagination.totalPages})`;

      if (!items.length) {
        grid.innerHTML = '<div class="card" style="grid-column:1/-1;text-align:center;">ไม่พบหนังสือที่ตรงกับเงื่อนไขการค้นหา</div>';
      } else {
        grid.innerHTML = items
          .map(
            (b) => `
            <div class="book-card">
              <div>
                ${
                  b.cover_url
                    ? `<img src="${escapeHtml(b.cover_url)}" alt="${escapeHtml(b.title)}" class="book-cover-img" />`
                    : `<div class="book-cover-placeholder">
                        <span class="book-cover-code">${escapeHtml(b.category_code)} • ชั้น ${escapeHtml(b.shelf_location || '-')}</span>
                        <div class="book-cover-title">${escapeHtml(b.title)}</div>
                       </div>`
                }
                <div style="margin-top:12px;">
                  <div class="book-title" title="${escapeHtml(b.title)}">${escapeHtml(b.title)}</div>
                  <div class="book-meta">ผู้แต่ง: ${escapeHtml(b.author)}</div>
                  <div class="book-meta">ISBN: ${escapeHtml(b.isbn || '-')}</div>
                </div>
              </div>
              <div>
                <div class="book-badge-row">
                  <span class="badge badge-neutral" title="${escapeHtml(b.category_name)}" style="flex:1;min-width:0;">${escapeHtml(b.category_code)} - ${escapeHtml(b.category_name)}</span>
                  ${
                    Number(b.available_copies) > 0
                      ? `<span class="badge badge-success">ว่าง ${b.available_copies}/${b.total_copies}</span>`
                      : `<span class="badge badge-warning">ไม่มีเล่มว่าง</span>`
                  }
                </div>
                <a href="/book-detail.html?id=${b.id}" class="btn btn-primary btn-sm" style="width:100%;">ดูรายละเอียด / จอง</a>
              </div>
            </div>`
          )
          .join('');
      }

      const pagBar = document.getElementById('pagination-bar');
      pagBar.innerHTML = '';
      for (let p = 1; p <= pagination.totalPages; p++) {
        const btn = document.createElement('button');
        btn.className = `btn btn-sm ${p === pagination.page ? 'btn-primary' : 'btn-outline'}`;
        btn.textContent = String(p);
        btn.addEventListener('click', () => {
          state.page = p;
          loadCatalog();
        });
        pagBar.appendChild(btn);
      }
    } catch (err) {
      grid.innerHTML = `<div class="card">${escapeHtml(err.message)}</div>`;
    }
  }

  document.getElementById('filter-form').addEventListener('submit', (e) => {
    e.preventDefault();
    state.search = searchInput.value.trim();
    state.categoryId = categorySelect.value;
    state.availableOnly = availableSelect.value;
    state.page = 1;
    loadCatalog();
  });

  document.getElementById('reset-filter').addEventListener('click', () => {
    searchInput.value = '';
    categorySelect.value = '';
    availableSelect.value = '';
    state = { search: '', categoryId: '', availableOnly: '', page: 1 };
    loadCatalog();
  });

  loadCatalog();
})();
