// Persistent storage adapter for PenDouyin (X6 Pro Falcon jsapi.storage).
// Object form getStorage({key}) / setStorage({key, data}) required on X6 Pro.
// SECURITY: Cookies/tokens are stored locally only and MUST NEVER be logged.

const MEMORY = {};

export const KEYS = {
  session: 'dy_session',
  settings: 'dy_settings',
  history: 'dy_history',
  searchHistory: 'dy_search_history'
};

function getSetPair(key) {
  const f = typeof $falcon !== 'undefined' ? $falcon : null;
  const s = f && f.jsapi && f.jsapi.storage;
  if (!s) return null;
  if (typeof s.getStorage === 'function' && typeof s.setStorage === 'function') {
    return {
      get: function () { return s.getStorage({ key: key }); },
      set: function (v) { return s.setStorage({ key: key, data: v }); }
    };
  }
  return null;
}

export function normalizeStoredValue(result) {
  if (result == null) return '';
  if (typeof result === 'object') {
    if (typeof result.data === 'string') return result.data;
    if (typeof result.value === 'string') return result.value;
    return '';
  }
  return typeof result === 'string' ? result : '';
}

function withTimeout(p, ms) {
  let timer = 0;
  const timeout = new Promise(function (resolve) {
    timer = setTimeout(function () { resolve({ __timeout: true }); }, ms);
  });
  return Promise.race([p, timeout]).then(function (r) {
    clearTimeout(timer);
    return r;
  });
}

async function rawGet(key) {
  const mem = typeof MEMORY[key] === 'string' ? MEMORY[key] : '';
  const pair = getSetPair(key);
  if (!pair) return mem;
  try {
    const r = await withTimeout(pair.get(), 4000);
    if (r && r.__timeout) {
      logWarn('[douyin] storage get timeout: ' + key);
      return mem;
    }
    const v = normalizeStoredValue(r);
    if (v) {
      MEMORY[key] = v;
      return v;
    }
    return mem;
  } catch (e) {
    logWarn('[douyin] storage get err: ' + key);
    return mem;
  }
}

let writeChain = Promise.resolve();

function rawSet(key, value) {
  const run = async function () {
    MEMORY[key] = value;
    const pair = getSetPair(key);
    if (!pair) return;
    try {
      await withTimeout(pair.set(value), 3000);
    } catch (e) {
      logWarn('[douyin] storage set err: ' + key);
    }
  };
  writeChain = writeChain.then(run, run);
  return writeChain;
}

export function logWarn(msg) {
  try {
    console.warn(String(msg == null ? '' : msg));
  } catch (e) { /* ignore */ }
}

export async function getJson(key, fallback) {
  const raw = await rawGet(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (e) {
    logWarn('[douyin] storage JSON bad: ' + key);
    return fallback;
  }
}

export function setJson(key, obj) {
  return rawSet(key, JSON.stringify(obj));
}

export async function getString(key, fallback) {
  const raw = await rawGet(key);
  return raw || fallback;
}

export function setString(key, value) {
  return rawSet(key, String(value == null ? '' : value));
}

let _cookieDebounceTimer = 0;
let _pendingCookieMap = null;
let _lastSavedCookieJson = '';

export function saveCookies(cookieMap) {
  if (_cookieDebounceTimer) {
    clearTimeout(_cookieDebounceTimer);
    _cookieDebounceTimer = 0;
  }
  _pendingCookieMap = null;
  const map = cookieMap || {};
  _lastSavedCookieJson = JSON.stringify(map);
  return setJson(KEYS.session, { version: 1, updatedAt: Date.now(), cookies: map });
}

export function saveCookiesDebounced(cookieMap, delayMs) {
  const map = cookieMap || {};
  const serialized = JSON.stringify(map);
  if (serialized === _lastSavedCookieJson) return;
  _pendingCookieMap = map;
  if (_cookieDebounceTimer) clearTimeout(_cookieDebounceTimer);
  _cookieDebounceTimer = setTimeout(function () {
    _cookieDebounceTimer = 0;
    const toSave = _pendingCookieMap;
    _pendingCookieMap = null;
    if (!toSave) return;
    const s = JSON.stringify(toSave);
    if (s === _lastSavedCookieJson) return;
    _lastSavedCookieJson = s;
    setJson(KEYS.session, { version: 1, updatedAt: Date.now(), cookies: toSave });
  }, delayMs || 2500);
}

export function flushPendingCookies() {
  if (_cookieDebounceTimer) {
    clearTimeout(_cookieDebounceTimer);
    _cookieDebounceTimer = 0;
  }
  if (!_pendingCookieMap) return Promise.resolve();
  const toSave = _pendingCookieMap;
  _pendingCookieMap = null;
  return saveCookies(toSave);
}

export async function loadCookies() {
  const data = await getJson(KEYS.session, null);
  if (!data || typeof data !== 'object') return {};
  if (data.cookies && typeof data.cookies === 'object') return data.cookies;
  return {};
}

export async function loadHistory() {
  const list = await getJson(KEYS.history, []);
  return Array.isArray(list) ? list : [];
}

export function saveHistory(list) {
  const arr = Array.isArray(list) ? list.slice(0, 40) : [];
  return setJson(KEYS.history, arr);
}

export async function loadSearchHistory() {
  const list = await getJson(KEYS.searchHistory, []);
  return Array.isArray(list) ? list.filter(function (s) { return typeof s === 'string' && s.trim(); }).slice(0, 12) : [];
}

export function saveSearchHistory(list) {
  const arr = Array.isArray(list) ? list.filter(function (s) { return typeof s === 'string' && s.trim(); }).slice(0, 12) : [];
  return setJson(KEYS.searchHistory, arr);
}
