// QuickShade (X6 Pro Control Center) local notification & deep-link bridge for PenDouyin.
// QuickJS 20200705 compatible: no BigInt, no optional chaining, no nullish coalescing, no Node globals.
import { dyHttpRequest } from './douyin/http.js';
import {
  isConvUnread,
  formatImMessageText,
  resolveImPeer
} from './douyin/normalize.js';

export function stripEmoji(str) {
  const s = String(str == null ? '' : str);
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      if (i + 1 < s.length) {
        const lo = s.charCodeAt(i + 1);
        if (lo >= 0xdc00 && lo <= 0xdfff) {
          const cp = 0x10000 + ((c - 0xd800) << 10) + (lo - 0xdc00);
          i++;
          if (cp >= 0x20000 && cp <= 0x3ffff) {
            out += s.charAt(i - 1) + s.charAt(i);
          }
          continue;
        }
      }
      continue;
    }
    if (c >= 0xdc00 && c <= 0xdfff) continue;
    if (c >= 0x2300 && c <= 0x23ff) continue;
    if (c >= 0x2600 && c <= 0x27bf) continue;
    if (c >= 0x2b00 && c <= 0x2bff) continue;
    if (c === 0xfe0f || c === 0x200d || c === 0x20e3) continue;
    out += s.charAt(i);
  }
  return out;
}

export const QUICKSHADE_BASE_URL = 'http://127.0.0.1:19527';
export const DOUYIN_APP_ID = '8002026122400001';
export const DOUYIN_APP_NAME = '抖音';
export const DOUYIN_APP_ICON_FILE = 'app_icon_note.png';
export const DOUYIN_DEFAULT_APP_ICON_PATH = '/userdisk/miniapp/data/mini_app/pkg/' + DOUYIN_APP_ID + '/a/' + DOUYIN_APP_ICON_FILE;

const DEFAULT_TIMEOUT_MS = 1500;
const FAIL_BACKOFF_MS = 15000;
const MAX_PUSH_ITEMS = 20;

let _lastSyncSig = null;
let _lastFailAt = 0;
let _cachedAppIconPath = '';
let _cachedGlobalMod = null;
let _globalLoadTried = false;
let _globalLoadPromise = null;

function joinAppPath(baseDir, fileName) {
  const dir = String(baseDir || '').replace(/\/+$/, '');
  if (!dir) return '';
  return dir + '/' + fileName;
}

function resolveFileExistsFn(mod) {
  if (!mod || typeof mod !== 'object') return null;
  if (typeof mod.fileExists === 'function') {
    return function (p) { return mod.fileExists(p); };
  }
  if (typeof mod.Global === 'function') {
    try {
      const inst = new mod.Global();
      if (inst && typeof inst.fileExists === 'function') {
        return function (p) { return inst.fileExists(p); };
      }
    } catch (e) { /* ignore */ }
  }
  return null;
}

function getSyncFileExistsFn() {
  const f = typeof $falcon !== 'undefined' ? $falcon : null;
  if (f) {
    const jsapi = f.jsapi;
    if (jsapi) {
      const fn1 = resolveFileExistsFn(jsapi.global);
      if (fn1) return fn1;
      const fn2 = resolveFileExistsFn(jsapi.fs);
      if (fn2) return fn2;
    }
    const fn3 = resolveFileExistsFn(f.global);
    if (fn3) return fn3;
  }
  if (_cachedGlobalMod) {
    const fn4 = resolveFileExistsFn(_cachedGlobalMod);
    if (fn4) return fn4;
  }
  if (typeof global !== 'undefined' && global && typeof global.fileExists === 'function') {
    return function (p) { return global.fileExists(p); };
  }
  if (typeof globalThis !== 'undefined' && globalThis && typeof globalThis.fileExists === 'function') {
    return function (p) { return globalThis.fileExists(p); };
  }
  return null;
}

function isSyncFilePresent(fn, filePath) {
  try {
    const r = fn(filePath);
    if (r === true || r === 1) return true;
    if (r && typeof r === 'object' && typeof r.then !== 'function' && r.exists === true) {
      return true;
    }
  } catch (e) { /* ignore */ }
  return false;
}

