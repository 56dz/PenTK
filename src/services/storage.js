// Persistent storage adapter for PenDouyin (X6 Pro Falcon jsapi.storage).
// Object form getStorage({key}) / setStorage({key, data}) required on X6 Pro.
// SECURITY: Cookies/tokens are stored locally only and MUST NEVER be logged.

const MEMORY = {};

export const KEYS = {
  session: 'dy_session',
  settings: 'dy_settings',
  history: 'dy_history',
  searchHistory: 'dy_search_history',
  mobileDevice: 'dy_mobile_device',
  portraitSeen: 'dy_portrait_seen'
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
  MEMORY[key] = value;
  const run = async function () {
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
let _pendingCookieJson = '';
let _lastSavedCookieJson = '';

export function saveCookies(cookieMap) {
  if (_cookieDebounceTimer) {
    clearTimeout(_cookieDebounceTimer);
    _cookieDebounceTimer = 0;
  }
  const reuseJson = _pendingCookieJson && _pendingCookieMap === cookieMap ? _pendingCookieJson : '';
  _pendingCookieMap = null;
  _pendingCookieJson = '';
  const map = cookieMap || {};
  _lastSavedCookieJson = reuseJson || JSON.stringify(map);
  return setJson(KEYS.session, { version: 1, updatedAt: Date.now(), cookies: map });
}

export function saveCookiesDebounced(cookieMap, delayMs) {
  const map = cookieMap || {};
  const serialized = JSON.stringify(map);
  if (serialized === _lastSavedCookieJson) {
    if (_cookieDebounceTimer) {
      clearTimeout(_cookieDebounceTimer);
      _cookieDebounceTimer = 0;
    }
    _pendingCookieMap = null;
    _pendingCookieJson = '';
    return;
  }
  _pendingCookieMap = map;
  _pendingCookieJson = serialized;
  if (_cookieDebounceTimer) clearTimeout(_cookieDebounceTimer);
  _cookieDebounceTimer = setTimeout(function () {
    _cookieDebounceTimer = 0;
    const toSave = _pendingCookieMap;
    const s = _pendingCookieJson;
    _pendingCookieMap = null;
    _pendingCookieJson = '';
    if (!toSave) return;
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
  const serialized = _pendingCookieJson;
  _pendingCookieMap = null;
  _pendingCookieJson = '';
  _lastSavedCookieJson = serialized || JSON.stringify(toSave);
  return setJson(KEYS.session, { version: 1, updatedAt: Date.now(), cookies: toSave });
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

const PORTRAIT_SEEN_LIMIT = 200;

function validateMobileDevice(dev) {
  if (!dev || typeof dev !== 'object') return null;
  const deviceId = typeof dev.deviceId === 'string' ? dev.deviceId.trim() : '';
  const iid = typeof dev.iid === 'string' ? dev.iid.trim() : '';
  const openudid = typeof dev.openudid === 'string' ? dev.openudid.trim().toLowerCase() : '';
  if (!/^\d{10,25}$/.test(deviceId)) return null;
  if (!/^\d{10,25}$/.test(iid)) return null;
  if (!/^[0-9a-f]{8,32}$/.test(openudid)) return null;
  return {
    deviceId: deviceId,
    iid: iid,
    openudid: openudid
  };
}

function normalizePortraitSeenIds(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return [];
  const seen = {};
  const rev = [];
  for (let i = ids.length - 1; i >= 0; i--) {
    const raw = ids[i];
    if (typeof raw !== 'string') continue;
    const id = raw.trim();
    if (!id || seen[id]) continue;
    seen[id] = true;
    rev.push(id);
    if (rev.length >= PORTRAIT_SEEN_LIMIT) break;
  }
  rev.reverse();
  return rev;
}

export async function loadMobileDevice() {
  const data = await getJson(KEYS.mobileDevice, null);
  return validateMobileDevice(data);
}

export function saveMobileDevice(dev) {
  const clean = validateMobileDevice(dev);
  if (!clean) return Promise.resolve();
  return setJson(KEYS.mobileDevice, clean);
}

export async function loadPortraitSeen() {
  const list = await getJson(KEYS.portraitSeen, []);
  return normalizePortraitSeenIds(list);
}

export function savePortraitSeen(ids) {
  return setJson(KEYS.portraitSeen, normalizePortraitSeenIds(ids));
}
