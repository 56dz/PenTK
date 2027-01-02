// HTTP transport abstraction for DouyinClient (QuickJS device via libjsapi_dyhttp.so + pluggable Node transport).
import { utf8Decode } from './utf8.js';

let _customTransport = null;
let _dyhttpMod = null;
let _dyhttpTried = false;

// Shared single-timer scheduler for all in-flight HTTP & image cache jobs
// (replaces per-request 80ms / per-image 40ms setInterval storms on QuickJS).
const _pendingHttpJobs = [];
const _pendingImgJobs = [];
let _schedulerTimer = 0;
const SCHEDULER_TICK_MS = 70;

function _ensureScheduler() {
  if (_schedulerTimer) return;
  _schedulerTimer = setInterval(_tickScheduler, SCHEDULER_TICK_MS);
}

function _stopSchedulerIfIdle() {
  if (_schedulerTimer && _pendingHttpJobs.length === 0 && _pendingImgJobs.length === 0) {
    clearInterval(_schedulerTimer);
    _schedulerTimer = 0;
  }
}

function _tickScheduler() {
  const now = Date.now();

  for (let i = _pendingHttpJobs.length - 1; i >= 0; i--) {
    const job = _pendingHttpJobs[i];
    let r = null;
    try {
      r = job.mod.takeResult(job.id);
    } catch (e) {
      _pendingHttpJobs.splice(i, 1);
      job.reject(new Error('DYHTTP_TAKE_FAIL: ' + ((e && e.message) || e)));
      continue;
    }
    if (r === null || r === undefined) {
      if (now - job.t0 > job.timeoutMs + 3000) {
        _pendingHttpJobs.splice(i, 1);
        if (typeof job.mod.cancel === 'function') {
          try { job.mod.cancel(job.id); } catch (e) { /* ignore */ }
        }
        job.reject(new Error('DYHTTP_TIMEOUT: 请求超时(' + job.timeoutMs + 'ms)'));
      }
      continue;
    }
    _pendingHttpJobs.splice(i, 1);
    if (r.insecure) {
      job.reject(new Error('CERT_VERIFY_FAILED: 拒绝不安全 TLS 连接，请检查设备时间与网络'));
      continue;
    }
    if (r.error && !r.status) {
      if (String(r.error).indexOf('CERT_VERIFY_FAILED') === 0) {
        job.reject(new Error('CERT_VERIFY_FAILED: 证书校验失败，请检查词典笔系统时间与网络'));
        continue;
      }
      job.reject(new Error('DYHTTP_NET: ' + r.error));
      continue;
    }
    const parsed = parseRawHeaders(r.headers);
    let buf = null;
    if (job.binaryResp && r.buf) {
      buf = r.buf instanceof Uint8Array ? r.buf : new Uint8Array(r.buf);
    }
    job.resolve({
      status: Number(r.status) || 0,
      headersMap: parsed.headersMap,
      setCookies: parsed.setCookies,
      body: typeof r.body === 'string' ? r.body : '',
      buf: buf,
      error: r.error || null
    });
  }

  for (let i = _pendingImgJobs.length - 1; i >= 0; i--) {
    const job = _pendingImgJobs[i];
    let r = null;
    try {
      r = job.mod.takeCacheImage(job.id);
    } catch (e) {
      _pendingImgJobs.splice(i, 1);
      job.resolve('');
      continue;
    }
    if (r === null || r === undefined) {
      if (now - job.t0 > 12000) {
        _pendingImgJobs.splice(i, 1);
        if (typeof job.mod.cancelCacheImage === 'function') {
          try { job.mod.cancelCacheImage(job.id); } catch (e) { /* ignore */ }
        }
        job.resolve('');
      }
      continue;
    }
    _pendingImgJobs.splice(i, 1);
    if (r && r.ok && r.path) {
      const fileUri = String(r.path).indexOf('file://') === 0
        ? String(r.path)
        : ('file://' + r.path);
      _putImgCache(job.safeKey, fileUri);
      job.resolve(fileUri);
    } else {
      job.resolve('');
    }
  }

  _stopSchedulerIfIdle();
}

export function setHttpTransport(fn) {
  _customTransport = typeof fn === 'function' ? fn : null;
}

export async function loadDyHttp() {
  if (_dyhttpTried) return _dyhttpMod;
  _dyhttpTried = true;
  try {
    const m = await import('dyhttp');
    _dyhttpMod = (m && typeof m.startRequest === 'function') ? m : (m && m.default ? m.default : null);
  } catch (e) {
    _dyhttpMod = null;
  }
  return _dyhttpMod;
}

export function resetDyHttpCache() {
  _dyhttpMod = null;
  _dyhttpTried = false;
}

