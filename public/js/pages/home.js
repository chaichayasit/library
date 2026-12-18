(async function () {
  await window.ui.initPublicNavbar('home');
  const { escapeHtml, formatDate } = window.ui;

  document.getElementById('hero-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = document.getElementById('hero-search-input').value.trim();
    window.location.href = q ? `/catalog.html?search=${encodeURIComponent(q)}` : '/catalog.html';
  });

  // Load Banners Slider
  try {
    const bannerRes = await window.api.get('/api/banners');
    const banners = bannerRes.data || [];
    const bannerSection = document.getElementById('banner-section');
    if (banners.length > 0 && bannerSection) {
      bannerSection.style.display = 'block';
      bannerSection.innerHTML = `
        <div class="banner-slider" id="home-banner-slider">
          ${banners
            .map(
              (bn, idx) => `
              <div class="banner-slide ${idx === 0 ? 'active' : ''}">
                <img src="${escapeHtml(bn.image_url)}" alt="${escapeHtml(bn.title)}" />
                <div class="banner-overlay">
                  <h2>${escapeHtml(bn.title)}</h2>
                  ${bn.subtitle ? `<p>${escapeHtml(bn.subtitle)}</p>` : ''}
                  ${
                    bn.link_url
                      ? `<div><a href="${escapeHtml(bn.link_url)}" class="btn btn-accent btn-sm">${escapeHtml(bn.button_text || 'ดูเพิ่มเติม')}</a></div>`
                      : ''
                  }
                </div>
              </div>`
            )
            .join('')}
          ${
            banners.length > 1
              ? `
                <button class="banner-nav banner-prev" id="banner-prev" aria-label="Previous">‹</button>
                <button class="banner-nav banner-next" id="banner-next" aria-label="Next">›</button>
                <div class="banner-dots">
                  ${banners.map((_, idx) => `<button class="banner-dot ${idx === 0 ? 'active' : ''}" data-idx="${idx}"></button>`).join('')}
                </div>
              `
              : ''
          }
        </div>
      `;

      if (banners.length > 1) {
        let current = 0;
        const slides = bannerSection.querySelectorAll('.banner-slide');
        const dots = bannerSection.querySelectorAll('.banner-dot');
        const goTo = (index) => {
          current = (index + slides.length) % slides.length;
          slides.forEach((s, i) => s.classList.toggle('active', i === current));
          dots.forEach((d, i) => d.classList.toggle('active', i === current));
        };
        document.getElementById('banner-prev')?.addEventListener('click', () => goTo(current - 1));
        document.getElementById('banner-next')?.addEventListener('click', () => goTo(current + 1));
        dots.forEach((d) => d.addEventListener('click', () => goTo(Number(d.dataset.idx))));
        setInterval(() => goTo(current + 1), 6000);
      }
    }
  } catch (_) {}

  // Load Announcements
  try {
    const annRes = await window.api.get('/api/announcements');
    const grid = document.getElementById('announcements-grid');
    if (!annRes.data.length) {
      grid.innerHTML = '<div class="card">ยังไม่มีประกาศใหม่ในขณะนี้</div>';
    } else {
      grid.innerHTML = annRes.data
        .map(
          (a) => `
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <span class="badge badge-info">${escapeHtml(a.badge)}</span>
              <span style="font-size:0.8rem;color:var(--text-light);">${formatDate(a.published_at)}</span>
            </div>
            <h3 style="font-size:1.05rem;color:var(--primary);margin-bottom:6px;">${escapeHtml(a.title)}</h3>
            <p style="font-size:0.9rem;color:var(--text-muted);">${escapeHtml(a.content)}</p>
          </div>`
        )
        .join('');
    }
  } catch (err) {
    document.getElementById('announcements-grid').innerHTML = `<div class="card">${escapeHtml(err.message)}</div>`;
  }

  // Load Categories
  try {
    const catRes = await window.api.get('/api/categories');
    document.getElementById('categories-grid').innerHTML = catRes.data
      .map(
        (c) => `
        <a href="/catalog.html?categoryId=${c.id}" class="card" style="display:block;text-decoration:none;min-width:0;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;">
            <strong style="color:var(--primary);min-width:0;"><span class="badge badge-info" style="margin-right:6px;">${escapeHtml(c.code)}</span>${escapeHtml(c.name)}</strong>
            <span class="badge badge-neutral">${c.book_count} เรื่อง</span>
          </div>
          <p style="font-size:0.85rem;color:var(--text-muted);">${escapeHtml(c.description || '')}</p>
        </a>`
      )
      .join('');
  } catch (_) {}

  // Load Featured Books
  try {
    const bookRes = await window.api.get('/api/books?featured=1&limit=8');
    const books = bookRes.data.items;
    const grid = document.getElementById('featured-books-grid');
    if (!books.length) {
      grid.innerHTML = '<div class="card">ยังไม่มีหนังสือแนะนำ</div>';
    } else {
      grid.innerHTML = books
        .map(
          (b) => `
          <div class="book-card">
            <div>
              ${
                b.cover_url
                  ? `<img src="${escapeHtml(b.cover_url)}" alt="${escapeHtml(b.title)}" class="book-cover-img" />`
                  : `<div class="book-cover-placeholder">
                      <span class="book-cover-code">${escapeHtml(b.category_code)} • ${escapeHtml(b.shelf_location || '-')}</span>
                      <div class="book-cover-title">${escapeHtml(b.title)}</div>
                     </div>`
              }
              <div style="margin-top:12px;">
                <div class="book-title" title="${escapeHtml(b.title)}">${escapeHtml(b.title)}</div>
                <div class="book-meta">ผู้แต่ง: ${escapeHtml(b.author)}</div>
                <div class="book-meta" title="${escapeHtml(b.category_name)}">หมวด: ${escapeHtml(b.category_code)} - ${escapeHtml(b.category_name)}</div>
              </div>
            </div>
            <div>
              <div class="book-badge-row">
                ${
                  Number(b.available_copies) > 0
                    ? `<span class="badge badge-success">ว่าง ${b.available_copies}/${b.total_copies} เล่ม</span>`
                    : `<span class="badge badge-warning">ถูกยืมครบแล้ว</span>`
                }
              </div>
              <a href="/book-detail.html?id=${b.id}" class="btn btn-outline btn-sm" style="width:100%;">ดูรายละเอียด / จอง</a>
            </div>
          </div>`
        )
        .join('');
    }
  } catch (err) {
    document.getElementById('featured-books-grid').innerHTML = `<div class="card">${escapeHtml(err.message)}</div>`;
  }
})();
