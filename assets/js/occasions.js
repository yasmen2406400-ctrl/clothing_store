/* Shop by Occasion & Style – interactive browsing, URL persistence, filtering, and size/color cart modal */
(async function () {
  'use strict';
  await CMS.ready;
  const { qs, qsa, esc, money, media, price, isOnSale, salePercent, stockInfo, cart, openModal, toast } = CMS;

  const titleEl       = qs('#occTitle');
  const subEl         = qs('#occSub');
  const clearBrowseEl = qs('#clearBrowseSelection');
  const occCardsEl    = qs('#occasionCards');
  const styCardsEl    = qs('#styleCards');
  const gridEl        = qs('#occGrid');
  const countEl       = qs('#occResultCount');
  const errEl         = qs('#occError');
  const filtersEl     = qs('#occFilters');
  const catsEl        = qs('#occFilterCats');
  const sizesEl       = qs('#occFilterSizes');
  const colorsEl      = qs('#occFilterColors');
  const minEl         = qs('#occMinPrice');
  const maxEl         = qs('#occMaxPrice');
  const sortEl        = qs('#occSort');

  let state = readStateFromUrl();
  let lastProducts = [];

  function readStateFromUrl() {
    const p = new URLSearchParams(location.search);
    return {
      occasion: (p.get('occasion') || '').trim(),
      style:    (p.get('style') || '').trim(),
      cat:      (p.get('cat') || '').trim(),
      size:     (p.get('size') || '').trim(),
      color:    (p.get('color') || '').trim(),
      min:      (p.get('min') || '').trim(),
      max:      (p.get('max') || '').trim(),
      sort:     (p.get('sort') || 'featured').trim() || 'featured',
    };
  }

  function buildUrlQuery(s) {
    const p = new URLSearchParams();
    if (s.occasion) p.set('occasion', s.occasion);
    if (s.style) p.set('style', s.style);
    if (s.cat) p.set('cat', s.cat);
    if (s.size) p.set('size', s.size);
    if (s.color) p.set('color', s.color);
    if (s.min !== '') p.set('min', s.min);
    if (s.max !== '') p.set('max', s.max);
    if (s.sort && s.sort !== 'featured') p.set('sort', s.sort);
    return p;
  }

  function syncUrl(push = true) {
    const q = buildUrlQuery(state).toString();
    const nextUrl = location.pathname + (q ? '?' + q : '');
    if (push && history.pushState) {
      history.pushState(null, '', nextUrl);
    } else if (history.replaceState) {
      history.replaceState(null, '', nextUrl);
    }
  }

  function renderCards(occasions, styles) {
    if (occCardsEl) {
      occCardsEl.innerHTML = occasions.map(o => {
        const active = state.occasion === o.slug;
        return `<button type="button" class="occ-card${active ? ' active' : ''}" data-occ="${esc(o.slug)}" aria-pressed="${active}">
          <div class="occ-card-top">
            <span class="occ-card-title">${esc(o.name)}</span>
            <span class="occ-card-count">${o.productCount}</span>
          </div>
          <span class="occ-card-desc">${esc(o.description)}</span>
        </button>`;
      }).join('');
    }
    if (styCardsEl) {
      styCardsEl.innerHTML = styles.map(s => {
        const active = state.style === s.slug;
        return `<button type="button" class="occ-card${active ? ' active' : ''}" data-sty="${esc(s.slug)}" aria-pressed="${active}">
          <div class="occ-card-top">
            <span class="occ-card-title">${esc(s.name)}</span>
            <span class="occ-card-count">${s.productCount}</span>
          </div>
          <span class="occ-card-desc">${esc(s.description)}</span>
        </button>`;
      }).join('');
    }
    if (clearBrowseEl) {
      clearBrowseEl.hidden = !(state.occasion || state.style);
    }
  }

  function renderFacets(facets, occasions, styles) {
    const colorHexMap = {};
    lastProducts.forEach(p => (p.colors || []).forEach(c => { colorHexMap[c.name] = c.hex; }));

    if (catsEl) {
      const cats = [''].concat(facets.categories || []);
      catsEl.innerHTML = cats.map(c => `
        <label class="chk">
          <input type="radio" name="occCat" value="${esc(c)}" ${state.cat === c ? 'checked' : ''}>
          <span>${c ? esc(c) : 'All categories'}</span>
        </label>`).join('');
    }

    if (sizesEl) {
      const sizes = facets.sizes || [];
      sizesEl.innerHTML = sizes.length ? sizes.map(sz => {
        const on = state.size === sz;
        return `<button type="button" class="chip${on ? ' on' : ''}" data-sz="${esc(sz)}" aria-pressed="${on}">${esc(sz)}</button>`;
      }).join('') : '<span class="small muted">No sizes available</span>';
    }

    if (colorsEl) {
      const colors = facets.colors || [];
      colorsEl.innerHTML = colors.length ? colors.map(col => {
        const on = state.color === col;
        const hex = colorHexMap[col] || '#999999';
        return `<button type="button" class="sw${on ? ' on' : ''}" data-col="${esc(col)}" style="background:${esc(hex)}" title="${esc(col)}" aria-label="${esc(col)}" aria-pressed="${on}"></button>`;
      }).join('') : '<span class="small muted">No colours available</span>';
    }

    if (minEl && minEl.value !== state.min) minEl.value = state.min;
    if (maxEl && maxEl.value !== state.max) maxEl.value = state.max;
    if (sortEl) sortEl.value = state.sort;
  }

  function renderProductTile(p) {
    const s = stockInfo(p);
    const sale = isOnSale(p);
    const defaultColor = (p.colors || []).find(c => !(p.colorsOut || []).includes(c.name)) || (p.colors || [])[0] || { name: 'Black', hex: '#1d1d1f' };
    const detailUrl = `product.html?id=${p.id}&color=${encodeURIComponent(defaultColor.name.toLowerCase())}`;

    return `
      <article class="pcard ${s.cls === 'out' ? 'is-out' : ''}" data-id="${p.id}">
        <a class="pmedia" href="${detailUrl}" aria-label="${esc(p.name)}">
          ${media(p, defaultColor.hex, 0, defaultColor.name)}
          ${sale ? `<span class="tag sale">−${salePercent(p)}%</span>` : ''}
          ${s.cls === 'out' ? '<span class="tag out">Sold out</span>' : ''}
        </a>
        <div class="pbody">
          <span class="pcat">${esc(p.category)}</span>
          <h3><a href="${detailUrl}">${esc(p.name)}</a></h3>
          <div class="pprice">${sale ? `<s>${money(p.price)}</s> <b>${money(price(p))}</b>` : `<b>${money(p.price)}</b>`}</div>
          <div class="occ-card-actions">
            <a class="btn ghost" href="${detailUrl}">View details</a>
            <button type="button" class="btn primary occ-add-btn" data-add-id="${p.id}" ${s.total <= 0 ? 'disabled' : ''}>
              ${s.total <= 0 ? 'Out of stock' : 'Add to cart'}
            </button>
          </div>
        </div>
      </article>`;
  }

  function openCartPicker(prodId) {
    const p = lastProducts.find(x => x.id === Number(prodId));
    if (!p) return;

    const colors = p.colors || [];
    const outCols = (p.colorsOut || []).map(x => String(x).toLowerCase());
    const availColors = colors.filter(c => !outCols.includes(String(c.name).toLowerCase()));
    const sizeEntries = Object.entries(p.stock || {});
    const availSizes = sizeEntries.filter(([, q]) => Number(q) > 0);

    if (!availSizes.length || !availColors.length) {
      toast('This product is currently out of stock.', 'error');
      return;
    }

    let selColor = availColors.length === 1 ? availColors[0].name : '';
    let selSize  = availSizes.length === 1 ? availSizes[0][0] : '';

    const m = openModal(`
      <h3>Add to cart · ${esc(p.name)}</h3>
      <p class="muted small" style="margin-top:0">Select your preferred colour and size.</p>
      <div class="field">
        <label>Colour *</label>
        <div class="chips" id="pickColors">
          ${colors.map(c => {
            const disabled = outCols.includes(String(c.name).toLowerCase());
            return `<button type="button" class="chip${selColor === c.name ? ' on' : ''}" data-pick-col="${esc(c.name)}" ${disabled ? 'disabled' : ''}>${esc(c.name)}${disabled ? ' (out)' : ''}</button>`;
          }).join('')}
        </div>
      </div>
      <div class="field">
        <label>Size *</label>
        <div class="chips" id="pickSizes">
          ${sizeEntries.map(([sz, q]) => {
            const qty = Number(q);
            return `<button type="button" class="chip${selSize === sz ? ' on' : ''}" data-pick-sz="${esc(sz)}" ${qty <= 0 ? 'disabled' : ''}>${esc(sz)} (${qty > 0 ? qty + ' left' : 'out'})</button>`;
          }).join('')}
        </div>
      </div>
      <div id="pickErr"></div>
      <div class="row end gap" style="margin-top:18px">
        <button type="button" class="btn ghost" id="pickCancel">Cancel</button>
        <button type="button" class="btn primary" id="pickConfirm">Confirm &amp; add to cart</button>
      </div>`, { title: 'Choose size & colour' });

    const refreshButtons = () => {
      qsa('[data-pick-col]', m.el).forEach(b => b.classList.toggle('on', b.dataset.pickCol === selColor));
      qsa('[data-pick-sz]', m.el).forEach(b => b.classList.toggle('on', b.dataset.pickSz === selSize));
    };

    m.el.addEventListener('click', async e => {
      const cb = e.target.closest('[data-pick-col]');
      if (cb && !cb.disabled) { selColor = cb.dataset.pickCol; refreshButtons(); return; }
      const sb = e.target.closest('[data-pick-sz]');
      if (sb && !sb.disabled) { selSize = sb.dataset.pickSz; refreshButtons(); return; }
      if (e.target.closest('#pickCancel')) { m.close(); return; }

      if (e.target.closest('#pickConfirm')) {
        const pickErr = qs('#pickErr', m.el);
        if (!selColor || !selSize) {
          if (pickErr) pickErr.innerHTML = '<div class="alert error" style="margin-bottom:10px">Please choose both a colour and a size.</div>';
          return;
        }
        const btn = qs('#pickConfirm', m.el);
        if (btn) { btn.disabled = true; btn.textContent = 'Adding…'; }
        const res = await cart.add({ pid: p.id, size: selSize, color: selColor, qty: 1 });
        if (!res || !res.ok) {
          if (btn) { btn.disabled = false; btn.textContent = 'Confirm & add to cart'; }
          if (pickErr) pickErr.innerHTML = `<div class="alert error" style="margin-bottom:10px">${esc((res && res.error) || 'Could not add item to cart.')}</div>`;
          return;
        }
        m.close();
        toast(`${p.name} (${selSize}, ${selColor}) added to cart.`, 'success');
      }
    });
  }

  async function refresh(pushUrl = false) {
    if (pushUrl) syncUrl(true);
    const q = buildUrlQuery(state).toString();
    if (countEl) countEl.textContent = 'Loading…';

    const res = await CMS.apiFetch('api/occasions/browse.php' + (q ? '?' + q : ''), { method: 'GET' });
    if (!res.ok) {
      if (errEl) errEl.innerHTML = `<div class="alert error" style="margin-bottom:16px">${esc(res.error || 'Could not load products.')}</div>`;
      if (gridEl) gridEl.innerHTML = '';
      if (countEl) countEl.textContent = '0 items';
      return;
    }

    if (errEl) errEl.innerHTML = '';
    lastProducts = res.products || [];
    renderCards(res.occasions || [], res.styles || []);
    renderFacets(res.facets || { categories: [], sizes: [], colors: [] }, res.occasions || [], res.styles || []);

    if (titleEl) {
      titleEl.textContent = res.selected ? res.selected.name : 'Shop by Occasion & Style';
    }
    if (subEl) {
      subEl.textContent = res.selected && res.selected.description
        ? res.selected.description
        : 'Choose an occasion or style below to explore curated, active pieces ready to wear.';
    }
    if (countEl) {
      const n = lastProducts.length;
      countEl.textContent = `${n} active ${n === 1 ? 'product' : 'products'}`;
    }
    if (gridEl) {
      gridEl.innerHTML = lastProducts.length
        ? lastProducts.map(renderProductTile).join('')
        : `<div class="empty" style="grid-column:1/-1">
            <h3>No matching products found</h3>
            <p class="muted">No active products match this combination right now. Try adjusting your filters or picking another occasion.</p>
            <button type="button" class="btn primary" id="emptyResetBtn">Reset filters</button>
          </div>`;
      const emptyBtn = qs('#emptyResetBtn');
      if (emptyBtn) {
        emptyBtn.addEventListener('click', () => {
          state = { occasion: state.occasion, style: state.style, cat: '', size: '', color: '', min: '', max: '', sort: 'featured' };
          refresh(true);
        });
      }
    }
  }

  if (occCardsEl) {
    occCardsEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-occ]');
      if (!btn) return;
      const slug = btn.dataset.occ;
      state = {
        occasion: state.occasion === slug ? '' : slug,
        style: '',
        cat: '', size: '', color: '', min: '', max: '', sort: state.sort,
      };
      refresh(true);
    });
  }

  if (styCardsEl) {
    styCardsEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-sty]');
      if (!btn) return;
      const slug = btn.dataset.sty;
      state = {
        occasion: '',
        style: state.style === slug ? '' : slug,
        cat: '', size: '', color: '', min: '', max: '', sort: state.sort,
      };
      refresh(true);
    });
  }

  if (clearBrowseEl) {
    clearBrowseEl.addEventListener('click', () => {
      state = { occasion: '', style: '', cat: '', size: '', color: '', min: '', max: '', sort: state.sort };
      refresh(true);
    });
  }

  if (catsEl) {
    catsEl.addEventListener('change', e => {
      if (e.target.name === 'occCat') {
        state.cat = e.target.value;
        refresh(true);
      }
    });
  }
  if (sizesEl) {
    sizesEl.addEventListener('click', e => {
      const b = e.target.closest('[data-sz]');
      if (!b) return;
      state.size = state.size === b.dataset.sz ? '' : b.dataset.sz;
      refresh(true);
    });
  }
  if (colorsEl) {
    colorsEl.addEventListener('click', e => {
      const b = e.target.closest('[data-col]');
      if (!b) return;
      state.color = state.color === b.dataset.col ? '' : b.dataset.col;
      refresh(true);
    });
  }

  let priceTimer = null;
  const onPriceInput = () => {
    clearTimeout(priceTimer);
    priceTimer = setTimeout(() => {
      state.min = minEl ? minEl.value.trim() : '';
      state.max = maxEl ? maxEl.value.trim() : '';
      refresh(true);
    }, 280);
  };
  if (minEl) minEl.addEventListener('input', onPriceInput);
  if (maxEl) maxEl.addEventListener('input', onPriceInput);
  if (sortEl) sortEl.addEventListener('change', () => { state.sort = sortEl.value; refresh(true); });

  const resetBtn = qs('#occResetFilters');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      state = { occasion: state.occasion, style: state.style, cat: '', size: '', color: '', min: '', max: '', sort: 'featured' };
      refresh(true);
    });
  }

  const openF = qs('#occOpenFilters'), closeF = qs('#occCloseFilters');
  if (openF && filtersEl) openF.addEventListener('click', () => filtersEl.classList.add('open'));
  if (closeF && filtersEl) closeF.addEventListener('click', () => filtersEl.classList.remove('open'));

  if (gridEl) {
    gridEl.addEventListener('click', e => {
      const addBtn = e.target.closest('[data-add-id]');
      if (addBtn && !addBtn.disabled) openCartPicker(addBtn.dataset.addId);
    });
  }

  window.addEventListener('popstate', () => {
    state = readStateFromUrl();
    refresh(false);
  });

  await refresh(false);
})();