// Pure-JS URL parser (QuickJS 20200705 has no global URL constructor)
export function parseUrl(urlStr) {
  const s = String(urlStr || '').trim();
  const m = s.match(/^(https?):\/\/([^/?#]+)([^?#]*)(?:\?([^#]*))?/i);
  if (!m) {
    throw new Error('Invalid URL: ' + s.slice(0, 80));
  }
  const host = m[2];
  const hostname = host.split(':')[0];
  return {
    protocol: m[1].toLowerCase() + ':',
    host: host,
    hostname: hostname,
    pathname: m[3] || '/',
    search: m[4] ? '?' + m[4] : '',
    rawQuery: m[4] || ''
  };
}

export function headersToLines(headers) {
  if (!headers || typeof headers !== 'object') return '';
  const lines = [];
  const keys = Object.keys(headers);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const v = headers[k];
    if (v !== undefined && v !== null && String(v).length > 0) {
      lines.push(k + ': ' + String(v));
    }
  }
  return lines.join('\r\n');
}

// Convert array of raw header lines "Key: value" into { headersMap (lowercase), setCookies[] }
export function parseRawHeaders(lines) {
  const map = {};
  const setCookies = [];
  if (Array.isArray(lines)) {
    for (let i = 0; i < lines.length; i++) {
      const line = String(lines[i] || '');
      const colon = line.indexOf(':');
      if (colon <= 0) continue;
      const key = line.slice(0, colon).trim().toLowerCase();
      const val = line.slice(colon + 1).trim();
      if (key === 'set-cookie') {
        setCookies.push(val);
      } else {
        map[key] = val;
      }
    }
  }
  return { headersMap: map, setCookies: setCookies };
}

export async function dyHttpRequest(req) {
  const method = String((req && req.method) || 'GET').toUpperCase();
  const url = String((req && req.url) || '');
  const headers = (req && req.headers) || {};
  const timeoutMs = (req && req.timeoutMs) || 20000;
  const binaryResp = !!(req && req.binaryResp);
  const discardBody = !!(req && req.discardBody);
  const body = req && req.body !== undefined ? req.body : null;

  if (_customTransport) {
    return _customTransport({ method, url, headers, body, timeoutMs, binaryResp, discardBody });
  }

  const mod = await loadDyHttp();
  if (!mod) {
    throw new Error('DYHTTP_MISSING: libjsapi_dyhttp.so 不可用');
  }

  let sendBody = null;
  if (method !== 'GET' && method !== 'HEAD' && body !== null && body !== undefined) {
    if (body instanceof Uint8Array) {
      if (body.byteOffset === 0 && body.byteLength === body.buffer.byteLength) {
        sendBody = body.buffer;
      } else {
        sendBody = body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength);
      }
    } else if (typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer) {
      sendBody = body;
    } else {
      sendBody = String(body);
    }
  }

  const id = mod.startRequest(
    method,
    url,
    headersToLines(headers),
    sendBody,
    timeoutMs,
    binaryResp ? 1 : 0,
    discardBody ? 1 : 0
  );
  if (!id || id <= 0) {
    throw new Error('DYHTTP_START_FAIL: 请求启动失败');
  }

  return new Promise(function (resolve, reject) {
    _pendingHttpJobs.push({
      mod: mod,
      id: id,
      t0: Date.now(),
      timeoutMs: timeoutMs,
      binaryResp: binaryResp,
      resolve: resolve,
      reject: reject
    });
    _ensureScheduler();
  });
}

export async function writeQrPngFile(filename, base64Data) {
  const mod = await loadDyHttp();
  if (!mod || typeof mod.writeQrPng !== 'function') {
    return { ok: false, error: 'DYHTTP_MISSING' };
  }
  try {
    return mod.writeQrPng(filename, base64Data);
  } catch (e) {
    return { ok: false, error: (e && e.message) || 'write failed' };
  }
}

export async function cleanupQrFiles() {
  const mod = await loadDyHttp();
  if (!mod || typeof mod.cleanupQrFiles !== 'function') return 0;
  try {
    return mod.cleanupQrFiles();
  } catch (e) {
    return 0;
  }
}

export async function cancelAllDyHttp() {
  const mod = await loadDyHttp();
  while (_pendingHttpJobs.length > 0) {
    const job = _pendingHttpJobs.pop();
    try { job.reject(new Error('DYHTTP_CANCELLED')); } catch (e) { /* ignore */ }
  }
  _stopSchedulerIfIdle();
  if (!mod || typeof mod.cancelAll !== 'function') return;
  try {
    mod.cancelAll();
  } catch (e) { /* ignore */ }
}

const _imgCacheMap = {};
const _imgCacheOrder = [];
const IMG_CACHE_MEM_CAP = 80;
const _imgPendingMap = {};
let _customImageCacher = null;

function _touchImgCacheOrder(safeKey) {
  const idx = _imgCacheOrder.indexOf(safeKey);
  if (idx >= 0) {
    if (idx !== _imgCacheOrder.length - 1) {
      _imgCacheOrder.splice(idx, 1);
      _imgCacheOrder.push(safeKey);
    }
  } else {
    _imgCacheOrder.push(safeKey);
  }
}

function _putImgCache(safeKey, uri) {
  if (!safeKey || !uri) return;
  if (!_imgCacheMap[safeKey]) {
    _imgCacheOrder.push(safeKey);
    while (_imgCacheOrder.length > IMG_CACHE_MEM_CAP) {
      const oldest = _imgCacheOrder.shift();
      if (oldest) delete _imgCacheMap[oldest];
    }
  } else {
    _touchImgCacheOrder(safeKey);
  }
  _imgCacheMap[safeKey] = uri;
}

function _shortHashHex8(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (Math.imul ? Math.imul(h, 0x01000193) : ((h * 0x01000193) | 0)) >>> 0;
  }
  return ('00000000' + (h >>> 0).toString(16)).slice(-8);
}

