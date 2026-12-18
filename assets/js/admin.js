/* Admin area – dashboard, products, orders, customers
   (UFR-40..51, SFR-35..47, NFR-07, NFR-24, NFR-27) */
(async function () {
  const { qs, qsa, esc, money, fmtDate, media, art, pill, toast, openModal, confirmDialog, orders, STATUSES, validate } = CMS;
  const page = document.body.dataset.page;
  const me = CMS.user(); if (!me || me.role !== 'admin') return;                  // guard in core.js already redirects; double check (SFR-35)
  await CMS.ready;
  if (['dash', 'aorders', 'acustomers'].includes(page)) {
    const [ordRes] = await Promise.all([orders.loadAll(), CMS.loadAdminUsers()]);
    if (!ordRes.ok) toast(ordRes.error || 'Could not load orders from database.', 'error');
  }
  const cust = () => CMS.users().filter(u => u.role === 'customer');
  const setErr = CMS.setFieldErr;
  const itemsCount = o => o.items.reduce((s, i) => s + i.qty, 0);
  const thumbOf = p => `<span class="thumb-sm">${media(p, p.colors[0].hex)}</span>`;

  /* =============== DASHBOARD =============== */
  if (page === 'dash') {
    const ps = CMS.products(), os = orders.all(), cs = cust();
    const revenue = os.filter(o => o.status !== 'Cancelled').reduce((s, o) => s + o.total, 0);
    const low = ps.filter(p => p.active !== false && CMS.totalStock(p) <= 8);
    qs('#stats').innerHTML = [
      ['Products', ps.length, `${ps.filter(p => p.active !== false).length} active`], ['Orders', os.length, `${os.filter(o => o.status === 'Pending').length} pending`],
      ['Revenue', money(revenue), 'excluding cancelled'], ['Customers', cs.length, `${cs.filter(c => c.status === 'restricted').length} restricted`], ['Low stock', low.length, 'products to restock']
    ].map(([a, b, c]) => `<div class="stat"><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('');
    const all = STATUSES.concat('Cancelled'), max = Math.max(1, ...all.map(s => os.filter(o => o.status === s).length));
    qs('#statusBars').innerHTML = all.map(s => { const n = os.filter(o => o.status === s).length; return `<div class="bar"><span>${s}</span><div class="track-b"><i style="width:${n / max * 100}%"></i></div><b>${n}</b></div>`; }).join('');
    qs('#recent').innerHTML = `<table class="tbl"><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr></thead><tbody>${os.slice().sort((a, b) => b.id - a.id).slice(0, 5).map(o =>
      `<tr><td><a href="orders.html?open=${o.id}"><b>#${o.id}</b></a></td><td>${esc((CMS.users().find(u => u.id === o.uid) || {}).name || o.email)}</td><td>${money(o.total)}</td><td>${pill(o.status)}</td></tr>`).join('')}</tbody></table>`;
    qs('#lowStock').innerHTML = low.length ? `<table class="tbl"><tbody>${low.slice(0, 6).map(p => `<tr><td>${thumbOf(p)}${esc(p.name)}</td><td class="right">${CMS.totalStock(p) <= 0 ? '<span class="pill s-cancelled">Sold out</span>' : `<b>${CMS.totalStock(p)}</b> left`}</td></tr>`).join('')}</tbody></table>` : '<p class="pad muted">All products are well stocked.</p>';
    qs('#resetDemo').addEventListener('click', async () => { if (await confirmDialog('Clear cached browser preferences and reload the latest live data from the database?', 'Refresh store data', false)) CMS.resetDemo(); });
  }

  /* =============== PRODUCTS =============== */
  if (page === 'aproducts') {
    const tb = qs('#tbl tbody');
    const getCats = () => CMS.categories();
    const groups = { tops: ['XS', 'S', 'M', 'L', 'XL'], bottoms: ['XS', 'S', 'M', 'L', 'XL'], shoes: ['39', '40', '41', '42', '43', '44', '45'], one: ['One Size'] };
    const types = ['tee', 'shirt', 'hoodie', 'jacket', 'jeans', 'trousers', 'skirt', 'dress', 'sneakers', 'bag'];

    function renderCatFilter() {
      const sel = qs('#cat');
      if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = '<option value="">All categories</option>' + getCats().map(c => `<option value="${esc(c.name)}">${esc(c.name)}</option>`).join('');
      if (getCats().some(c => c.name === prev)) sel.value = prev;
    }
    renderCatFilter();

    function draw() {
      const q = qs('#q').value.toLowerCase().trim(), c = qs('#cat').value, st = qs('#state').value;
      const list = CMS.products().filter(p => (!q || (p.name + p.category).toLowerCase().includes(q)) && (!c || p.category === c) &&
        (!st || (st === 'active' ? p.active !== false : st === 'inactive' ? p.active === false : CMS.totalStock(p) <= 8)));
      tb.innerHTML = list.length ? list.map(p => { const s = CMS.stockInfo(p), on = p.active !== false;
        return `<tr><td>${thumbOf(p)}<b>${esc(p.name)}</b></td><td>${esc(p.category)}</td><td>${CMS.isOnSale(p) ? `<s class="muted">${money(p.price)}</s> ` : ''}${money(CMS.price(p))}</td>
          <td><span class="avail ${s.cls}" style="margin:0">${s.total}</span></td><td>${on ? pill('Active') : pill('Inactive')}</td>
          <td class="right"><button class="act" data-edit="${p.id}">Edit</button><button class="act" data-toggle="${p.id}">${on ? 'Deactivate' : 'Activate'}</button><button class="act red" data-del="${p.id}">Delete</button></td></tr>`; }).join('')
        : '<tr><td colspan="6" class="center muted" style="padding:32px">No products match your search.</td></tr>';
    }
    ['#q', '#cat', '#state'].forEach(s => qs(s).addEventListener('input', draw));

    function edit(id) {
      const catList = getCats();
      const defCat = catList[0] || { name: 'Tops', sizeGroup: 'tops' };
      const isNew = !id, base = isNew ? { name: '', category: defCat.name, type: 'tee', group: defCat.sizeGroup || 'tops', price: '', salePrice: null, colors: [{ name: 'Black', hex: '#1d1d1f' }], colorsOut: [], stock: {}, style: 'casual', occasion: 'everyday', desc: '', featured: false, active: true, weatherSuitability: 'all', waterproof: false, occasionsList: [], stylesList: [], images: [] } : CMS.clone(CMS.product(id));
      base.images = base.images || [];
      base.occasionsList = base.occasionsList || [];
      base.stylesList = base.stylesList || [];
      const allOccasions = CMS.occasions ? CMS.occasions() : [];
      const allStyles = CMS.styles ? CMS.styles() : [];
      const m = openModal(`<h3>${isNew ? 'Add product' : 'Edit product'}</h3>
        <form id="pForm" novalidate>
          <div class="field"><label for="fName">Name</label><input id="fName" type="text" value="${esc(base.name)}"><div class="err"></div></div>
          <div class="field"><label for="fDesc">Description</label><textarea id="fDesc">${esc(base.desc)}</textarea><div class="err"></div></div>
          <div class="grid-2">
            <div class="field"><label for="fCat">Category</label><select id="fCat">${catList.map(c => `<option value="${esc(c.name)}" ${c.name === base.category ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
            <div class="field"><label for="fType">Picture style (drawn if no photo)</label><select id="fType">${types.map(t => `<option ${t === base.type ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
            <div class="field"><label for="fPrice">Price (EGP)</label><input id="fPrice" type="number" min="1" step="1" value="${base.price}"><div class="err"></div></div>
            <div class="field"><label for="fSale">Sale price (optional)</label><input id="fSale" type="number" min="1" step="1" value="${base.salePrice || ''}"><div class="err"></div></div>
            <div class="field"><label for="fStyle">Style</label><select id="fStyle">${['casual', 'smart', 'street', 'formal'].map(s => `<option ${s === base.style ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
            <div class="field"><label for="fOcc">Occasion</label><select id="fOcc">${['everyday', 'work', 'party'].map(s => `<option ${s === base.occasion ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
          </div>
          <div class="section-label">Colours</div><div class="color-rows" id="colorRows"></div><button class="btn ghost small" id="addColor" type="button">+ Add colour</button><div class="err" id="colErr" style="color:var(--danger);font-size:.82rem;display:none"></div>
          <div class="section-label">Sizes &amp; stock</div>
          <div class="field"><label for="fGroup">Size chart used by Smart Size Finder</label><select id="fGroup">${Object.keys(groups).map(g => `<option value="${g}" ${g === base.group ? 'selected' : ''}>${{ tops: 'Tops / outerwear / dresses', bottoms: 'Bottoms', shoes: 'Shoes', one: 'One size (no finder)' }[g]}</option>`).join('')}</select></div>
          <div class="stock-grid" id="stockGrid"></div><div class="err" id="stockErr" style="color:var(--danger);font-size:.82rem;display:none"></div>
          <div class="section-label">Product images (by URL)</div>
          <div class="hint small muted" style="margin-bottom:10px">Paste one or more image URLs. Choose which one is the main image shown across the shop.</div>
          <div id="imgUrlList" class="img-url-list"></div>
          <button class="btn ghost small" id="addImgUrl" type="button" style="margin-top:10px">+ Add another image</button>
          <div class="err" id="imgErr" style="color:var(--danger);font-size:.82rem;margin-top:8px;display:none"></div>
          <div class="section-label">Shop by Occasion &amp; Style tags</div>
          <div class="field">
            <label>Occasions (select all that apply)</label>
            <div class="tag-check-grid" id="fOccasions">
              ${allOccasions.map(o => `<label class="tag-check"><input type="checkbox" value="${esc(o.slug)}" ${base.occasionsList.includes(o.slug) ? 'checked' : ''}><span>${esc(o.name)}</span></label>`).join('')}
            </div>
          </div>
          <div class="field">
            <label>Styles (select all that apply)</label>
            <div class="tag-check-grid" id="fStyles">
              ${allStyles.map(s => `<label class="tag-check"><input type="checkbox" value="${esc(s.slug)}" ${base.stylesList.includes(s.slug) ? 'checked' : ''}><span>${esc(s.name)}</span></label>`).join('')}
            </div>
          </div>
          <div class="section-label">Weather-to-Wardrobe tags</div>
          <div class="grid-2" style="align-items:end">
            <div class="field"><label for="fWeatherSuit">Weather suitability</label><select id="fWeatherSuit"><option value="all" ${(base.weatherSuitability || 'all') === 'all' ? 'selected' : ''}>All weather / Year-round</option><option value="hot" ${base.weatherSuitability === 'hot' ? 'selected' : ''}>Hot (28°C+ · light cotton)</option><option value="mild" ${base.weatherSuitability === 'mild' ? 'selected' : ''}>Mild (18–27°C · light layers)</option><option value="cold" ${base.weatherSuitability === 'cold' ? 'selected' : ''}>Cold (below 18°C · warm)</option></select></div>
            <div class="field"><label class="chk" style="margin-bottom:8px"><input type="checkbox" id="fWaterproof" ${base.waterproof ? 'checked' : ''}> Waterproof (rain-ready)</label></div>
          </div>
          <div class="row gap wrap" style="margin-top:18px"><label class="chk"><input type="checkbox" id="fFeat" ${base.featured ? 'checked' : ''}> Featured on home page</label><label class="chk"><input type="checkbox" id="fActive" ${base.active !== false ? 'checked' : ''}> Active (visible in shop)</label></div>
          <div id="pFormErr" style="margin-top:12px"></div>
          <div class="row end gap" style="margin-top:22px"><button class="btn ghost" type="button" data-cancel>Cancel</button><button class="btn primary" type="submit" id="pSaveBtn">Save product</button></div>
        </form>`, { wide: true, title: 'Product' });
      const g = s => qs(s, m.el);

      const colorStatus = {};
      const testColorImage = (i, url) => {
        url = String(url || '').trim();
        if (base.colors[i]) base.colors[i].image = url;
        if (!url) {
          colorStatus[i] = { status: 'empty', errorMsg: '' };
          updateColorRow(i);
          return;
        }
        if (!/^https?:\/\//i.test(url) && !url.startsWith('data:image/') && !url.startsWith('assets/')) {
          colorStatus[i] = { status: 'error', errorMsg: 'URL must start with https://, http://, or assets/' };
          updateColorRow(i);
          return;
        }
        colorStatus[i] = { status: 'loading', errorMsg: '' };
        updateColorRow(i);
        const img = new Image();
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          img.src = '';
          colorStatus[i] = { status: 'error', errorMsg: 'Image took too long to load.' };
          updateColorRow(i);
        }, 8000);
        img.onload = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          colorStatus[i] = { status: 'valid', errorMsg: '' };
          updateColorRow(i);
        };
        img.onerror = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          colorStatus[i] = { status: 'error', errorMsg: 'Could not load image.' };
          updateColorRow(i);
        };
        img.src = url;
      };

      const getColorPreview = (c, i) => {
        const st = colorStatus[i] || (c.image ? { status: 'loading', errorMsg: '' } : { status: 'empty', errorMsg: '' });
        if (!c.image) return '<span class="empty-text">No image set</span>';
        if (st.status === 'loading') return '<span class="empty-text">Checking…</span>';
        if (st.status === 'valid') return `<img src="${esc(c.image)}" alt="Preview">`;
        if (st.status === 'error') return `<span class="preview-error" title="${esc(st.errorMsg || 'Invalid image')}">⚠️ Invalid</span>`;
        return '';
      };

      const updateColorRow = i => {
        const prevBox = g('#cImgPrev_' + i);
        if (prevBox && base.colors[i]) prevBox.innerHTML = getColorPreview(base.colors[i], i);
        const errBox = g('#cImgErr_' + i);
        if (errBox) {
          const st = colorStatus[i];
          if (st && st.status === 'error') {
            errBox.textContent = st.errorMsg || 'Invalid image';
            errBox.style.display = 'block';
          } else {
            errBox.textContent = '';
            errBox.style.display = 'none';
          }
        }
      };

      const drawColors = () => {
        g('#colorRows').innerHTML = base.colors.map((c, i) => `
          <div class="color-item-card" data-cidx="${i}">
            <div class="color-item-main">
              <div class="color-picker-wrap">
                <input type="color" value="${esc(c.hex || '#1d1d1f')}" data-chex="${i}" aria-label="Colour swatch">
              </div>
              <div class="field" style="margin:0;flex:1">
                <input type="text" value="${esc(c.name)}" data-cname="${i}" placeholder="Colour name (e.g. Camel)" aria-label="Colour name">
              </div>
              <label class="color-unavail-label">
                <input type="checkbox" data-cout="${i}" ${(base.colorsOut || []).includes(c.name) ? 'checked' : ''}> Unavailable
              </label>
              <button class="act red" type="button" data-crm="${i}" aria-label="Remove colour">✕ Remove</button>
            </div>
            <div class="color-image-row">
              <div class="field" style="margin:0;flex:1">
                <input type="url" class="color-img-input" data-cimg="${i}" placeholder="Colour image URL (optional)" value="${esc(c.image || '')}">
                <div class="err" id="cImgErr_${i}" style="display:none"></div>
              </div>
              <div class="color-img-preview" id="cImgPrev_${i}">
                ${getColorPreview(c, i)}
              </div>
            </div>
          </div>
        `).join('');
      };
      const drawStock = () => { const sz = groups[g('#fGroup').value]; g('#stockGrid').innerHTML = sz.map(s => `<div><label for="st_${s}">${s}</label><input type="number" min="0" step="1" id="st_${s}" data-stock="${esc(s)}" value="${base.stock[s] ?? 0}"></div>`).join(''); };
      // Manage product image URLs (pre-fill existing images if any)
      let imageItems = (base.images && base.images.length)
        ? base.images.map(u => ({ url: String(u || '').trim(), status: 'loading', errorMsg: '' }))
        : [{ url: '', status: 'empty', errorMsg: '' }];
      let mainIdx = 0;

      const getPreviewHtml = item => {
        if (!item.url) return '<span class="empty-text">Paste an image URL above to see live preview</span>';
        if (item.status === 'loading') return '<span class="empty-text">Checking image…</span>';
        if (item.status === 'valid') return `<img src="${esc(item.url)}" alt="Preview">`;
        if (item.status === 'error') return `<div class="preview-error">⚠️ ${esc(item.errorMsg || 'Failed to load image')}</div>`;
        return '';
      };

      const testImage = (i, url, reRender = true) => {
        const item = imageItems[i];
        if (!item) return;
        item.url = String(url || '').trim();
        if (!item.url) {
          item.status = 'empty';
          item.errorMsg = '';
          if (reRender) renderImgs();
          return;
        }
        if (!/^https?:\/\//i.test(item.url) && !item.url.startsWith('data:image/') && !item.url.startsWith('assets/')) {
          item.status = 'error';
          item.errorMsg = 'Please enter a valid URL starting with https://, http://, or assets/';
          if (reRender) renderImgs();
          return;
        }
        item.status = 'loading';
        if (reRender) renderImgs();
        const img = new Image();
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          img.src = '';
          item.status = 'error';
          item.errorMsg = 'Image took too long to load or server is unreachable.';
          renderImgs();
        }, 8000);

        img.onload = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          item.status = 'valid';
          item.errorMsg = '';
          renderImgs();
        };
        img.onerror = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          item.status = 'error';
          item.errorMsg = 'Could not load image. Please verify the URL points to a valid image file.';
          renderImgs();
        };
        img.src = item.url;
      };

      const renderImgs = () => {
        const wrap = g('#imgUrlList');
        if (!wrap) return;
        if (!imageItems.length) {
          wrap.innerHTML = '<p class="muted small" style="margin:6px 0">No images added. A drawn garment artwork or placeholder will be used.</p>';
          return;
        }
        wrap.innerHTML = imageItems.map((item, i) => {
          const isMain = i === mainIdx;
          return `
            <div class="img-url-card ${isMain ? 'is-main' : ''}" data-card-idx="${i}">
              <div class="img-url-top">
                <label>
                  <input type="radio" name="mainImageRadio" data-main-radio="${i}" ${isMain ? 'checked' : ''}>
                  <b>${isMain ? '★ Main image' : 'Set as main image'}</b>
                </label>
                <button type="button" class="act red" data-img-del="${i}" aria-label="Remove image">✕ Remove</button>
              </div>
              <div class="field" style="margin-bottom:6px">
                <input type="url" class="img-url-input" data-img-input="${i}" placeholder="https://example.com/photo.jpg" value="${esc(item.url)}">
                <div class="err" style="${item.status === 'error' ? 'display:block' : 'display:none'}">${esc(item.errorMsg)}</div>
              </div>
              <div class="img-preview-box">
                ${getPreviewHtml(item)}
              </div>
            </div>`;
        }).join('');
      };

      const syncColors = () => {
        qsa('[data-cname]', m.el).forEach(i => {
          const k = +i.dataset.cname;
          const old = base.colors[k].name;
          base.colors[k].name = i.value;
          if ((base.colorsOut || []).includes(old) && old !== i.value) base.colorsOut = base.colorsOut.map(x => x === old ? i.value : x);
        });
        qsa('[data-chex]', m.el).forEach(i => base.colors[+i.dataset.chex].hex = i.value);
        qsa('[data-cimg]', m.el).forEach(i => base.colors[+i.dataset.cimg].image = i.value.trim());
        base.colorsOut = base.colors.filter((c, k) => { const cb = qs(`[data-cout="${k}"]`, m.el); return cb && cb.checked; }).map(c => c.name);
      };
      const syncStock = () => qsa('[data-stock]', m.el).forEach(i => base.stock[i.dataset.stock] = i.value);
      drawColors(); drawStock(); renderImgs();
      // Pre-validate any pre-filled image URLs on edit
      imageItems.forEach((it, idx) => { if (it.url) testImage(idx, it.url, false); });
      base.colors.forEach((c, idx) => { if (c.image) testColorImage(idx, c.image); });

      g('#fGroup').addEventListener('change', () => { syncStock(); drawStock(); });
      if (isNew) {
        g('#fCat').addEventListener('change', () => {
          const picked = getCats().find(c => c.name === g('#fCat').value);
          if (picked && picked.sizeGroup && groups[picked.sizeGroup]) {
            g('#fGroup').value = picked.sizeGroup;
            syncStock();
            drawStock();
          }
        });
      }
      g('#addColor').onclick = () => { syncColors(); base.colors.push({ name: '', hex: '#1A1A1A', image: '' }); drawColors(); };

      g('#colorRows').addEventListener('input', e => {
        if (e.target.matches('[data-cimg]')) {
          const idx = +e.target.dataset.cimg;
          testColorImage(idx, e.target.value);
        }
      });

      const imgListEl = g('#imgUrlList');
      imgListEl.addEventListener('input', e => {
        if (e.target.matches('[data-img-input]')) {
          const idx = +e.target.dataset.imgInput;
          testImage(idx, e.target.value);
        }
      });
      imgListEl.addEventListener('change', e => {
        if (e.target.matches('[data-main-radio]')) {
          mainIdx = +e.target.dataset.mainRadio;
          renderImgs();
        }
      });
      imgListEl.addEventListener('click', e => {
        const delBtn = e.target.closest('[data-img-del]');
        if (delBtn) {
          const idx = +delBtn.dataset.imgDel;
          imageItems.splice(idx, 1);
          if (mainIdx >= imageItems.length) mainIdx = Math.max(0, imageItems.length - 1);
          renderImgs();
        }
      });

      g('#addImgUrl').onclick = () => {
        imageItems.push({ url: '', status: 'empty', errorMsg: '' });
        renderImgs();
      };

      m.el.addEventListener('click', e => {
        const t = e.target;
        if (t.dataset.crm !== undefined) { syncColors(); base.colors.splice(+t.dataset.crm, 1); drawColors(); }
        if (t.hasAttribute('data-cancel')) m.close();
      });

      g('#pForm').addEventListener('submit', async ev => {
        ev.preventDefault(); syncColors(); syncStock(); const f = id => g('#' + id);
        const pfErr = g('#pFormErr'); if (pfErr) pfErr.innerHTML = '';
        const price = +f('fPrice').value;
        const saleRaw = f('fSale').value.trim();
        const sale = saleRaw === '' ? null : Number(saleRaw);
        const saleValid = sale === null || (Number.isFinite(sale) && sale > 0 && sale < price);
        const nm = f('fName').value.trim(), ds = f('fDesc').value.trim();
        const r = [
          setErr(f('fName'), nm.length < 2 ? 'Enter a product name (at least 2 characters).' : nm.length > 160 ? 'Product name must be 160 characters or fewer.' : ''),
          setErr(f('fDesc'), ds.length < 10 ? 'Add a short description (at least 10 characters).' : ds.length > 2000 ? 'Description must be 2000 characters or fewer.' : ''),
          setErr(f('fPrice'), (price > 0 && price <= 999999.99) ? '' : 'Enter a price between 0.01 and 999,999.99.'),
          setErr(f('fSale'), saleValid ? '' : 'Sale price must be empty, or greater than 0 and lower than the regular price.')
        ];
        const colOk = base.colors.length > 0 && base.colors.every(c => c.name.trim()), stOk = Object.values(base.stock).every(v => /^\d+$/.test(String(v)));
        const ce = g('#colErr'); ce.style.display = colOk ? 'none' : 'block'; ce.textContent = 'Add at least one colour and give every colour a name.';
        const se = g('#stockErr'); se.style.display = stOk ? 'none' : 'block'; se.textContent = 'Stock must be a whole number, 0 or more.';

        // Validate color images: block saving if any non-empty URL failed to load or has error
        const colImgErr = base.colors.some((c, i) => c.image && c.image.trim() && colorStatus[i] && colorStatus[i].status === 'error');
        const colImgLoading = base.colors.some((c, i) => c.image && c.image.trim() && colorStatus[i] && colorStatus[i].status === 'loading');
        if (colImgErr) {
          ce.style.display = 'block';
          ce.textContent = 'One or more colour image URLs failed to load. Please fix or remove invalid URLs before saving.';
          return;
        }
        if (colImgLoading) {
          ce.style.display = 'block';
          ce.textContent = 'Please wait for colour images to finish verifying.';
          return;
        }

        // Validate image URLs: block saving if any non-empty URL failed to load or has error
        const imgErr = g('#imgErr');
        const errorItem = imageItems.find(x => x.url.trim() && x.status === 'error');
        const loadingItem = imageItems.find(x => x.url.trim() && x.status === 'loading');
        if (errorItem) {
          imgErr.style.display = 'block';
          imgErr.textContent = 'One or more image URLs failed to load. Please fix or remove invalid URLs before saving.';
          return;
        }
        if (loadingItem) {
          imgErr.style.display = 'block';
          imgErr.textContent = 'Please wait for image URLs to finish verifying.';
          return;
        }
        imgErr.style.display = 'none';

        if (r.includes(false) || !colOk || !stOk) return;

        // Build base.images array with the chosen main image placed first (index 0)
        const validUrls = imageItems.map(x => x.url.trim()).filter(Boolean);
        let finalImages = [];
        if (validUrls.length) {
          const chosenMain = imageItems[mainIdx] && imageItems[mainIdx].url.trim() ? imageItems[mainIdx].url.trim() : validUrls[0];
          const remaining = validUrls.filter(u => u !== chosenMain);
          finalImages = [chosenMain, ...remaining];
        }
        base.images = finalImages;

        const sz = groups[f('fGroup').value], stock = {}; sz.forEach(s => stock[s] = +base.stock[s] || 0);
        const rec = {
          id: isNew ? 0 : base.id,
          name: f('fName').value.trim(),
          desc: f('fDesc').value.trim(),
          category: f('fCat').value,
          type: f('fType').value,
          price,
          salePrice: sale,
          style: f('fStyle').value,
          occasion: f('fOcc').value,
          group: f('fGroup').value,
          stock,
          featured: f('fFeat').checked,
          active: f('fActive').checked,
          weatherSuitability: f('fWeatherSuit') ? f('fWeatherSuit').value : 'all',
          waterproof: f('fWaterproof') ? f('fWaterproof').checked : false,
          occasionsList: qsa('#fOccasions input:checked', m.el).map(cb => cb.value),
          stylesList: qsa('#fStyles input:checked', m.el).map(cb => cb.value),
          colors: base.colors.map(c => ({ name: c.name.trim(), hex: c.hex, image: (c.image || '').trim() })),
          colorsOut: (base.colorsOut || []).slice(),
          images: base.images
        };
        const saveBtn = g('#pSaveBtn');
        if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Saving…'; }
        const res = await CMS.saveProduct(rec);
        if (!res.ok) {
          if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Save product'; }
          const msg = res.error || 'Could not save product to the database.';
          if (pfErr) pfErr.innerHTML = `<div class="alert error" role="alert">${esc(msg)}</div>`;
          toast(msg, 'error');
          return;
        }
        m.close(); draw(); toast(isNew ? 'Product added' : 'Product updated', 'success');
      });
    }

    function chartsModal() {
      const ch = CMS.clone(CMS.charts()); let cur = 'tops'; const fl = { chest: 'Chest', waist: 'Waist', hips: 'Hips', foot: 'Foot length' };
      const m = openModal('<div id="chBody"></div>', { wide: true, title: 'Size charts' });
      const body = qs('#chBody', m.el);
      const draw2 = () => { const c = ch[cur]; body.innerHTML = `<h3>Size charts <span class="muted small">(used by Smart Size Finder)</span></h3>
        <div class="tabs">${Object.keys(ch).map(k => `<button type="button" class="${k === cur ? 'on' : ''}" data-g="${k}">${esc(ch[k].label)}</button>`).join('')}</div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Size</th>${c.fields.map(f => `<th>${fl[f]} min</th><th>${fl[f]} max</th>`).join('')}</tr></thead><tbody>${c.rows.map((r, i) => `<tr><td><b>${esc(r.size)}</b></td>${c.fields.map(f => `<td><input type="number" step="0.1" data-r="${i}" data-f="${f}" data-k="0" value="${r[f][0]}" aria-label="${r.size} ${f} min"></td><td><input type="number" step="0.1" data-r="${i}" data-f="${f}" data-k="1" value="${r[f][1]}" aria-label="${r.size} ${f} max"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <div id="chErr"></div><div class="row end gap" style="margin-top:18px"><button class="btn ghost" type="button" data-cancel>Cancel</button><button class="btn primary" type="button" id="chSave">Save size charts</button></div>`; };
      draw2();
      body.addEventListener('click', async e => { const g = e.target.closest('[data-g]'); if (g) { cur = g.dataset.g; draw2(); } if (e.target.hasAttribute('data-cancel')) m.close();
        if (e.target.id === 'chSave') {
          for (const k of Object.keys(ch)) for (const r of ch[k].rows) for (const f of ch[k].fields) if (!(r[f][0] >= 0 && r[f][1] > r[f][0])) { qs('#chErr', m.el).innerHTML = `<div class="alert error">${esc(ch[k].label)} – size ${esc(r.size)}: the maximum must be greater than the minimum.</div>`; return; }
          const btn = e.target; btn.disabled = true; btn.textContent = 'Saving…';
          const res = await CMS.saveCharts(ch);
          if (!res.ok) { btn.disabled = false; btn.textContent = 'Save size charts'; qs('#chErr', m.el).innerHTML = `<div class="alert error">${esc(res.error || 'Could not save size charts.')}</div>`; return; }
          m.close(); toast('Size charts saved', 'success'); } });
      body.addEventListener('input', e => { const i = e.target; if (i.dataset.r !== undefined) ch[cur].rows[+i.dataset.r][i.dataset.f][+i.dataset.k] = parseFloat(i.value); });
    }

    /* Categories & Wallpapers Section (backed by MySQL categories table) */
    const wpTbody = qs('#wallpapersTbody');
    const wpState = {};

    function renderWallpapersTable() {
      if (!wpTbody) return;
      const catList = getCats();
      Object.keys(wpState).forEach(k => delete wpState[k]);
      wpTbody.innerHTML = catList.map(c => {
        const slug = c.slug;
        const url = c.wallpaper || c.defaultWallpaper || '';
        wpState[slug] = { url, valid: true, errorMsg: '' };
        return `
          <tr data-slug="${esc(slug)}" data-cat-id="${c.id}">
            <td>
              <div style="width:70px;height:88px;border-radius:8px;overflow:hidden;border:1px solid var(--line);background:var(--surface);position:relative">
                <img id="wpPrev_${esc(slug)}" src="${esc(url)}" alt="${esc(c.name)} preview" style="width:100%;height:100%;object-fit:cover;display:block">
              </div>
            </td>
            <td>
              <b style="font-size:1.05rem;font-family:var(--display)">${esc(c.name)}</b>
              <div class="small muted">${esc(c.sizeGroup)} · ${c.productCount || 0} product${c.productCount === 1 ? '' : 's'}</div>
            </td>
            <td>
              <input type="url" class="wp-url-input" data-slug="${esc(slug)}" value="${esc(url)}" placeholder="https://..." style="width:100%;font-size:.88rem;padding:8px 10px">
              <div class="err-text" id="wpErr_${esc(slug)}" style="color:var(--danger);font-size:.82rem;margin-top:5px;display:none"></div>
            </td>
            <td class="right">
              <button type="button" class="act" data-cat-edit="${c.id}">Rename</button>
              <button type="button" class="act red" data-cat-del="${c.id}">Delete</button>
              <button type="button" class="btn ghost small wp-reset-btn" data-slug="${esc(slug)}">Reset</button>
            </td>
          </tr>
        `;
      }).join('');
    }

    function refreshCategoriesUI() {
      renderCatFilter();
      renderWallpapersTable();
      draw();
    }

    function categoryModal(existing = null) {
      const isNew = !existing;
      const cat = existing || { id: 0, name: '', wallpaper: '', sizeGroup: 'tops' };
      const m = openModal(`<h3>${isNew ? 'Add category' : 'Edit category'}</h3>
        <form id="catForm" novalidate>
          <div class="field"><label for="catName">Category name</label><input id="catName" type="text" placeholder="e.g. Activewear" value="${esc(cat.name)}"><div class="err"></div></div>
          <div class="field"><label for="catWallpaper">Wallpaper image URL</label><input id="catWallpaper" type="url" placeholder="https://..." value="${esc(cat.wallpaper)}"><div class="hint small muted">Paste a public image URL (https://...) used on the home page category card.</div><div class="err"></div></div>
          <div class="field"><label for="catGroup">Size group</label><select id="catGroup">
            <option value="tops" ${cat.sizeGroup === 'tops' ? 'selected' : ''}>Tops / outerwear / dresses</option>
            <option value="bottoms" ${cat.sizeGroup === 'bottoms' ? 'selected' : ''}>Bottoms</option>
            <option value="shoes" ${cat.sizeGroup === 'shoes' ? 'selected' : ''}>Shoes</option>
            <option value="one" ${cat.sizeGroup === 'one' ? 'selected' : ''}>One size</option>
          </select><div class="err"></div></div>
          <div id="catFormErr" style="margin-top:12px"></div>
          <div class="row end gap" style="margin-top:22px"><button class="btn ghost" type="button" data-cancel>Cancel</button><button class="btn primary" type="submit" id="catSaveBtn">${isNew ? 'Add category' : 'Save category'}</button></div>
        </form>`, { title: isNew ? 'Add category' : 'Edit category' });
      const cg = s => qs(s, m.el);
      m.el.addEventListener('click', e => { if (e.target.hasAttribute('data-cancel')) m.close(); });
      cg('#catForm').addEventListener('submit', async ev => {
        ev.preventDefault();
        const errBox = cg('#catFormErr');
        errBox.innerHTML = '';
        const nameEl = cg('#catName'), wpEl = cg('#catWallpaper'), grpEl = cg('#catGroup');
        const nameVal = nameEl.value.trim(), wpVal = wpEl.value.trim();
        const okName = setErr(nameEl, (nameVal.length >= 2 && nameVal.length <= 60) ? '' : 'Category name must be between 2 and 60 characters.');
        const okWp = setErr(wpEl, (/^https?:\/\//i.test(wpVal) || wpVal.startsWith('assets/')) ? '' : 'Enter a valid image URL starting with https://, http://, or assets/.');
        if (!okName || !okWp) return;

        const btn = cg('#catSaveBtn');
        btn.disabled = true;
        btn.textContent = 'Saving…';
        const res = await CMS.saveCategory({
          id: cat.id || 0,
          name: nameVal,
          wallpaper: wpVal,
          sizeGroup: grpEl.value
        });
        if (!res.ok) {
          btn.disabled = false;
          btn.textContent = isNew ? 'Add category' : 'Save category';
          const msg = res.error || 'Could not save category.';
          if (res.field === 'name') setErr(nameEl, msg);
          else if (res.field === 'wallpaper') setErr(wpEl, msg);
          else errBox.innerHTML = `<div class="alert error" role="alert">${esc(msg)}</div>`;
          toast(msg, 'error');
          return;
        }
        m.close();
        refreshCategoriesUI();
        toast(isNew ? 'Category added' : 'Category updated', 'success');
      });
    }

    if (wpTbody) {
      renderWallpapersTable();

      function validateWallpaperUrl(slug, url) {
        url = String(url || '').trim();
        const errEl = qs(`#wpErr_${slug}`);
        const prevEl = qs(`#wpPrev_${slug}`);

        if (!url) {
          wpState[slug] = { url: '', valid: false, errorMsg: 'Image URL cannot be empty.' };
          if (errEl) { errEl.textContent = 'Image URL cannot be empty.'; errEl.style.display = 'block'; }
          if (prevEl) prevEl.src = '';
          return;
        }

        const lower = url.toLowerCase();
        if (lower.startsWith('file:') || lower.startsWith('blob:') || lower.startsWith('data:') || /https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?(\/|$)/i.test(lower)) {
          wpState[slug] = { url, valid: false, errorMsg: '⚠️ Local / private URL detected (file://, blob:, data:, or localhost). Other visitors cannot load these. Please use a public URL (e.g. https://...).' };
          if (errEl) { errEl.textContent = wpState[slug].errorMsg; errEl.style.display = 'block'; }
          return;
        }

        if (!/^https?:\/\//i.test(url) && !url.startsWith('assets/')) {
          wpState[slug] = { url, valid: false, errorMsg: 'URL must start with https://, http://, or assets/' };
          if (errEl) { errEl.textContent = 'URL must start with https://, http://, or assets/'; errEl.style.display = 'block'; }
          return;
        }

        const testImg = new Image();
        let settled = false;
        const timeout = setTimeout(() => {
          if (settled) return;
          settled = true;
          wpState[slug] = { url, valid: false, errorMsg: 'Image took too long to load or server did not respond.' };
          if (errEl) { errEl.textContent = 'Image took too long to load or server did not respond.'; errEl.style.display = 'block'; }
        }, 7000);

        testImg.onload = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          wpState[slug] = { url, valid: true, errorMsg: '' };
          if (errEl) errEl.style.display = 'none';
          if (prevEl) prevEl.src = url;
        };

        testImg.onerror = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          wpState[slug] = { url, valid: false, errorMsg: 'Unable to load image from this URL. Please verify the link.' };
          if (errEl) { errEl.textContent = 'Unable to load image from this URL. Please verify the link.'; errEl.style.display = 'block'; }
        };

        testImg.src = url;
      }

      const debounceTimers = {};
      wpTbody.addEventListener('input', e => {
        const inp = e.target.closest('.wp-url-input');
        if (!inp) return;
        const slug = inp.dataset.slug;
        clearTimeout(debounceTimers[slug]);
        debounceTimers[slug] = setTimeout(() => {
          validateWallpaperUrl(slug, inp.value.trim());
        }, 400);
      });

      wpTbody.addEventListener('click', async e => {
        const editBtn = e.target.closest('[data-cat-edit]');
        if (editBtn) {
          const cat = getCats().find(c => c.id === +editBtn.dataset.catEdit);
          if (cat) categoryModal(cat);
          return;
        }
        const delBtn = e.target.closest('[data-cat-del]');
        if (delBtn) {
          const cat = getCats().find(c => c.id === +delBtn.dataset.catDel);
          if (!cat) return;
          if (!(await confirmDialog(`Delete category “${cat.name}”? Categories that still have products cannot be deleted.`, 'Delete category', true))) return;
          const res = await CMS.deleteCategory(cat.id);
          const globalMsg = qs('#wallpapersGlobalMsg');
          if (!res.ok) {
            const msg = res.error || 'Could not delete category.';
            if (globalMsg) globalMsg.innerHTML = `<div class="alert error" role="alert" style="margin-bottom:14px">${esc(msg)}</div>`;
            toast(msg, 'error');
            return;
          }
          if (globalMsg) globalMsg.innerHTML = '';
          refreshCategoriesUI();
          toast('Category deleted', 'success');
          return;
        }
        const btn = e.target.closest('.wp-reset-btn');
        if (!btn) return;
        const slug = btn.dataset.slug;
        const cat = getCats().find(c => c.slug === slug);
        const defaultUrl = (cat && cat.defaultWallpaper) || CMS.getCommittedWallpapers()[slug] || '';
        const inp = qs(`.wp-url-input[data-slug="${slug}"]`);
        if (inp) inp.value = defaultUrl;
        const prevEl = qs(`#wpPrev_${slug}`);
        if (prevEl) prevEl.src = defaultUrl;
        const errEl = qs(`#wpErr_${slug}`);
        if (errEl) errEl.style.display = 'none';
        wpState[slug] = { url: defaultUrl, valid: true, errorMsg: '' };
        toast(`Reset ${slug} to default wallpaper (click 'Save wallpapers' to publish)`, 'info');
      });

      const saveBtn = qs('#saveWallpapersBtn');
      if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
          const globalMsg = qs('#wallpapersGlobalMsg');
          let hasError = false;
          let firstError = '';
          const newMap = {};

          for (const slug of Object.keys(wpState)) {
            const st = wpState[slug];
            if (!st.valid) {
              hasError = true;
              firstError = st.errorMsg || 'Invalid image URL';
              break;
            }
            newMap[slug] = st.url;
          }

          if (hasError) {
            if (globalMsg) {
              globalMsg.innerHTML = `<div class="alert error" style="margin-bottom:14px">Please fix invalid or non-public image URLs before saving. (${esc(firstError)})</div>`;
            }
            toast('Cannot save: invalid image URLs detected', 'error');
            return;
          }

          saveBtn.disabled = true;
          saveBtn.textContent = 'Saving…';

          const res = await CMS.saveCategoryWallpapers(newMap);
          saveBtn.disabled = false;
          saveBtn.textContent = 'Save wallpapers';

          if (!res.ok) {
            const msg = res.error || 'Could not save category wallpapers to the database.';
            if (globalMsg) {
              globalMsg.innerHTML = `<div class="alert error" style="margin-bottom:14px">${esc(msg)}</div>`;
            }
            toast(msg, 'error');
            return;
          }

          if (globalMsg) {
            globalMsg.innerHTML = `<div class="alert success" style="margin-bottom:14px">
              <b>✓ Category wallpapers saved to the database!</b> All visitors will now see these wallpapers.
            </div>`;
          }
          toast('Category wallpapers saved!', 'success');
        });
      }
    }

    tb.addEventListener('click', async e => {
      const t = e.target, id = +(t.dataset.edit || t.dataset.toggle || t.dataset.del); if (!id) return;
      if (t.dataset.edit) edit(id);
      if (t.dataset.toggle) {
        t.disabled = true;
        const res = await CMS.toggleProduct(id);
        t.disabled = false;
        if (!res.ok) { toast(res.error || 'Could not update product status.', 'error'); return; }
        draw();
        toast(res.product && res.product.active ? 'Product activated' : 'Product deactivated', 'success');
      }
      if (t.dataset.del && await confirmDialog('Delete this product permanently? Past orders keep their own copy of the item. Tip: deactivate it instead to hide it from the shop.', 'Delete product', true)) {
        const res = await CMS.deleteProduct(id);
        if (!res.ok) { toast(res.error || 'Could not delete product.', 'error'); return; }
        await CMS.loadCategoryWallpapers();
        refreshCategoriesUI();
        toast('Product deleted', 'success');
      }
    });
    const addBtnEl = qs('#add');
    if (addBtnEl) addBtnEl.onclick = () => edit();
    let addCatBtn = qs('#addCatBtn');
    if (!addCatBtn && addBtnEl && addBtnEl.parentNode) {
      addCatBtn = document.createElement('button');
      addCatBtn.className = 'btn ghost';
      addCatBtn.id = 'addCatBtn';
      addCatBtn.type = 'button';
      addCatBtn.textContent = '+ Add category';
      addBtnEl.parentNode.insertBefore(addCatBtn, addBtnEl);
    }
    if (addCatBtn) addCatBtn.onclick = () => categoryModal();
    qs('#charts').onclick = chartsModal;
    const cpb = qs('#catPhotosBtn'); if (cpb) cpb.onclick = categoryPhotosModal;
    draw();
  }

  /* =============== ORDERS =============== */
  if (page === 'aorders') {
    const tb = qs('#tbl tbody'), all = STATUSES.concat('Cancelled');
    qs('#status').innerHTML += all.map(s => `<option>${s}</option>`).join('');
    const who = o => CMS.users().find(u => u.id === o.uid) || { name: o.email, email: o.email };
    function draw() {
      const q = qs('#q').value.toLowerCase().trim(), st = qs('#status').value;
      const list = orders.all().filter(o => (!st || o.status === st) && (!q || ('#' + o.id + ' ' + who(o).name + ' ' + o.email).toLowerCase().includes(q))).sort((a, b) => b.id - a.id);
      tb.innerHTML = list.length ? list.map(o => `<tr><td><b>#${o.id}</b></td><td>${fmtDate(o.date)}</td><td>${esc(who(o).name)}<div class="muted small">${esc(o.email)}</div></td><td>${itemsCount(o)}</td><td>${money(o.total)}</td><td>${pill(o.status)}</td><td class="right"><button class="act" data-view="${o.id}">View / update</button></td></tr>`).join('')
        : '<tr><td colspan="7" class="center muted" style="padding:32px">No orders found.</td></tr>';
    }
    function view(id) {
      const o = orders.get(id), nexts = orders.next(o.status), u = who(o);
      const m = openModal(`<h3>Order #${o.id} ${pill(o.status)}</h3>
        <dl class="kv" style="margin-bottom:16px"><dt>Customer</dt><dd>${esc(u.name)} · ${esc(o.email)}</dd><dt>Date</dt><dd>${fmtDate(o.date)}</dd><dt>Ship to</dt><dd>${esc(o.address.name)}, ${esc(o.address.line)}, ${esc(o.address.city)} · ${esc(o.address.phone || '')}</dd><dt>Payment</dt><dd>${esc(o.payment)}</dd>${o.trackingNo ? `<dt>Tracking</dt><dd>${esc(o.carrier)} · ${esc(o.trackingNo)}</dd>` : ''}</dl>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Item</th><th>Qty</th><th class="right">Total</th></tr></thead><tbody>${o.items.map(i => `<tr><td>${esc(i.name)} <span class="muted small">· ${esc(i.color)} · ${esc(i.size)}</span></td><td>${i.qty}</td><td class="right">${money(i.price * i.qty)}</td></tr>`).join('')}
          <tr><td colspan="2" class="right muted">Shipping</td><td class="right">${o.shipping ? money(o.shipping) : 'Free'}</td></tr>${o.discount ? `<tr><td colspan="2" class="right muted">Discount</td><td class="right">− ${money(o.discount)}</td></tr>` : ''}<tr><td colspan="2" class="right"><b>Total</b></td><td class="right"><b>${money(o.total)}</b></td></tr></tbody></table></div>
        <div class="section-label">Update status</div>
        ${nexts.length ? `<form id="stForm" class="row gap wrap" novalidate><select id="newSt" aria-label="New status">${nexts.map(s => `<option>${s}</option>`).join('')}</select>
          <div class="row gap wrap" id="shipFields" hidden style="flex:1"><input type="text" id="carrier" placeholder="Carrier (e.g. Bosta)" aria-label="Carrier" style="flex:1;min-width:120px"><input type="text" id="trk" placeholder="Tracking number" aria-label="Tracking number" style="flex:1;min-width:140px"></div>
          <button class="btn primary" type="submit">Update</button></form><div id="stMsg" style="margin-top:12px"></div><p class="small muted" style="margin-top:8px">Orders move forward one step at a time; they can only be cancelled before they ship.</p>`
          : `<div class="alert info">This order is “${esc(o.status)}” and can no longer be changed.</div>`}
        <div class="section-label">History</div><ul class="timeline">${o.history.slice().reverse().map(h => `<li><b>${esc(h.status)}</b> <span class="small muted">${new Date(h.at).toLocaleString('en-GB')}</span></li>`).join('')}</ul>`, { wide: true, title: 'Order' });
      const f = qs('#stForm', m.el); if (!f) return;
      const sync = () => { qs('#shipFields', m.el).hidden = qs('#newSt', m.el).value !== 'Shipped'; }; qs('#newSt', m.el).addEventListener('change', sync); sync();
      f.addEventListener('submit', async e => { e.preventDefault(); const s = qs('#newSt', m.el).value, extra = {};
        if (s === 'Shipped') { const c = qs('#carrier', m.el).value.trim(), t = qs('#trk', m.el).value.trim(); if (!c || !t) { qs('#stMsg', m.el).innerHTML = '<div class="alert error" role="alert">Enter the carrier and tracking number before marking as shipped.</div>'; return; } extra.carrier = c; extra.trackingNo = t; }
        const btn = qs('button[type="submit"]', f);
        if (btn) { btn.disabled = true; btn.textContent = 'Updating…'; }
        const r = await orders.setStatus(id, s, extra);
        if (!r.ok) {
          if (btn) { btn.disabled = false; btn.textContent = 'Update'; }
          qs('#stMsg', m.el).innerHTML = `<div class="alert error">${esc(r.error)}</div>`;
          return;
        }
        m.close(); draw(); toast(`Order #${id} is now “${s}”. The customer can see this update.`, 'success'); });
    }
    ['#q', '#status'].forEach(s => qs(s).addEventListener('input', draw));
    tb.addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) view(+b.dataset.view); });
    draw(); const open = new URLSearchParams(location.search).get('open'); if (open && orders.get(open)) view(+open);
  }

  /* =============== CUSTOMERS =============== */
  if (page === 'acustomers') {
    const tb = qs('#tbl tbody');
    function draw() {
      const q = qs('#q').value.toLowerCase().trim(), st = qs('#status').value, os = orders.all();
      const list = cust().filter(u => (!st || u.status === st) && (!q || (u.name + u.email + u.phone).toLowerCase().includes(q)));
      tb.innerHTML = list.length ? list.map(u => { const mine = os.filter(o => o.uid === u.id), spent = mine.filter(o => o.status !== 'Cancelled').reduce((s, o) => s + o.total, 0);
        return `<tr><td><b>${esc(u.name)}</b><div class="muted small">${esc(u.email)}</div></td><td>${esc(u.phone)}</td><td>${fmtDate(u.joined)}</td><td>${mine.length}</td><td>${money(spent)}</td><td>${pill(u.status === 'active' ? 'Active' : 'Restricted')}</td><td class="right"><button class="act" data-view="${u.id}">View / edit</button></td></tr>`; }).join('')
        : '<tr><td colspan="7" class="center muted" style="padding:32px">No customers found.</td></tr>';
    }
    function view(id) {
      const u = CMS.users().find(x => x.id === id), mine = orders.mine(id);
      const m = openModal(`<h3>${esc(u.name)} ${pill(u.status === 'active' ? 'Active' : 'Restricted')}</h3>
        <form id="cForm" novalidate><div class="grid-2"><div class="field"><label for="cName">Full name</label><input id="cName" type="text" value="${esc(u.name)}"><div class="err"></div></div>
        <div class="field"><label for="cPhone">Mobile</label><input id="cPhone" type="tel" value="${esc(u.phone)}"><div class="err"></div></div></div>
        <div class="field"><label>Email</label><input type="email" value="${esc(u.email)}" disabled><div class="hint">Customer emails can't be changed by admins.</div></div>
        <div class="row between wrap gap"><button class="btn primary" type="submit">Save changes</button>
        <button class="btn ${u.status === 'active' ? 'danger' : 'dark'}" type="button" id="tgl">${u.status === 'active' ? 'Restrict account' : 'Reactivate account'}</button></div></form>
        <div class="section-label">Order history (${mine.length})</div>
        ${mine.length ? `<div class="table-wrap"><table class="tbl"><tbody>${mine.map(o => `<tr><td><a href="orders.html?open=${o.id}"><b>#${o.id}</b></a></td><td>${fmtDate(o.date)}</td><td>${itemsCount(o)} items</td><td>${money(o.total)}</td><td>${pill(o.status)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No orders yet.</p>'}`, { wide: true, title: 'Customer' });
      qs('#cForm', m.el).addEventListener('submit', async e => { e.preventDefault(); const n = qs('#cName', m.el), p = qs('#cPhone', m.el);
        if (![setErr(n, validate.name(n.value) ? '' : 'Enter a name.'), setErr(p, validate.phone(p.value) ? '' : 'Enter a valid mobile number.')].every(Boolean)) return;
        const btn = qs('button[type="submit"]', m.el); if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }
        const res = await CMS.updateAdminUser({ id, name: n.value.trim(), phone: p.value.replace(/\s|-/g, '') });
        if (!res.ok) { if (btn) { btn.disabled = false; btn.textContent = 'Save changes'; } toast(res.error || 'Could not update customer.', 'error'); return; }
        m.close(); draw(); toast('Customer updated', 'success'); });
      qs('#tgl', m.el).addEventListener('click', async () => { const restrict = u.status === 'active';
        if (restrict && !(await confirmDialog(`${u.name} will no longer be able to log in until the account is reactivated.`, 'Restrict account', true))) return;
        const res = await CMS.updateAdminUser({ id, status: restrict ? 'restricted' : 'active' });
        if (!res.ok) { toast(res.error || 'Could not update account status.', 'error'); return; }
        document.querySelectorAll('.modal-wrap').forEach(x => x.remove()); document.body.classList.remove('no-scroll'); draw(); toast(restrict ? 'Account restricted' : 'Account reactivated', 'success'); });
    }
    ['#q', '#status'].forEach(s => qs(s).addEventListener('input', draw));
    tb.addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) view(+b.dataset.view); });
    draw();
  }

  /* =============== MESSAGES =============== */
  if (page === 'amessages') {
    let activeConvId = null;
    const convListEl = qs('#convList');
    const totalUnreadEl = qs('#adminTotalUnread');
    const threadEmptyEl = qs('#threadEmpty');
    const threadActiveEl = qs('#threadActive');
    const adminThreadEl = qs('#adminThread');
    const guestTbody = qs('#guestTbl tbody');
    const guestCountEl = qs('#guestCount');

    const fmtChatTime = iso => iso ? String(iso).slice(0, 16).replace('T', ' ') : '';

    function renderThreadMessages(messages) {
      if (!adminThreadEl) return;
      if (!messages || !messages.length) {
        adminThreadEl.innerHTML = '<div class="chat-empty">No messages in this conversation yet.</div>';
        return;
      }
      const wasAtBottom = adminThreadEl.scrollHeight - adminThreadEl.scrollTop - adminThreadEl.clientHeight < 48;
      adminThreadEl.innerHTML = messages.map(m => {
        const isAdmin = m.sender_role === 'admin';
        const tags = [
          m.topic ? `<span class="chat-tag">${esc(m.topic)}</span>` : '',
          m.order_number ? `<span class="chat-tag">Order #${esc(m.order_number)}</span>` : ''
        ].filter(Boolean).join(' ');
        return `
          <div class="chat-msg ${isAdmin ? 'me' : 'them'}">
            <div class="chat-msg-meta">
              <strong>${isAdmin ? esc(m.sender_name || 'Admin') : esc(m.sender_name || 'Customer')}</strong>
              <span>${esc(fmtChatTime(m.created_at))}</span>
              ${tags}
            </div>
            <div class="chat-msg-body">${esc(m.body)}</div>
          </div>`;
      }).join('');
      if (wasAtBottom) adminThreadEl.scrollTop = adminThreadEl.scrollHeight;
    }

    async function loadThread(convId, scrollBottom) {
      activeConvId = convId;
      const res = await CMS.apiFetch(`api/chat/admin-thread.php?id=${encodeURIComponent(convId)}`, { method: 'GET' });
      if (!res.ok) {
        qs('#msgNotice').innerHTML = `<div class="alert error" style="margin-bottom:16px">${esc(res.error || 'Could not load conversation.')}</div>`;
        return;
      }
      qs('#msgNotice').innerHTML = '';
      if (threadEmptyEl) threadEmptyEl.hidden = true;
      if (threadActiveEl) threadActiveEl.hidden = false;
      const c = res.conversation;
      qs('#threadCustomerName').textContent = c.customer_name;
      qs('#threadCustomerEmail').textContent = c.customer_email;
      qs('#threadConvMeta').textContent = `Conversation #${c.id}`;
      renderThreadMessages(res.messages || []);
      if (scrollBottom && adminThreadEl) adminThreadEl.scrollTop = adminThreadEl.scrollHeight;
    }

    async function loadList() {
      const res = await CMS.apiFetch('api/chat/admin-list.php', { method: 'GET' });
      if (!res.ok) {
        qs('#msgNotice').innerHTML = `<div class="alert error" style="margin-bottom:16px">${esc(res.error || 'Could not load support messages.')}</div>`;
        return;
      }
      const totalUnread = res.total_unread || 0;
      if (totalUnreadEl) {
        totalUnreadEl.textContent = `${totalUnread} unread`;
        totalUnreadEl.hidden = totalUnread === 0;
      }
      const convs = res.conversations || [];
      if (convListEl) {
        convListEl.innerHTML = convs.length ? convs.map(c => `
          <button type="button" class="chat-list-item${activeConvId === c.id ? ' active' : ''}" data-conv="${c.id}">
            <div class="chat-list-top">
              <strong>${esc(c.customer_name)}</strong>
              ${c.unread_count > 0 ? `<span class="chat-unread-pill">${c.unread_count} unread</span>` : `<span class="muted small">${esc(fmtChatTime(c.last_at))}</span>`}
            </div>
            <div class="muted small">${esc(c.customer_email)}</div>
            <div class="chat-list-preview">${c.last_sender_role === 'admin' ? 'You: ' : ''}${esc(c.last_message || 'No messages yet')}</div>
          </button>`).join('')
          : '<div class="muted small" style="padding:16px 0">No customer conversations yet.</div>';
      }

      const guests = res.guests || [];
      if (guestCountEl) guestCountEl.textContent = guests.length;
      if (guestTbody) {
        guestTbody.innerHTML = guests.length ? guests.map(g => `
          <tr>
            <td><b>${esc(g.name)}</b><div class="muted small">${esc(g.email)}</div></td>
            <td>${esc(g.topic)}</td>
            <td>${g.order_number ? `#${esc(g.order_number)}` : '—'}</td>
            <td style="max-width:360px;white-space:pre-wrap">${esc(g.message)}</td>
            <td>${esc(fmtChatTime(g.created_at))}</td>
          </tr>`).join('')
          : '<tr><td colspan="5" class="center muted" style="padding:28px">No guest messages.</td></tr>';
      }
    }

    if (convListEl) {
      convListEl.addEventListener('click', async e => {
        const btn = e.target.closest('[data-conv]');
        if (!btn) return;
        const convId = Number(btn.dataset.conv);
        await loadThread(convId, true);
        await loadList();
      });
    }

    const replyForm = qs('#replyForm');
    if (replyForm) {
      replyForm.addEventListener('submit', async e => {
        e.preventDefault();
        if (!activeConvId) return;
        const bodyEl = qs('#replyBody');
        const fieldEl = qs('#fReplyBody');
        const errEl = qs('#replyBodyErr');
        const text = bodyEl ? bodyEl.value.trim() : '';
        if (!text || text.length > 2000) {
          if (fieldEl) fieldEl.classList.add('invalid');
          if (errEl) errEl.textContent = text.length > 2000 ? 'Message is too long (maximum 2000 characters).' : 'Please enter a reply.';
          return;
        }
        if (fieldEl) fieldEl.classList.remove('invalid');

        const btn = qs('#replySubmit');
        if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
        const res = await CMS.apiFetch('api/chat/reply.php', {
          method: 'POST',
          body: JSON.stringify({ conversation_id: activeConvId, body: text })
        });
        if (btn) { btn.disabled = false; btn.textContent = 'Send reply'; }
        if (!res.ok) {
          qs('#msgNotice').innerHTML = `<div class="alert error" style="margin-bottom:16px">${esc(res.error || 'Could not send reply.')}</div>`;
          toast(res.error || 'Could not send reply.', 'error');
          return;
        }
        qs('#msgNotice').innerHTML = '';
        if (bodyEl) bodyEl.value = '';
        renderThreadMessages(res.messages || []);
        if (adminThreadEl) adminThreadEl.scrollTop = adminThreadEl.scrollHeight;
        await loadList();
        toast('Reply sent.', 'success');
      });
    }

    await loadList();
    setInterval(async () => {
      if (activeConvId) await loadThread(activeConvId, false);
      await loadList();
    }, 5000);
  }
})();