async function warmGlobalModule() {
  if (_cachedAppIconPath || _globalLoadTried) return;
  const f = typeof $falcon !== 'undefined' ? $falcon : null;
  if (!f) return;
  if (_globalLoadPromise) {
    await _globalLoadPromise;
    return;
  }
  _globalLoadPromise = (async function () {
    try {
      const mod = await import('global');
      _cachedGlobalMod = (mod && mod.default) ? mod.default : (mod || null);
    } catch (e) {
      _cachedGlobalMod = null;
    }
    _globalLoadTried = true;
  })();
  await _globalLoadPromise;
}

export function resetDouyinAppIconCache() {
  _cachedAppIconPath = '';
  _cachedGlobalMod = null;
  _globalLoadTried = false;
  _globalLoadPromise = null;
}

export function resolveDouyinAppIconPath() {
  if (_cachedAppIconPath) return _cachedAppIconPath;
  const f = typeof $falcon !== 'undefined' ? $falcon : null;
  try {
    if (f && f.env && typeof f.env === 'object') {
      const env = f.env;
      const base = env.appPath || env.installPath || env.pkgPath || '';
      if (base && typeof base === 'string') {
        const joined = joinAppPath(base, DOUYIN_APP_ICON_FILE);
        if (joined) {
          _cachedAppIconPath = joined;
          return _cachedAppIconPath;
        }
      }
    }
  } catch (e) { /* ignore */ }

  const existsFn = getSyncFileExistsFn();
  if (existsFn) {
    const candidates = [
      '/userdisk/miniapp/data/mini_app/pkg/' + DOUYIN_APP_ID + '/a/' + DOUYIN_APP_ICON_FILE,
      '/userdisk/miniapp/data/mini_app/pkg/' + DOUYIN_APP_ID + '/b/' + DOUYIN_APP_ICON_FILE
    ];
    for (let i = 0; i < candidates.length; i++) {
      if (isSyncFilePresent(existsFn, candidates[i])) {
        _cachedAppIconPath = candidates[i];
        return _cachedAppIconPath;
      }
    }
    return '';
  }

  return '';
}

function safeDecode(val) {
  const s = String(val || '');
  try {
    return decodeURIComponent(s.replace(/\+/g, ' '));
  } catch (e) {
    return s;
  }
}

function parseQueryString(qs) {
  const out = {};
  const raw = String(qs || '').replace(/^\?/, '');
  if (!raw) return out;
  const parts = raw.split('&');
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part) continue;
    const eq = part.indexOf('=');
    const k = safeDecode(eq >= 0 ? part.slice(0, eq) : part).trim();
    const v = eq >= 0 ? safeDecode(part.slice(eq + 1)) : '';
    if (k) out[k] = v;
  }
  return out;
}

export function buildDouyinMsgAddress(convId, peerUid) {
  let url = 'falcon://' + DOUYIN_APP_ID + '/index?tab=im&convId=' + encodeURIComponent(String(convId || ''));
  if (peerUid) {
    url += '&uid=' + encodeURIComponent(String(peerUid));
  }
  return url;
}

