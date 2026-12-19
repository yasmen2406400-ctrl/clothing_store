/* Home page – featured products, categories, promotions (UFR-01..03, SFR-01..02) */
(async function () {
  await CMS.ready;
  const { qs, products, productCard, esc, getCategoryWallpaper, categories } = CMS;
  const list = products().filter(p => p.active !== false);

  const prodImg = p => (p && ((p.images && p.images[0]) || (p.colors && p.colors[0] && p.colors[0].image))) || '';
  const pa = qs('#promoArt');
  if (pa) {
    const first = list.find(p => p.name.includes('Essential') && prodImg(p)) || list.find(p => prodImg(p));
    const firstUrl = prodImg(first);
    const second = list.find(p => p !== first && p.name.includes('Hoodie') && prodImg(p) && prodImg(p) !== firstUrl)
      || list.find(p => p !== first && prodImg(p) && prodImg(p) !== firstUrl);
    pa.innerHTML = [first, second].filter(Boolean).map(p => {
      const img = prodImg(p);
      return `<div style="width:42%;border-radius:14px;overflow:hidden;aspect-ratio:3/4;box-shadow:0 8px 24px rgba(0,0,0,0.25)"><img src="${esc(img)}" alt="${esc(p.name)}" onerror="if(this.dataset.fb!=='1'){this.dataset.fb='1';this.src='${CMS.PLACEHOLDER_IMG}';}" style="width:100%;height:100%;object-fit:cover;display:block"></div>`;
    }).join('');
  }

  const cats = categories().map(c => c.name);

  const catGrid = qs('#catGrid');
  if (catGrid) {
    catGrid.innerHTML = cats.map(c => {
      const catProds = list.filter(x => x.category === c);
      const count = catProds.length;
      const wallpaperUrl = getCategoryWallpaper(c);
      const countText = `${count} ${count === 1 ? 'item' : 'items'}`;

      return `<a class="cat-card cat-card-wallpaper" href="shop.html?cat=${encodeURIComponent(c)}">
        <img class="cat-wallpaper-bg" src="${wallpaperUrl}" alt="${esc(c)}" loading="lazy" onerror="if(this.dataset.fallback!=='1'){this.dataset.fallback='1';this.src='${CMS.PLACEHOLDER_IMG}';}">
        <div class="cat-wallpaper-gradient"></div>
        <div class="cat-wallpaper-content">
          <h3 class="cat-name">${esc(c)}</h3>
          <span class="cat-count">${countText}</span>
        </div>
      </a>`;
    }).join('');
  }

  const featEl = qs('#featured');
  if (featEl) featEl.innerHTML = list.filter(p => p.featured).slice(0, 8).map(productCard).join('');

  const saleEl = qs('#sale');
  if (saleEl) {
    const sale = list.filter(p => CMS.isOnSale(p)).slice(0, 4);
    saleEl.innerHTML = sale.length ? sale.map(productCard).join('') : '<p class="muted">No promotions right now – check back soon.</p>';
  }

  /* =============== WEATHER-TO-WARDROBE =============== */
  const weatherSec = qs('#weather');
  if (weatherSec) {
    const WEATHER_PREF_KEY = 'thread_weather_location';
    const citySel    = qs('#weatherCity');
    const searchEl   = qs('#weatherSearch');
    const suggestEl  = qs('#weatherSuggestions');
    const geoBtn     = qs('#weatherGeoBtn');
    const barEl      = qs('#weatherBar');
    const noticeEl   = qs('#weatherNotice');
    const gridEl     = qs('#weatherProducts');
    const headlineEl = qs('#weatherHeadline');
    const urlQs      = new URLSearchParams(location.search);
    const testTemp   = urlQs.get('test_temp');
    const testRain   = urlQs.get('test_rain');
    let lastQuery    = { city: 'cairo' };
    let geoDebounce  = null;

    function readSavedLocation() {
      try {
        const raw = localStorage.getItem(WEATHER_PREF_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.lat === 'number' && typeof parsed.lon === 'number') {
          return { lat: parsed.lat, lon: parsed.lon, label: String(parsed.label || 'Saved city') };
        }
        if (parsed && parsed.city) return { city: String(parsed.city) };
      } catch {}
      return null;
    }

    function saveChosenLocation(opts) {
      try {
        if (!opts) return;
        localStorage.setItem(WEATHER_PREF_KEY, JSON.stringify(opts));
      } catch {}
    }

    function renderWeatherError(msg) {
      if (barEl) {
        barEl.innerHTML = `
          <div>
            <b>Weather service unavailable</b>
            <div class="muted small">${esc(msg || 'Live weather is temporarily unavailable right now.')}</div>
          </div>
          <button type="button" class="btn ghost small" id="weatherRetryBtn">Try again</button>`;
        const retry = qs('#weatherRetryBtn');
        if (retry) retry.addEventListener('click', () => loadWeather(lastQuery, false));
      }
      if (noticeEl) noticeEl.innerHTML = '';
      if (gridEl) gridEl.innerHTML = '';
    }

    function renderWeatherCard(p) {
      const wpBadge = p.waterproof ? '<span class="weather-wp-tag">Waterproof</span>' : '';
      const cardHtml = productCard(p);
      return wpBadge ? `<div class="weather-card-wrap">${cardHtml}${wpBadge}</div>` : cardHtml;
    }

    async function loadWeather(opts, persist = true) {
      lastQuery = opts || { city: 'cairo' };
      if (persist) saveChosenLocation(lastQuery);
      const params = new URLSearchParams();
      if (typeof lastQuery.lat === 'number' && typeof lastQuery.lon === 'number') {
        params.set('lat', String(lastQuery.lat));
        params.set('lon', String(lastQuery.lon));
        params.set('label', lastQuery.label || 'Your location');
      } else {
        params.set('city', lastQuery.city || 'cairo');
      }
      if (testTemp !== null && testTemp !== '') params.set('test_temp', testTemp);
      if (testRain !== null && testRain !== '') params.set('test_rain', testRain);

      if (barEl) barEl.innerHTML = '<div class="muted small">Loading weather recommendations…</div>';
      try {
        const res = await CMS.apiFetch('api/weather/recommendations.php?' + params.toString(), { method: 'GET' });
        if (citySel && Array.isArray(res.cities) && res.cities.length) {
          const isPreset = Boolean(res.cityKey);
          citySel.innerHTML = (isPreset ? '' : `<option value="" selected>${esc(res.city || 'Selected city')}</option>`)
            + res.cities.map(c => `<option value="${esc(c.key)}">${esc(c.name)}</option>`).join('');
          if (isPreset) citySel.value = res.cityKey;
        }
        if (!res.ok) {
          renderWeatherError(res.error);
          return;
        }
        if (headlineEl && res.headline) headlineEl.textContent = res.headline;
        if (barEl) {
          barEl.innerHTML = `
            <div class="weather-meta">
              <div class="weather-temp">${esc(res.temperature)}°C</div>
              <div>
                <div class="weather-city-name">${esc(res.city)}</div>
                <div class="muted small">${esc(res.condition)}</div>
              </div>
            </div>
            <span class="weather-rule-pill">${esc(res.ruleLabel)}</span>`;
        }
        if (noticeEl) {
          noticeEl.innerHTML = res.notice
            ? `<div class="alert" style="margin-bottom:18px;background:var(--accent-soft);border-color:var(--accent);color:var(--ink)">${esc(res.notice)}</div>`
            : '';
        }
        if (gridEl) {
          const prods = Array.isArray(res.products) ? res.products : [];
          gridEl.innerHTML = prods.length
            ? prods.map(renderWeatherCard).join('')
            : '<p class="muted">No matching items currently in stock for this temperature range.</p>';
        }
      } catch (err) {
        renderWeatherError('Could not connect to the weather recommendation service.');
      }
    }

    function closeSuggestions() {
      if (suggestEl) suggestEl.hidden = true;
    }

    function renderSuggestions(results, errorMsg) {
      if (!suggestEl) return;
      if (errorMsg) {
        suggestEl.innerHTML = `<div class="weather-suggest-item muted small">${esc(errorMsg)}</div>`;
        suggestEl.hidden = false;
        return;
      }
      if (!results || !results.length) {
        suggestEl.innerHTML = '<div class="weather-suggest-item muted small">No matching cities found. Try another spelling.</div>';
        suggestEl.hidden = false;
        return;
      }
      suggestEl.innerHTML = results.map((r, idx) => {
        const sub = [r.admin1, r.country].filter(Boolean).join(', ');
        return `<button type="button" class="weather-suggest-item" role="option" data-geo-idx="${idx}">
          <strong>${esc(r.name)}</strong>
          ${sub ? `<span class="weather-suggest-sub">${esc(sub)}</span>` : ''}
        </button>`;
      }).join('');
      suggestEl._items = results;
      suggestEl.hidden = false;
    }

    if (searchEl) {
      searchEl.addEventListener('input', () => {
        const q = searchEl.value.trim();
        clearTimeout(geoDebounce);
        if (q.length < 2) {
          closeSuggestions();
          return;
        }
        geoDebounce = setTimeout(async () => {
          try {
            const res = await CMS.apiFetch('api/weather/geocode.php?q=' + encodeURIComponent(q), { method: 'GET' });
            renderSuggestions(res.results || [], res.ok ? null : res.error);
          } catch {
            renderSuggestions([], 'City search is temporarily unavailable.');
          }
        }, 280);
      });
    }

    if (suggestEl) {
      suggestEl.addEventListener('click', e => {
        const btn = e.target.closest('[data-geo-idx]');
        if (!btn || !suggestEl._items) return;
        const item = suggestEl._items[Number(btn.dataset.geoIdx)];
        if (!item) return;
        const label = item.displayLabel || item.name;
        if (searchEl) searchEl.value = label;
        closeSuggestions();
        loadWeather({ lat: item.latitude, lon: item.longitude, label }, true);
      });
    }

    document.addEventListener('click', e => {
      if (weatherSec && !e.target.closest('.weather-search-wrap')) closeSuggestions();
    });

    if (citySel) {
      citySel.addEventListener('change', () => {
        if (!citySel.value) return;
        if (searchEl) searchEl.value = '';
        closeSuggestions();
        loadWeather({ city: citySel.value }, true);
      });
    }

    function requestBrowserLocation(manualTrigger) {
      if (!navigator.geolocation) {
        if (manualTrigger && CMS.toast) CMS.toast('Browser location is not supported; showing selected city.', 'info');
        return;
      }
      navigator.geolocation.getCurrentPosition(
        pos => {
          if (searchEl) searchEl.value = '';
          loadWeather({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            label: 'Your location'
          }, manualTrigger);
        },
        () => {
          if (manualTrigger && CMS.toast) CMS.toast('Location access was denied; using selected city.', 'info');
        },
        { timeout: 5000, maximumAge: 300000 }
      );
    }

    if (geoBtn) {
      geoBtn.addEventListener('click', () => requestBrowserLocation(true));
    }

    function scrollToWeatherTarget() {
      if (location.hash !== '#weather' || !weatherSec) return;
      weatherSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    const remembered = readSavedLocation();
    let initialDone;
    if (remembered) {
      if (remembered.label && searchEl) searchEl.value = remembered.label;
      initialDone = loadWeather(remembered, false);
    } else {
      initialDone = loadWeather({ city: 'cairo' }, false);
      requestBrowserLocation(false);
    }
    if (initialDone && typeof initialDone.then === 'function') {
      initialDone.then(() => {
        if (location.hash === '#weather') scrollToWeatherTarget();
      });
    }
  }
})();
