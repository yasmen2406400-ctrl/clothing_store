/* Touchless Shopping Experience – in-browser MediaPipe GestureRecognizer controller */
(function () {
  'use strict';
  if (window.ThreadTouchless) return;

  const ACTIVE_KEY = 'thread_touchless_active';
  const SENS_KEY = 'thread_touchless_scroll_sens';
  const HOLD_MS = 1000;
  const HOLD_GRACE_MS = 320;
  const HOLD_SWITCH_MS = 140;
  const CONFIRM_HOLD_MS = 3000;
  const COOLDOWN_MS = 1150;
  const ACTION_FLASH_MS = 850;
  const INFER_INTERVAL_MS = 32; // cap ~30fps so high-refresh displays don't overload CPU
  const PINCH_ENTER_RATIO = 0.36;
  const PINCH_EXIT_RATIO = 0.48;
  const MIN_GESTURE_SCORE = 0.52;
  const SCROLL_DEAD_ZONE = 0.007;
  const SCROLL_SMOOTH_ALPHA = 0.46;
  const SCROLL_GAIN_SCALE = 2.4;
  const SCROLL_MAX_PX = 85;
  const BASE = document.body ? (document.body.dataset.base || '') : '';
  const TASKS_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';
  const WASM_ROOT = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
  const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';

  function loadSensitivity() {
    try {
      const v = parseFloat(localStorage.getItem(SENS_KEY) || '1.4');
      return Number.isFinite(v) ? Math.max(0.5, Math.min(2.5, v)) : 1.4;
    } catch {
      return 1.4;
    }
  }

  const state = {
    running: false,
    pausedLoop: false,
    stream: null,
    recognizer: null,
    recognizerInitPromise: null,
    rafId: 0,
    lastVideoTime: -1,
    lastInferAt: 0,
    lastHandSeenAt: 0,
    lastFrameCheckAt: 0,
    poorLightWarned: false,
    farHandWarned: false,
    pointerX: Math.round(window.innerWidth * 0.5),
    pointerY: Math.round(window.innerHeight * 0.5),
    pointerVisible: false,
    pinchLatched: false,
    holdKey: null,
    holdStart: 0,
    holdLastSeenAt: 0,
    pendingSwitchKey: null,
    pendingSwitchAt: 0,
    cooldownUntil: 0,
    actionFlashUntil: 0,
    actionFlashText: '',
    palmLastY: null,
    smoothScrollVy: 0,
    scrollSensitivity: loadSensitivity(),
    swipeHistory: [],
    confirmHandler: null,
    lastActionText: 'Ready',
    errorMessage: '',
    onStatusChange: null,
  };

  let hudEl = null;
  let videoEl = null;
  let gestureLabelEl = null;
  let statusEl = null;
  let hudDotEl = null;
  let hudRingEl = null;
  let pointerEl = null;
  let pointerRingEl = null;
  let hoverTarget = null;
  let lumaCanvas = null;
  let lumaCtx = null;

  function toastMsg(msg, type = 'info') {
    if (window.CMS && typeof window.CMS.toast === 'function') {
      window.CMS.toast(msg, type);
    }
  }

  function escHtml(s) {
    if (window.CMS && typeof window.CMS.esc === 'function') return window.CMS.esc(s);
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function emitStatus() {
    if (typeof state.onStatusChange === 'function') {
      state.onStatusChange({
        running: state.running,
        error: state.errorMessage,
        lastAction: state.lastActionText,
      });
    }
  }

  function setStatusMessage(msg, isError = false) {
    state.errorMessage = isError ? msg : '';
    if (statusEl) {
      statusEl.textContent = msg || '';
      statusEl.classList.toggle('is-err', !!isError);
      statusEl.hidden = !msg;
    }
    emitStatus();
  }

  function setIndicatorMode(mode) {
    if (!hudDotEl) return;
    hudDotEl.dataset.mode = mode;
  }

  function setProgress(ratio) {
    const r = Math.max(0, Math.min(1, ratio));
    const circ = 2 * Math.PI * 16; // r=16
    const offset = circ * (1 - r);
    [hudRingEl, pointerRingEl].forEach(el => {
      if (!el) return;
      el.style.strokeDasharray = `${circ}`;
      el.style.strokeDashoffset = `${offset}`;
      el.parentElement.style.opacity = r > 0.02 ? '1' : '0.25';
    });
  }

  function ensureHud() {
    if (hudEl) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <aside class="tl-hud" id="touchlessHud" aria-label="Touchless gesture controller">
        <div class="tl-hud-top">
          <div class="tl-ring-wrap">
            <svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true">
              <circle cx="19" cy="19" r="16" class="tl-ring-bg"/>
              <circle cx="19" cy="19" r="16" class="tl-ring-fg" id="tlHudRing"/>
            </svg>
            <span class="tl-dot" id="tlHudDot" data-mode="idle" aria-hidden="true"></span>
          </div>
          <div class="tl-hud-meta">
            <div class="tl-hud-title">Touchless Active</div>
            <div class="tl-hud-gesture" id="tlGestureLabel" aria-live="polite">Starting camera…</div>
          </div>
          <button type="button" class="btn small danger" id="tlStopBtn">Stop</button>
        </div>
        <div class="tl-video-wrap">
          <video id="tlVideo" playsinline muted autoplay></video>
          <div class="tl-privacy">On-device only · No video saved</div>
        </div>
        <label class="tl-sens-row" for="tlSensRange">
          <span>Scroll sensitivity <b id="tlSensVal">${state.scrollSensitivity.toFixed(1)}×</b></span>
          <input type="range" id="tlSensRange" min="0.5" max="2.5" step="0.1" value="${state.scrollSensitivity}">
        </label>
        <div class="tl-hud-status" id="tlHudStatus" role="status" aria-live="polite" hidden></div>
      </aside>
      <div class="tl-pointer" id="tlPointer" hidden aria-hidden="true">
        <svg width="40" height="40" viewBox="0 0 38 38">
          <circle cx="19" cy="19" r="16" class="tl-ring-bg"/>
          <circle cx="19" cy="19" r="16" class="tl-ring-fg" id="tlPointerRing"/>
        </svg>
        <span class="tl-pointer-dot"></span>
      </div>`;
    while (wrap.firstElementChild) document.body.appendChild(wrap.firstElementChild);

    hudEl = document.getElementById('touchlessHud');
    videoEl = document.getElementById('tlVideo');
    gestureLabelEl = document.getElementById('tlGestureLabel');
    statusEl = document.getElementById('tlHudStatus');
    hudDotEl = document.getElementById('tlHudDot');
    hudRingEl = document.getElementById('tlHudRing');
    pointerEl = document.getElementById('tlPointer');
    pointerRingEl = document.getElementById('tlPointerRing');

    const stopBtn = document.getElementById('tlStopBtn');
    if (stopBtn) stopBtn.addEventListener('click', () => stop());
    const sensRange = document.getElementById('tlSensRange');
    const sensVal = document.getElementById('tlSensVal');
    if (sensRange) {
      sensRange.addEventListener('input', () => {
        setScrollSensitivity(sensRange.value);
        if (sensVal) sensVal.textContent = state.scrollSensitivity.toFixed(1) + '×';
      });
    }
    setProgress(0);
  }

  function removeHud() {
    if (hoverTarget) {
      hoverTarget.classList.remove('tl-hover');
      hoverTarget = null;
    }
    if (hudEl) { hudEl.remove(); hudEl = null; }
    if (pointerEl) { pointerEl.remove(); pointerEl = null; }
    videoEl = null;
    gestureLabelEl = null;
    statusEl = null;
    hudDotEl = null;
    hudRingEl = null;
    pointerRingEl = null;
  }

  function mapToViewport(normX, normY) {
    // Map comfortable inner camera region [0.10..0.90] -> full screen corners
    const mirroredX = (1 - normX - 0.10) / 0.80;
    const activeY = (normY - 0.10) / 0.78;
    const clampedX = Math.max(0, Math.min(1, mirroredX));
    const clampedY = Math.max(0, Math.min(1, activeY));
    return {
      x: Math.max(8, Math.min(window.innerWidth - 8, clampedX * window.innerWidth)),
      y: Math.max(8, Math.min(window.innerHeight - 8, clampedY * window.innerHeight)),
    };
  }

  function updatePointer(normX, normY) {
    const mapped = mapToViewport(normX, normY);
    const delta = Math.hypot(mapped.x - state.pointerX, mapped.y - state.pointerY);
    // Adaptive EMA: steady when near target (0.22), fast when moving intentionally (0.58)
    const alpha = delta < 6 ? 0.22 : (delta < 20 ? 0.38 : 0.58);
    state.pointerX = Math.round(state.pointerX * (1 - alpha) + mapped.x * alpha);
    state.pointerY = Math.round(state.pointerY * (1 - alpha) + mapped.y * alpha);
    state.pointerVisible = true;
    if (pointerEl) {
      pointerEl.hidden = false;
      pointerEl.style.left = `${state.pointerX}px`;
      pointerEl.style.top = `${state.pointerY}px`;
    }
    const el = document.elementFromPoint(state.pointerX, state.pointerY);
    const interactive = el ? el.closest('a, button, summary, input, select, [role="button"], .occ-card, .pcard') : null;
    if (hoverTarget && hoverTarget !== interactive) {
      hoverTarget.classList.remove('tl-hover');
    }
    hoverTarget = interactive && (!hudEl || !hudEl.contains(interactive)) ? interactive : null;
    if (hoverTarget) hoverTarget.classList.add('tl-hover');
  }

  function setScrollSensitivity(v) {
    const num = Number(v);
    if (!Number.isFinite(num)) return state.scrollSensitivity;
    state.scrollSensitivity = Math.max(0.5, Math.min(2.5, Math.round(num * 10) / 10));
    try { localStorage.setItem(SENS_KEY, String(state.scrollSensitivity)); } catch {}
    const r = document.getElementById('tlSensRange');
    const val = document.getElementById('tlSensVal');
    if (r) r.value = String(state.scrollSensitivity);
    if (val) val.textContent = state.scrollSensitivity.toFixed(1) + '×';
    return state.scrollSensitivity;
  }

  function isDangerousTarget(el) {
    if (!el) return false;
    if (el.id === 'placeBtn') return false; // opens confirmation dialog with voice / 3s thumbs-up; never auto-submits
    if (el.id === 'placeOrder' || el.closest('#placeOrder')) return true;
    if (el.closest('form#checkoutForm button[type="submit"]')) return true;
    if (el.hasAttribute('data-del') || el.hasAttribute('data-remove') || el.hasAttribute('data-cancel-order')) return true;
    const text = ((el.textContent || '') + ' ' + (el.getAttribute('aria-label') || '')).toLowerCase();
    return /\b(complete order|pay now|delete|remove item|cancel order|clear cart)\b/.test(text);
  }

  function scrollActiveContainer(stepPx) {
    const modal = document.querySelector('.modal-wrap .modal');
    if (modal && modal.scrollHeight > modal.clientHeight + 4) {
      modal.scrollBy({ top: stepPx, left: 0, behavior: 'instant' });
      return;
    }
    window.scrollBy({ top: stepPx, left: 0, behavior: 'instant' });
  }

  function flashActionFeedback(label, nowMs = performance.now()) {
    state.actionFlashText = label;
    state.actionFlashUntil = nowMs + ACTION_FLASH_MS;
    if (gestureLabelEl) gestureLabelEl.textContent = label;
    setIndicatorMode('flash');
    if (pointerEl) {
      pointerEl.classList.add('is-flash');
      setTimeout(() => pointerEl && pointerEl.classList.remove('is-flash'), 350);
    }
  }

  function performAction(actionKey, nowMs = performance.now()) {
    state.lastActionText = actionKey;
    emitStatus();

    if (actionKey === 'pinch') {
      const rawEl = document.elementFromPoint(state.pointerX, state.pointerY);
      const target = rawEl ? rawEl.closest('a, button, summary, input, select, label, [role="button"], .occ-card') : null;
      if (!target || (hudEl && hudEl.contains(target))) {
        flashActionFeedback('Point at an item first', nowMs);
        toastMsg('Point at a link or button first, then pinch.', 'info');
        return false;
      }
      if (isDangerousTarget(target)) {
        flashActionFeedback('Blocked for safety', nowMs);
        toastMsg('Blocked for safety: placing orders and deleting items require mouse or touch.', 'error');
        return false;
      }
      const txt = (target.getAttribute('aria-label') || target.textContent || 'control').trim().slice(0, 22);
      flashActionFeedback(`✓ Clicked ${txt}`, nowMs);
      target.focus({ preventScroll: true });
      target.click();
      return true;
    }

    if (actionKey === 'scroll_down') {
      scrollActiveContainer(340);
      flashActionFeedback('✓ Scrolled down', nowMs);
      return true;
    }
    if (actionKey === 'scroll_up') {
      scrollActiveContainer(-340);
      flashActionFeedback('✓ Scrolled up', nowMs);
      return true;
    }

    if (actionKey === 'swipe_next') {
      const nextBtn = document.querySelector('#pdpNext') || document.querySelector('#authNext');
      if (nextBtn && !nextBtn.hidden) {
        nextBtn.click();
        flashActionFeedback('✓ Next image', nowMs);
        return true;
      }
      flashActionFeedback('Swipe Next (product page only)', nowMs);
      toastMsg('Open a product page to switch images with a swipe.', 'info');
      return false;
    }
    if (actionKey === 'swipe_prev') {
      const prevBtn = document.querySelector('#pdpPrev') || document.querySelector('#authPrev');
      if (prevBtn && !prevBtn.hidden) {
        prevBtn.click();
        flashActionFeedback('✓ Previous image', nowMs);
        return true;
      }
      flashActionFeedback('Swipe Prev (product page only)', nowMs);
      toastMsg('Open a product page to switch images with a swipe.', 'info');
      return false;
    }

    if (actionKey === 'thumbs_up') {
      if (state.confirmHandler && typeof state.confirmHandler.onConfirm === 'function') {
        flashActionFeedback('✓ Order confirmed', nowMs);
        state.confirmHandler.onConfirm();
        return true;
      }
      const addBtn = document.querySelector('#addBtn');
      if (addBtn) {
        const sizeOn = document.querySelector('.chip[data-size].on');
        const colorOn = document.querySelector('.sw[data-color].on');
        if (!sizeOn || !colorOn) {
          flashActionFeedback('Pick size & colour first', nowMs);
          toastMsg('Select both a size and colour before adding to cart.', 'error');
          addBtn.click();
          return false;
        }
        addBtn.click();
        flashActionFeedback('✓ Added to cart', nowMs);
        return true;
      }
      const card = hoverTarget ? hoverTarget.closest('.pcard') : null;
      const cardAdd = card ? card.querySelector('.occ-add-btn') : null;
      if (cardAdd) {
        cardAdd.click();
        flashActionFeedback('✓ Choose size & colour', nowMs);
        return true;
      }
      toastMsg('Open a product and choose a size and colour to add to cart.', 'info');
      return false;
    }

    if (actionKey === 'victory') {
      const pdpWish = document.querySelector('.buy-row [data-wish]');
      if (pdpWish) {
        pdpWish.click();
        flashActionFeedback('✓ Wishlist updated', nowMs);
        return true;
      }
      const hoveredCard = hoverTarget ? hoverTarget.closest('.pcard') : null;
      const wishBtn = hoveredCard ? hoveredCard.querySelector('[data-wish]') : document.querySelector('.pcard [data-wish]');
      if (wishBtn) {
        wishBtn.click();
        flashActionFeedback('✓ Wishlist updated', nowMs);
        return true;
      }
      toastMsg('Point at a product or open a product page to update your wishlist.', 'info');
      return false;
    }

    if (actionKey === 'closed_fist') {
      flashActionFeedback('✓ Going back…', nowMs);
      if (window.history.length > 1) {
        window.history.back();
      } else {
        window.location.href = BASE + 'index.html';
      }
      return true;
    }

    return false;
  }

  function gestureTitle(key) {
    return {
      point: 'Index Finger · Moving pointer',
      pinch: 'Pinch · Hold to click',
      scroll: 'Open Palm · Continuous scroll',
      swipe_next: 'Swipe Right · Next image',
      swipe_prev: 'Swipe Left · Previous image',
      thumbs_up: state.confirmHandler ? 'Thumbs Up · Hold 3s to confirm order' : 'Thumbs Up · Hold to add to cart',
      victory: 'Victory · Hold to toggle wishlist',
      closed_fist: 'Closed Fist · Hold to go back',
    }[key] || 'Hand detected';
  }

  function computeHandScale(landmarks) {
    const wrist = landmarks[0];
    const midMcp = landmarks[9];
    if (!wrist || !midMcp) return 0.18;
    const d = Math.hypot(wrist.x - midMcp.x, wrist.y - midMcp.y);
    // Fallback if synthetic unit test leaves default landmarks[0] and landmarks[9] identical
    if (d < 0.005) return 0.18;
    return Math.max(0.04, Math.min(0.55, d));
  }

  function resetHoldState() {
    state.holdKey = null;
    state.holdStart = 0;
    state.holdLastSeenAt = 0;
    state.pendingSwitchKey = null;
    state.pendingSwitchAt = 0;
    setProgress(0);
    if (state.confirmHandler && typeof state.confirmHandler.onProgress === 'function') {
      state.confirmHandler.onProgress(0, CONFIRM_HOLD_MS, 0);
    }
  }

  function updateStatusBanner() {
    if (state.poorLightWarned) {
      setStatusMessage(state.poorLightMessage || 'Lighting looks poor for reliable hand tracking.', false);
      return;
    }
    if (state.farHandWarned) {
      setStatusMessage('Hand is quite far from the camera — move a little closer for best accuracy.', false);
      return;
    }
    if (statusEl && !statusEl.classList.contains('is-err') && !statusEl.hidden) {
      setStatusMessage('', false);
    }
  }

  function processGestureFrame(rawGesture, landmarks, nowMs = performance.now(), rawScore = 1) {
    const inFlash = nowMs < state.actionFlashUntil;

    if (!landmarks || !landmarks.length) {
      state.palmLastY = null;
      state.smoothScrollVy = 0;
      state.pinchLatched = false;
      state.swipeHistory = [];
      state.farHandWarned = false;

      // Preserve active hold across brief tracking blips (< HOLD_GRACE_MS)
      const holdWithinGrace = state.holdKey && state.holdLastSeenAt && (nowMs - state.holdLastSeenAt) <= HOLD_GRACE_MS;
      if (holdWithinGrace) {
        setIndicatorMode('recovering');
        if (gestureLabelEl && !inFlash) gestureLabelEl.textContent = 'Tracking recovering… keep holding';
        return null;
      }

      resetHoldState();
      setIndicatorMode(state.poorLightWarned ? 'warn' : 'idle');
      if (gestureLabelEl && !inFlash) {
        gestureLabelEl.textContent = state.poorLightWarned
          ? 'Poor lighting or no hand detected'
          : 'No hand detected';
      }
      if (state.lastHandSeenAt && (nowMs - state.lastHandSeenAt) > 3000) {
        setStatusMessage('No hand detected. Center your hand in good lighting (~40–90 cm away).', false);
      }
      return null;
    }

    state.lastHandSeenAt = nowMs;
    const handScale = computeHandScale(landmarks);
    state.farHandWarned = handScale < 0.062;
    updateStatusBanner();

    const confidentGesture = (rawScore >= MIN_GESTURE_SCORE) ? rawGesture : 'None';
    const indexTip = landmarks[8];
    const thumbTip = landmarks[4];
    const palmCenter = landmarks[9] || landmarks[0];

    const pinchDist = (indexTip && thumbTip)
      ? Math.hypot(indexTip.x - thumbTip.x, indexTip.y - thumbTip.y)
      : 1;
    const pinchRatio = pinchDist / handScale;

    // Only allow pinch fallback when hand isn't making an open scroll palm, fist, victory, or thumb-up
    const allowPinchFallback = confidentGesture === 'None' || confidentGesture === 'Pointing_Up' || !confidentGesture;
    const pinchEnter = confidentGesture === 'Pinch' || (allowPinchFallback && pinchRatio < PINCH_ENTER_RATIO);
    const pinchHoldContinue = state.pinchLatched && allowPinchFallback && pinchRatio < PINCH_EXIT_RATIO;
    const isPinch = pinchEnter || pinchHoldContinue;
    state.pinchLatched = isPinch && confidentGesture !== 'Open_Palm' && confidentGesture !== 'Closed_Fist';

    // Move pointer ONLY on Pointing_Up or Pinch (never during Open_Palm scroll)
    if (indexTip && (confidentGesture === 'Pointing_Up' || isPinch)) {
      updatePointer(indexTip.x, indexTip.y);
    }

    // Horizontal swipe velocity check: ONLY when NOT pointing/pinching/holding discrete gestures
    const swipeEligible = confidentGesture === 'Open_Palm' || confidentGesture === 'None' || !confidentGesture;
    if (palmCenter && swipeEligible && !isPinch) {
      const mx = 1 - palmCenter.x;
      const my = palmCenter.y;
      state.swipeHistory.push({ t: nowMs, x: mx, y: my });
      state.swipeHistory = state.swipeHistory.filter(pt => (nowMs - pt.t) <= 440);
      if (nowMs >= state.cooldownUntil && state.swipeHistory.length >= 2) {
        const oldest = state.swipeHistory[0];
        const dx = mx - oldest.x;
        const dy = my - oldest.y;
        const dt = nowMs - oldest.t;
        if (dt >= 90 && Math.abs(dx) >= 0.20 && Math.abs(dy) < Math.abs(dx) * 0.65) {
          const swipeAction = dx > 0 ? 'swipe_next' : 'swipe_prev';
          state.swipeHistory = [];
          resetHoldState();
          state.palmLastY = null;
          state.smoothScrollVy = 0;
          state.cooldownUntil = nowMs + COOLDOWN_MS;
          setProgress(1);
          setTimeout(() => setProgress(0), 260);
          return performAction(swipeAction, nowMs);
        }
      }
    } else {
      state.swipeHistory = [];
    }

    // Continuous smooth open-palm scrolling (no 1-second hold; dead zone + smoothing + max speed cap)
    if (confidentGesture === 'Open_Palm' && !isPinch) {
      resetHoldState();
      if (pointerEl) pointerEl.hidden = true;
      if (hoverTarget) { hoverTarget.classList.remove('tl-hover'); hoverTarget = null; }
      setIndicatorMode('active');

      const py = palmCenter ? palmCenter.y : 0.5;
      if (state.palmLastY === null) {
        state.palmLastY = py;
        state.smoothScrollVy = 0;
        if (gestureLabelEl && !inFlash) gestureLabelEl.textContent = gestureTitle('scroll');
        return null;
      }

      const rawDy = py - state.palmLastY;
      state.palmLastY = py;
      const absDy = Math.abs(rawDy);
      const effectiveDy = absDy <= SCROLL_DEAD_ZONE ? 0 : (rawDy - Math.sign(rawDy) * SCROLL_DEAD_ZONE);
      state.smoothScrollVy = state.smoothScrollVy * (1 - SCROLL_SMOOTH_ALPHA) + effectiveDy * SCROLL_SMOOTH_ALPHA;

      const stepPx = Math.max(
        -SCROLL_MAX_PX,
        Math.min(SCROLL_MAX_PX, Math.round(state.smoothScrollVy * window.innerHeight * SCROLL_GAIN_SCALE * state.scrollSensitivity))
      );

      if (Math.abs(stepPx) >= 2) {
        scrollActiveContainer(stepPx);
        state.lastActionText = stepPx > 0 ? 'scroll_down' : 'scroll_up';
        if (gestureLabelEl && !inFlash) {
          gestureLabelEl.textContent = stepPx > 0 ? 'Open Palm · Scrolling down' : 'Open Palm · Scrolling up';
        }
        return true;
      }

      if (gestureLabelEl && !inFlash) gestureLabelEl.textContent = gestureTitle('scroll');
      return null;
    }

    state.palmLastY = null;
    state.smoothScrollVy = 0;

    // Discrete gesture mapping
    let actionKey = null;
    if (isPinch) {
      actionKey = 'pinch';
    } else if (confidentGesture === 'Swipe_Left') {
      actionKey = 'swipe_prev';
    } else if (confidentGesture === 'Swipe_Right') {
      actionKey = 'swipe_next';
    } else if (confidentGesture === 'Thumb_Up') {
      actionKey = 'thumbs_up';
    } else if (confidentGesture === 'Victory') {
      actionKey = 'victory';
    } else if (confidentGesture === 'Closed_Fist') {
      actionKey = 'closed_fist';
    } else if (confidentGesture === 'Pointing_Up') {
      resetHoldState();
      setIndicatorMode('active');
      if (gestureLabelEl && !inFlash) gestureLabelEl.textContent = gestureTitle('point');
      return null;
    }

    if (!actionKey) {
      // Hold grace across brief unclassified ("None" / <0.52 score) frames
      if (state.holdKey && state.holdLastSeenAt && (nowMs - state.holdLastSeenAt) <= HOLD_GRACE_MS) {
        setIndicatorMode('recovering');
        return null;
      }
      resetHoldState();
      setIndicatorMode('active');
      if (gestureLabelEl && !inFlash) {
        gestureLabelEl.textContent = confidentGesture && confidentGesture !== 'None' ? escHtml(confidentGesture) : 'Hand detected';
      }
      return null;
    }

    if (nowMs < state.cooldownUntil) {
      setIndicatorMode('cooldown');
      if (gestureLabelEl && !inFlash) gestureLabelEl.textContent = 'Ready again shortly…';
      setProgress(0);
      return null;
    }

    // Hold stabilization: tolerate brief 1-2 frame flicker before resetting active hold
    if (state.holdKey === null) {
      state.holdKey = actionKey;
      state.holdStart = nowMs;
      state.holdLastSeenAt = nowMs;
      state.pendingSwitchKey = null;
    } else if (state.holdKey === actionKey) {
      state.holdLastSeenAt = nowMs;
      state.pendingSwitchKey = null;
    } else {
      if (state.pendingSwitchKey !== actionKey) {
        state.pendingSwitchKey = actionKey;
        state.pendingSwitchAt = nowMs;
      }
      if ((nowMs - state.pendingSwitchAt) < HOLD_SWITCH_MS && (nowMs - state.holdLastSeenAt) <= HOLD_GRACE_MS) {
        return null; // wait before discarding existing hold on transient flicker
      }
      state.holdKey = actionKey;
      state.holdStart = nowMs;
      state.holdLastSeenAt = nowMs;
      state.pendingSwitchKey = null;
    }

    const activeKey = state.holdKey;
    const requiredHold = (activeKey === 'thumbs_up' && state.confirmHandler) ? CONFIRM_HOLD_MS : HOLD_MS;
    const elapsed = nowMs - state.holdStart;
    const ratio = Math.min(1, elapsed / requiredHold);
    setProgress(ratio);
    setIndicatorMode('holding');
    if (gestureLabelEl && !inFlash) gestureLabelEl.textContent = gestureTitle(activeKey);

    if (activeKey === 'thumbs_up' && state.confirmHandler && typeof state.confirmHandler.onProgress === 'function') {
      state.confirmHandler.onProgress(elapsed, Math.max(0, requiredHold - elapsed), ratio);
    }

    if (elapsed >= requiredHold) {
      resetHoldState();
      state.cooldownUntil = nowMs + COOLDOWN_MS;
      setProgress(1);
      setTimeout(() => setProgress(0), 260);
      return performAction(activeKey, nowMs);
    }

    return null;
  }

  function checkLighting() {
    if (!videoEl || videoEl.readyState < 2) return;
    if (!lumaCanvas) {
      lumaCanvas = document.createElement('canvas');
      lumaCanvas.width = 48;
      lumaCanvas.height = 36;
      lumaCtx = lumaCanvas.getContext('2d', { willReadFrequently: true });
    }
    if (!lumaCtx) return;
    lumaCtx.drawImage(videoEl, 0, 0, 48, 36);
    const data = lumaCtx.getImageData(0, 0, 48, 36).data;
    const count = 48 * 36;
    let total = 0;
    let sumSq = 0;
    for (let i = 0; i < data.length; i += 4) {
      const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      total += y;
      sumSq += y * y;
    }
    const avg = total / count;
    const variance = Math.max(0, (sumSq / count) - (avg * avg));
    const stdDev = Math.sqrt(variance);

    if (avg < 44) {
      state.poorLightWarned = true;
      state.poorLightMessage = 'Room looks too dark for reliable hand tracking. Please add light.';
    } else if (avg > 235 || stdDev < 14) {
      state.poorLightWarned = true;
      state.poorLightMessage = 'Bright glare or flat contrast detected. Avoid strong light directly behind your hand.';
    } else {
      state.poorLightWarned = false;
      state.poorLightMessage = '';
    }
    updateStatusBanner();
  }

  async function initRecognizer() {
    if (state.recognizerInitPromise) {
      try {
        return await state.recognizerInitPromise;
      } catch {
        state.recognizerInitPromise = null;
      }
    }
    state.recognizerInitPromise = (async () => {
      const vision = await import(TASKS_CDN);
      const resolver = await vision.FilesetResolver.forVisionTasks(WASM_ROOT);
      const commonOpts = {
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
        cannedGesturesClassifierOptions: {
          scoreThreshold: MIN_GESTURE_SCORE,
          maxResults: 2,
        },
      };
      try {
        return await vision.GestureRecognizer.createFromOptions(resolver, Object.assign({
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
        }, commonOpts));
      } catch {
        return await vision.GestureRecognizer.createFromOptions(resolver, Object.assign({
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
        }, commonOpts));
      }
    })();
    return state.recognizerInitPromise;
  }

  function loop() {
    if (!state.running) return;
    if (!state.pausedLoop && videoEl && videoEl.readyState >= 2 && state.recognizer) {
      const now = performance.now();
      if (now - state.lastFrameCheckAt > 900) {
        state.lastFrameCheckAt = now;
        checkLighting();
      }
      if (videoEl.currentTime !== state.lastVideoTime && (now - state.lastInferAt) >= INFER_INTERVAL_MS) {
        state.lastVideoTime = videoEl.currentTime;
        state.lastInferAt = now;
        try {
          const result = state.recognizer.recognizeForVideo(videoEl, now);
          const top = (result && result.gestures && result.gestures[0] && result.gestures[0][0]) || null;
          const topGesture = top ? top.categoryName : 'None';
          const topScore = top && typeof top.score === 'number' ? top.score : 1;
          const lm = (result && result.landmarks && result.landmarks[0]) ? result.landmarks[0] : null;
          processGestureFrame(topGesture, lm, now, topScore);
        } catch {
          // Transient inference error; keep loop resilient
        }
      }
    }
    state.rafId = requestAnimationFrame(loop);
  }

  function mapCameraError(err) {
    const name = (err && err.name) || '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return 'Camera permission was denied. Click the camera/lock icon in your address bar to allow access, or keep shopping with mouse/keyboard/touch.';
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
      return 'No compatible camera was detected on this device. You can keep shopping normally using mouse, keyboard, or touch.';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return 'Your camera is in use by another app or tab. Close it and click Start camera again.';
    }
    if (name === 'SecurityError') {
      return 'Camera access requires localhost or HTTPS. Open the site via http://localhost/thread/ or use mouse/touch.';
    }
    return 'Could not start camera or load gesture recognizer. Mouse, keyboard, and touch still work normally.';
  }

  async function requestCameraStream() {
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 30, max: 30 } },
        audio: false,
      });
    } catch (err) {
      if (err && err.name === 'OverconstrainedError') {
        return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      throw err;
    }
  }

  async function start() {
    if (state.running) return { ok: true };

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      const msg = 'Touchless Shopping is not supported in this browser (camera API unavailable). Mouse, keyboard, and touch work normally.';
      toastMsg(msg, 'error');
      state.errorMessage = msg;
      emitStatus();
      return { ok: false, error: msg };
    }

    ensureHud();
    setIndicatorMode('idle');
    setStatusMessage('Requesting camera permission…', false);

    try {
      const stream = await requestCameraStream();
      state.stream = stream;
      stream.getVideoTracks().forEach(track => {
        track.addEventListener('ended', () => {
          if (!state.running) return;
          stop(false);
          const msg = 'Camera was disconnected. Click Start camera to reconnect, or continue with mouse/touch.';
          state.errorMessage = msg;
          emitStatus();
          toastMsg(msg, 'error');
        }, { once: true });
      });

      if (videoEl) {
        videoEl.srcObject = stream;
        await videoEl.play().catch(() => {});
      }
      if (gestureLabelEl) gestureLabelEl.textContent = 'Loading MediaPipe model…';
      setStatusMessage('Loading hand gesture model…', false);

      try {
        state.recognizer = await initRecognizer();
      } catch {
        state.recognizerInitPromise = null;
        throw new Error('MEDIAPIPE_LOAD_FAILED');
      }

      state.running = true;
      state.lastHandSeenAt = performance.now();
      state.lastInferAt = 0;
      sessionStorage.setItem(ACTIVE_KEY, '1');
      setIndicatorMode('active');
      if (gestureLabelEl) gestureLabelEl.textContent = 'Show your hand (~40–90 cm)';
      setStatusMessage('', false);
      emitStatus();
      state.rafId = requestAnimationFrame(loop);
      return { ok: true };
    } catch (err) {
      const msg = err && err.message === 'MEDIAPIPE_LOAD_FAILED'
        ? 'Could not load MediaPipe Gesture Recognizer. Check your internet connection or continue with mouse/touch.'
        : mapCameraError(err);
      stop(false);
      state.errorMessage = msg;
      emitStatus();
      toastMsg(msg, 'error');
      return { ok: false, error: msg };
    }
  }

  function stop(clearError = true) {
    state.running = false;
    if (state.rafId) { cancelAnimationFrame(state.rafId); state.rafId = 0; }
    if (state.stream) {
      state.stream.getTracks().forEach(t => { try { t.stop(); } catch {} });
      state.stream = null;
    }
    if (videoEl) videoEl.srcObject = null;
    if (state.recognizer && typeof state.recognizer.close === 'function') {
      try { state.recognizer.close(); } catch {}
    }
    state.recognizer = null;
    state.recognizerInitPromise = null;
    resetHoldState();
    state.palmLastY = null;
    state.smoothScrollVy = 0;
    state.pinchLatched = false;
    state.swipeHistory = [];
    state.poorLightWarned = false;
    state.farHandWarned = false;
    sessionStorage.removeItem(ACTIVE_KEY);
    removeHud();
    if (clearError) state.errorMessage = '';
    emitStatus();
  }

  // Test helper: mounts HUD cleanly without requiring live webcam frames
  function startVirtualTestSession() {
    ensureHud();
    state.running = true;
    state.lastHandSeenAt = performance.now();
    sessionStorage.setItem(ACTIVE_KEY, '1');
    setIndicatorMode('active');
    if (gestureLabelEl) gestureLabelEl.textContent = 'Test session active';
    setStatusMessage('', false);
    emitStatus();
  }

  window.ThreadTouchless = {
    start,
    stop,
    isActive: () => state.running || sessionStorage.getItem(ACTIVE_KEY) === '1',
    getState: () => ({
      running: state.running,
      pointerX: state.pointerX,
      pointerY: state.pointerY,
      scrollSensitivity: state.scrollSensitivity,
      lastAction: state.lastActionText,
      error: state.errorMessage,
      hasHud: !!document.getElementById('touchlessHud'),
      hasPointer: !!document.getElementById('tlPointer'),
    }),
    onStatusChange: fn => { state.onStatusChange = fn; },
    setScrollSensitivity,
    setConfirmationHandler: h => { state.confirmHandler = h || null; },
    processGestureFrame,
    setTestLoopPaused: v => { state.pausedLoop = !!v; },
    startVirtualTestSession,
    HOLD_MS,
    COOLDOWN_MS,
  };

  if (sessionStorage.getItem(ACTIVE_KEY) === '1' && !(document.body && document.body.classList.contains('admin'))) {
    start();
  }
})();