export function parseDouyinLaunchAddress(address) {
  const raw = String(address || '').trim();
  if (!raw) return null;
  const m = raw.match(/^falcon:\/\/([^/?#]+)(\/[^?#]*)?(?:\?([^#]*))?$/i);
  if (!m) return null;
  if (String(m[1] || '') !== DOUYIN_APP_ID) return null;
  const params = parseQueryString(m[3] || '');
  const tab = String(params.tab || '').trim();
  const convId = String(params.convId || '').trim();
  const uid = String(params.uid || '').trim();
  if (!tab && !convId) return null;
  return {
    tab: tab,
    convId: convId,
    uid: uid
  };
}

function normalizeTsMs(ts, fallbackMs) {
  const n = Number(ts) || 0;
  if (n <= 0) return fallbackMs;
  if (n < 1000000000000) return Math.round(n * 1000);
  return Math.round(n);
}

function cleanSingleLine(text, fallback) {
  const s = stripEmoji(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  return s || fallback;
}

export function conversationsToQuickShadeItems(conversations, opts) {
  if (!Array.isArray(conversations) || conversations.length === 0) return [];
  const o = opts || {};
  const selfUid = String(o.selfUid || '');
  const localReadIdxMap = (o.localReadIdxMap && typeof o.localReadIdxMap === 'object') ? o.localReadIdxMap : null;
  const nowMs = typeof o.nowMs === 'number' && isFinite(o.nowMs) && o.nowMs > 0 ? Math.round(o.nowMs) : Date.now();
  const maxItems = (typeof o.maxItems === 'number' && o.maxItems > 0) ? Math.floor(o.maxItems) : MAX_PUSH_ITEMS;
  const appIcon = (typeof o.appIcon === 'string' && o.appIcon.trim()) ? o.appIcon.trim() : resolveDouyinAppIconPath();

  const items = [];
  for (let i = 0; i < conversations.length; i++) {
    const c = conversations[i];
    if (!c || typeof c !== 'object') continue;
    const convId = String(c.conversationId || c.convId || '').trim();
    if (!convId) continue;

    let unread = 0;
    if (c.unreadCount !== undefined && c.unreadCount !== null) {
      unread = Number(c.unreadCount) || 0;
    } else if (c.unread !== undefined && c.unread !== null) {
      unread = Number(c.unread) || 0;
    } else if (typeof c.hasUnread === 'boolean') {
      unread = c.hasUnread ? 1 : 0;
    } else {
      const localReadIdx = localReadIdxMap ? (localReadIdxMap[convId] || '') : '';
      unread = isConvUnread(c, selfUid, localReadIdx) ? 1 : 0;
    }
    if (unread <= 0) continue;

    const lm = c.lastMessage || null;
    let peerUid = String(c.peerUid || '');
    if (!peerUid && (Array.isArray(c.participants) || c.conversationId)) {
      const resolved = resolveImPeer(c, selfUid);
      if (resolved && resolved.peerUid) peerUid = String(resolved.peerUid);
    }

    const peerNameRaw = c.titleText || c.peerName || (c.coreInfo && c.coreInfo.name) || '';
    const peerName = cleanSingleLine(peerNameRaw, '抖音私信');
    const peerAvatar = String(c.avatar || (c.coreInfo && c.coreInfo.icon) || '');

    let previewRaw = c.lastText || c.preview || '';
    if (!previewRaw && lm) {
      previewRaw = formatImMessageText(lm.content, lm.messageType, peerName);
    }
    const preview = cleanSingleLine(previewRaw, '[私信消息]');

    const lastMsgId = String((lm && lm.serverMessageId) || c.lastMsgId || c.lastMessageId || '').trim();
    const rawTs = (lm && lm.timestampMs) || c.timestampMs || c.timestamp || 0;
    const serverTsMs = normalizeTsMs(rawTs, 0);
    const tsMs = serverTsMs || nowMs;

    items.push({
      id: 'dy_dm_' + convId + '_' + (lastMsgId || serverTsMs || 0),
      appId: DOUYIN_APP_ID,
      appName: DOUYIN_APP_NAME,
      appIcon: appIcon,
      sender: peerName,
      title: peerName,
      body: preview,
      avatar: peerAvatar,
      timestamp: tsMs,
      unreadCount: Math.max(1, Math.floor(unread)),
      address: buildDouyinMsgAddress(convId, peerUid)
    });
  }

  items.sort(function (a, b) {
    return (b.timestamp || 0) - (a.timestamp || 0);
  });
  return items.length > maxItems ? items.slice(0, maxItems) : items;
}

function buildItemsSig(items) {
  if (!Array.isArray(items) || items.length === 0) return 'EMPTY';
  const parts = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    parts.push([
      it.id,
      it.appIcon,
      it.sender,
      it.body,
      it.avatar,
      it.unreadCount,
      it.address
    ].join('|'));
  }
  return parts.join('\n');
}

function falconHttpFallback(req) {
  return new Promise(function (resolve, reject) {
    const hasApi = typeof $falcon !== 'undefined' && $falcon && $falcon.jsapi &&
      $falcon.jsapi.http && typeof $falcon.jsapi.http.request === 'function';
    if (!hasApi) {
      reject(new Error('NO_HTTP_CLIENT'));
      return;
    }
    let settled = false;
    const timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      reject(new Error('FALCON_HTTP_TIMEOUT'));
    }, req.timeoutMs || DEFAULT_TIMEOUT_MS);

    function finishOk(res) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const status = Number((res && (res.status || res.statusCode)) || 0);
      const data = res && res.data !== undefined ? res.data : (res && res.body !== undefined ? res.body : '');
      const bodyStr = typeof data === 'string' ? data : JSON.stringify(data || {});
      resolve({ status: status, body: bodyStr });
    }
    function finishErr(err) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err || new Error('FALCON_HTTP_ERR'));
    }

    try {
      const p = $falcon.jsapi.http.request({
        url: req.url,
        method: req.method,
        headers: req.headers,
        data: req.body !== null && req.body !== undefined ? req.body : undefined,
        timeout: req.timeoutMs || DEFAULT_TIMEOUT_MS,
        success: finishOk,
        fail: finishErr
      });
      if (p && typeof p.then === 'function') {
        p.then(finishOk, finishErr);
      }
    } catch (e) {
      finishErr(e);
    }
  });
}