function sanitizeCacheKey(cacheKey) {
  const cleaned = String(cacheKey || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  if (cleaned.length <= 48) return cleaned;
  return cleaned.slice(0, 39) + '_' + _shortHashHex8(String(cacheKey || ''));
}

export function setImageCacher(fn) {
  _customImageCacher = typeof fn === 'function' ? fn : null;
}

export function getCachedImagePath(cacheKey) {
  if (!cacheKey) return '';
  const safeKey = sanitizeCacheKey(cacheKey);
  if (!safeKey) return '';
  const uri = _imgCacheMap[safeKey] || '';
  if (uri) _touchImgCacheOrder(safeKey);
  return uri;
}

export function clearImageMemoryCache() {
  const ckeys = Object.keys(_imgCacheMap);
  for (let i = 0; i < ckeys.length; i++) delete _imgCacheMap[ckeys[i]];
  _imgCacheOrder.length = 0;
  const pkeys = Object.keys(_imgPendingMap);
  for (let i = 0; i < pkeys.length; i++) delete _imgPendingMap[pkeys[i]];
}

export async function cancelAllImageJobs() {
  while (_pendingImgJobs.length > 0) {
    const job = _pendingImgJobs.pop();
    if (job && job.safeKey) delete _imgPendingMap[job.safeKey];
    try { job.resolve(''); } catch (e) { /* ignore */ }
  }
  const pkeys = Object.keys(_imgPendingMap);
  for (let i = 0; i < pkeys.length; i++) delete _imgPendingMap[pkeys[i]];
  _stopSchedulerIfIdle();
  const mod = _dyhttpMod || (await loadDyHttp());
  if (!mod || typeof mod.cancelAllImages !== 'function') return;
  try {
    mod.cancelAllImages();
  } catch (e) { /* ignore */ }
}

export function cacheRemoteImage(url, cacheKey) {
  const u = String(url || '').trim();
  if (!u || !cacheKey) return Promise.resolve('');
  const safeKey = sanitizeCacheKey(cacheKey);
  if (!safeKey) return Promise.resolve('');
  if (_imgCacheMap[safeKey]) {
    _touchImgCacheOrder(safeKey);
    return Promise.resolve(_imgCacheMap[safeKey]);
  }
  if (_imgPendingMap[safeKey]) {
    return _imgPendingMap[safeKey];
  }

  const promise = (async function () {
    try {
      if (_customImageCacher) {
        const customRes = await _customImageCacher(u, safeKey);
        if (typeof customRes === 'string' && customRes) {
          _putImgCache(safeKey, customRes);
          return customRes;
        }
        if (customRes && customRes.ok && customRes.path) {
          const p = String(customRes.path).indexOf('file://') === 0
            ? String(customRes.path)
            : ('file://' + customRes.path);
          _putImgCache(safeKey, p);
          return p;
        }
        return '';
      }

      const mod = await loadDyHttp();
      if (!mod || typeof mod.startCacheImage !== 'function' || typeof mod.takeCacheImage !== 'function') {
        return '';
      }

      const id = mod.startCacheImage(u, safeKey);
      if (!id || id <= 0) {
        return '';
      }

      return await new Promise(function (resolve) {
        _pendingImgJobs.push({
          mod: mod,
          id: id,
          safeKey: safeKey,
          t0: Date.now(),
          resolve: resolve
        });
        _ensureScheduler();
      });
    } catch (e) {
      return '';
    } finally {
      if (_imgPendingMap[safeKey] === promise) {
        delete _imgPendingMap[safeKey];
      }
    }
  })();

  _imgPendingMap[safeKey] = promise;
  return promise;
}

export { utf8Decode };
