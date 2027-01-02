// Pure JS long-press 2x speed & slide-down lock/unlock gesture state machine.
// QuickJS 20200705 compatible (no BigInt, no optional chaining, no nullish coalescing, no DOM deps).

export const LONG_PRESS_MS = 380;
export const MOVE_CANCEL_PX = 18;
export const SLIDE_LOCK_DY = 28;
export const SUPPRESS_CLICK_MS = 380;
export const DUP_EVENT_MS = 45;

export function canUseSpeed2x(ctx) {
  if (!ctx) return false;
  if (ctx.mode !== 'play') return false;
  if (!ctx.itemId || ctx.isImages) return false;
  if (ctx.playState !== 'playing') return false;
  if (ctx.hasModal) return false;
  return true;
}

export function extractTouchPoint(e) {
  const changed = e && e.changedTouches;
  const touches = e && e.touches;
  const t = (changed && changed.length > 0)
    ? changed[0]
    : ((touches && touches.length > 0) ? touches[0] : null);
  if (!t) return { x: NaN, y: NaN, valid: false };
  const x = Number(t.pageX);
  const y = Number(t.pageY);
  return {
    x: isFinite(x) ? x : NaN,
    y: isFinite(y) ? y : NaN,
    valid: isFinite(x) || isFinite(y)
  };
}

export function exceedsMoveCancel(startX, startY, curX, curY, threshold) {
  const lim = Number(threshold) > 0 ? Number(threshold) : MOVE_CANCEL_PX;
  const dx = (isFinite(startX) && isFinite(curX)) ? (curX - startX) : 0;
  const dy = (isFinite(startY) && isFinite(curY)) ? (curY - startY) : 0;
  return (dx * dx + dy * dy) > (lim * lim);
}

export function isSlideDownReady(startY, curY, threshold) {
  const lim = Number(threshold) > 0 ? Number(threshold) : SLIDE_LOCK_DY;
  if (!isFinite(startY) || !isFinite(curY)) return false;
  return (curY - startY) >= lim;
}

export function speedPromptTexts(state) {
  if (!state || !state.pressing) {
    return { badgeText: '', promptText: '', subText: '' };
  }
  if (state.pressMode === 'unlock') {
    return {
      badgeText: state.slideReady ? '松手取消 2.0x' : '2.0x 已锁定',
      promptText: '下滑松手取消二倍速',
      subText: state.slideReady ? '松手恢复 1.0x 播放' : '松手保持 2.0x 锁定'
    };
  }
  return {
    badgeText: state.slideReady ? '松手锁定 2.0x' : '2.0x 倍速播放中',
    promptText: '下滑松手锁定二倍速',
    subText: state.slideReady ? '松手持续 2.0x 播放' : '松手恢复 1.0x 播放'
  };
}