async function qsRequest(method, path, bodyObj, opts) {
  const o = opts || {};
  const baseUrl = String(o.baseUrl || QUICKSHADE_BASE_URL).replace(/\/+$/, '');
  const timeoutMs = (typeof o.timeoutMs === 'number' && o.timeoutMs > 0) ? o.timeoutMs : DEFAULT_TIMEOUT_MS;
  const headers = { 'Accept': 'application/json' };
  let body = null;
  if (bodyObj !== undefined && bodyObj !== null) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(bodyObj);
  }
  const req = {
    method: String(method || 'GET').toUpperCase(),
    url: baseUrl + path,
    headers: headers,
    body: body,
    timeoutMs: timeoutMs
  };

  try {
    let res = null;
    if (typeof o.transport === 'function') {
      res = await o.transport(req);
    } else {
      try {
        res = await dyHttpRequest(req);
      } catch (e) {
        const msg = String((e && e.message) || e || '');
        if (msg.indexOf('DYHTTP_MISSING') === 0) {
          res = await falconHttpFallback(req);
        } else {
          return { ok: false, error: msg };
        }
      }
    }
    const status = Number((res && res.status) || 0);
    const bodyStr = (res && typeof res.body === 'string') ? res.body : '';
    let data = null;
    if (bodyStr) {
      try { data = JSON.parse(bodyStr); } catch (e) { data = null; }
    } else if (res && res.data && typeof res.data === 'object') {
      data = res.data;
    }
    if (status >= 200 && status < 300) {
      return { ok: true, status: status, data: data };
    }
    return { ok: false, status: status, data: data, error: 'HTTP_' + status };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e || 'QS_ERR') };
  }
}

export function resetQuickShadeSyncState() {
  _lastSyncSig = null;
  _lastFailAt = 0;
}

export async function syncDouyinDmsToQuickShade(conversations, opts) {
  try {
    const o = opts || {};
    await warmGlobalModule();
    const items = conversationsToQuickShadeItems(conversations, o);
    const sig = buildItemsSig(items);
    const now = Date.now();
    if (!o.force) {
      if (_lastSyncSig !== null && _lastSyncSig === sig) {
        return { ok: true, skipped: true, count: items.length };
      }
      if (_lastFailAt > 0 && now >= _lastFailAt && (now - _lastFailAt) < FAIL_BACKOFF_MS) {
        return { ok: false, skipped: true, count: items.length };
      }
    }
    const res = await qsRequest('POST', '/api/v1/notify/batch', {
      appId: DOUYIN_APP_ID,
      replaceApp: true,
      items: items
    }, o);
    if (res && res.ok) {
      _lastSyncSig = sig;
      _lastFailAt = 0;
      return { ok: true, count: items.length, data: res.data };
    }
    _lastFailAt = Date.now();
    return { ok: false, count: items.length, error: (res && res.error) || 'SYNC_FAILED' };
  } catch (e) {
    _lastFailAt = Date.now();
    return { ok: false, error: String((e && e.message) || e || 'SYNC_ERR') };
  }
}

