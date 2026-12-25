// HTTP transport abstraction for DouyinClient (QuickJS device via libjsapi_dyhttp.so + pluggable Node transport).
import { utf8Decode } from './utf8.js';

let _customTransport = null;
let _dyhttpMod = null;
let _dyhttpTried = false;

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
  const body = req && req.body !== undefined ? req.body : null;

  if (_customTransport) {
    return _customTransport({ method, url, headers, body, timeoutMs, binaryResp });
  }

  const mod = await loadDyHttp();
  if (!mod) {
    throw new Error('DYHTTP_MISSING: libjsapi_dyhttp.so 不可用');
  }

  let sendBody = null;
  if (method !== 'GET' && method !== 'HEAD' && body !== null && body !== undefined) {
    if (body instanceof Uint8Array) {
      sendBody = body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength);
    } else if (typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer) {
      sendBody = body;
    } else {
      sendBody = String(body);
    }
  }

  const id = mod.startRequest(method, url, headersToLines(headers), sendBody, timeoutMs, binaryResp ? 1 : 0);
  if (!id || id <= 0) {
    throw new Error('DYHTTP_START_FAIL: 请求启动失败');
  }

  const t0 = Date.now();
  return new Promise(function (resolve, reject) {
    const timer = setInterval(function () {
      let r = null;
      try {
        r = mod.takeResult(id);
      } catch (e) {
        clearInterval(timer);
        reject(new Error('DYHTTP_TAKE_FAIL: ' + ((e && e.message) || e)));
        return;
      }
      if (r === null || r === undefined) {
        if (Date.now() - t0 > timeoutMs + 3000) {
          clearInterval(timer);
          if (typeof mod.cancel === 'function') {
            try { mod.cancel(id); } catch (e) { /* ignore */ }
          }
          reject(new Error('DYHTTP_TIMEOUT: 请求超时(' + timeoutMs + 'ms)'));
        }
        return;
      }
      clearInterval(timer);
      if (r.insecure) {
        reject(new Error('CERT_VERIFY_FAILED: 拒绝不安全 TLS 连接，请检查设备时间与网络'));
        return;
      }
      if (r.error && !r.status) {
        if (String(r.error).indexOf('CERT_VERIFY_FAILED') === 0) {
          reject(new Error('CERT_VERIFY_FAILED: 证书校验失败，请检查词典笔系统时间与网络'));
          return;
        }
        reject(new Error('DYHTTP_NET: ' + r.error));
        return;
      }
      const parsed = parseRawHeaders(r.headers);
      let buf = null;
      if (binaryResp && r.buf) {
        buf = r.buf instanceof Uint8Array ? r.buf : new Uint8Array(r.buf);
      }
      resolve({
        status: Number(r.status) || 0,
        headersMap: parsed.headersMap,
        setCookies: parsed.setCookies,
        body: typeof r.body === 'string' ? r.body : (buf ? '' : ''),
        buf: buf,
        error: r.error || null
      });
    }, 80);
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
  if (!mod || typeof mod.cancelAll !== 'function') return;
  try {
    mod.cancelAll();
  } catch (e) { /* ignore */ }
}

export { utf8Decode };
