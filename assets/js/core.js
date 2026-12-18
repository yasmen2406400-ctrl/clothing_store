/* =====================================================================
   THREAD – core front-end library
   Storage, auth, cart, wishlist, orders, UI helpers (backed by PHP + MySQL).
   ===================================================================== */
(function () {
  'use strict';
  const SEED = { currency: 'EGP', freeShip: 1500, shipFee: 60, sessionMin: 30 };
  const KEY = { req: 'cms_showreq' };
  const AUTH_CACHE_KEY = 'thread_auth_user';
  const LEGACY_KEYS = ['cms_products', 'cms_users', 'cms_orders', 'cms_cart', 'cms_session', 'cms_charts', 'cms_promo', 'cms_seeded_v1', 'cms_loginfail', 'cms_resets', 'categoryWallpapers'];
  const MAX_QTY = 10;
  const STATUSES = ['Pending', 'Processing', 'Shipped', 'Out for delivery', 'Delivered'];

  /* ---------- tiny helpers ---------- */
  const qs = (s, r = document) => r.querySelector(s);
  const qsa = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => { n = Math.round((+n || 0) * 100) / 100; return SEED.currency + ' ' + n.toLocaleString('en-US', { maximumFractionDigits: 2 }); };
  const fmtDate = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const clone = o => JSON.parse(JSON.stringify(o));
  const base = document.body.dataset.base || '';

  /* ---------- UI preference storage (sessionStorage + memory, no localStorage) ---------- */
  const mem = {};
  const store = {
    get(k, d) { try { const v = sessionStorage.getItem(k); if (v !== null) return JSON.parse(v); } catch (e) { /* fall through */ } return k in mem ? mem[k] : d; },
    set(k, v) { mem[k] = v; try { sessionStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { delete mem[k]; try { sessionStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  /* ---------- toast + modal ---------- */
  function toast(msg, type = 'info', ms = 3600) {
    const box = qs('#toasts'); if (!box) return;
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.innerHTML = `<span class="t-ico">${type === 'success' ? '✓' : type === 'error' ? '!' : 'i'}</span><span>${esc(msg)}</span>`;
    box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms);
  }

  function openModal(html, opts = {}) {
    const prev = document.activeElement;
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = `<div class="modal ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(opts.title || 'Dialog')}">
      <button class="modal-x" aria-label="Close" type="button">×</button>${html}</div>`;
    document.body.appendChild(wrap);
    document.body.classList.add('no-scroll');
    const close = () => { wrap.remove(); if (!qs('.modal-wrap')) document.body.classList.remove('no-scroll'); document.removeEventListener('keydown', onKey); if (prev && prev.focus) prev.focus(); opts.onClose && opts.onClose(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('mousedown', e => { if (e.target === wrap) close(); });
    qs('.modal-x', wrap).addEventListener('click', close);
    const first = qs('input,select,textarea,button:not(.modal-x)', wrap); first && first.focus();
    return { el: wrap, close };
  }

  function confirmDialog(message, okLabel = 'Confirm', danger = false) {
    return new Promise(res => {
      const m = openModal(`<h3>Are you sure?</h3><p>${esc(message)}</p>
        <div class="row end gap"><button class="btn ghost" data-no type="button">Cancel</button>
        <button class="btn ${danger ? 'danger' : 'primary'}" data-yes type="button">${esc(okLabel)}</button></div>`, { title: 'Confirm', onClose: () => res(false) });
      qs('[data-no]', m.el).onclick = () => { m.close(); };
      qs('[data-yes]', m.el).onclick = () => { res(true); m.el.remove(); document.body.classList.remove('no-scroll'); };
    });
  }

  /* ---------- validation (mirrors api/Core/Auth.php rules) ---------- */
  const validate = {
    email: v => {
      const s = String(v || '').trim();
      return s.length <= 190 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
    },
    phone: v => {
      let clean = String(v || '').trim().replace(/[\s-]+/g, '');
      clean = clean.replace(/^(?:\+?20|0020)(1[0125]\d{8})$/, '0$1');
      return /^01[0125]\d{8}$/.test(clean);
    },
    name: v => {
      const s = String(v || '').trim();
      return s.length >= 2 && s.length <= 120;
    },
    password(pw) {
      const str = String(pw || '');
      const issues = [];
      if (str.length < 8) issues.push('at least 8 characters');
      if (str.length > 128) issues.push('at most 128 characters');
      if (!/[A-Za-z]/.test(str)) issues.push('a letter');
      if (!/\d/.test(str)) issues.push('a number');
      return issues;
    },
    strength(pw) {
      let s = 0; if (pw.length >= 8) s++; if (pw.length >= 12) s++; if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++; if (/\d/.test(pw)) s++; if (/[^A-Za-z0-9]/.test(pw)) s++;
      return Math.min(4, Math.max(pw ? 1 : 0, s - (pw.length < 8 ? 1 : 0)));
    }
  };
  function setFieldErr(el, msg) {
    const f = el && el.closest ? el.closest('.field') : null;
    if (!f) return !msg;
    f.classList.toggle('invalid', !!msg);
    const e = qs('.err', f);
    if (e) e.textContent = msg || '';
    return !msg;
  }

  /* ---------- colour + artwork (product "photos" drawn in SVG) ---------- */
  function shade(hex, amt) {
    const n = parseInt(hex.replace('#', ''), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const t = amt < 0 ? 0 : 255, a = Math.abs(amt);
    r = Math.round((t - r) * a + r); g = Math.round((t - g) * a + g); b = Math.round((t - b) * a + b);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  const SHAPES = {
    tee: (c, d) => `<path d="M62 38 84 28Q100 46 116 28L138 38 172 78 146 98 138 86V208H62V86L54 98 28 78Z" fill="${c}"/><path d="M84 28Q100 46 116 28" fill="none" stroke="${d}" stroke-width="5"/><path d="M62 86V208M138 86V208" stroke="${d}" stroke-opacity=".18" stroke-width="3"/>`,
    shirt: (c, d) => `<path d="M60 36 84 26 100 50 116 26 140 36 176 96 150 110 140 92V210H60V92L50 110 24 96Z" fill="${c}"/><path d="M84 26 100 50 90 62 72 38ZM116 26 100 50 110 62 128 38Z" fill="${shade(c, .35)}" stroke="${d}" stroke-width="1.5"/><path d="M100 50V210" stroke="${d}" stroke-width="2"/><g fill="${d}"><circle cx="100" cy="86" r="2.6"/><circle cx="100" cy="116" r="2.6"/><circle cx="100" cy="146" r="2.6"/><circle cx="100" cy="176" r="2.6"/></g>`,
    hoodie: (c, d) => `<path d="M58 54 84 42Q100 58 116 42L142 54 182 156 154 166 142 124V210H58V124L46 166 18 156Z" fill="${c}"/><path d="M74 46Q100-6 126 46Q100 70 74 46Z" fill="${shade(c, -.14)}"/><path d="M90 62V92M110 62V92" stroke="${shade(c, .5)}" stroke-width="3" stroke-linecap="round"/><path d="M70 162H130L136 192H64Z" fill="${shade(c, -.1)}" stroke="${d}" stroke-opacity=".35" stroke-width="2"/>`,
    jacket: (c, d) => `<path d="M58 40 82 28 100 46 118 28 142 40 184 170 156 180 142 120V212H58V120L44 180 16 170Z" fill="${c}"/><path d="M82 28 100 46 100 212M118 28 100 46" stroke="${d}" stroke-width="2.4" fill="none"/><path d="M82 28 100 70 92 74 70 40ZM118 28 100 70 108 74 130 40Z" fill="${shade(c, -.16)}"/><path d="M66 150H90M110 150H134" stroke="${d}" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/><path d="M58 196H142" stroke="${d}" stroke-opacity=".25" stroke-width="8"/>`,
    jeans: (c, d) => `<path d="M60 24H140L152 216H108L100 98 92 216H48Z" fill="${c}"/><path d="M60 24H140V42H60Z" fill="${shade(c, -.18)}"/><path d="M100 42V98" stroke="${d}" stroke-opacity=".5" stroke-width="2"/><path d="M66 44Q76 64 90 62M134 44Q124 64 110 62" stroke="${shade(c, .45)}" stroke-width="2" fill="none"/><path d="M54 200H96M104 200H146" stroke="${shade(c, .3)}" stroke-width="2" stroke-dasharray="3 3"/>`,
    trousers: (c, d) => `<path d="M62 24H138L146 216H106L100 104 94 216H54Z" fill="${c}"/><path d="M62 24H138V40H62Z" fill="${shade(c, -.18)}"/><path d="M82 42V200M118 42V200" stroke="${d}" stroke-opacity=".16" stroke-width="2"/><path d="M100 40V104" stroke="${d}" stroke-opacity=".4" stroke-width="2"/>`,
    skirt: (c, d) => `<path d="M66 50H134L170 208H30Z" fill="${c}"/><path d="M66 50H134V66H66Z" fill="${shade(c, -.18)}"/><path d="M82 66 62 208M96 66 90 208M110 66 114 208M124 66 140 208" stroke="${d}" stroke-opacity=".2" stroke-width="2"/>`,
    dress: (c, d) => `<path d="M78 26H90Q100 44 110 26H122L130 84 156 214H44L70 84Z" fill="${c}"/><path d="M70 84H130L128 98H72Z" fill="${shade(c, -.16)}"/><path d="M90 26 100 44 110 26" fill="none" stroke="${d}" stroke-opacity=".5" stroke-width="3"/><path d="M84 104 66 212M100 104V212M116 104 134 212" stroke="${d}" stroke-opacity=".15" stroke-width="2"/>`,
    sneakers: (c, d) => `<path d="M16 152Q16 118 48 112L72 128Q100 140 130 118L178 136Q194 142 194 166V176H16Z" fill="${c}"/><path d="M14 168H196V186Q196 192 190 192H20Q14 192 14 186Z" fill="${shade(c, c === '#f4f1ea' ? -.1 : .82)}"/><path d="M16 152Q20 140 40 138L58 150Q42 158 16 152Z" fill="${shade(c, -.12)}"/><path d="M88 128l10-8M100 134l10-8M112 130l10-8" stroke="${shade(c, .55)}" stroke-width="3" stroke-linecap="round"/>`,
    bag: (c, d) => `<path d="M68 96V72Q68 40 100 40T132 72V96" fill="none" stroke="${d}" stroke-width="7" stroke-linecap="round"/><path d="M42 92H158L170 206H30Z" fill="${c}"/><path d="M42 92H158L152 128H48Z" fill="${shade(c, -.14)}"/><circle cx="100" cy="128" r="7" fill="${shade(c, .55)}"/>`
  };
  const PLACEHOLDER_IMG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 240' fill='none'%3E%3Crect width='200' height='240' fill='%23F2EFEA'/%3E%3Cpath d='M70 105a30 30 0 1 0 60 0 30 30 0 0 0-60 0Zm-20 80c0-26 22-42 50-42s50 16 50 42H50Z' fill='%23DCD7CE'/%3E%3Ctext x='100' y='212' text-anchor='middle' fill='%236E6A64' font-family='system-ui,sans-serif' font-size='11' font-weight='600'%3ENo image available%3C/text%3E%3C/svg%3E";

  let categoriesCache = [];
  let wallpapersCache = {};
  let defaultWallpapersCache = {};
  const categories = () => categoriesCache;
  const getCommittedWallpapers = () => defaultWallpapersCache;
  const getCategoryWallpapers = () => wallpapersCache;
  const getCategoryWallpaper = catName => {
    const key = String(catName || '').toLowerCase().trim();
    const hit = categoriesCache.find(c => c.slug === key || c.name.toLowerCase() === key);
    if (hit && hit.wallpaper) return hit.wallpaper;
    return wallpapersCache[key] || defaultWallpapersCache[key] || PLACEHOLDER_IMG;
  };
  function syncWallpapersFromCategories(list) {
    if (!Array.isArray(list)) return;
    categoriesCache = list;
    const wp = {}, def = {};
    list.forEach(c => { wp[c.slug] = c.wallpaper; def[c.slug] = c.defaultWallpaper; });
    wallpapersCache = wp;
    defaultWallpapersCache = def;
  }
  async function loadCategoryWallpapers() {
    const res = await apiFetch('api/categories/wallpapers.php');
    if (res.ok) {
      if (Array.isArray(res.categories)) syncWallpapersFromCategories(res.categories);
      if (Array.isArray(res.occasions)) occasionsCache = res.occasions;
      if (Array.isArray(res.styles)) stylesCache = res.styles;
      if (res.wallpapers) wallpapersCache = res.wallpapers;
      if (res.defaults) defaultWallpapersCache = res.defaults;
    }
    return res;
  }
  async function saveCategoryWallpapers(map) {
    const res = await apiFetch('api/categories/wallpapers.php', {
      method: 'POST',
      body: JSON.stringify({ wallpapers: map })
    });
    if (res.ok) {
      if (Array.isArray(res.categories)) syncWallpapersFromCategories(res.categories);
      if (Array.isArray(res.occasions)) occasionsCache = res.occasions;
      if (Array.isArray(res.styles)) stylesCache = res.styles;
      if (res.wallpapers) wallpapersCache = res.wallpapers;
      if (res.defaults) defaultWallpapersCache = res.defaults;
    }
    return res;
  }
  async function saveCategory(payload) {
    const res = await apiFetch('api/categories/save.php', {
      method: 'POST',
      body: JSON.stringify(payload || {})
    });
    if (res.ok && Array.isArray(res.categories)) {
      syncWallpapersFromCategories(res.categories);
      await loadProducts(document.body.classList.contains('admin'));
    }
    return res;
  }
  async function deleteCategory(id) {
    const res = await apiFetch('api/categories/delete.php', {
      method: 'POST',
      body: JSON.stringify({ id: +id })
    });
    if (res.ok && Array.isArray(res.categories)) {
      syncWallpapersFromCategories(res.categories);
    }
    return res;
  }

  /**
   * Shared product search filter.
   * Matches ONLY the product NAME (product.name).
   * Nothing else: no colors, no category, no description, no tags, no IDs, no image URLs.
   * Case-insensitive, trims extra spaces.
   * Matching rule: splits product.name into words; every query word must match
   * the START of at least one word in product.name (AND logic).
   */
  function matchProductSearch(p, query) {
    if (!p || !p.name) return false;
    const q = String(query || '').trim().toLowerCase();
    if (!q) return true;

    const terms = q.split(/\s+/).filter(Boolean);
    if (!terms.length) return true;

    const words = String(p.name).toLowerCase().split(/[^a-z0-9]+/i).filter(Boolean);
    return terms.every(term => words.some(w => w.startsWith(term)));
  }
  const searchProducts = (list, query) => (Array.isArray(list) ? list : []).filter(p => matchProductSearch(p, query));

  function art(type, hex, label) {
    const c = hex || '#cfc7b8', d = shade(c, -.45), fn = SHAPES[type] || SHAPES.tee;
    return `<svg class="art" viewBox="0 0 200 240" role="img" aria-label="${esc(label || type)}"><ellipse cx="100" cy="222" rx="62" ry="8" fill="#000" opacity=".08"/>${fn(c, d)}</svg>`;
  }

  function getProductColorImage(p, colorName, hex) {
    if (!p || !p.colors) return null;
    let col = null;
    if (colorName) col = p.colors.find(c => c.name && c.name.toLowerCase() === String(colorName).toLowerCase());
    if (!col && hex) col = p.colors.find(c => c.hex && c.hex.toLowerCase() === String(hex).toLowerCase());
    if (col && col.image && String(col.image).trim()) {
      return String(col.image).trim();
    }
    return null;
  }

  /** Product picture: color-specific image if present, then product image(s), or drawn SVG artwork/placeholder. */
  function media(p, hex, view = 0, colorName = null) {
    if (!p) return `<div class="media"><img src="${PLACEHOLDER_IMG}" alt="Product" class="broken-img"></div>`;
    const tints = ['#f1ebe0', '#e7ddcc', '#ece5da'];
    const tile = shade(hex || '#cfc7b8', .86);

    // 1) Color-specific image URL
    const colImg = getProductColorImage(p, colorName, hex);
    if (colImg) {
      return `<div class="media" style="--tile:${tints[0]}"><img src="${esc(colImg)}" alt="${esc(p.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}';this.classList.add('broken-img');"></div>`;
    }

    // 2) Product main / gallery image URL
    if (p.images && p.images.length) {
      const validImages = p.images.filter(Boolean);
      if (validImages.length) {
        const src = validImages[Math.min(view, validImages.length - 1)];
        return `<div class="media" style="--tile:${tints[0]}"><img src="${esc(src)}" alt="${esc(p.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}';this.classList.add('broken-img');"></div>`;
      }
    }

    // 3) Fallback: drawn SVG garment artwork or placeholder
    if (!p.type) {
      return `<div class="media" style="--tile:${tints[0]}"><img src="${PLACEHOLDER_IMG}" alt="${esc(p.name || 'Product')}" class="broken-img"></div>`;
    }
    return `<div class="media v${view}" style="--tile:${view ? tints[view] : tile}">${art(p.type, hex, p.name)}</div>`;
  }

  /* ---------- clear legacy localStorage demo data ---------- */
  function clearLegacyStorage() {
    try {
      LEGACY_KEYS.forEach(k => localStorage.removeItem(k));
    } catch (e) { /* ignore */ }
  }
  function resetDemo() {
    clearLegacyStorage();
    Object.keys(mem).forEach(k => delete mem[k]);
    location.reload();
  }
  clearLegacyStorage();

  /* ---------- products (backed by PHP API + MySQL) ---------- */
  let productsCache = [];
  let chartsCache = {};
  let occasionsCache = [];
  let stylesCache = [];
  const products = () => productsCache;
  const saveProducts = a => { productsCache = Array.isArray(a) ? a : []; };
  const product = id => productsCache.find(p => p.id === +id);
  const validSalePrice = p => {
    if (!p || p.salePrice === null || p.salePrice === undefined || p.salePrice === '') return null;
    const sp = Number(p.salePrice), pr = Number(p.price);
    return Number.isFinite(sp) && Number.isFinite(pr) && sp > 0 && sp < pr ? sp : null;
  };
  const isOnSale = p => validSalePrice(p) !== null;
  const salePercent = p => {
    const sp = validSalePrice(p);
    if (sp === null) return 0;
    return Math.max(1, Math.min(99, Math.round((1 - sp / Number(p.price)) * 100)));
  };
  const price = p => { const sp = validSalePrice(p); return sp !== null ? sp : Number(p.price); };
  const totalStock = p => Object.values(p.stock || {}).reduce((a, b) => a + (+b || 0), 0);
  function stockInfo(p) {
    const t = totalStock(p);
    if (t <= 0) return { total: t, label: 'Sold out', cls: 'out' };
    if (t <= 8) return { total: t, label: 'Low stock – only ' + t + ' left', cls: 'low' };
    return { total: t, label: 'In stock', cls: 'ok' };
  }
  const charts = () => chartsCache;
  async function saveCharts(nextCharts) {
    const res = await apiFetch('api/products/save-charts.php', {
      method: 'POST',
      body: JSON.stringify({ charts: nextCharts })
    });
    if (res.ok && res.sizeCharts) chartsCache = res.sizeCharts;
    return res;
  }

  async function loadProducts(includeAll = false) {
    const res = await apiFetch('api/products/list.php' + (includeAll ? '?all=1' : ''));
    if (res.ok && Array.isArray(res.products)) {
      productsCache = res.products;
      if (Array.isArray(res.categories)) syncWallpapersFromCategories(res.categories);
      if (Array.isArray(res.occasions)) occasionsCache = res.occasions;
      if (Array.isArray(res.styles)) stylesCache = res.styles;
      if (res.sizeCharts && typeof res.sizeCharts === 'object') chartsCache = res.sizeCharts;
      if (res.wallpapers && typeof res.wallpapers === 'object') wallpapersCache = res.wallpapers;
      if (res.defaultWallpapers && typeof res.defaultWallpapers === 'object') defaultWallpapersCache = res.defaultWallpapers;
      if (res.currency) SEED.currency = res.currency;
      if (typeof res.freeShip === 'number') SEED.freeShip = res.freeShip;
      if (typeof res.shipFee === 'number') SEED.shipFee = res.shipFee;
      return { ok: true, products: productsCache };
    }
    if (res.apiError || res.state === 'error') {
      notifyApiError(res.error || 'Could not load products from the database.');
    }
    return { ok: false, error: res.error || 'Failed to load products.', products: productsCache };
  }

  async function saveProduct(rec) {
    const res = await apiFetch('api/products/save.php', {
      method: 'POST',
      body: JSON.stringify(rec)
    });
    if (res.ok && res.product) {
      const idx = productsCache.findIndex(p => p.id === res.product.id);
      if (idx >= 0) productsCache[idx] = res.product;
      else productsCache.push(res.product);
    }
    return res;
  }

  async function toggleProduct(id) {
    const res = await apiFetch('api/products/toggle.php', {
      method: 'POST',
      body: JSON.stringify({ id: +id })
    });
    if (res.ok && res.product) {
      const idx = productsCache.findIndex(p => p.id === res.product.id);
      if (idx >= 0) productsCache[idx] = res.product;
    }
    return res;
  }

  async function deleteProduct(id) {
    const res = await apiFetch('api/products/delete.php', {
      method: 'POST',
      body: JSON.stringify({ id: +id })
    });
    if (res.ok) {
      productsCache = productsCache.filter(p => p.id !== +id);
    }
    return res;
  }

  /* ---------- users / auth (backed by PHP API + MySQL) ---------- */
  let adminUsersCache = [];
  const users = () => adminUsersCache;
  const saveUsers = a => { adminUsersCache = Array.isArray(a) ? a : []; };
  async function loadAdminUsers() {
    const res = await apiFetch('api/admin/users.php');
    if (res.ok && Array.isArray(res.users)) {
      adminUsersCache = res.users;
      return { ok: true, users: adminUsersCache };
    }
    return { ok: false, error: res.error || 'Failed to load customers.', users: adminUsersCache };
  }
  async function updateAdminUser(payload) {
    const res = await apiFetch('api/admin/update-user.php', {
      method: 'POST',
      body: JSON.stringify(payload || {})
    });
    if (res.ok && res.user) {
      const idx = adminUsersCache.findIndex(u => u.id === res.user.id);
      if (idx >= 0) adminUsersCache[idx] = res.user;
    }
    return res;
  }

  function readAuthCache() {
    try {
      const raw = sessionStorage.getItem(AUTH_CACHE_KEY);
      if (raw) {
        const u = JSON.parse(raw);
        if (u && typeof u === 'object' && u.id) return u;
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  let authUser = readAuthCache();
  let authSettled = !!authUser;

  function setAuthCache(u) {
    authUser = u && typeof u === 'object' ? u : null;
    try {
      if (authUser) sessionStorage.setItem(AUTH_CACHE_KEY, JSON.stringify(authUser));
      else sessionStorage.removeItem(AUTH_CACHE_KEY);
    } catch (e) { /* ignore */ }
  }

  function notifyApiError(msg) {
    const text = msg || 'Unable to reach the server API. Showing available page content.';
    if (qs('#toasts')) toast(text, 'error', 6500);
    else document.addEventListener('DOMContentLoaded', () => toast(text, 'error', 6500), { once: true });
  }

  async function apiFetch(path, options = {}) {
    const opts = Object.assign({ credentials: 'same-origin' }, options);
    if (opts.body !== undefined) {
      opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
    }
    try {
      const res = await fetch(base + path, opts);
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : {}; } catch (e) { data = null; }
      if (!data || typeof data !== 'object') {
        return { ok: false, apiError: true, state: 'error', status: res.status, error: 'Server returned an unexpected response (HTTP ' + res.status + ').' };
      }
      if (res.status >= 500 || res.status === 404) {
        return Object.assign({ ok: false, apiError: true, state: 'error', status: res.status, error: 'Backend API error (HTTP ' + res.status + ').' }, data);
      }
      return data;
    } catch (e) {
      return { ok: false, apiError: true, state: 'error', error: 'Could not reach the server. Please check that Apache and MySQL are running.' };
    }
  }

  function currentUser() {
    if (!authUser || authUser.status === 'restricted') return null;
    return authUser;
  }

  async function refreshAuth() {
    try {
      const res = await apiFetch('api/auth/me.php');
      if (res.ok && res.authenticated && res.user) {
        authSettled = true;
        setAuthCache(res.user);
        renderAuthLinks();
        const an = qs('[data-admin-name]');
        if (an) an.textContent = res.user.name;
        document.dispatchEvent(new CustomEvent('cms:authchange', { detail: { user: res.user, state: 'valid' } }));
        return { state: 'valid', user: res.user };
      }
      if (res.apiError || res.state === 'error') {
        authSettled = true;
        renderAuthLinks();
        notifyApiError(res.error);
        document.dispatchEvent(new CustomEvent('cms:authchange', { detail: { user: authUser, state: 'error', error: res.error } }));
        return { state: 'error', user: authUser, error: res.error };
      }
      authSettled = true;
      setAuthCache(null);
      renderAuthLinks();
      const need = document.body.dataset.require;
      if (need) {
        location.replace(loginUrl(res.state === 'expired' ? 'expired' : 'login'));
      }
      document.dispatchEvent(new CustomEvent('cms:authchange', { detail: { user: null, state: res.state || 'none' } }));
      return { state: res.state || 'none', user: null };
    } catch (e) {
      authSettled = true;
      renderAuthLinks();
      notifyApiError('Could not verify session with the server.');
      return { state: 'error', user: authUser };
    }
  }

  function touchSession() {
    if (!currentUser()) return;
    apiFetch('api/auth/me.php').then(res => {
      if (res && !res.authenticated && res.state !== 'error') {
        setAuthCache(null);
        renderAuthLinks();
        if (document.body.dataset.require) {
          location.replace(loginUrl(res.state === 'expired' ? 'expired' : 'login'));
        }
      }
    }).catch(() => {});
  }

  async function login(email, pw) {
    const res = await apiFetch('api/auth/login.php', {
      method: 'POST',
      body: JSON.stringify({ email, password: pw })
    });
    if (res.ok && res.user) {
      authSettled = true;
      setAuthCache(res.user);
      renderAuthLinks();
      await Promise.all([cartLoad(), wish.load()]);
    }
    return res;
  }

  async function logout() {
    authSettled = true;
    setAuthCache(null);
    wishIdsCache = [];
    cartClear();
    await apiFetch('api/auth/logout.php', { method: 'POST' }).catch(() => ({ ok: true }));
    renderAuthLinks();
  }

  async function register(d) {
    const res = await apiFetch('api/auth/register.php', {
      method: 'POST',
      body: JSON.stringify({
        name: d.name,
        email: d.email,
        phone: d.phone,
        password: d.password
      })
    });
    if (res.ok && res.user) {
      authSettled = true;
      setAuthCache(res.user);
      renderAuthLinks();
      await Promise.all([cartLoad(), wish.load()]);
    }
    return res;
  }

  async function updateProfile(name, phone) {
    const res = await apiFetch('api/account/profile.php', {
      method: 'POST',
      body: JSON.stringify({ name, phone })
    });
    if (res.ok && res.user) {
      setAuthCache(res.user);
      renderAuthLinks();
    }
    return res;
  }

  async function changePassword(currentPassword, newPassword) {
    return apiFetch('api/account/password.php', {
      method: 'POST',
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword })
    });
  }

  async function saveAddress(payload) {
    const res = await apiFetch('api/account/addresses.php', {
      method: 'POST',
      body: JSON.stringify(Object.assign({ action: 'save' }, payload || {}))
    });
    if (res.ok && res.user) setAuthCache(res.user);
    return res;
  }

  async function setDefaultAddress(id) {
    const res = await apiFetch('api/account/addresses.php', {
      method: 'POST',
      body: JSON.stringify({ action: 'default', id: +id })
    });
    if (res.ok && res.user) setAuthCache(res.user);
    return res;
  }

  async function deleteAddress(id) {
    const res = await apiFetch('api/account/addresses.php', {
      method: 'POST',
      body: JSON.stringify({ action: 'delete', id: +id })
    });
    if (res.ok && res.user) setAuthCache(res.user);
    return res;
  }

  function updateUser(id, patch) {
    if (authUser && authUser.id === id) {
      authUser = Object.assign({}, authUser, patch);
      setAuthCache(authUser);
    }
    const i = adminUsersCache.findIndex(u => u.id === id);
    if (i >= 0) {
      Object.assign(adminUsersCache[i], patch);
      return authUser && authUser.id === id ? authUser : adminUsersCache[i];
    }
    return authUser && authUser.id === id ? authUser : null;
  }

  /* ---------- password reset (PHP API + MySQL password_resets, 30 min expiry, single-use) ---------- */
  async function requestPasswordReset(email) {
    email = String(email || '').trim().toLowerCase();
    if (!validate.email(email)) return { ok: false, error: 'That email address doesn’t look right.' };
    const res = await apiFetch('api/auth/forgot-password.php', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
    if (res.ok && res.resetPath) {
      const baseUrl = location.href.replace(/[^/]*$/, '');
      res.resetUrl = baseUrl + res.resetPath;
      console.group('%c[Password Recovery] Simulated Reset Email', 'color:#A9825A;font-weight:bold;font-size:12px');
      console.log('To:', email);
      console.log('Reset Link:', res.resetUrl);
      console.log('Expires in: 30 minutes (single-use)');
      console.groupEnd();
    }
    return res;
  }

  async function verifyResetToken(token) {
    if (!token) return { ok: false, error: 'Missing or empty reset token.' };
    return apiFetch('api/auth/verify-reset-token.php?token=' + encodeURIComponent(token));
  }

  async function completePasswordReset(token, newPw) {
    const issues = validate.password(newPw);
    if (issues.length) return { ok: false, error: 'Password needs ' + issues.join(', ') + '.' };
    return apiFetch('api/auth/reset-password.php', {
      method: 'POST',
      body: JSON.stringify({ token, password: newPw })
    });
  }

  function loginUrl(reason) {
    const here = location.pathname.split('/').pop() + location.search;
    return base + 'login.html?next=' + encodeURIComponent((base ? 'admin/' : '') + here).replace('admin%2F', 'admin/') + (reason ? '&reason=' + reason : '');
  }

  function guard() {
    const need = document.body.dataset.require;
    if (!need) return true;
    const u = currentUser();
    if (!u) { location.replace(loginUrl('login')); return false; }
    if (need === 'admin' && u.role !== 'admin') { location.replace(base + 'login.html?reason=admin'); return false; }
    document.body.classList.add('authed');
    return true;
  }

  /* ---------- cart (backed by PHP API + MySQL cart_items) ---------- */
  const emptyCart = () => ({ items: [], subtotal: 0, discount: 0, promo: '', shipping: 0, total: 0, valid: false });
  let cartState = emptyCart();

  function applyCartState(nextCart) {
    cartState = nextCart && typeof nextCart === 'object' ? nextCart : emptyCart();
    updateBadge();
  }

  const cartItems = () => cartState.items || [];
  const cartCount = () => cartItems().reduce((s, i) => s + (+i.qty || 0), 0);
  function updateBadge() { const b = qs('#cartCount'); if (!b) return; const n = cartCount(); b.textContent = n; b.hidden = n === 0; }

  async function cartLoad() {
    const res = await apiFetch('api/cart/index.php');
    if (res.ok && res.cart) {
      applyCartState(res.cart);
      return { ok: true, cart: cartState };
    }
    if (res.apiError || res.state === 'error') {
      notifyApiError(res.error || 'Could not load your cart from the server.');
    }
    return { ok: false, error: res.error || 'Failed to load cart.', cart: cartState };
  }

  function validateLine(l) {
    const p = product(l.pid);
    if (!p || p.active === false) return { ok: false, error: 'This product is no longer available.' };
    if (!(l.size in p.stock)) return { ok: false, error: 'Please choose a valid size.' };
    if (!p.colors.some(c => c.name === l.color)) return { ok: false, error: 'Please choose a valid colour.' };
    if ((p.colorsOut || []).includes(l.color)) return { ok: false, error: l.color + ' is currently unavailable.' };
    const stock = +p.stock[l.size] || 0, max = Math.min(MAX_QTY, stock);
    if (stock <= 0) return { ok: false, error: 'Size ' + l.size + ' is sold out.', max: 0 };
    if (!Number.isInteger(+l.qty) || +l.qty < 1) return { ok: false, error: 'Quantity must be at least 1.', max };
    if (+l.qty > max) return { ok: false, error: max === stock ? `Only ${stock} left in size ${l.size}.` : `You can order up to ${MAX_QTY} per item.`, max };
    return { ok: true, max, product: p };
  }

  async function cartAdd(l) {
    const res = await apiFetch('api/cart/add.php', {
      method: 'POST',
      body: JSON.stringify({ pid: +l.pid, size: String(l.size || ''), color: String(l.color || ''), qty: +l.qty || 1 })
    });
    if (res.ok && res.cart) {
      applyCartState(res.cart);
      return { ok: true };
    }
    return { ok: false, error: res.error || 'Could not add item to cart.' };
  }

  async function cartSetQty(idx, q) {
    const line = cartItems()[idx];
    if (!line) return { ok: false, error: 'Cart item not found.' };
    const res = await apiFetch('api/cart/update.php', {
      method: 'POST',
      body: JSON.stringify({ id: line.id, idx, qty: Math.max(1, +q || 1) })
    });
    if (res.cart) applyCartState(res.cart);
    if (!res.ok) toast(res.error || 'Could not update quantity.', 'error');
    return res;
  }

  async function cartRemove(idx) {
    const line = cartItems()[idx];
    if (!line) return { ok: false };
    const res = await apiFetch('api/cart/remove.php', {
      method: 'POST',
      body: JSON.stringify({ id: line.id, idx })
    });
    if (res.cart) applyCartState(res.cart);
    return res;
  }

  function cartClear() { applyCartState(emptyCart()); }

  const promo = {
    get: () => cartState.promo || '',
    async clear() {
      const res = await apiFetch('api/cart/promo.php', { method: 'POST', body: JSON.stringify({ code: '' }) });
      if (res.cart) applyCartState(res.cart);
      return res;
    },
    async apply(code) {
      const res = await apiFetch('api/cart/promo.php', { method: 'POST', body: JSON.stringify({ code: String(code || '').trim().toUpperCase() }) });
      if (res.cart) applyCartState(res.cart);
      return res;
    }
  };

  function totals() {
    const lines = cartItems().map((l, idx) => {
      const p = product(l.pid);
      const v = l.v || validateLine(l);
      const unit = typeof l.unit === 'number' && l.unit > 0 ? l.unit : (p ? price(p) : 0);
      const total = typeof l.total === 'number' ? l.total : unit * l.qty;
      return { idx, l, p, v, unit, total };
    });
    return {
      lines,
      subtotal: +cartState.subtotal || 0,
      discount: +cartState.discount || 0,
      code: cartState.promo || '',
      shipping: +cartState.shipping || 0,
      total: +cartState.total || 0,
      valid: !!cartState.valid && lines.length > 0 && lines.every(x => x.v.ok)
    };
  }

  /* ---------- wishlist (backed by PHP API + MySQL wishlist_items) ---------- */
  let wishIdsCache = [];
  const wish = {
    ids: () => wishIdsCache.slice(),
    has: pid => wishIdsCache.includes(+pid),
    async load() {
      const res = await apiFetch('api/wishlist/index.php');
      if (res.ok && Array.isArray(res.ids)) {
        wishIdsCache = res.ids.map(Number);
      } else if (!currentUser()) {
        wishIdsCache = [];
      }
      return res;
    },
    async toggle(pid) {
      const res = await apiFetch('api/wishlist/toggle.php', {
        method: 'POST',
        body: JSON.stringify({ pid: +pid })
      });
      if (res.ok && Array.isArray(res.ids)) {
        wishIdsCache = res.ids.map(Number);
      }
      return res;
    }
  };

  /* ---------- orders (backed by PHP API + MySQL, zero localStorage) ---------- */
  let ordersAllCache = [];
  let ordersMineCache = [];
  const ordersAll = () => ordersAllCache;
  const ordersMine = uid => ordersMineCache.filter(o => !uid || o.uid === uid).sort((a, b) => b.id - a.id);
  const orderGet = id => ordersAllCache.find(o => o.id === +id) || ordersMineCache.find(o => o.id === +id) || null;
  function nextStatuses(s) {
    const i = STATUSES.indexOf(s); if (i < 0 || i >= STATUSES.length - 1) return [];
    return [STATUSES[i + 1]].concat(i <= 1 ? ['Cancelled'] : []);
  }
  async function loadMyOrders() {
    const res = await apiFetch('api/orders/list.php?scope=mine');
    if (res.ok && Array.isArray(res.orders)) {
      ordersMineCache = res.orders;
      return { ok: true, orders: ordersMineCache };
    }
    return { ok: false, error: res.error || 'Could not load your orders.', orders: [] };
  }
  async function loadAllOrders() {
    const res = await apiFetch('api/orders/list.php?scope=all');
    if (res.ok && Array.isArray(res.orders)) {
      ordersAllCache = res.orders;
      return { ok: true, orders: ordersAllCache };
    }
    return { ok: false, error: res.error || 'Could not load orders.', orders: [] };
  }
  async function fetchOrder(id) {
    return apiFetch('api/orders/get.php?id=' + encodeURIComponent(id));
  }
  async function trackOrder(id, verify) {
    return apiFetch('api/orders/track.php?id=' + encodeURIComponent(id) + '&verify=' + encodeURIComponent(verify));
  }
  async function orderCreate(payload) {
    const res = await apiFetch('api/orders/create.php', {
      method: 'POST',
      body: JSON.stringify(payload || {})
    });
    if (res.ok && res.order) {
      if (res.user) setAuthCache(res.user);
      cartClear();
      ordersMineCache = [res.order].concat(ordersMineCache.filter(o => o.id !== res.order.id));
      return { ok: true, order: res.order };
    }
    return { ok: false, error: res.error || 'Could not place your order. Please try again.' };
  }
  async function orderSetStatus(id, status, extra = {}) {
    const res = await apiFetch('api/orders/update-status.php', {
      method: 'POST',
      body: JSON.stringify(Object.assign({ id: +id, status }, extra || {}))
    });
    if (res.ok && res.order) {
      const idx = ordersAllCache.findIndex(o => o.id === res.order.id);
      if (idx >= 0) ordersAllCache[idx] = res.order;
      else ordersAllCache.unshift(res.order);
      if (status === 'Cancelled') await loadProducts(document.body.classList.contains('admin'));
      return { ok: true, order: res.order };
    }
    return { ok: false, error: res.error || 'Failed to update order status.' };
  }
  const pill = s => `<span class="pill s-${slug(s)}">${esc(s)}</span>`;

  /* ---------- product card (shop, home, wishlist) ---------- */
  const heart = '<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.8 4.5 7 4.5c2 0 3.4 1 5 3 1.6-2 3-3 5-3 3.2 0 5.4 3.1 4.2 6.6-1.7 4.8-9.2 9.4-9.2 9.4Z"/></svg>';
  function productCard(p) {
    const s = stockInfo(p), on = wish.has(p.id), sale = isOnSale(p), sp = validSalePrice(p);
    const defaultColor = (p.colors.find(c => !(p.colorsOut || []).includes(c.name)) || p.colors[0]);
    const firstHex = defaultColor.hex;
    const firstName = defaultColor.name;
    return `<article class="pcard ${s.cls === 'out' ? 'is-out' : ''}" data-id="${p.id}">
      <a class="pmedia" href="${base}product.html?id=${p.id}&color=${encodeURIComponent(firstName.toLowerCase())}" aria-label="${esc(p.name)}">${media(p, firstHex, 0, firstName)}
        ${sale ? `<span class="tag sale">−${salePercent(p)}%</span>` : (Date.now() - new Date(p.added) < 30 * 864e5 ? '<span class="tag new">New</span>' : '')}
        ${s.cls === 'out' ? '<span class="tag out">Sold out</span>' : ''}</a>
      <button class="wish ${on ? 'on' : ''}" data-wish="${p.id}" aria-pressed="${on}" aria-label="${on ? 'Remove from' : 'Add to'} wishlist">${heart}</button>
      <div class="pbody"><span class="pcat">${esc(p.category)}</span>
        <h3><a href="${base}product.html?id=${p.id}&color=${encodeURIComponent(firstName.toLowerCase())}">${esc(p.name)}</a></h3>
        <div class="pprice">${sale ? `<s>${money(p.price)}</s> <b>${money(sp)}</b>` : `<b>${money(p.price)}</b>`}</div>
        <div class="card-swatches" aria-label="Colours">
          <div class="dots">${p.colors.map(c => `<button type="button" class="card-swatch ${c.name === firstName ? 'on' : ''}" data-card-pid="${p.id}" data-color="${esc(c.name)}" data-hex="${esc(c.hex)}" style="background:${esc(c.hex)}" title="${esc(c.name)}" aria-label="${esc(c.name)}"></button>`).join('')}</div>
          <span class="card-color-name small muted">${esc(firstName)}</span>
        </div>
      </div>
    </article>`;
  }

  function updateCardSwatch(sw) {
    if (!sw) return;
    const pid = +sw.dataset.cardPid;
    const colorName = sw.dataset.color;
    const hex = sw.dataset.hex;
    const card = sw.closest('.pcard');
    if (!card) return;
    const p = product(pid);
    if (!p) return;

    if (card.dataset.activeColor === colorName && sw.classList.contains('on')) return;
    card.dataset.activeColor = colorName;

    // Highlight selected swatch with accent ring & update label
    qsa('.card-swatch', card).forEach(b => b.classList.remove('on'));
    sw.classList.add('on');
    const label = qs('.card-color-name', card);
    if (label) label.textContent = colorName;

    // Update links on card to preserve chosen color
    const links = qsa(`a[href*="product.html?id=${pid}"]`, card);
    links.forEach(a => {
      a.href = `${base}product.html?id=${pid}&color=${encodeURIComponent(colorName.toLowerCase())}`;
    });

    // Update image with short fade transition
    const pmedia = qs('.pmedia', card);
    if (pmedia) {
      const curMedia = qs('.media', pmedia);
      const newMediaHtml = media(p, hex, 0, colorName);
      if (curMedia) {
        curMedia.classList.add('fade-switch');
        curMedia.style.opacity = '0.35';
        setTimeout(() => {
          curMedia.outerHTML = newMediaHtml;
          const fresh = qs('.media', pmedia);
          if (fresh) {
            fresh.classList.add('fade-switch');
          }
        }, 80);
      } else {
        pmedia.insertAdjacentHTML('afterbegin', newMediaHtml);
      }
    }
  }

  /* Delegated handler for clicking swatches on product cards (mobile tap & click) */
  document.addEventListener('click', e => {
    const sw = e.target.closest('.card-swatch');
    if (!sw) return;
    e.preventDefault();
    e.stopPropagation();
    updateCardSwatch(sw);
  });

  /* Delegated handler for hovering swatches on desktop */
  document.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return;
    const sw = e.target.closest('.card-swatch');
    if (!sw) return;
    updateCardSwatch(sw);
  });

  /* ---------- global UI wiring ---------- */
  function syncAuthPrompts(u) {
    const guestBtns = qsa('[data-guest-only]');
    const copyEls = qsa('[data-welcome-copy]');
    if (!u && !authSettled) return;
    guestBtns.forEach(el => { el.hidden = !!u; });
    copyEls.forEach(el => {
      el.textContent = u
        ? 'Add something you love and apply the code at checkout. Free delivery when you spend over EGP 1,500.'
        : 'Create an account, add something you love and apply the code at checkout. Free delivery when you spend over EGP 1,500.';
    });
    document.documentElement.classList.remove('cms-auth-pending', 'cms-has-cached-auth');
  }
  function renderAuthLinks() {
    const u = currentUser(); const html = u
      ? `<details class="user-menu"><summary><span class="avatar">${esc(u.name[0].toUpperCase())}</span><span class="uname">${esc(u.name.split(' ')[0])}</span></summary>
          <div class="menu"><a href="${base}account.html">My account</a><a href="${base}orders.html">My orders</a><a href="${base}wishlist.html">Wishlist</a>
          ${u.role === 'admin' ? `<a href="${base}admin/index.html">Admin dashboard</a>` : ''}<button type="button" data-logout>Log out</button></div></details>`
      : `<a class="link-plain" href="${base}login.html">Log in</a><a class="btn small primary" href="${base}register.html">Sign up</a>`;
    qsa('[data-auth-links]').forEach(el => el.innerHTML = html);
    syncAuthPrompts(u);
  }
  function ensureSideDrawer() {
    if (qs('#sideDrawer')) return;
    const curPage = document.body.dataset.page || '';
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="drawer-overlay" id="drawerOverlay" aria-hidden="true"></div>
      <aside class="side-drawer" id="sideDrawer" aria-hidden="true" role="dialog" aria-label="More navigation">
        <div class="drawer-header">
          <a class="logo" href="${base}index.html"><span class="logo-mark">T</span>THREAD</a>
          <button class="icon-btn drawer-close" id="drawerClose" type="button" aria-label="Close menu">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div class="drawer-body">
          <div class="drawer-section">
            <span class="eyebrow" style="margin-bottom:12px">Explore Features</span>
            <nav class="drawer-nav" style="margin-bottom:20px">
              <a href="${base}occasions.html" class="drawer-link ${curPage === 'occasions' ? 'active' : ''}">
                <div class="drawer-link-ico">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
                </div>
                <div>
                  <b>Shop by Occasion</b>
                  <span>Outfits by event &amp; personal style</span>
                </div>
              </a>
              <a href="${base}index.html#weather" class="drawer-link weather-nav-btn">
                <div class="drawer-link-ico">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.5v2"/><path d="m4.5 5.2 1.4 1.4"/><path d="M2.5 10.5h2"/><path d="m15.5 5.2-1.4 1.4"/><path d="M7.2 10.8a3.8 3.8 0 0 1 6.7-2.6"/><path d="M17.5 20H9a4.5 4.5 0 0 1-.7-8.95A5.5 5.5 0 0 1 18.8 13a3.5 3.5 0 0 1-1.3 7Z"/></svg>
                </div>
                <div>
                  <b>Weather-to-Wardrobe</b>
                  <span>Outfits matched to today’s forecast</span>
                </div>
              </a>
              <a href="${base}touchless.html" class="drawer-link ${curPage === 'touchless' ? 'active' : ''}">
                <div class="drawer-link-ico">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0"/><path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>
                </div>
                <div>
                  <b>Touchless Shopping Experience</b>
                  <span>Hands-free gesture &amp; voice shopping</span>
                </div>
              </a>
            </nav>
            <span class="eyebrow" style="margin-bottom:12px">Information &amp; Policies</span>
            <nav class="drawer-nav">
              <a href="${base}regulations.html" class="drawer-link ${curPage === 'regulations' ? 'active' : ''}">
                <div class="drawer-link-ico">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/></svg>
                </div>
                <div>
                  <b>Shopping Regulations</b>
                  <span>Policies, delivery &amp; consumer terms</span>
                </div>
              </a>
              <a href="${base}about.html" class="drawer-link ${curPage === 'about' ? 'active' : ''}">
                <div class="drawer-link-ico">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
                </div>
                <div>
                  <b>About Us</b>
                  <span>Our story, fabrics &amp; craftsmanship</span>
                </div>
              </a>
              <a href="${base}contact.html" class="drawer-link ${curPage === 'contact' ? 'active' : ''}">
                <div class="drawer-link-ico">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                </div>
                <div>
                  <b>Contact Us</b>
                  <span>Customer support &amp; inquiries</span>
                </div>
              </a>
            </nav>
          </div>
        </div>
        <div class="drawer-footer">
          <span>&copy; 2026 THREAD &middot; Everyday pieces sized right</span>
        </div>
      </aside>`;
    while (wrap.firstElementChild) document.body.appendChild(wrap.firstElementChild);
  }
  function wire() {
    renderAuthLinks(); updateBadge(); ensureSideDrawer();
    if (!document.body.classList.contains('admin') && sessionStorage.getItem('thread_touchless_active') === '1' && !window.ThreadTouchless && !qs('script[src*="touchless.js"]')) {
      const s = document.createElement('script');
      s.src = base + 'assets/js/touchless.js?v=4.0';
      document.body.appendChild(s);
    }
    const openDrawer = () => {
      const d = qs('#sideDrawer'), ov = qs('#drawerOverlay');
      if (d && ov) {
        d.classList.add('open');
        ov.classList.add('open');
        d.setAttribute('aria-hidden', 'false');
        ov.setAttribute('aria-hidden', 'false');
        document.body.classList.add('no-scroll');
      }
    };
    const closeDrawer = () => {
      const d = qs('#sideDrawer'), ov = qs('#drawerOverlay');
      if (d && ov) {
        d.classList.remove('open');
        ov.classList.remove('open');
        d.setAttribute('aria-hidden', 'true');
        ov.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('no-scroll');
      }
    };
    const t = qs('#navToggle'), nav = qs('#mainNav');
    if (t) t.addEventListener('click', () => { const o = nav.classList.toggle('open'); t.setAttribute('aria-expanded', o); });
    document.addEventListener('click', e => {
      if (e.target.closest('.side-menu-btn')) {
        e.preventDefault();
        openDrawer();
        return;
      }
      if (e.target.closest('#drawerClose') || e.target.closest('#drawerOverlay')) {
        e.preventDefault();
        closeDrawer();
        return;
      }
      if (e.target.closest('.drawer-link')) {
        closeDrawer();
      }
      const weatherNav = e.target.closest('.weather-nav-btn');
      if (weatherNav) {
        closeDrawer();
        if (nav && nav.classList.contains('open')) {
          nav.classList.remove('open');
          if (t) t.setAttribute('aria-expanded', 'false');
        }
        const weatherEl = qs('#weather');
        if (weatherEl) {
          e.preventDefault();
          if (history.replaceState) history.replaceState(null, '', '#weather');
          weatherEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
      }
      const pwToggle = e.target.closest('[data-toggle-pw]');
      if (pwToggle) {
        const inp = pwToggle.previousElementSibling;
        if (inp) {
          const show = inp.type === 'password';
          inp.type = show ? 'text' : 'password';
          pwToggle.textContent = show ? 'Hide' : 'Show';
          pwToggle.setAttribute('aria-label', (show ? 'Hide' : 'Show') + ' password');
        }
        return;
      }
      if (e.target.closest('[data-logout]') || e.target.closest('#adminLogout')) {
        e.preventDefault();
        logout().then(() => { location.href = base + 'login.html?reason=out'; });
        return;
      }
      const sIcon = e.target.closest('.header-search svg');
      if (sIcon) {
        const form = sIcon.closest('form');
        if (form) {
          if (form.requestSubmit) form.requestSubmit();
          else form.submit();
        }
      }
      const w = e.target.closest('[data-wish]');
      if (w) {
        e.preventDefault();
        if (!currentUser()) { toast('Please log in to use your wishlist.', 'info'); setTimeout(() => location.href = loginUrl('login'), 900); return; }
        wish.toggle(w.dataset.wish).then(res => {
          if (!res || !res.ok) { toast((res && res.error) || 'Could not update wishlist.', 'error'); return; }
          const on = !!res.on;
          w.classList.toggle('on', on);
          w.setAttribute('aria-pressed', on);
          toast(on ? 'Added to your wishlist' : 'Removed from your wishlist', 'success');
          document.dispatchEvent(new CustomEvent('wishchange', { detail: { pid: +w.dataset.wish, on } }));
        });
      }
    });
    const st = qs('#sideToggle'); if (st) st.addEventListener('click', () => { const o = qs('#adminSide').classList.toggle('open'); st.setAttribute('aria-expanded', o); });
    const rt = qs('#reqToggle');
    if (rt && document.body.dataset.page === 'requirements') {
      rt.checked = !!store.get(KEY.req, 0);
      document.body.classList.toggle('show-req', rt.checked);
      rt.addEventListener('change', () => {
        document.body.classList.toggle('show-req', rt.checked);
        store.set(KEY.req, rt.checked ? 1 : 0);
      });
    } else {
      document.body.classList.remove('show-req');
    }
    const an = qs('[data-admin-name]'); const u = currentUser(); if (an && u) an.textContent = u.name;
    let last = 0; ['click', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (Date.now() - last > 30000) { last = Date.now(); touchSession(); } }));
  }
  const isAdminPage = document.body.classList.contains('admin');
  const authReady = refreshAuth();
  const productsReady = loadProducts(isAdminPage);
  const cartReady = cartLoad();
  const wishReady = wish.load();
  const ready = Promise.all([authReady, productsReady, cartReady, wishReady]);
  if (guard()) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire(); }

  /* ---------- public API ---------- */
  window.CMS = { SEED, KEY, MAX_QTY, STATUSES, qs, qsa, esc, money, fmtDate, slug, clone, store, toast, openModal, confirmDialog, validate, setFieldErr,
    shade, art, media, getProductColorImage, products, saveProducts, loadProducts, saveProduct, toggleProduct, deleteProduct, product, price, isOnSale, salePercent, totalStock, stockInfo, charts, saveCharts, users, saveUsers, loadAdminUsers, updateAdminUser, user: currentUser, login, logout, register,
    categories, saveCategory, deleteCategory,
    occasions: () => occasionsCache, styles: () => stylesCache,
    refreshAuth, authReady, ready, apiFetch,
    updateProfile, changePassword, saveAddress, setDefaultAddress, deleteAddress,
    updateUser, loginUrl, resetDemo, requestPasswordReset, verifyResetToken, completePasswordReset, PLACEHOLDER_IMG,
    cart: { items: cartItems, load: cartLoad, add: cartAdd, setQty: cartSetQty, remove: cartRemove, clear: cartClear, count: cartCount, validate: validateLine },
    getCommittedWallpapers, getCategoryWallpapers, getCategoryWallpaper, loadCategoryWallpapers, saveCategoryWallpapers,
    matchProductSearch, searchProducts,
    promo, totals, wish, orders: { all: ordersAll, mine: ordersMine, get: orderGet, loadMine: loadMyOrders, loadAll: loadAllOrders, fetchOne: fetchOrder, track: trackOrder, create: orderCreate, setStatus: orderSetStatus, next: nextStatuses },
    pill, productCard, renderAuthLinks, updateBadge };
})();