export function createSpeedGesture(options) {
  const opts = options || {};
  const canTrigger = typeof opts.canTrigger === 'function' ? opts.canTrigger : function () { return true; };
  const onRateChange = typeof opts.onRateChange === 'function' ? opts.onRateChange : function () {};
  const onStateChange = typeof opts.onStateChange === 'function' ? opts.onStateChange : function () {};
  const nowFn = typeof opts.now === 'function' ? opts.now : function () { return Date.now(); };
  const setTimerFn = typeof opts.setTimer === 'function' ? opts.setTimer : function (fn, ms) { return setTimeout(fn, ms); };
  const clearTimerFn = typeof opts.clearTimer === 'function' ? opts.clearTimer : function (id) { clearTimeout(id); };

  const longPressMs = Number(opts.longPressMs) > 0 ? Number(opts.longPressMs) : LONG_PRESS_MS;
  const moveCancelPx = Number(opts.moveCancelPx) > 0 ? Number(opts.moveCancelPx) : MOVE_CANCEL_PX;
  const slideLockDy = Number(opts.slideLockDy) > 0 ? Number(opts.slideLockDy) : SLIDE_LOCK_DY;
  const suppressClickMs = Number(opts.suppressClickMs) > 0 ? Number(opts.suppressClickMs) : SUPPRESS_CLICK_MS;
  const dupEventMs = Number(opts.dupEventMs) > 0 ? Number(opts.dupEventMs) : DUP_EVENT_MS;

  let timerId = 0;
  let pending = false;
  let pressing = false;
  let locked = false;
  let slideReady = false;
  let pressMode = '';
  let rate = 1;

  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let lastStartAt = 0;
  let lastEndAt = 0;
  let lastEndHandled = false;
  let lastEndAction = '';
  let suppressClickUntil = 0;

  function snapshot() {
    return {
      active: rate === 2,
      rate: rate,
      pressing: pressing,
      locked: locked,
      slideReady: slideReady,
      pressMode: pressMode
    };
  }

  function emitState() {
    onStateChange(snapshot());
  }

  function clearPendingTimer() {
    if (timerId) {
      clearTimerFn(timerId);
      timerId = 0;
    }
    pending = false;
  }

  function setRateIfChanged(nextRate, applyRate) {
    const normalized = nextRate >= 1.5 ? 2 : 1;
    if (rate === normalized) return false;
    rate = normalized;
    if (applyRate !== false) {
      onRateChange(rate);
    }
    return true;
  }

  function onLongPressFired() {
    timerId = 0;
    if (!pending) return;
    pending = false;
    if (!canTrigger()) return;

    pressing = true;
    pressMode = locked ? 'unlock' : 'lock';
    slideReady = isSlideDownReady(startY, lastY, slideLockDy);
    setRateIfChanged(2, true);
    emitState();
  }

  function onTouchStart(e) {
    const t = nowFn();
    const pt = extractTouchPoint(e);
    if (!pt.valid) return { armed: false, duplicate: false };
    const x = isFinite(pt.x) ? pt.x : 0;
    const y = isFinite(pt.y) ? pt.y : 0;

    // Deduplicate bubbled touchstart on parent/child elements within the same touch event
    if ((pending || pressing) && (t - lastStartAt <= dupEventMs)) {
      if (Math.abs(x - startX) <= 4 && Math.abs(y - startY) <= 4) {
        return { armed: false, duplicate: true };
      }
    }

    // A brand new touch starts: clear any leftover click suppression window immediately
    suppressClickUntil = 0;

    // Safety settle if a previous pressing touch missed touchend/touchcancel
    if (pressing) {
      pressing = false;
      pressMode = '';
      slideReady = false;
      if (!locked) {
        setRateIfChanged(1, true);
      }
      emitState();
    }
    clearPendingTimer();

    if (!canTrigger()) {
      return { armed: false, duplicate: false };
    }

    startX = x;
    startY = y;
    lastX = x;
    lastY = y;
    lastStartAt = t;
    pending = true;
    timerId = setTimerFn(onLongPressFired, longPressMs);
    return { armed: true, duplicate: false };
  }

  function onTouchMove(e) {
    if (!pending && !pressing) {
      return { cancelled: false, pressing: false, slideReady: false };
    }
    const pt = extractTouchPoint(e);
    if (!pt.valid) {
      return { cancelled: false, pressing: pressing, slideReady: slideReady };
    }
    if (isFinite(pt.x)) lastX = pt.x;
    if (isFinite(pt.y)) lastY = pt.y;

    if (pending) {
      if (exceedsMoveCancel(startX, startY, lastX, lastY, moveCancelPx)) {
        clearPendingTimer();
        return { cancelled: true, pressing: false, slideReady: false };
      }
      return { cancelled: false, pressing: false, slideReady: false };
    }

    // Active 2x long-press: track slide-down threshold for live visual feedback
    const nextReady = isSlideDownReady(startY, lastY, slideLockDy);
    if (nextReady !== slideReady) {
      slideReady = nextReady;
      emitState();
    }
    return { cancelled: false, pressing: true, slideReady: slideReady };
  }

  function onTouchEnd(e) {
    const t = nowFn();

    // Deduplicate bubbled touchend within the same lift
    if (!pending && !pressing && lastEndAt > 0 && (t - lastEndAt <= dupEventMs)) {
      return {
        handled: lastEndHandled,
        duplicate: true,
        action: lastEndAction,
        rateChanged: false,
        rate: rate
      };
    }

    if (pending) {
      clearPendingTimer();
      lastEndAt = t;
      lastEndHandled = false;
      lastEndAction = 'none';
      return { handled: false, duplicate: false, action: 'none', rateChanged: false, rate: rate };
    }

    if (!pressing) {
      lastEndAt = t;
      lastEndHandled = false;
      lastEndAction = 'none';
      return { handled: false, duplicate: false, action: 'none', rateChanged: false, rate: rate };
    }

    const pt = extractTouchPoint(e);
    const endY = isFinite(pt.y) ? pt.y : lastY;
    const slidDown = isSlideDownReady(startY, endY, slideLockDy);
    const mode = pressMode;

    pressing = false;
    pressMode = '';
    slideReady = false;
    suppressClickUntil = t + suppressClickMs;

    let action = 'released';
    let rateChanged = false;
    if (mode === 'unlock') {
      if (slidDown) {
        locked = false;
        rateChanged = setRateIfChanged(1, true);
        action = 'unlocked';
      } else {
        locked = true;
        rateChanged = setRateIfChanged(2, true);
        action = 'kept_locked';
      }
    } else {
      if (slidDown) {
        locked = true;
        rateChanged = setRateIfChanged(2, true);
        action = 'locked';
      } else {
        locked = false;
        rateChanged = setRateIfChanged(1, true);
        action = 'released';
      }
    }

    lastEndAt = t;
    lastEndHandled = true;
    lastEndAction = action;
    emitState();
    return {
      handled: true,
      duplicate: false,
      action: action,
      rateChanged: rateChanged,
      rate: rate
    };
  }

  function onTouchCancel() {
    const t = nowFn();
    if (pending) {
      clearPendingTimer();
      return { handled: false, rateChanged: false, rate: rate };
    }
    if (!pressing) {
      return { handled: false, rateChanged: false, rate: rate };
    }
    const mode = pressMode;
    pressing = false;
    pressMode = '';
    slideReady = false;
    suppressClickUntil = t + suppressClickMs;

    let rateChanged = false;
    if (mode === 'lock') {
      locked = false;
      rateChanged = setRateIfChanged(1, true);
    } else {
      locked = true;
      rateChanged = setRateIfChanged(2, true);
    }
    emitState();
    return { handled: true, rateChanged: rateChanged, rate: rate };
  }

  function isClickSuppressed() {
    if (!suppressClickUntil) return false;
    const t = nowFn();
    if (t <= suppressClickUntil) return true;
    suppressClickUntil = 0;
    return false;
  }

  function reset(resetOpts) {
    const ro = resetOpts || {};
    clearPendingTimer();
    const hadState = pressing || locked || slideReady || pressMode !== '' || rate !== 1;
    pressing = false;
    locked = false;
    slideReady = false;
    pressMode = '';
    suppressClickUntil = 0;
    lastEndHandled = false;
    lastEndAction = '';
    const rateChanged = setRateIfChanged(1, ro.applyRate !== false);
    if (hadState || rateChanged) {
      emitState();
    }
    return { rateChanged: rateChanged, rate: rate };
  }

  function clearTimerOnly() {
    clearPendingTimer();
  }

  function dispose() {
    clearPendingTimer();
    pressing = false;
    locked = false;
    slideReady = false;
    pressMode = '';
    rate = 1;
    suppressClickUntil = 0;
  }

  return {
    getState: snapshot,
    onTouchStart: onTouchStart,
    onTouchMove: onTouchMove,
    onTouchEnd: onTouchEnd,
    onTouchCancel: onTouchCancel,
    isClickSuppressed: isClickSuppressed,
    clearTimerOnly: clearTimerOnly,
    reset: reset,
    dispose: dispose
  };
}
