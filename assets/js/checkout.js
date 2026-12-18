/* Checkout (UFR-25..27, SFR-21..23, NFR-20, NFR-21, NFR-24, NFR-26) */
(async function () {
  await CMS.ready;
  const { qs, qsa, esc, money, media, cart, totals, promo, validate, toast } = CMS;
  const me = CMS.user();
  if (!me) return;
  if (!cart.items().length) { location.replace('cart.html'); return; }
  const setErr = CMS.setFieldErr;
  const addrs = () => CMS.user().addresses || [];

  /* ---- summary (always recalculated from current prices, SFR-22) ---- */
  function summary() {
    const t = totals();
    qs('#sumItems').innerHTML = t.lines.map(({ l, p, unit, total }) => `<div class="sum-item">${p ? media(p, (p.colors.find(c => c.name === l.color) || p.colors[0]).hex) : '<div></div>'}
      <div>${p ? esc(p.name) : 'Unavailable'}<small>${esc(l.color)} · ${esc(l.size)} · Qty ${l.qty}</small></div><b>${money(total)}</b></div>`).join('');
    qs('#sumRows').innerHTML = `<div class="sum-row"><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
      ${t.discount ? `<div class="sum-row"><span>Discount (${esc(t.code)})</span><span class="good">− ${money(t.discount)}</span></div>` : ''}
      <div class="sum-row"><span>Shipping</span><span>${t.shipping ? money(t.shipping) : 'Free'}</span></div>
      <div class="sum-row total"><span>Total</span><span>${money(t.total)}</span></div>`;
    return t;
  }
  summary();

  /* ---- address ---- */
  function drawAddr() {
    const list = addrs(), def = list.find(a => a.default) || list[0];
    qs('#addrList').innerHTML = list.map(a => `<label class="pay-opt"><input type="radio" name="addr" value="${a.id}" ${def && def.id === a.id ? 'checked' : ''}><span><b>${esc(a.label)}</b> – ${esc(a.name)}<small>${esc(a.line)}, ${esc(a.city)} · ${esc(a.phone)}</small></span></label>`).join('')
      + `<label class="pay-opt"><input type="radio" name="addr" value="new" ${list.length ? '' : 'checked'}><span><b>Use a new address</b></span></label>`;
    toggleNew();
  }
  const addrChoice = () => (qs('input[name=addr]:checked') || {}).value;
  function toggleNew() { qs('#newAddr').hidden = addrChoice() !== 'new'; }
  qs('#addrList').addEventListener('change', toggleNew);
  drawAddr();
  if (!qs('#sName').value) { qs('#sName').value = me.name; qs('#sPhone').value = me.phone; }

  /* ---- payment ---- */
  qsa('input[name=pay]').forEach(r => r.addEventListener('change', () => { qs('#cardForm').hidden = qs('input[name=pay]:checked').value !== 'card'; }));
  qs('#cNum').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim(); });
  qs('#cExp').addEventListener('input', e => { let v = e.target.value.replace(/\D/g, '').slice(0, 4); if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2); e.target.value = v; });
  const luhn = n => { let s = 0, d = false; for (let i = n.length - 1; i >= 0; i--) { let x = +n[i]; if (d) { x *= 2; if (x > 9) x -= 9; } s += x; d = !d; } return n.length >= 13 && s % 10 === 0; };

  function validateAll() {
    let ok = true; const ae = qs('#addrErr'); ae.style.display = 'none';
    const choice = addrChoice(); let address = null;
    if (choice === 'new') {
      const ln = qs('#sLine').value.trim(), ct = qs('#sCity').value.trim();
      const r = [setErr(qs('#sName'), validate.name(qs('#sName').value) ? '' : 'Enter the recipient name (2–120 characters).'), setErr(qs('#sPhone'), validate.phone(qs('#sPhone').value) ? '' : 'Enter a valid Egyptian mobile number.'),
        setErr(qs('#sLine'), ln.length <= 4 ? 'Enter the street address.' : ln.length > 255 ? 'Street address must be 255 characters or fewer.' : ''), setErr(qs('#sCity'), !ct ? 'Enter the city.' : ct.length > 100 ? 'City must be 100 characters or fewer.' : '')];
      if (r.includes(false)) ok = false;
      else address = { id: Date.now(), label: 'Shipping', name: qs('#sName').value.trim(), phone: qs('#sPhone').value.replace(/\s|-/g, ''), line: qs('#sLine').value.trim(), city: qs('#sCity').value.trim(), default: false };
    } else if (choice) address = addrs().find(a => a.id == choice); else { ae.textContent = 'Please choose a shipping address.'; ae.style.display = 'block'; ok = false; }
    const pay = (qs('input[name=pay]:checked') || {}).value;
    if (pay !== 'cod' && pay !== 'card') { ok = false; }
    let payLabel = pay === 'card' ? 'Card' : 'Cash on delivery', card = null, cardDetails = null;
    if (pay === 'card') {
      const num = qs('#cNum').value.replace(/\s/g, ''), exp = qs('#cExp').value, m = /^(\d{2})\/(\d{2})$/.exec(exp), now = new Date();
      const expOk = m && +m[1] >= 1 && +m[1] <= 12 && new Date(2000 + +m[2], +m[1], 0, 23, 59) >= now;
      const r = [setErr(qs('#cNum'), luhn(num) ? '' : 'Enter a valid card number.'), setErr(qs('#cName'), validate.name(qs('#cName').value) ? '' : 'Enter the name on the card.'),
        setErr(qs('#cExp'), expOk ? '' : 'Enter a valid, future expiry date.'), setErr(qs('#cCvv'), /^\d{3,4}$/.test(qs('#cCvv').value) ? '' : 'Enter the 3 or 4 digit CVV.')];
      if (r.includes(false)) ok = false; else { card = num; payLabel = 'Card ending ' + num.slice(-4); cardDetails = { number: num, name: qs('#cName').value.trim(), expiry: exp, cvv: qs('#cCvv').value.trim() }; }
    }
    return ok ? { choice, address, pay, payLabel, card, cardDetails, saveNew: choice === 'new' && qs('#saveAddr').checked } : null;
  }

  async function executeOrderSubmit(payload, fe, onDoneError) {
    const btn = qs('#placeBtn');
    btn.disabled = true;
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = '<div><div class="spin"></div><b>Processing your order…</b><p class="muted small">Please don\'t close this page.</p></div>';
    document.body.appendChild(ov);

    const res = await CMS.orders.create(payload);
    if (!res.ok || !res.order || !res.order.id) {
      ov.remove();
      btn.disabled = false;
      const errMsg = res.error || 'Could not save your order. Please try again.';
      fe.innerHTML = `<div class="alert error" role="alert">${esc(errMsg)}</div>`;
      toast(errMsg, 'error');
      if (typeof onDoneError === 'function') onDoneError(errMsg);
      return;
    }

    location.href = 'order-confirmation.html?id=' + res.order.id;
  }

  function openTouchlessConfirmModal(t, v, payload, fe) {
    let submitted = false;
    let recognition = null;
    let voiceTimer = null;
    let secLeft = 15;

    const m = CMS.openModal(`
      <h3>Final order confirmation</h3>
      <p class="muted small" style="margin-top:0">Review your order summary, then confirm using voice or the 3-second Thumbs Up hold.</p>
      <div class="sum-row"><span>Ship to</span><b>${esc(v.address.name)}, ${esc(v.address.city)}</b></div>
      <div class="sum-row"><span>Address</span><span>${esc(v.address.line)}</span></div>
      <div class="sum-row"><span>Payment</span><b>${esc(v.payLabel)}</b></div>
      <hr>
      ${t.lines.map(({ l, p, total }) => `<div class="sum-row"><span>${esc(p ? p.name : 'Item')} (${esc(l.color)} · ${esc(l.size)} × ${l.qty})</span><b>${money(total)}</b></div>`).join('')}
      <div class="sum-row total" style="margin-top:8px"><span>Total</span><span>${money(t.total)}</span></div>

      <div class="tl-voice-box" id="tcVoiceBox">
        <div class="row between wrap gap">
          <strong id="tcVoiceTitle">Voice confirmation</strong>
          <span class="pill" id="tcVoiceTimer">15s</span>
        </div>
        <p class="small" id="tcVoiceStatus" style="margin:8px 0 4px">Say <b>"Confirm my order"</b> clearly…</p>
        <div class="small muted" id="tcTranscript"></div>
        <div class="tl-countdown-track"><div class="tl-countdown-fill" id="tcThumbBar"></div></div>
        <div class="small muted" id="tcThumbText" style="margin-top:6px">Accessible alternative: hold <b>Thumbs Up</b> for 3.0s to confirm.</div>
      </div>

      <div id="tcModalErr" style="margin-top:12px"></div>
      <div class="row between wrap gap" style="margin-top:18px">
        <button type="button" class="btn ghost" id="tcCancelBtn">Cancel</button>
        <button type="button" class="btn primary" id="tcRetryVoice" hidden>Retry voice</button>
      </div>
    `, { title: 'Confirm your order', onClose: cleanup });

    function stopVoice() {
      if (voiceTimer) { clearInterval(voiceTimer); voiceTimer = null; }
      if (recognition) {
        try { recognition.onresult = null; recognition.onerror = null; recognition.onend = null; recognition.abort(); } catch {}
        recognition = null;
      }
    }

    function cleanup() {
      stopVoice();
      if (window.ThreadTouchless && typeof window.ThreadTouchless.setConfirmationHandler === 'function') {
        window.ThreadTouchless.setConfirmationHandler(null);
      }
    }

    async function submitOnce(channel) {
      if (submitted) return;
      submitted = true;
      cleanup();
      const errBox = qs('#tcModalErr', m.el);
      const statusEl = qs('#tcVoiceStatus', m.el);
      if (statusEl) statusEl.innerHTML = `<b>Confirmed via ${esc(channel)} — submitting your order…</b>`;
      await executeOrderSubmit(payload, fe, errMsg => {
        submitted = false;
        if (errBox) errBox.innerHTML = `<div class="alert error" role="alert">${esc(errMsg)}</div>`;
      });
    }

    function activateThumbFallback(reason) {
      stopVoice();
      const box = qs('#tcVoiceBox', m.el);
      const title = qs('#tcVoiceTitle', m.el);
      const status = qs('#tcVoiceStatus', m.el);
      const timerEl = qs('#tcVoiceTimer', m.el);
      const retry = qs('#tcRetryVoice', m.el);
      if (box) box.classList.add('is-fallback');
      if (title) title.textContent = 'Hold Thumbs Up (3s) to confirm';
      if (status) status.textContent = reason;
      if (timerEl) timerEl.textContent = '3.0s hold';
      if (retry && (window.SpeechRecognition || window.webkitSpeechRecognition)) retry.hidden = false;
    }

    function startVoice() {
      stopVoice();
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const box = qs('#tcVoiceBox', m.el);
      const timerEl = qs('#tcVoiceTimer', m.el);
      const status = qs('#tcVoiceStatus', m.el);
      const transcript = qs('#tcTranscript', m.el);
      const retry = qs('#tcRetryVoice', m.el);
      if (box) box.classList.remove('is-fallback');
      if (retry) retry.hidden = true;

      if (!SR) {
        activateThumbFallback('Voice recognition is unavailable in this browser. Hold Thumbs Up for 3 seconds to confirm your order.');
        return;
      }

      secLeft = 15;
      if (timerEl) timerEl.textContent = `${secLeft}s`;
      if (status) status.innerHTML = 'Say <b>"Confirm my order"</b> clearly…';
      if (transcript) transcript.textContent = '';

      recognition = new SR();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.continuous = true;

      recognition.onresult = ev => {
        let heard = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          heard += ' ' + (ev.results[i][0] ? ev.results[i][0].transcript : '');
        }
        const clean = heard.trim();
        if (transcript && clean) transcript.textContent = `Heard: "${clean}"`;
        const norm = clean.toLowerCase().replace(/[^a-z\s]/g, '').replace(/\s+/g, ' ').trim();
        if (/\bconfirm(?:ed)?\s+(?:my\s+|the\s+)?order\b/.test(norm)) {
          submitOnce('voice');
        }
      };

      recognition.onerror = ev => {
        const err = (ev && ev.error) || '';
        if (err === 'no-speech') return; // let continuous/onend retry naturally within 15s window
        if (err === 'not-allowed' || err === 'service-not-allowed' || err === 'audio-capture') {
          activateThumbFallback('Microphone access was denied or unavailable. Click the mic/lock icon to allow access, or hold Thumbs Up for 3 seconds to confirm.');
        } else {
          activateThumbFallback('Voice recognition encountered a problem. Click Retry voice or hold Thumbs Up for 3 seconds.');
        }
      };

      recognition.onend = () => {
        // Browsers often stop SpeechRecognition after a pause; keep listening until 15s timeout or submit
        if (!submitted && voiceTimer && secLeft > 0 && recognition) {
          try { recognition.start(); } catch {}
        }
      };

      try {
        recognition.start();
      } catch {
        activateThumbFallback('Could not start voice recognition. Hold Thumbs Up for 3 seconds to confirm.');
        return;
      }

      voiceTimer = setInterval(() => {
        secLeft -= 1;
        if (timerEl) timerEl.textContent = `${Math.max(0, secLeft)}s`;
        if (secLeft <= 0) {
          stopVoice();
          if (status) status.textContent = '15-second voice window timed out. Retry voice or hold Thumbs Up for 3 seconds.';
          if (retry) retry.hidden = false;
        }
      }, 1000);
    }

    if (window.ThreadTouchless && typeof window.ThreadTouchless.setConfirmationHandler === 'function') {
      window.ThreadTouchless.setConfirmationHandler({
        onProgress(elapsed, remainingMs, ratio) {
          const bar = qs('#tcThumbBar', m.el);
          const txt = qs('#tcThumbText', m.el);
          if (bar) bar.style.width = `${Math.round(ratio * 100)}%`;
          if (txt) {
            txt.innerHTML = elapsed > 0
              ? `Holding Thumbs Up: <b>${(remainingMs / 1000).toFixed(1)}s</b> remaining…`
              : 'Accessible alternative: hold <b>Thumbs Up</b> for 3.0s to confirm.';
          }
        },
        onConfirm() {
          submitOnce('Thumbs Up');
        }
      });
    }

    qs('#tcCancelBtn', m.el).addEventListener('click', () => m.close());
    qs('#tcRetryVoice', m.el).addEventListener('click', () => startVoice());
    startVoice();
  }

  /* ---- place order: nothing is confirmed unless the server transaction succeeds (NFR-20) ---- */
  qs('#placeBtn').addEventListener('click', async () => {
    const fe = qs('#formError'); fe.innerHTML = '';
    const t = summary();
    if (!t.valid) { fe.innerHTML = '<div class="alert error" role="alert">Some items in your cart are no longer available in the requested quantity. <a href="cart.html"><b>Review your cart</b></a></div>'; return; }
    const v = validateAll(); if (!v) { fe.innerHTML = '<div class="alert error" role="alert">Please correct the highlighted fields and try again.</div>'; const bad = qs('.field.invalid input'); bad && bad.focus(); return; }

    const payload = {
      payment_method: v.pay,
      card: v.cardDetails,
      promo_code: promo.get(),
      save_address: v.saveNew
    };
    if (v.choice !== 'new') payload.address_id = +v.choice;
    else payload.address = v.address;

    if (window.ThreadTouchless && typeof window.ThreadTouchless.isActive === 'function' && window.ThreadTouchless.isActive()) {
      openTouchlessConfirmModal(t, v, payload, fe);
      return;
    }

    await executeOrderSubmit(payload, fe);
  });
})();
