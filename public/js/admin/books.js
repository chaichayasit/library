(async function () {
  const user = await window.adminLayout.initAdminLayout('books', 'จัดการหนังสือ เล่มหนังสือ และ Barcode / QR Code');
  if (!user) return;

  const { escapeHtml, statusBadge, showToast } = window.ui;
  const bookModal = document.getElementById('book-modal');
  const copiesModal = document.getElementById('copies-modal');
  const categoriesModal = document.getElementById('categories-modal');
  let activeCopyBookId = null;

  async function loadCategories() {
    const res = await window.api.get('/api/categories');
    document.getElementById('book-category').innerHTML = res.data
      .map((c) => `<option value="${c.id}">${escapeHtml(c.code)} - ${escapeHtml(c.name)}</option>`)
      .join('');

    const catTbody = document.getElementById('categories-tbody');
    if (catTbody) {
      catTbody.innerHTML = res.data
        .map(
          (c) => `
          <tr>
            <td><code>${escapeHtml(c.code)}</code></td>
            <td><strong>${escapeHtml(c.name)}</strong><div style="font-size:0.78rem;color:var(--text-muted);">${escapeHtml(c.description || '')}</div></td>
            <td>${c.book_count} เรื่อง</td>
            <td style="white-space:nowrap;">
              <button class="btn btn-outline btn-sm btn-edit-cat" data-cat='${escapeHtml(JSON.stringify(c))}'>แก้ไข</button>
              <button class="btn btn-danger btn-sm btn-del-cat" data-id="${c.id}">ลบ</button>
            </td>
          </tr>`
        )
        .join('');

      catTbody.querySelectorAll('.btn-edit-cat').forEach((btn) =>
        btn.addEventListener('click', () => {
          const c = JSON.parse(btn.dataset.cat);
          document.getElementById('cat-id').value = c.id;
          document.getElementById('cat-code').value = c.code;
          document.getElementById('cat-name').value = c.name;
          document.getElementById('cat-desc').value = c.description || '';
        })
      );

      catTbody.querySelectorAll('.btn-del-cat').forEach((btn) =>
        btn.addEventListener('click', async () => {
          if (!confirm('ยืนยันการลบหมวดหมู่นี้?')) return;
          try {
            await window.api.delete(`/api/categories/${btn.dataset.id}`);
            showToast('ลบหมวดหมู่สำเร็จ', 'success');
            await loadCategories();
          } catch (err) {
            showToast(err.message, 'error');
          }
        })
      );
    }
  }

  async function loadBooks(search = '') {
    const res = await window.api.get(`/api/books?limit=50&search=${encodeURIComponent(search)}`);
    const tbody = document.getElementById('admin-books-tbody');

    if (!res.data.items.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">ไม่พบข้อมูลหนังสือ</td></tr>';
      return;
    }

    tbody.innerHTML = res.data.items
      .map(
        (b) => `
        <tr>
          <td>
            <div style="display:flex;align-items:center;gap:10px;">
              ${
                b.cover_url
                  ? `<img src="${escapeHtml(b.cover_url)}" alt="" style="width:38px;height:50px;object-fit:cover;border-radius:4px;border:1px solid var(--border);flex-shrink:0;" />`
                  : `<div style="width:38px;height:50px;border-radius:4px;background:var(--primary-soft);color:var(--primary);display:grid;place-items:center;font-size:0.68rem;font-weight:600;flex-shrink:0;">${escapeHtml(b.category_code)}</div>`
              }
              <div>
                <strong>${escapeHtml(b.title)}</strong>
                ${b.is_featured ? '<span class="badge badge-info" style="margin-left:6px;">แนะนำ</span>' : ''}
                <div style="font-size:0.78rem;color:var(--text-muted);">ISBN: ${escapeHtml(b.isbn || '-')}</div>
              </div>
            </div>
          </td>
          <td>${escapeHtml(b.author)}</td>
          <td>${escapeHtml(b.category_name)}</td>
          <td>${escapeHtml(b.shelf_location || '-')}</td>
          <td><strong>${b.available_copies}</strong> / ${b.total_copies} เล่ม</td>
          <td style="white-space:nowrap;">
            <button class="btn btn-outline btn-sm btn-copies" data-id="${b.id}">เล่ม &amp; QR/Barcode</button>
            <button class="btn btn-outline btn-sm btn-edit-book" data-id="${b.id}">แก้ไข</button>
            <button class="btn btn-danger btn-sm btn-del-book" data-id="${b.id}">ลบ</button>
          </td>
        </tr>`
      )
      .join('');

    tbody.querySelectorAll('.btn-edit-book').forEach((btn) =>
      btn.addEventListener('click', () => openEditBook(btn.dataset.id))
    );
    tbody.querySelectorAll('.btn-copies').forEach((btn) =>
      btn.addEventListener('click', () => openCopiesModal(btn.dataset.id))
    );
    tbody.querySelectorAll('.btn-del-book').forEach((btn) =>
      btn.addEventListener('click', async () => {
        if (!confirm('ยืนยันการลบหนังสือเล่มนี้?')) return;
        try {
          await window.api.delete(`/api/books/${btn.dataset.id}`);
          showToast('ลบหนังสือเรียบร้อยแล้ว', 'success');
          loadBooks(document.getElementById('book-search-input').value.trim());
        } catch (err) {
          showToast(err.message, 'error');
        }
      })
    );
  }

  function updateCoverPreview(url) {
    const wrap = document.getElementById('book-cover-preview-wrap');
    const img = document.getElementById('book-cover-preview');
    if (url) {
      img.src = url;
      wrap.style.display = 'block';
    } else {
      wrap.style.display = 'none';
    }
  }

  document.getElementById('book-cover-url').addEventListener('input', (e) => {
    updateCoverPreview(e.target.value.trim());
  });

  document.getElementById('book-cover-file').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await window.api.post('/api/uploads', { folder: 'books', dataUrl: reader.result });
        document.getElementById('book-cover-url').value = res.data.url;
        updateCoverPreview(res.data.url);
        showToast('อัปโหลดรูปปกหนังสือสำเร็จ', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
    reader.readAsDataURL(file);
  });

  function openAddBook() {
    document.getElementById('book-modal-title').textContent = 'เพิ่มหนังสือใหม่';
    document.getElementById('book-form').reset();
    document.getElementById('book-id').value = '';
    document.getElementById('book-cover-url').value = '';
    updateCoverPreview('');
    document.getElementById('initial-copies-group').style.display = 'block';
    bookModal.classList.add('open');
  }

  async function openEditBook(id) {
    const res = await window.api.get(`/api/books/${id}`);
    const b = res.data;
    document.getElementById('book-modal-title').textContent = 'แก้ไขข้อมูลหนังสือ';
    document.getElementById('book-id').value = b.id;
    document.getElementById('book-title').value = b.title;
    document.getElementById('book-author').value = b.author;
    document.getElementById('book-isbn').value = b.isbn || '';
    document.getElementById('book-category').value = b.category_id;
    document.getElementById('book-shelf').value = b.shelf_location || '';
    document.getElementById('book-publisher').value = b.publisher || '';
    document.getElementById('book-year').value = b.publish_year || '';
    document.getElementById('book-cover-url').value = b.cover_url || '';
    document.getElementById('book-cover-file').value = '';
    updateCoverPreview(b.cover_url || '');
    document.getElementById('book-desc').value = b.description || '';
    document.getElementById('book-featured').checked = Boolean(b.is_featured);
    document.getElementById('initial-copies-group').style.display = 'none';
    bookModal.classList.add('open');
  }

  async function openCopiesModal(bookId) {
    activeCopyBookId = bookId;
    document.getElementById('code-preview-box').style.display = 'none';
    const res = await window.api.get(`/api/books/${bookId}`);
    const b = res.data;
    document.getElementById('copies-modal-title').textContent = `เล่มหนังสือ: ${b.title}`;

    const tbody = document.getElementById('modal-copies-tbody');
    tbody.innerHTML = b.copies.length
      ? b.copies
          .map(
            (c) => `
            <tr>
              <td><code>${escapeHtml(c.barcode)}</code></td>
              <td><code style="font-size:0.78rem;">${escapeHtml(c.qr_code_value)}</code></td>
              <td>${statusBadge(c.status)}</td>
              <td style="white-space:nowrap;">
                <button class="btn btn-primary btn-sm btn-show-codes" data-copy-id="${c.id}">ดู Barcode / QR</button>
                ${
                  c.status !== 'borrowed'
                    ? `<button class="btn btn-outline btn-sm btn-toggle-maint" data-copy-id="${c.id}" data-status="${c.status === 'maintenance' ? 'available' : 'maintenance'}">
                        ${c.status === 'maintenance' ? 'เปิดใช้งาน' : 'ซ่อมบำรุง'}
                       </button>`
                    : ''
                }
              </td>
            </tr>`
          )
          .join('')
      : '<tr><td colspan="4" style="text-align:center;">ยังไม่มีเล่มหนังสือ</td></tr>';

    tbody.querySelectorAll('.btn-show-codes').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const codeRes = await window.api.get(`/api/copies/${btn.dataset.copyId}/codes`);
        const d = codeRes.data;
        document.getElementById('code-preview-title').textContent = `${d.title} (${d.barcode}) • ชั้น ${d.shelf_location || '-'}`;
        document.getElementById('preview-barcode-svg').innerHTML = d.barcodeSvg;
        document.getElementById('preview-qr-img').src = d.qrDataUrl;
        document.getElementById('code-preview-box').style.display = 'block';
      })
    );

    tbody.querySelectorAll('.btn-toggle-maint').forEach((btn) =>
      btn.addEventListener('click', async () => {
        try {
          await window.api.patch(`/api/copies/${btn.dataset.copyId}`, { status: btn.dataset.status });
          showToast('อัปเดตสถานะเล่มแล้ว', 'success');
          openCopiesModal(activeCopyBookId);
          loadBooks();
        } catch (err) {
          showToast(err.message, 'error');
        }
      })
    );

    copiesModal.classList.add('open');
  }

  document.getElementById('btn-open-add-book').addEventListener('click', openAddBook);
  document.getElementById('close-book-modal').addEventListener('click', () => bookModal.classList.remove('open'));
  document.getElementById('close-copies-modal').addEventListener('click', () => copiesModal.classList.remove('open'));
  document.getElementById('btn-print-label').addEventListener('click', () => window.print());

  document.getElementById('btn-add-copy').addEventListener('click', async () => {
    if (!activeCopyBookId) return;
    try {
      const barcode = document.getElementById('new-copy-barcode').value.trim();
      await window.api.post(`/api/books/${activeCopyBookId}/copies`, { barcode });
      document.getElementById('new-copy-barcode').value = '';
      showToast('เพิ่มเล่มหนังสือสำเร็จ', 'success');
      openCopiesModal(activeCopyBookId);
      loadBooks();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('book-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('book-id').value;
    const payload = {
      title: document.getElementById('book-title').value.trim(),
      author: document.getElementById('book-author').value.trim(),
      isbn: document.getElementById('book-isbn').value.trim(),
      categoryId: Number(document.getElementById('book-category').value),
      shelfLocation: document.getElementById('book-shelf').value.trim(),
      publisher: document.getElementById('book-publisher').value.trim(),
      publishYear: document.getElementById('book-year').value || null,
      coverUrl: document.getElementById('book-cover-url').value.trim() || null,
      description: document.getElementById('book-desc').value.trim(),
      isFeatured: document.getElementById('book-featured').checked,
      initialCopies: Number(document.getElementById('book-initial-copies').value) || 1,
    };

    try {
      if (id) {
        await window.api.put(`/api/books/${id}`, payload);
        showToast('แก้ไขข้อมูลหนังสือสำเร็จ', 'success');
      } else {
        await window.api.post('/api/books', payload);
        showToast('เพิ่มหนังสือใหม่สำเร็จ', 'success');
      }
      bookModal.classList.remove('open');
      loadBooks();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('book-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    loadBooks(document.getElementById('book-search-input').value.trim());
  });

  document.getElementById('btn-open-categories').addEventListener('click', async () => {
    await loadCategories();
    categoriesModal.classList.add('open');
  });
  document.getElementById('close-categories-modal').addEventListener('click', () => categoriesModal.classList.remove('open'));
  document.getElementById('btn-reset-cat').addEventListener('click', () => {
    document.getElementById('category-form').reset();
    document.getElementById('cat-id').value = '';
  });

  document.getElementById('category-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('cat-id').value;
    const payload = {
      code: document.getElementById('cat-code').value.trim(),
      name: document.getElementById('cat-name').value.trim(),
      description: document.getElementById('cat-desc').value.trim(),
    };
    try {
      if (id) {
        await window.api.put(`/api/categories/${id}`, payload);
        showToast('แก้ไขหมวดหมู่สำเร็จ', 'success');
      } else {
        await window.api.post('/api/categories', payload);
        showToast('เพิ่มหมวดหมู่สำเร็จ', 'success');
      }
      document.getElementById('category-form').reset();
      document.getElementById('cat-id').value = '';
      await loadCategories();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  await loadCategories();
  await loadBooks();
})();