export async function checkQuickShadeHealth(opts) {
  const o = opts ? Object.assign({}, opts) : {};
  if (typeof o.timeoutMs !== 'number' || o.timeoutMs <= 0) {
    o.timeoutMs = 1000;
  }
  try {
    const res = await qsRequest('GET', '/api/v1/health', null, o);
    if (res && res.ok && (!res.data || res.data.ok !== false)) {
      return {
        ok: true,
        version: String((res.data && res.data.version) || '')
      };
    }
    return { ok: false, version: '' };
  } catch (e) {
    return { ok: false, version: '' };
  }
}

export async function registerDouyinBgWorker(workerConfig, opts) {
  const o = opts || {};
  const intervalSec = (typeof o.intervalSec === 'number' && isFinite(o.intervalSec) && o.intervalSec > 0)
    ? Math.floor(o.intervalSec)
    : 45;
  const reqOpts = Object.assign({}, o);
  if (typeof reqOpts.timeoutMs !== 'number' || reqOpts.timeoutMs <= 0) {
    reqOpts.timeoutMs = 2000;
  }
  try {
    await warmGlobalModule();
    const cfg = (workerConfig && typeof workerConfig === 'object') ? Object.assign({}, workerConfig) : {};
    const appIcon = (typeof o.appIcon === 'string' && o.appIcon.trim())
      ? o.appIcon.trim()
      : ((typeof cfg.appIcon === 'string' && cfg.appIcon.trim()) ? cfg.appIcon.trim() : resolveDouyinAppIconPath());
    cfg.appIcon = appIcon;
    const res = await qsRequest('POST', '/api/v1/bg-worker/register', {
      appId: DOUYIN_APP_ID,
      appIcon: appIcon,
      kind: 'douyin_dm',
      enabled: true,
      bootAutoStart: !!o.bootAutoStart,
      intervalSec: intervalSec,
      config: cfg
    }, reqOpts);
    return {
      ok: !!(res && res.ok),
      data: (res && res.data) || null,
      error: (res && res.error) || ''
    };
  } catch (e) {
    return { ok: false, data: null, error: String((e && e.message) || e || 'BG_REGISTER_ERR') };
  }
}

export async function unregisterDouyinBgWorker(opts) {
  const reqOpts = opts ? Object.assign({}, opts) : {};
  if (typeof reqOpts.timeoutMs !== 'number' || reqOpts.timeoutMs <= 0) {
    reqOpts.timeoutMs = 2000;
  }
  try {
    const res = await qsRequest('POST', '/api/v1/bg-worker/unregister', {
      appId: DOUYIN_APP_ID
    }, reqOpts);
    return {
      ok: !!(res && res.ok),
      data: (res && res.data) || null,
      error: (res && res.error) || ''
    };
  } catch (e) {
    return { ok: false, data: null, error: String((e && e.message) || e || 'BG_UNREGISTER_ERR') };
  }
}

export async function consumeQuickShadeLaunch(opts) {
  try {
    const res = await qsRequest(
      'GET',
      '/api/v1/pending-launch?appId=' + encodeURIComponent(DOUYIN_APP_ID),
      null,
      opts
    );
    if (!res || !res.ok || !res.data || !res.data.ok || !res.data.pending) {
      return null;
    }
    const pending = res.data.pending;
    let address = String(pending.address || '').trim();
    if (!address && pending.query) {
      const page = String(pending.page || 'index').replace(/^\/+/, '');
      address = 'falcon://' + DOUYIN_APP_ID + '/' + page + '?' + String(pending.query).replace(/^\?/, '');
    }
    const parsed = parseDouyinLaunchAddress(address);
    if (!parsed) return null;
    return {
      tab: parsed.tab,
      convId: parsed.convId,
      uid: parsed.uid,
      address: address
    };
  } catch (e) {
    return null;
  }
}
