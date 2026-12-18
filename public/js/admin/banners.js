(async function () {
  const user = await window.adminLayout.initAdminLayout('banners', 'จัดการ Banner หน้าแรก');
  if (!user) return;

  const { escapeHtml, showToast } = window.ui;
  const modal = document.getElementById('banner-modal');

  function updatePreview(url) {
    const wrap = document.getElementById('bn-preview-wrap');
    const img = document.getElementById('bn-preview-img');
    if (url) {
      img.src = url;
      wrap.style.display = 'block';
    } else {
      wrap.style.display = 'none';
    }
  }

  document.getElementById('bn-image-url').addEventListener('input', (e) => {
    updatePreview(e.target.value.trim());
  });

  document.getElementById('bn-file').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await window.api.post('/api/uploads', { folder: 'banners', dataUrl: reader.result });
        document.getElementById('bn-image-url').value = res.data.url;
        updatePreview(res.data.url);
        showToast('อัปโหลดรูป Banner สำเร็จ', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    };
    reader.readAsDataURL(file);
  });

  async function loadBanners() {
    const res = await window.api.get('/api/banners/all');
    const tbody = document.getElementById('banners-tbody');
    if (!res.data.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">ยังไม่มี Banner ในระบบ</td></tr>';
      return;
    }

    tbody.innerHTML = res.data
      .map(
        (b) => `
        <tr>
          <td>#${b.display_order}</td>
          <td>
            <img src="${escapeHtml(b.image_url)}" alt="${escapeHtml(b.title)}" style="width:150px;height:52px;object-fit:cover;border-radius:6px;border:1px solid var(--border);" />
          </td>
          <td>
            <strong>${escapeHtml(b.title)}</strong>
            <div style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(b.subtitle || '-')}</div>
          </td>
          <td>${b.link_url ? `<code>${escapeHtml(b.link_url)}</code>` : '-'}</td>
          <td>
            ${
              b.is_active
                ? '<span class="badge badge-success">แสดงผลอยู่</span>'
                : '<span class="badge badge-neutral">ปิดใช้งาน</span>'
            }
          </td>
          <td style="white-space:nowrap;">
            <button class="btn btn-outline btn-sm btn-edit-banner" data-banner='${escapeHtml(JSON.stringify(b))}'>แก้ไข</button>
            <button class="btn btn-danger btn-sm btn-del-banner" data-id="${b.id}">ลบ</button>
          </td>
        </tr>`
      )
      .join('');

    tbody.querySelectorAll('.btn-edit-banner').forEach((btn) =>
      btn.addEventListener('click', () => {
        const b = JSON.parse(btn.dataset.banner);
        document.getElementById('banner-modal-title').textContent = 'แก้ไข Banner';
        document.getElementById('bn-id').value = b.id;
        document.getElementById('bn-title').value = b.title;
        document.getElementById('bn-subtitle').value = b.subtitle || '';
        document.getElementById('bn-image-url').value = b.image_url;
        document.getElementById('bn-link').value = b.link_url || '';
        document.getElementById('bn-btn-text').value = b.button_text || 'ดูเพิ่มเติม';
        document.getElementById('bn-order').value = b.display_order || 1;
        document.getElementById('bn-active').checked = Boolean(b.is_active);
        document.getElementById('bn-file').value = '';
        updatePreview(b.image_url);
        modal.classList.add('open');
      })
    );

    tbody.querySelectorAll('.btn-del-banner').forEach((btn) =>
      btn.addEventListener('click', async () => {
        if (!confirm('ยืนยันการลบ Banner นี้?')) return;
        try {
          await window.api.delete(`/api/banners/${btn.dataset.id}`);
          showToast('ลบ Banner เรียบร้อยแล้ว', 'success');
          loadBanners();
        } catch (err) {
          showToast(err.message, 'error');
        }
      })
    );
  }

  document.getElementById('btn-open-add-banner').addEventListener('click', () => {
    document.getElementById('banner-modal-title').textContent = 'เพิ่ม Banner ใหม่';
    document.getElementById('banner-form').reset();
    document.getElementById('bn-id').value = '';
    document.getElementById('bn-active').checked = true;
    updatePreview('');
    modal.classList.add('open');
  });

  document.getElementById('close-banner-modal').addEventListener('click', () => modal.classList.remove('open'));

  document.getElementById('banner-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('bn-id').value;
    const payload = {
      title: document.getElementById('bn-title').value.trim(),
      subtitle: document.getElementById('bn-subtitle').value.trim(),
      imageUrl: document.getElementById('bn-image-url').value.trim(),
      linkUrl: document.getElementById('bn-link').value.trim(),
      buttonText: document.getElementById('bn-btn-text').value.trim(),
      displayOrder: Number(document.getElementById('bn-order').value) || 1,
      isActive: document.getElementById('bn-active').checked,
    };

    try {
      if (id) {
        await window.api.put(`/api/banners/${id}`, payload);
        showToast('อัปเดต Banner สำเร็จ', 'success');
      } else {
        await window.api.post('/api/banners', payload);
        showToast('เพิ่ม Banner สำเร็จ', 'success');
      }
      modal.classList.remove('open');
      loadBanners();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  loadBanners();
})();
