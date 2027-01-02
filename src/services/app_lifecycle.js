// Module-level lifecycle bridge so app.js onHide() always tears down the KMS video plane
// even when page-level onHide()/onUnload() are not invoked by the firmware.

let _onAppHide = null;
let _onAppShow = null;
let _setViewPort = null;
let _lastViewPortW = 0;

export function registerViewPortSetter(fn, initialWidth) {
  _setViewPort = typeof fn === 'function' ? fn : null;
  _lastViewPortW = Math.round(Number(initialWidth) || 0);
}

export function applyAppViewPort(width) {
  const w = Math.round(Number(width) || 0);
  if (!w || w === _lastViewPortW || !_setViewPort) return false;
  _lastViewPortW = w;
  try {
    _setViewPort(w);
    return true;
  } catch (e) {
    return false;
  }
}

export function registerAppLifecycle(handlers) {
  const h = handlers || {};
  _onAppHide = typeof h.onHide === 'function' ? h.onHide : null;
  _onAppShow = typeof h.onShow === 'function' ? h.onShow : null;
}

export function unregisterAppLifecycle() {
  _onAppHide = null;
  _onAppShow = null;
}

export function dispatchAppHide() {
  if (_onAppHide) {
    try { _onAppHide(); } catch (e) { /* ignore */ }
  }
}

export function dispatchAppShow() {
  if (_onAppShow) {
    try { _onAppShow(); } catch (e) { /* ignore */ }
  }
}
