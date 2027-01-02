// Douyin Web API client (QuickJS 20200705 compatible, NO BigInt, NO node:crypto, NO Buffer, NO URL).
// Ported from 56dz/DouyinAPI/douyin-api.mjs.
import {
  UA_DEFAULT,
  APP_ID,
  WEBSIGN_PATHS,
  buildSignedQuery,
  serializeQuery,
  webSignQuery,
  passportEncrypt,
  todayNoonTs,
  passportAidSign,
  passportSign,
  generateSVWebId,
  generateMsToken,
  generatePassportCookieUids,
  randomHex
} from './sign.js';
import { md5Hex } from './md5.js';
import {
  pbInt,
  pbBytes,
  pbStr,
  pbMapEntry,
  varintEncodeStr,
  buildImEnvelope,
  parseProto,
  parsePbStringMap,
  parseImResponse,
  parseOneMessage,
  firstField,
  asList,
  strField,
  numField,
  idField
} from './protobuf.js';
import { dyHttpRequest, parseUrl } from './http.js';
import { concatBytes } from './utf8.js';

export { UA_DEFAULT, APP_ID };

export function parseCookieString(s) {
  const out = {};
  const parts = String(s || '').split(';');
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const eq = part.indexOf('=');
    if (eq > 0) {
      const k = part.slice(0, eq).trim();
      const v = part.slice(eq + 1).trim();
      if (k) out[k] = v;
    }
  }
  return out;
}

const ALLOWED_REDIRECT_SUFFIXES = [
  '.douyin.com',
  '.snssdk.com',
  '.bytedance.com',
  '.iesdouyin.com',
  '.toutiao.com',
  '.amemv.com'
];

export function isAllowedDouyinRedirect(urlStr) {
  const s = String(urlStr || '').trim();
  const authMatch = s.match(/^https?:\/\/([^/?#]+)/i);
  if (!authMatch) return false;
  const authority = authMatch[1];
  // Reject userinfo (@) and backslash (\) authority confusion bypasses
  if (authority.indexOf('@') >= 0 || authority.indexOf('\\') >= 0) return false;
  let p;
  try {
    p = parseUrl(s);
  } catch (e) {
    return false;
  }
  if (p.protocol !== 'https:') return false;
  const host = String(p.hostname || '').toLowerCase();
  if (!host) return false;
  for (let i = 0; i < ALLOWED_REDIRECT_SUFFIXES.length; i++) {
    const suf = ALLOWED_REDIRECT_SUFFIXES[i];
    if (host === suf.slice(1) || host.endsWith(suf)) return true;
  }
  return false;
}

function cookieDomainMatches(reqHost, cookieDomain) {
  const h = String(reqHost || '').toLowerCase();
  const d = String(cookieDomain || '').toLowerCase().replace(/^\./, '');
  if (!d) return true;
  return h === d || h.endsWith('.' + d);
}

function cookiePathMatches(reqPath, cookiePath) {
  const p = reqPath || '/';
  const cp = cookiePath || '/';
  if (cp === '/') return true;
  return p === cp || p.indexOf(cp.endsWith('/') ? cp : (cp + '/')) === 0;
}

export class CookieJar {
  constructor(initial) {
    this.meta = {};
    if (typeof initial === 'string') {
      this.map = parseCookieString(initial);
    } else if (initial && typeof initial === 'object') {
      this.map = Object.assign({}, initial);
    } else {
      this.map = {};
    }
  }
  get(name) {
    const m = this.meta[name];
    if (m && m.expiresAt > 0 && Date.now() >= m.expiresAt) {
      delete this.map[name];
      delete this.meta[name];
      return undefined;
    }
    return this.map[name];
  }
  set(name, value, attrs) {
    if (!name) return;
    if (attrs && attrs.expiresAt > 0 && Date.now() >= attrs.expiresAt) {
      delete this.map[name];
      delete this.meta[name];
      return;
    }
    this.map[name] = String(value);
    if (attrs) {
      this.meta[name] = {
        domain: attrs.domain || '',
        path: attrs.path || '/',
        secure: !!attrs.secure,
        expiresAt: attrs.expiresAt || 0
      };
    } else {
      delete this.meta[name];
    }
  }
  delete(name) {
    delete this.map[name];
    delete this.meta[name];
  }
  clear() {
    this.map = {};
    this.meta = {};
  }
  absorb(res, reqUrl) {
    if (!res) return;
    let reqHost = '';
    if (reqUrl) {
      try { reqHost = parseUrl(reqUrl).hostname.toLowerCase(); } catch (e) { /* ignore */ }
    }
    const setCookies = Array.isArray(res.setCookies) ? res.setCookies : [];
    const now = Date.now();
    for (let i = 0; i < setCookies.length; i++) {
      const parts = String(setCookies[i]).split(';');
      const first = parts[0] || '';
      const eq = first.indexOf('=');
      if (eq <= 0) continue;
      const k = first.slice(0, eq).trim();
      const v = first.slice(eq + 1).trim();
      if (!k) continue;

      let domain = '';
      let path = '/';
      let secure = false;
      let expiresAt = 0;
      let expired = false;
      for (let j = 1; j < parts.length; j++) {
        const attr = parts[j].trim();
        if (!attr) continue;
        const aEq = attr.indexOf('=');
        const aKey = (aEq >= 0 ? attr.slice(0, aEq) : attr).trim().toLowerCase();
        const aVal = aEq >= 0 ? attr.slice(aEq + 1).trim() : '';
        if (aKey === 'domain' && aVal) {
          domain = aVal.toLowerCase().replace(/^\./, '');
        } else if (aKey === 'path' && aVal) {
          path = aVal;
        } else if (aKey === 'secure') {
          secure = true;
        } else if (aKey === 'max-age') {
          const sec = Number(aVal);
          if (isFinite(sec)) {
            if (sec <= 0) expired = true;
            else expiresAt = now + sec * 1000;
          }
        } else if (aKey === 'expires' && aVal && expiresAt === 0) {
          const ts = Date.parse(aVal);
          if (isFinite(ts)) {
            if (ts <= now) expired = true;
            else expiresAt = ts;
          }
        }
      }
      if (domain && reqHost && !cookieDomainMatches(reqHost, domain)) {
        continue;
      }
      if (expired) {
        this.delete(k);
      } else {
        this.set(k, v, {
          domain: domain || reqHost,
          path: path,
          secure: secure,
          expiresAt: expiresAt
        });
      }
    }
    const hm = res.headersMap || {};
    if (hm['x-ms-token']) this.set('msToken', hm['x-ms-token']);
    if (hm['x-tt-passport-mfa-token']) this.set('passport_mfa_token', hm['x-tt-passport-mfa-token']);
  }
  cookieHeaderFor(urlStr) {
    let p = null;
    try { p = parseUrl(urlStr); } catch (e) { /* ignore */ }
    const isHttps = p ? p.protocol === 'https:' : true;
    const reqHost = p ? p.hostname.toLowerCase() : '';
    const reqPath = p ? p.pathname : '/';
    const now = Date.now();
    const keys = Object.keys(this.map);
    const parts = [];
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const m = this.meta[k];
      if (m) {
        if (m.expiresAt > 0 && now >= m.expiresAt) {
          delete this.map[k];
          delete this.meta[k];
          continue;
        }
        if (m.secure && !isHttps) continue;
        if (reqHost && m.domain && !cookieDomainMatches(reqHost, m.domain)) continue;
        if (reqPath && m.path && !cookiePathMatches(reqPath, m.path)) continue;
      }
      parts.push(k + '=' + this.map[k]);
    }
    return parts.join('; ');
  }
  toString() {
    const now = Date.now();
    const keys = Object.keys(this.map);
    const parts = [];
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const m = this.meta[k];
      if (m && m.expiresAt > 0 && now >= m.expiresAt) {
        delete this.map[k];
        delete this.meta[k];
        continue;
      }
      parts.push(k + '=' + this.map[k]);
    }
    return parts.join('; ');
  }
  toJSON() {
    const now = Date.now();
    const out = {};
    const keys = Object.keys(this.map);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const m = this.meta[k];
      if (m && m.expiresAt > 0 && now >= m.expiresAt) {
        delete this.map[k];
        delete this.meta[k];
        continue;
      }
      out[k] = this.map[k];
    }
    return out;
  }
  get uifid() {
    return this.get('UIFID') || this.get('UIFID_TEMP') || '';
  }
  hasSession() {
    return !!(this.get('sessionid') || this.get('sessionid_ss'));
  }
}

const BASE_COMMON = {
  device_platform: 'webapp',
  aid: APP_ID,
  channel: 'channel_pc_web',
  update_version_code: '170400',
  pc_client_type: '1',
  pc_libra_divert: 'Windows',
  support_h265: '0',
  support_dash: '0',
  version_code: '170400',
  version_name: '17.4.0',
  cookie_enabled: 'true',
  screen_width: '1920',
  screen_height: '1080',
  browser_language: 'zh-CN',
  browser_platform: 'Win32',
  browser_name: 'Chrome',
  browser_version: '159.0.0.0',
  browser_online: 'true',
  engine_name: 'Blink',
  engine_version: '159.0.0.0',
  os_name: 'Windows',
  os_version: '10',
  cpu_core_num: '8',
  device_memory: '8',
  platform: 'PC',
  downlink: '10',
  effective_type: '4g',
  round_trip_time: '50'
};

export function pickMfaWays(ctx) {
  const c = ctx && typeof ctx === 'object' ? ctx : {};
  const parts = [];
  if (c.verify_way_name_list) parts.push(String(c.verify_way_name_list));
  if (c.std_verify_way) parts.push(String(c.std_verify_way));
  if (c.verify_ways) {
    parts.push(typeof c.verify_ways === 'string' ? c.verify_ways : JSON.stringify(c.verify_ways));
  }
  const text = parts.join(' ');
  const hasPrimary = text.indexOf('mobile_sms_verify') >= 0 && text.replace(/assist_mobile_sms_verify/g, '').indexOf('mobile_sms_verify') >= 0;
  const hasAssist = text.indexOf('assist_mobile_sms_verify') >= 0;
  if (hasAssist && !hasPrimary) {
    return [
      { way: 'assist_mobile_sms_verify', type: '39' },
      { way: 'mobile_sms_verify', type: '22' }
    ];
  }
  return [
    { way: 'mobile_sms_verify', type: '22' },
    { way: 'assist_mobile_sms_verify', type: '39' }
  ];
}

export class DouyinApiError extends Error {
  constructor(message, status, body) {
    super(message);
    this.name = 'DouyinApiError';
    this.status = status || 0;
    this.body = body || '';
  }
}

function safeJsonParse(text) {
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch (e) {
    return { ok: false, data: null };
  }
}

function generateUuidV4() {
  return randomHex(4) + '-' + randomHex(2) + '-4' + randomHex(2).slice(1) + '-a' + randomHex(2).slice(1) + '-' + randomHex(6);
}

function extractImCheckErrorDesc(checkMsg, extraInfo, sendStatus, checkCode) {
  const candidates = [checkMsg, extraInfo];
  for (let i = 0; i < candidates.length; i++) {
    const raw = String(candidates[i] || '').trim();
    if (!raw) continue;
    if (raw.charAt(0) === '{') {
      const parsed = safeJsonParse(raw);
      if (parsed.ok && parsed.data && typeof parsed.data === 'object') {
        const d = parsed.data;
        const m = d.status_msg || d.tips || d.msg || d.message || d.prompt || d.check_message || '';
        if (m && typeof m === 'string' && m.trim()) return m.trim();
      }
    } else {
      return raw;
    }
  }
  if (sendStatus === 1) return '不在该会话中，无法发送';
  if (sendStatus === 2) return '会话状态校验未通过，请刷新重试';
  if (sendStatus === 3) return '消息内容校验未通过';
  if (sendStatus === 4) return '对方设置限制，暂无法发送';
  if (sendStatus === 5) return '已被对方拉黑，无法发送';
  if (checkCode) return '发送被风控或隐私限制 (' + checkCode + ')';
  return '发送被对方隐私或风控限制';
}

function parseImSendResponse(res, clientMsgId) {
  if (!res || !res.buf || res.buf.length === 0) {
    return { ok: false, retryable: true, errorDesc: '发送返回空响应' };
  }
  const env = parseProto(res.buf);
  const errCode = numField(env[3]);
  if (errCode !== 0) {
    return {
      ok: false,
      retryable: false,
      errorCode: errCode,
      errorDesc: strField(firstField(env, 4, '')) || ('IM 错误 ' + errCode)
    };
  }
  const bodyWrap = firstField(env, 6);
  if (!(bodyWrap instanceof Uint8Array)) {
    return { ok: false, retryable: true, errorDesc: '服务端未返回发送结果' };
  }
  const cmdRaw = firstField(parseProto(bodyWrap), 100);
  if (!(cmdRaw instanceof Uint8Array)) {
    return { ok: false, retryable: true, errorDesc: '服务端未返回发送确认' };
  }
  const resp = parseProto(cmdRaw);
  const serverMessageId = idField(resp[1]);
  const extraInfo = strField(firstField(resp, 2, ''));
  const sendStatus = numField(resp[3]);
  const checkCode = numField(resp[5]);
  const checkMsg = strField(firstField(resp, 6, ''));
  const hasServerId = !!(serverMessageId && serverMessageId !== '0');
  const statusRejected = (sendStatus !== 0 && sendStatus !== 1) || (sendStatus === 1 && !hasServerId);
  if (checkCode !== 0 || statusRejected || !hasServerId) {
    return {
      ok: false,
      retryable: false,
      errorCode: checkCode || sendStatus || -1,
      errorDesc: extractImCheckErrorDesc(checkMsg, extraInfo, sendStatus, checkCode)
    };
  }
  return {
    ok: true,
    clientMsgId: clientMsgId,
    serverMessageId: serverMessageId
  };
}

function randomDigits(count) {
  let out = '';
  for (let i = 0; i < count; i++) {
    out += String(Math.floor(Math.random() * 10));
  }
  return out;
}

function normalizeMobileDevice(dev) {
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

export function generateMobileDeviceIdentity() {
  return {
    deviceId: '73' + randomDigits(17),
    iid: '41' + randomDigits(17),
    openudid: randomHex(8)
  };
}

export class DouyinClient {
  constructor(options) {
    const o = options || {};
    this.ua = o.userAgent || UA_DEFAULT;
    this.jar = o.cookies instanceof CookieJar ? o.cookies : new CookieJar(o.cookies || {});
    this.common = Object.assign({}, BASE_COMMON, o.commonOverrides || {});
    this.mobileDevice = normalizeMobileDevice(o.mobileDevice);
    this.verifyPortrait = '';
    this.bizTraceId = '';
    this.webid = this.jar.get('webid') || '';
    this.selfUid = '';
    this.qrToken = '';
    this.lastRiskData = null;
    this.bootstrapped = false;
    this._emojiListCache = null;
  }

  setMobileDevice(dev) {
    const norm = normalizeMobileDevice(dev);
    if (norm) this.mobileDevice = norm;
    return this.mobileDevice;
  }

  ensureMobileDevice() {
    if (!this.mobileDevice) {
      this.mobileDevice = generateMobileDeviceIdentity();
    }
    return this.mobileDevice;
  }

  exportMobileDevice() {
    const dev = this.ensureMobileDevice();
    return {
      deviceId: dev.deviceId,
      iid: dev.iid,
      openudid: dev.openudid
    };
  }

  loadCookies(cookies) {
    const incoming = cookies instanceof CookieJar
      ? cookies.map
      : (typeof cookies === 'string' ? parseCookieString(cookies) : (cookies || {}));
    const keys = Object.keys(incoming);
    for (let i = 0; i < keys.length; i++) {
      this.jar.set(keys[i], incoming[keys[i]]);
    }
    if (incoming.webid) this.webid = String(incoming.webid);
    return this;
  }

  exportCookies() {
    return this.jar.toJSON();
  }

  isLoggedIn() {
    return this.jar.hasSession();
  }

  logout() {
    this.jar.clear();
    this.webid = '';
    this.selfUid = '';
    this.qrToken = '';
    this.verifyPortrait = '';
    this.bizTraceId = '';
    this.bootstrapped = false;
  }

  commonParams(extra, opts) {
    const o = opts || {};
    const includeUifid = o.includeUifid !== false;
    const supportH265 = o.supportH265 !== undefined ? String(o.supportH265) : '0';
    let fp = this.jar.get('s_v_web_id');
    if (!fp) {
      fp = generateSVWebId();
      this.jar.set('s_v_web_id', fp);
    }
    const p = Object.assign({}, this.common, extra || {}, {
      support_h265: supportH265,
      support_dash: '0'
    });
    const wid = (extra && extra.webid) || this.webid || this.jar.get('webid');
    if (wid) p.webid = wid;
    if (includeUifid && this.jar.uifid) p.uifid = this.jar.uifid;
    p.verifyFp = fp;
    p.fp = fp;
    p.msToken = this.jar.get('msToken') || '';
    return p;
  }

  async request(method, urlStr, opts) {
    const o = opts || {};
    const parsed = parseUrl(urlStr);
    const reqHost = o.host || parsed.hostname;
    let queryStr = '';
    if (o.params) {
      queryStr = buildSignedQuery(o.params, this.ua, { body: o.form || null, host: reqHost });
    } else {
      queryStr = parsed.rawQuery || '';
    }

    let payload = o.bodyRaw !== undefined ? o.bodyRaw : null;
    if (payload === null) {
      if (o.form) {
        payload = typeof o.form === 'string' ? o.form : serializeQuery(o.form);
      } else if (o.formString !== undefined && o.formString !== null) {
        payload = o.formString;
      }
    }

    if (o.websign || WEBSIGN_PATHS[parsed.pathname]) {
      const uid = o.params ? (o.params.uifid || this.jar.uifid) : this.jar.uifid;
      queryStr = webSignQuery(queryStr, uid);
    }

    let fullUrl = parsed.protocol + '//' + parsed.host + parsed.pathname + (queryStr ? '?' + queryStr : '');
    let curMethod = String(method || 'GET').toUpperCase();
    let curPayload = payload;
    const baseHeaders = Object.assign({
      'User-Agent': this.ua,
      'Referer': o.referer || 'https://www.douyin.com/'
    }, o.headers || {});
    if (this.jar.uifid && !baseHeaders.uifid && !baseHeaders.UIFID) baseHeaders.uifid = this.jar.uifid;
    if (o.form || (o.formString !== undefined && o.formString !== null)) {
      const hasCt = Object.keys(baseHeaders).some(function (k) { return k.toLowerCase() === 'content-type'; });
      if (!hasCt) baseHeaders['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
    }

    let res = null;
    for (let hop = 0; hop <= 5; hop++) {
      const h = Object.assign({}, baseHeaders);
      const hasCookieHeader = Object.keys(h).some(function (k) { return k.toLowerCase() === 'cookie'; });
      if (!hasCookieHeader) {
        h.Cookie = this.jar.cookieHeaderFor(fullUrl);
      }
      res = await dyHttpRequest({
        method: curMethod,
        url: fullUrl,
        headers: h,
        body: curPayload,
        timeoutMs: o.timeoutMs || 20000,
        binaryResp: !!o.binaryResp,
        discardBody: !!o.discardBody
      });
      this.jar.absorb(res, fullUrl);
      const hm = res.headersMap || {};
      const riskHeader = hm['bdturing-verify'] || hm['x-vc-bdturing-parameters'];
      if (riskHeader) this.lastRiskData = riskHeader;

      const status = Number(res.status) || 0;
      const loc = hm.location;
      if ((status === 301 || status === 302 || status === 303 || status === 307 || status === 308) && loc && hop < 5) {
        const curParsed = parseUrl(fullUrl);
        let nextUrl = loc;
        if (loc.indexOf('//') === 0) {
          nextUrl = 'https:' + loc;
        } else if (loc.charAt(0) === '/') {
          nextUrl = curParsed.protocol + '//' + curParsed.host + loc;
        } else if (!/^https?:\/\//i.test(loc)) {
          const basePath = curParsed.pathname.slice(0, curParsed.pathname.lastIndexOf('/') + 1);
          nextUrl = curParsed.protocol + '//' + curParsed.host + basePath + loc;
        }
        if (!isAllowedDouyinRedirect(nextUrl)) {
          break;
        }
        const nextParsed = parseUrl(nextUrl);
        const hostChanged = nextParsed.hostname.toLowerCase() !== curParsed.hostname.toLowerCase();
        if (hostChanged) {
          const hk = Object.keys(baseHeaders);
          for (let hi = 0; hi < hk.length; hi++) {
            const lk = hk[hi].toLowerCase();
            if (lk === 'authorization' || lk === 'host' || lk === 'x-secsdk-csrf-token' || lk === 'cookie') {
              delete baseHeaders[hk[hi]];
            }
          }
        }
        if (status === 303 || ((status === 301 || status === 302) && curMethod === 'POST')) {
          curMethod = 'GET';
          curPayload = null;
          const hk = Object.keys(baseHeaders);
          for (let hi = 0; hi < hk.length; hi++) {
            const lk = hk[hi].toLowerCase();
            if (lk === 'content-type' || lk === 'content-length') {
              delete baseHeaders[hk[hi]];
            }
          }
        }
        fullUrl = nextUrl;
        continue;
      }
      break;
    }
    return res;
  }

  async ensureUifid(force) {
    if (!force && this.jar.uifid) return this.jar.uifid;
    if (this._uifidPromise && !force) return this._uifidPromise;
    const self = this;
    const p = (async function () {
      try {
        await self.request('POST', 'https://live.douyin.com/', {
          host: 'live.douyin.com',
          referer: 'https://live.douyin.com/',
          bodyRaw: '',
          timeoutMs: 10000,
          discardBody: true
        });
      } catch (e) { /* try GET fallback below */ }
      if (!self.jar.uifid) {
        try {
          await self.request('GET', 'https://live.douyin.com/', {
            host: 'live.douyin.com',
            referer: 'https://live.douyin.com/',
            headers: { 'Accept': 'text/html,*/*' },
            timeoutMs: 12000,
            discardBody: true
          });
        } catch (e) { /* non-fatal */ }
      }
      return self.jar.uifid;
    })().finally(function () {
      if (self._uifidPromise === p) self._uifidPromise = null;
    });
    this._uifidPromise = p;
    return p;
  }

  async getJson(path, params, opts) {
    const o = opts || {};
    const host = o.host || 'www.douyin.com';
    const needWebSign = !!(o.websign || WEBSIGN_PATHS[path]);
    let reqParams = params;
    if (needWebSign && !this.jar.uifid) {
      await this.ensureUifid(false);
    }
    if (needWebSign && reqParams && !reqParams.uifid && this.jar.uifid) {
      reqParams = Object.assign({}, reqParams, { uifid: this.jar.uifid });
    }
    let res = await this.request('GET', 'https://' + host + path, {
      params: reqParams,
      websign: needWebSign,
      referer: o.referer || 'https://www.douyin.com/',
      host: host,
      headers: o.extraHeaders || {}
    });
    if (needWebSign && res.status === 403) {
      await this.ensureUifid(true);
      if (this.jar.uifid) {
        const retryParams = reqParams ? Object.assign({}, reqParams, { uifid: this.jar.uifid }) : reqParams;
        res = await this.request('GET', 'https://' + host + path, {
          params: retryParams,
          websign: needWebSign,
          referer: o.referer || 'https://www.douyin.com/',
          host: host,
          headers: o.extraHeaders || {}
        });
      }
    }
    const parsed = safeJsonParse(res.body);
    if (!parsed.ok) {
      throw new DouyinApiError('接口返回非JSON (HTTP ' + res.status + ', len=' + (res.body ? res.body.length : 0) + ')', res.status, String(res.body || '').slice(0, 120));
    }
    return parsed.data;
  }

  async postForm(path, queryParams, formData, opts) {
    const o = opts || {};
    const host = o.host || 'www.douyin.com';
    const needWebSign = !!(o.websign || WEBSIGN_PATHS[path]);
    let reqParams = queryParams;
    if (needWebSign && !this.jar.uifid) {
      await this.ensureUifid(false);
    }
    if (needWebSign && reqParams && !reqParams.uifid && this.jar.uifid) {
      reqParams = Object.assign({}, reqParams, { uifid: this.jar.uifid });
    }
    const h = Object.assign({
      'Origin': 'https://' + host,
      'x-secsdk-csrf-token': 'DOWNGRADE'
    }, o.headers || {});
    if (o.passportMode) Object.assign(h, this.passportHeaders(path, true));
    let res = await this.request('POST', 'https://' + host + path, {
      params: reqParams,
      form: formData,
      websign: needWebSign,
      referer: o.referer || 'https://www.douyin.com/',
      host: host,
      headers: h
    });
    if (needWebSign && res.status === 403) {
      await this.ensureUifid(true);
      if (this.jar.uifid) {
        const retryParams = reqParams ? Object.assign({}, reqParams, { uifid: this.jar.uifid }) : reqParams;
        res = await this.request('POST', 'https://' + host + path, {
          params: retryParams,
          form: formData,
          websign: needWebSign,
          referer: o.referer || 'https://www.douyin.com/',
          host: host,
          headers: h
        });
      }
    }
    const parsed = safeJsonParse(res.body);
    if (!parsed.ok) {
      throw new DouyinApiError('POST返回非JSON (HTTP ' + res.status + ')', res.status, String(res.body || '').slice(0, 120));
    }
    return { data: parsed.data, res: res };
  }

  async bootstrap(force) {
    if (this.bootstrapped && !force && this.jar.get('ttwid') && this.jar.uifid) return this;
    if (!this.jar.get('msToken')) this.jar.set('msToken', generateMsToken());
    if (!this.jar.get('s_v_web_id')) this.jar.set('s_v_web_id', generateSVWebId());
    if (!this.jar.get('ttwid')) {
      const r = await dyHttpRequest({
        method: 'POST',
        url: 'https://ttwid.bytedance.com/ttwid/union/register/',
        headers: {
          'User-Agent': this.ua,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          region: 'cn',
          aid: 1768,
          needFid: false,
          service: 'www.douyin.com',
          migrate_info: { ticket: '', source: 'node' },
          cbUrlProtocol: 'https',
          union: true
        }),
        timeoutMs: 15000
      });
      this.jar.absorb(r);
    }
    try {
      await this.request('GET', 'https://www.douyin.com/jingxuan', {
        referer: 'https://www.douyin.com/',
        timeoutMs: 12000,
        discardBody: true
      });
    } catch (e) { /* non-fatal warmup */ }
    try {
      const q = buildSignedQuery(this.commonParams(), this.ua, { host: 'www.douyin.com' });
      const res = await this.request('GET', 'https://www.douyin.com/aweme/v1/web/query/user/?' + q, {
        referer: 'https://www.douyin.com/jingxuan',
        timeoutMs: 12000
      });
      const parsed = safeJsonParse(res.body);
      if (parsed.ok && parsed.data && parsed.data.id) {
        this.webid = String(parsed.data.id);
        this.jar.set('webid', this.webid);
      }
    } catch (e) { /* non-fatal */ }
    try {
      await this.ensureUifid(!!force);
    } catch (e) { /* non-fatal */ }
    this.bootstrapped = true;
    return this;
  }

  /* ---------------- Passport / QR Login / SMS MFA ---------------- */
  initPassportState() {
    if (!this.verifyPortrait) {
      const u = generatePassportCookieUids();
      this.verifyPortrait = this.jar.get('x_tt_verify_portrait') || u.verifyPortrait;
      this.bizTraceId = u.bizTraceId;
    }
  }

  passportCommonQuery(opts) {
    const o = opts || {};
    this.initPassportState();
    const jssdkVersion = o.jssdkVersion || '3.4.25';
    const jssdkType = o.jssdkType || 'normal';
    const pVerReal = o.pVerReal || '0';
    const devicePlatform = o.devicePlatform || 'web_app';
    let fp = this.jar.get('s_v_web_id');
    if (!fp) {
      fp = generateSVWebId();
      this.jar.set('s_v_web_id', fp);
    }
    const q = {
      passport_jssdk_version: jssdkVersion,
      passport_jssdk_type: jssdkType,
      is_from_ttaccountsdk: '1',
      aid: APP_ID,
      language: 'zh',
      account_app_language: 'zh-CN',
      ts: String(todayNoonTs()),
      is_from_iesaccountsaas: '1',
      p_ui: '2.4.28',
      p_ca: '4.0.26',
      p_ca_real: '1.0.0.1138',
      fp: fp,
      verifyFp: fp,
      account_sdk_source: 'web',
      account_sdk_source_info: passportEncrypt(JSON.stringify({
        hardwareConcurrency: 8,
        deviceMemory: 8,
        screenWidth: 1920,
        screenHeight: 1080,
        devicePixelRatio: 1,
        os: 'Windows NT 10.0',
        browser: 'Chrome',
        browserVersion: '159.0.0.0'
      })),
      p_js_v: jssdkVersion,
      p_js_t: jssdkType === 'lite' ? 'lite' : 'pro',
      p_zt: '3.3.44-beta.0',
      p_ver: '1.1.4-beta.5',
      p_ver_real: pVerReal,
      request_host: 'https://www.douyin.com',
      p_bd: '1.0.1.19-fix.01',
      p_ts: String(Date.now()),
      p_no: randomHex(32),
      biz_trace_id: this.bizTraceId,
      device_platform: devicePlatform
    };
    if (o.extra) Object.assign(q, o.extra);
    return q;
  }

  passportHeaders(pathname, includeAidSign) {
    const csrf = this.jar.get('passport_csrf_token') || this.jar.get('passport_csrf_token_default') || '';
    const h = {
      'web-sdk-version': '1',
      'x-tt-passport-csrf-token': csrf,
      'x-tt-passport-trace-id': this.bizTraceId,
      'x-tt-passport-verify-portrait': this.verifyPortrait
    };
    if (includeAidSign !== false) h['x-tt-passport-aid-sign'] = passportAidSign(pathname);
    return h;
  }

  async getQrCode() {
    if (!this.jar.get('ttwid')) await this.bootstrap();
    const pathname = '/passport/web/get_qrcode/';
    const baseQ = this.passportCommonQuery({
      extra: {
        next: 'https://www.douyin.com',
        need_short_url: 'true',
        need_logo: 'false',
        is_new_login: '1'
      }
    });
    const signed = passportSign(baseQ, {});
    const params = Object.assign({}, baseQ, {
      sign: signed.sign,
      qs: signed.qs,
      msToken: this.jar.get('msToken') || ''
    });
    const qstr = buildSignedQuery(params, this.ua, { host: 'www.douyin.com' });
    const res = await this.request('GET', 'https://www.douyin.com' + pathname + '?' + qstr, {
      headers: this.passportHeaders(pathname, true)
    });
    const p = safeJsonParse(res.body);
    const j = p.ok ? p.data : {};
    if (j.message !== 'success' || !j.data || !j.data.token) {
      throw new DouyinApiError('获取二维码失败: ' + String(res.body || '').slice(0, 140), res.status);
    }
    const rawQr = String(j.data.qrcode || '');
    const qrB64 = rawQr.replace(/^data:image\/[^;]+;base64,/, '');
    this.qrToken = j.data.token;
    return {
      token: j.data.token,
      qrcodeBase64: qrB64,
      expireSeconds: 60,
      raw: j
    };
  }

  async checkQrConnect(token, verifyContext) {
    const tok = token || this.qrToken;
    const pathname = '/passport/web/check_qrconnect/';
    const formObj = {
      need_logo: 'false',
      is_frontier: 'true',
      token: tok,
      is_new_login: '1',
      next: 'https://www.douyin.com',
      need_short_url: 'true'
    };
    const signBody = Object.assign({}, formObj);
    if (verifyContext && verifyContext.passport_mfa_retry_tag) {
      formObj.passport_mfa_retry_tag = verifyContext.passport_mfa_retry_tag || '1';
      formObj.std_verify_flow_id = verifyContext.std_verify_flow_id || '';
      formObj.std_verify_scene = verifyContext.std_verify_scene || 'account_login';
      formObj.std_verify_template = verifyContext.std_verify_template || 'ato_web';
      formObj.std_verify_token = verifyContext.std_verify_token || '';
      formObj.std_verify_type = verifyContext.std_verify_type || 'MFA';
      formObj.std_verify_way = verifyContext.std_verify_way || 'mobile_sms_verify';
    }
    const baseQ = this.passportCommonQuery({ pVerReal: verifyContext ? '1.0.0.444' : '0' });
    const signed = passportSign(baseQ, signBody);
    const params = Object.assign({}, baseQ, {
      sign: signed.sign,
      qs: signed.qs,
      msToken: this.jar.get('msToken') || ''
    });
    const h = this.passportHeaders(pathname, true);
    if (verifyContext && verifyContext.passport_mfa_retry_tag) {
      h['x-secsdk-csrf-token'] = 'DOWNGRADE';
    }
    h['Content-Type'] = 'application/x-www-form-urlencoded';
    const formStr = serializeQuery(formObj);
    const qstr = buildSignedQuery(params, this.ua, { host: 'www.douyin.com', body: formStr });
    const res = await this.request('POST', 'https://www.douyin.com' + pathname + '?' + qstr, {
      headers: h,
      bodyRaw: formStr,
      referer: 'https://www.douyin.com/'
    });
    const p = safeJsonParse(res.body);
    const j = p.ok ? p.data : {};
    const data = j.data || {};
    if (data.error_code === 7 || data.error_code === 1105) {
      return { state: 'throttled', data: data };
    }
    if (data.account_flow === 'verify' || (data.error_code === 2046 && data.biz_params)) {
      let bp = data.biz_params || {};
      if (typeof bp === 'string') {
        const parsedBp = safeJsonParse(bp);
        bp = parsedBp.ok ? parsedBp.data : {};
      }
      return {
        state: 'verify',
        needMfa: true,
        verifyContext: Object.assign({ encrypt_uid: data.encrypt_uid || bp.encrypt_uid || '' }, bp),
        data: data
      };
    }
    if (data.status === 'confirmed') {
      if (data.redirect_url && isAllowedDouyinRedirect(data.redirect_url)) {
        try {
          await this.request('GET', data.redirect_url, { referer: 'https://www.douyin.com/', timeoutMs: 10000 });
        } catch (e) { /* cookie already absorbed */ }
      }
      return { state: 'confirmed', userData: data.user_data, data: data };
    }
    if (data.status === 'expired' || data.status === 'timeout') return { state: 'expired', data: data };
    if (data.status === 'scanned') return { state: 'scanned', data: data };
    return { state: data.status || 'new', data: data };
  }

  async sendSmsCodeForQr(verifyCtx, opts) {
    const o = opts || {};
    const def = pickMfaWays(verifyCtx)[0];
    const way = o.way || def.way;
    const type = o.type || (way === 'assist_mobile_sms_verify' ? '39' : '22');
    const pathname = '/passport/web/send_code/';
    const q = {
      passport_jssdk_version: '5.1.2',
      passport_jssdk_type: 'lite',
      is_from_ttaccountsdk: '1',
      aid: APP_ID,
      language: 'zh',
      account_app_language: 'zh-CN',
      new_authn_sdk_version: '1.0.0.444-web',
      device_platform: 'web',
      biz_trace_id: this.bizTraceId,
      msToken: this.jar.get('msToken') || ''
    };
    const formObj = {
      mix_mode: '1',
      type: passportEncrypt(String(type)),
      encrypt_uid: (verifyCtx && verifyCtx.encrypt_uid) || '',
      verify_ticket: (verifyCtx && verifyCtx.verify_ticket) || '',
      copywriting_key: 'qr_connect',
      ies_safety_diversion_tag: 'mfa',
      new_verify_flow: '',
      std_verify_flow_id: (verifyCtx && verifyCtx.std_verify_flow_id) || '',
      std_verify_scene: (verifyCtx && verifyCtx.std_verify_scene) || 'account_login',
      std_verify_template: (verifyCtx && verifyCtx.std_verify_template) || 'ato_web',
      std_verify_token: (verifyCtx && verifyCtx.std_verify_token) || '',
      std_verify_type: (verifyCtx && verifyCtx.std_verify_type) || 'MFA',
      std_verify_way: way,
      is6Digits: '1',
      aid: APP_ID,
      new_authn_sdk_version: '1.0.0.444-web'
    };
    const qstr = buildSignedQuery(q, this.ua, { host: 'www.douyin.com', body: formObj });
    const h = Object.assign({}, this.passportHeaders(pathname, false), {
      'Content-Type': 'application/x-www-form-urlencoded',
      'x-secsdk-csrf-token': 'DOWNGRADE'
    });
    const res = await this.request('POST', 'https://www.douyin.com' + pathname + '?' + qstr, {
      headers: h,
      form: formObj
    });
    const p = safeJsonParse(res.body);
    return p.ok ? p.data : { message: 'error' };
  }

  async validateSmsCodeForQr(verifyCtx, smsCode, opts) {
    const o = opts || {};
    const def = pickMfaWays(verifyCtx)[0];
    const way = o.way || def.way;
    const type = o.type || (way === 'assist_mobile_sms_verify' ? '39' : '22');
    const pathname = '/passport/web/validate_code/';
    const q = {
      passport_jssdk_version: '5.1.2',
      passport_jssdk_type: 'lite',
      is_from_ttaccountsdk: '1',
      aid: APP_ID,
      language: 'zh',
      account_app_language: 'zh-CN',
      new_authn_sdk_version: '1.0.0.444-web',
      device_platform: 'web',
      biz_trace_id: this.bizTraceId,
      msToken: this.jar.get('msToken') || ''
    };
    const formObj = {
      mix_mode: '1',
      type: passportEncrypt(String(type)),
      encrypt_uid: (verifyCtx && verifyCtx.encrypt_uid) || '',
      verify_ticket: (verifyCtx && verifyCtx.verify_ticket) || '',
      copywriting_key: 'qr_connect',
      ies_safety_diversion_tag: 'mfa',
      new_verify_flow: '',
      std_verify_flow_id: (verifyCtx && verifyCtx.std_verify_flow_id) || '',
      std_verify_scene: (verifyCtx && verifyCtx.std_verify_scene) || 'account_login',
      std_verify_template: (verifyCtx && verifyCtx.std_verify_template) || 'ato_web',
      std_verify_token: (verifyCtx && verifyCtx.std_verify_token) || '',
      std_verify_type: (verifyCtx && verifyCtx.std_verify_type) || 'MFA',
      std_verify_way: way,
      code: passportEncrypt(String(smsCode || '')),
      aid: APP_ID,
      new_authn_sdk_version: '1.0.0.444-web'
    };
    const qstr = buildSignedQuery(q, this.ua, { host: 'www.douyin.com', body: formObj });
    const h = Object.assign({}, this.passportHeaders(pathname, false), {
      'Content-Type': 'application/x-www-form-urlencoded',
      'x-secsdk-csrf-token': 'DOWNGRADE'
    });
    const res = await this.request('POST', 'https://www.douyin.com' + pathname + '?' + qstr, {
      headers: h,
      form: formObj
    });
    const p = safeJsonParse(res.body);
    return p.ok ? p.data : { message: 'error' };
  }

  /* ---------------- Feed (Recommend / Discover / Follow) ---------------- */
  async getTabFeed(opts) {
    const o = opts || {};
    const refreshIndex = o.refreshIndex || 1;
    const pullType = o.pullType !== undefined ? o.pullType : (refreshIndex > 1 ? 2 : 0);
    const params = this.commonParams({
      filterGids: o.filterGids || '',
      tag_id: o.tagId || '',
      live_insert_type: '',
      count: o.count || 10,
      refresh_index: refreshIndex,
      video_type_select: 1,
      aweme_pc_rec_raw_data: JSON.stringify({
        is_client: false,
        ff_danmaku_status: 1,
        danmaku_switch_status: 0,
        is_dash_user: 0,
        related_recommend: 1,
        is_xigua_user: 0
      }),
      globalwid: '',
      min_window: 0,
      free_right: 0,
      plug_block: 0,
      ug_source: '',
      creative_id: '',
      pull_type: pullType,
      view_count: o.viewCount || 0,
      webcast_sdk_version: '170400',
      webcast_version_code: '170400'
    }, { supportH265: '0' });
    return this.getJson('/aweme/v1/web/tab/feed/', params, {
      referer: 'https://www.douyin.com/?recommend=1',
      websign: true
    });
  }

  async getModuleFeed(opts) {
    const o = opts || {};
    if (!this.jar.uifid) await this.ensureUifid(false);
    const params = this.commonParams({
      module_id: o.moduleId !== undefined ? o.moduleId : 3003101,
      count: o.count || 16,
      filterGids: o.filterGids || '',
      presented_ids: o.presentedIds || '',
      refresh_index: o.refreshIndex || 1,
      refer_id: o.referId || '',
      refer_type: o.referType !== undefined ? o.referType : 10,
      pull_type: o.pullType !== undefined ? o.pullType : 2,
      awemePcRecRawData: JSON.stringify({ is_xigua_user: 0, danmaku_switch_status: 0, is_client: false }),
      'Seo-Flag': 0,
      install_time: Math.floor(Date.now() / 1000),
      tag_id: o.tagId || '',
      use_lite_type: o.useLiteType !== undefined ? o.useLiteType : 0,
      xigua_user: 0
    }, { supportH265: '0' });
    const r = await this.postForm('/aweme/v2/web/module/feed/', params, '', {
      referer: 'https://www.douyin.com/jingxuan'
    });
    return r.data;
  }

  async getRelatedFeed(awemeId, opts) {
    const o = opts || {};
    const params = this.commonParams({
      aweme_id: String(awemeId),
      count: o.count || 10,
      filterGids: o.filterGids || '',
      refresh_index: o.refreshIndex || 1,
      awemePcRecRawData: JSON.stringify({ is_xigua_user: 0, danmaku_switch_status: 0 }),
      sub_channel_id: 0,
      'Seo-Flag': 0
    }, { supportH265: '0' });
    return this.getJson('/aweme/v1/web/aweme/related/', params, {
      referer: 'https://www.douyin.com/video/' + awemeId
    });
  }

  async getFollowFeed(opts) {
    const o = opts || {};
    const cursor = o.cursor || 0;
    const pullType = o.pullType !== undefined ? o.pullType : (cursor ? 2 : 0);
    const params = this.commonParams({
      cursor: cursor,
      level: o.level !== undefined ? o.level : 1,
      count: o.count || 20,
      pull_type: pullType,
      aweme_ids: o.awemeIds || '',
      room_ids: o.roomIds || '',
      webcast_sdk_version: '170400',
      webcast_version_code: '170400'
    }, { supportH265: '0' });
    return this.getJson('/aweme/v1/web/follow/feed/', params, {
      referer: 'https://www.douyin.com/follow',
      websign: true
    });
  }

  async getMobileFeed(opts) {
    const o = opts || {};
    const dev = this.ensureMobileDevice();
    const maxCursor = o.maxCursor || 0;
    const pullType = o.pullType !== undefined ? o.pullType : (maxCursor ? 2 : 0);
    const isColdStart = o.isColdStart !== undefined ? (o.isColdStart ? 1 : 0) : (pullType === 0 ? 1 : 0);
    const cachedItemNum = Math.max(0, Math.floor(Number(o.cachedItemNum) || 0));
    const params = {
      type: 0,
      max_cursor: maxCursor,
      min_cursor: -1,
      count: o.count || 6,
      pull_type: pullType,
      cached_item_num: cachedItemNum,
      is_cold_start: isColdStart,
      aid: 1128,
      version_code: 310600,
      device_platform: 'android',
      os_version: 13,
      resolution: '1080*2400',
      dpi: 420,
      feed_style: 0,
      device_id: o.deviceId || dev.deviceId,
      iid: o.iid || dev.iid,
      openudid: o.openudid || dev.openudid
    };
    const qs = serializeQuery(params);
    const headers = {
      'User-Agent': 'com.ss.android.ugc.aweme/310601 (Linux; U; Android 13; zh_CN; Pixel 7; Build/TQ3A.230901.001; Cronet/TTNetVersion:b4d74d15)',
      'Accept': 'application/json'
    };
    // Explicitly forward Douyin session cookies across domain (jar.cookieHeaderFor filters out .douyin.com).
    const cookieStr = this.jar.toString();
    if (cookieStr) headers.Cookie = cookieStr;

    const endpoints = [
      'https://api5-normal-c-hl.amemv.com/aweme/v1/feed/',
      'https://aweme.snssdk.com/aweme/v1/feed/'
    ];
    let lastData = null;
    let lastErr = null;
    for (let i = 0; i < endpoints.length; i++) {
      try {
        const res = await dyHttpRequest({
          method: 'GET',
          url: endpoints[i] + '?' + qs,
          headers: headers,
          timeoutMs: 18000
        });
        const parsed = safeJsonParse(res && res.body);
        if (!parsed.ok || !parsed.data || typeof parsed.data !== 'object') {
          lastErr = new DouyinApiError(
            'Mobile feed返回非JSON (HTTP ' + (res ? res.status : 0) + ')',
            res ? res.status : 0,
            String((res && res.body) || '').slice(0, 120)
          );
          continue;
        }
        const data = parsed.data;
        lastData = data;
        const list = Array.isArray(data.aweme_list) ? data.aweme_list : [];
        if (Number(data.status_code) === 0 && list.length > 0) {
          return data;
        }
        lastErr = null;
      } catch (e) {
        lastErr = e;
      }
    }
    if (lastData) return lastData;
    throw lastErr || new DouyinApiError('Mobile feed请求失败', 0, '');
  }

  /* ---------------- Search (Hot Board / Suggest / General / Video / User) ---------------- */
  async getHotSearch(opts) {
    const o = opts || {};
    const params = this.commonParams({
      detail_list: 1,
      source: 6,
      board_type: o.boardType !== undefined ? o.boardType : 0
    }, { supportH265: '0' });
    return this.getJson('/aweme/v1/web/hot/search/list/', params, {
      host: 'www-hj.douyin.com',
      referer: 'https://www.douyin.com/'
    });
  }

  async getSuggestWords(opts) {
    const o = opts || {};
    const params = this.commonParams({
      business_id: o.businessId || '30068',
      count: o.count || 9,
      penetrate_params: '{}'
    }, { supportH265: '0' });
    return this.getJson('/aweme/v1/web/api/suggest_words/', params, {
      referer: 'https://www.douyin.com/'
    });
  }

  async getSearchSug(keyword, opts) {
    const o = opts || {};
    const params = this.commonParams({
      keyword: String(keyword || '').trim(),
      source: o.source || 'aweme_video_web'
    }, { supportH265: '0' });
    return this.getJson('/aweme/v1/web/search/sug/', params, {
      host: 'www-hj.douyin.com',
      referer: 'https://www.douyin.com/'
    });
  }

  async searchGeneral(keyword, opts) {
    const o = opts || {};
    const kw = String(keyword || '').trim();
    const offset = Number(o.offset) || 0;
    const sortType = String(o.sortType !== undefined ? o.sortType : '0');
    const publishTime = String(o.publishTime !== undefined ? o.publishTime : '0');
    const isFilter = (sortType !== '0' || publishTime !== '0') ? 1 : 0;
    const extra = {
      search_channel: 'aweme_general',
      enable_history: 1,
      keyword: kw,
      search_source: o.searchSource || (offset > 0 || isFilter ? 'tab_search' : 'normal_search'),
      query_correct_type: 1,
      is_filter_search: isFilter,
      from_group_id: '',
      disable_rs: 0,
      offset: offset,
      count: o.count || 12,
      need_filter_settings: offset === 0 ? 1 : 0,
      list_type: 'multi',
      pc_search_top_1_params: JSON.stringify({ enable_ai_search_top_1: 1 })
    };
    if (o.searchId) extra.search_id = String(o.searchId);
    if (isFilter) {
      extra.filter_selected = JSON.stringify({
        sort_type: sortType,
        publish_time: publishTime
      });
      extra.sort_type = sortType;
      extra.publish_time = publishTime;
    }
    const params = this.commonParams(extra, { supportH265: '0' });
    return this.getJson('/aweme/v1/web/general/search/single/', params, {
      referer: 'https://www.douyin.com/search/' + encodeURIComponent(kw) + '?type=general'
    });
  }

  async searchVideos(keyword, opts) {
    const o = opts || {};
    const kw = String(keyword || '').trim();
    const offset = Number(o.offset) || 0;
    const sortType = String(o.sortType !== undefined ? o.sortType : '0');
    const publishTime = String(o.publishTime !== undefined ? o.publishTime : '0');
    const isFilter = (sortType !== '0' || publishTime !== '0') ? 1 : 0;
    const extra = {
      search_channel: 'aweme_video_web',
      enable_history: 1,
      keyword: kw,
      search_source: o.searchSource || (offset > 0 || isFilter ? 'tab_search' : 'switch_tab'),
      query_correct_type: 1,
      is_filter_search: isFilter,
      from_group_id: '',
      disable_rs: 0,
      offset: offset,
      count: o.count || 12,
      need_filter_settings: offset === 0 ? 1 : 0,
      list_type: 'multi',
      sort_type: sortType,
      publish_time: publishTime,
      pc_search_top_1_params: JSON.stringify({ enable_ai_search_top_1: 1 })
    };
    if (o.searchId) extra.search_id = String(o.searchId);
    const params = this.commonParams(extra, { supportH265: '0' });
    return this.getJson('/aweme/v1/web/search/item/', params, {
      referer: 'https://www.douyin.com/search/' + encodeURIComponent(kw) + '?type=video'
    });
  }

  async searchUsers(keyword, opts) {
    const o = opts || {};
    const kw = String(keyword || '').trim();
    const offset = Number(o.offset) || 0;
    const extra = {
      search_channel: 'aweme_user_web',
      enable_history: 1,
      keyword: kw,
      search_source: o.searchSource || (offset > 0 ? 'tab_search' : 'switch_tab'),
      query_correct_type: 1,
      is_filter_search: 0,
      from_group_id: '',
      disable_rs: 0,
      offset: offset,
      count: o.count || 12,
      need_filter_settings: offset === 0 ? 1 : 0,
      pc_search_top_1_params: JSON.stringify({ enable_ai_search_top_1: 1 })
    };
    if (o.searchId) extra.search_id = String(o.searchId);
    const params = this.commonParams(extra, { supportH265: '0' });
    return this.getJson('/aweme/v1/web/discover/search/', params, {
      referer: 'https://www.douyin.com/search/' + encodeURIComponent(kw) + '?type=user'
    });
  }

  async getAwemeDetail(awemeId) {
    const params = this.commonParams({ aweme_id: String(awemeId) }, { supportH265: '0' });
    return this.getJson('/aweme/v1/web/aweme/detail/', params, {
      referer: 'https://www.douyin.com/video/' + awemeId,
      websign: true
    });
  }

  async getMultiAwemeDetail(awemeIds, opts) {
    const o = opts || {};
    const ids = [];
    const seen = {};
    const raw = Array.isArray(awemeIds) ? awemeIds : [awemeIds];
    for (let i = 0; i < raw.length; i++) {
      const s = String(raw[i] || '').trim();
      if (s && /^\d+$/.test(s) && !seen[s]) {
        seen[s] = true;
        ids.push(s);
      }
    }
    if (ids.length === 0) return { aweme_details: [] };
    if (!this.jar.uifid) await this.ensureUifid(false);
    const params = this.commonParams({
      aweme_ids: '[' + ids.join(',') + ']',
      origin_type: o.originType || 'chat',
      request_source: o.requestSource !== undefined ? o.requestSource : 3,
      conversation_short_id: String(o.conversationShortId || '')
    }, { supportH265: '0' });
    const res = await this.request('POST', 'https://www-hj.douyin.com/aweme/v1/web/multi/aweme/detail/', {
      params: params,
      bodyRaw: '',
      host: 'www-hj.douyin.com',
      referer: 'https://www.douyin.com/chat?isPopup=1',
      headers: {
        'Origin': 'https://www.douyin.com',
        'Accept': 'application/json, text/plain, */*'
      }
    });
    const parsed = safeJsonParse(res.body);
    return (parsed.ok && parsed.data) ? parsed.data : { aweme_details: [] };
  }

  /* ---------------- Comments ---------------- */
  async getComments(awemeId, opts) {
    const o = opts || {};
    const params = this.commonParams({
      aweme_id: String(awemeId),
      cursor: o.cursor || 0,
      count: o.count || 20,
      item_type: 0,
      whale_cut_token: '',
      cut_version: 1,
      rcFT: ''
    });
    return this.getJson('/aweme/v1/web/comment/list/', params, {
      host: 'www-hj.douyin.com',
      referer: 'https://www.douyin.com/video/' + awemeId
    });
  }

  async getCommentReplies(awemeId, commentId, opts) {
    const o = opts || {};
    const params = this.commonParams({
      item_id: String(awemeId),
      comment_id: String(commentId),
      cursor: o.cursor || 0,
      count: o.count || 10,
      item_type: 0,
      cut_version: 1
    });
    return this.getJson('/aweme/v1/web/comment/list/reply/', params, {
      host: 'www-hj.douyin.com',
      referer: 'https://www.douyin.com/video/' + awemeId
    });
  }

  async getEmojiList() {
    if (this._emojiListCache) return this._emojiListCache;
    const qs = '?device_platform=webapp&aid=6383&channel=channel_pc_web';
    const urls = [
      'https://www.douyin.com/aweme/v1/web/emoji/list' + qs,
      'https://www-hj.douyin.com/aweme/v1/web/emoji/list' + qs,
      'https://www.douyin.com/aweme/v1/web/emoji/list'
    ];
    let lastData = null;
    let lastErr = null;
    for (let i = 0; i < urls.length; i++) {
      try {
        const res = await this.request('GET', urls[i], {
          referer: 'https://www.douyin.com/',
          headers: { 'Accept': 'application/json, text/plain, */*' },
          timeoutMs: 15000
        });
        const parsed = safeJsonParse(res && res.body);
        if (!parsed.ok || !parsed.data || typeof parsed.data !== 'object') {
          lastErr = new DouyinApiError(
            'Emoji list返回非JSON (HTTP ' + (res ? res.status : 0) + ')',
            res ? res.status : 0,
            String((res && res.body) || '').slice(0, 120)
          );
          continue;
        }
        const data = parsed.data;
        lastData = data;
        const list = Array.isArray(data.emoji_list)
          ? data.emoji_list
          : ((data.data && Array.isArray(data.data.emoji_list)) ? data.data.emoji_list : null);
        if (list && list.length > 0) {
          this._emojiListCache = data;
          return data;
        }
      } catch (e) {
        lastErr = e;
      }
    }
    if (lastData) return lastData;
    throw lastErr || new DouyinApiError('获取表情列表失败', 0, '');
  }

  /* ---------------- Write ops (www-hj.douyin.com + body-signed a_bogus + MFA decision) ---------------- */
  parseVerifyDecision(res) {
    const hm = (res && res.headersMap) || {};
    const raw = hm['x-tt-verify-passport-decision'];
    if (!raw) return null;
    const p = safeJsonParse(raw);
    if (p.ok && p.data && typeof p.data === 'object') return p.data;
    return { raw: String(raw) };
  }

  hasMfaDecision(res, j) {
    const hm = (res && res.headersMap) || {};
    if (hm['x-tt-verify-passport-decision']) return true;
    const rawBody = res && typeof res.body === 'string' ? res.body : '';
    if (rawBody) {
      return rawBody.indexOf('"account_flow":"verify"') >= 0 || rawBody.indexOf('"verify_ways"') >= 0;
    }
    if (!j || typeof j !== 'object') return false;
    if (j.account_flow === 'verify' || j.verify_ways) return true;
    const d = j.data;
    if (d && typeof d === 'object' && (d.account_flow === 'verify' || d.verify_ways)) return true;
    return false;
  }

  async _postWriteAction(path, form, opts) {
    const o = opts || {};
    const host = o.host || 'www-hj.douyin.com';
    if (!this.jar.uifid) await this.ensureUifid(false);
    const params = this.commonParams({}, { supportH265: '0' });
    const uid = o.selfUid || this.selfUid || this.jar.get('uid') || '';
    let qstr = buildSignedQuery(params, this.ua, { host: host, body: form });
    if (uid) qstr += '&uid=' + md5Hex(String(uid));
    const h = Object.assign({
      'Origin': 'https://www.douyin.com',
      'x-secsdk-csrf-token': 'DOWNGRADE',
      'Accept': 'application/json, text/plain, */*'
    }, o.headers || {});
    const res = await this.request('POST', 'https://' + host + path + '?' + qstr, {
      host: host,
      form: form,
      referer: o.referer || 'https://www.douyin.com/?recommend=1',
      headers: h
    });
    const p = safeJsonParse(res.body);
    const j = p.ok && p.data ? p.data : {};
    const decision = this.parseVerifyDecision(res);
    const needMfa = !!decision || this.hasMfaDecision(res, j);
    return Object.assign({}, j, {
      ok: p.ok && j.status_code === 0,
      httpStatus: res.status,
      needMfa: needMfa,
      verifyDecision: decision
    });
  }

  async diggAweme(awemeId, opts) {
    const o = opts || {};
    const diggType = o.diggType !== undefined ? o.diggType : 1;
    const form = { aweme_id: String(awemeId), item_type: '0', type: String(diggType) };
    if (o.verifyTicket) form.verify_ticket = String(o.verifyTicket);
    return this._postWriteAction('/aweme/v1/web/commit/item/digg/', form, {
      host: 'www-hj.douyin.com',
      selfUid: o.selfUid,
      referer: 'https://www.douyin.com/?recommend=1'
    });
  }

  async collectAweme(awemeId, opts) {
    const o = opts || {};
    const action = o.action !== undefined ? o.action : 1;
    const form = { action: String(action), aweme_id: String(awemeId), aweme_type: '0' };
    if (o.verifyTicket) form.verify_ticket = String(o.verifyTicket);
    return this._postWriteAction('/aweme/v1/web/aweme/collect/', form, {
      host: 'www-hj.douyin.com',
      selfUid: o.selfUid,
      referer: 'https://www.douyin.com/?recommend=1'
    });
  }

  async followUser(opts) {
    const o = opts || {};
    const actionType = o.actionType !== undefined ? o.actionType : 1;
    const form = {
      type: String(actionType),
      action_type: String(actionType),
      from: '19',
      from_pre: '19',
      channel_id: '3'
    };
    if (o.userId) form.user_id = String(o.userId);
    if (o.secUserId) form.sec_user_id = String(o.secUserId);
    if (o.verifyTicket) form.verify_ticket = String(o.verifyTicket);
    return this._postWriteAction('/aweme/v1/web/commit/follow/user/', form, {
      host: 'www-hj.douyin.com',
      selfUid: o.selfUid,
      referer: o.secUserId ? 'https://www.douyin.com/user/' + o.secUserId : 'https://www.douyin.com/?recommend=1'
    });
  }

  async sendSmsCodeSecondary(decision, opts) {
    const o = opts || {};
    this.initPassportState();
    const d = decision || {};
    const cp = d.common_params || {};
    const ep = d.event_params || {};
    const def = pickMfaWays(d)[0];
    const way = o.way || def.way;
    const type = o.type || (way === 'assist_mobile_sms_verify' ? '39' : '22');
    const pathname = '/passport/web/send_code/';
    const q = {
      passport_jssdk_version: '5.1.2',
      passport_jssdk_type: 'lite',
      is_from_ttaccountsdk: '1',
      aid: APP_ID,
      language: 'zh',
      account_app_language: 'zh-CN',
      new_authn_sdk_version: '1.0.0.444-web',
      device_platform: 'web',
      biz_trace_id: this.bizTraceId,
      msToken: this.jar.get('msToken') || ''
    };
    const formObj = {
      mix_mode: '1',
      type: passportEncrypt(String(type)),
      encrypt_uid: d.encrypt_uid || '',
      verify_ticket: '',
      copywriting_key: cp.copywriting_key || ep.verify_scene || 'follow',
      ies_safety_diversion_tag: 'mfa',
      new_verify_flow: cp.new_verify_flow || '',
      std_verify_way: way,
      is6Digits: '1',
      aid: APP_ID,
      new_authn_sdk_version: '1.0.0.444-web'
    };
    const qstr = buildSignedQuery(q, this.ua, { host: 'www.douyin.com', body: formObj });
    const h = Object.assign({}, this.passportHeaders(pathname, false), {
      'Content-Type': 'application/x-www-form-urlencoded',
      'x-secsdk-csrf-token': 'DOWNGRADE'
    });
    const res = await this.request('POST', 'https://www.douyin.com' + pathname + '?' + qstr, {
      headers: h,
      form: formObj
    });
    const p = safeJsonParse(res.body);
    return p.ok ? p.data : { message: 'error' };
  }

  async validateSmsCodeSecondary(decision, smsCode, opts) {
    const o = opts || {};
    this.initPassportState();
    const d = decision || {};
    const cp = d.common_params || {};
    const ep = d.event_params || {};
    const def = pickMfaWays(d)[0];
    const way = o.way || def.way;
    const type = o.type || (way === 'assist_mobile_sms_verify' ? '39' : '22');
    const pathname = '/passport/web/validate_code/';
    const q = {
      passport_jssdk_version: '5.1.2',
      passport_jssdk_type: 'lite',
      is_from_ttaccountsdk: '1',
      aid: APP_ID,
      language: 'zh',
      account_app_language: 'zh-CN',
      new_authn_sdk_version: '1.0.0.444-web',
      device_platform: 'web',
      biz_trace_id: this.bizTraceId,
      msToken: this.jar.get('msToken') || ''
    };
    const formObj = {
      mix_mode: '1',
      type: passportEncrypt(String(type)),
      encrypt_uid: d.encrypt_uid || '',
      verify_ticket: '',
      copywriting_key: cp.copywriting_key || ep.verify_scene || 'follow',
      ies_safety_diversion_tag: 'mfa',
      new_verify_flow: cp.new_verify_flow || '',
      std_verify_way: way,
      code: passportEncrypt(String(smsCode || '')),
      aid: APP_ID,
      new_authn_sdk_version: '1.0.0.444-web'
    };
    const qstr = buildSignedQuery(q, this.ua, { host: 'www.douyin.com', body: formObj });
    const h = Object.assign({}, this.passportHeaders(pathname, false), {
      'Content-Type': 'application/x-www-form-urlencoded',
      'x-secsdk-csrf-token': 'DOWNGRADE'
    });
    const res = await this.request('POST', 'https://www.douyin.com' + pathname + '?' + qstr, {
      headers: h,
      form: formObj
    });
    const p = safeJsonParse(res.body);
    return p.ok ? p.data : { message: 'error' };
  }

  /* ---------------- User Profile, Works & Relations ---------------- */
  async getSelfProfile() {
    const params = this.commonParams({
      publish_video_strategy_type: 2,
      source: 'channel_pc_web',
      personal_center_strategy: 1
    });
    const res = await this.getJson('/aweme/v1/web/user/profile/self/', params, {
      referer: 'https://www.douyin.com/user/self'
    });
    if (res && res.user && res.user.uid) {
      this.selfUid = String(res.user.uid);
    }
    return res;
  }

  async getUserProfile(secUserId) {
    const params = this.commonParams({
      sec_user_id: secUserId,
      publish_video_strategy_type: 2,
      source: 'channel_pc_web',
      personal_center_strategy: 1,
      profile_other_record_enable: 1,
      land_to: 1
    });
    return this.getJson('/aweme/v1/web/user/profile/other/', params, {
      referer: 'https://www.douyin.com/user/' + secUserId
    });
  }

  async getUserPosts(secUserId, opts) {
    const o = opts || {};
    const maxCursor = o.maxCursor || 0;
    const params = this.commonParams({
      sec_user_id: secUserId,
      max_cursor: maxCursor,
      locate_query: false,
      show_live_replay_strategy: 1,
      need_time_list: (maxCursor === 0 || maxCursor === '0') ? 1 : 0,
      time_list_query: 0,
      whale_cut_token: '',
      cut_version: 1,
      count: o.count || 18,
      publish_video_strategy_type: 2,
      from_user_page: 1,
      version_code: '290100',
      version_name: '29.1.0'
    }, { supportH265: '0' });
    return this.getJson('/aweme/v1/web/aweme/post/', params, {
      referer: 'https://www.douyin.com/user/' + secUserId,
      websign: true
    });
  }

  async getUserFavorite(secUserId, opts) {
    const o = opts || {};
    const params = this.commonParams({
      sec_user_id: secUserId,
      max_cursor: o.maxCursor || 0,
      min_cursor: 0,
      whale_cut_token: '',
      cut_version: 1,
      count: o.count || 18,
      publish_video_strategy_type: 2
    });
    return this.getJson('/aweme/v1/web/aweme/favorite/', params, {
      host: 'www-hj.douyin.com',
      referer: 'https://www.douyin.com/user/' + secUserId + '?showTab=like',
      websign: true
    });
  }

  async getCollectionList(opts) {
    const o = opts || {};
    const params = this.commonParams({ publish_video_strategy_type: 2 });
    const r = await this.postForm('/aweme/v1/web/aweme/listcollection/', params, {
      count: o.count || 12,
      cursor: o.cursor || 0
    }, {
      host: 'www-hj.douyin.com',
      websign: true,
      referer: 'https://www.douyin.com/user/self?from_tab_name=main&showTab=favorite_collection'
    });
    return r.data;
  }

  async getFollowingList(opts) {
    const o = opts || {};
    const maxTime = o.maxTime || 0;
    const params = this.commonParams({
      user_id: o.userId,
      sec_user_id: o.secUserId,
      offset: o.offset || 0,
      min_time: 0,
      max_time: maxTime,
      count: o.count || 20,
      source_type: maxTime === 0 ? 4 : 1,
      gps_access: 0,
      address_book_access: 0,
      is_top: 1,
      webcast_sdk_version: '170400',
      webcast_version_code: '170400'
    }, { includeUifid: false });
    return this.getJson('/aweme/v1/web/user/following/list/', params, {
      host: 'www-hj.douyin.com',
      referer: 'https://www.douyin.com/user/' + o.secUserId
    });
  }

  async getFollowerList(opts) {
    const o = opts || {};
    const mt = o.maxTime || Math.floor(Date.now() / 1000);
    const params = this.commonParams({
      user_id: o.userId,
      sec_user_id: o.secUserId,
      offset: o.offset || 0,
      min_time: 0,
      max_time: mt,
      count: o.count || 20,
      source_type: 1,
      gps_access: 0,
      address_book_access: 0
    });
    return this.getJson('/aweme/v1/web/user/follower/list/', params, {
      host: 'www-hj.douyin.com',
      referer: 'https://www.douyin.com/user/' + o.secUserId
    });
  }

  /* ---------------- IM Private Messages (Protobuf over HTTP) ---------------- */
  async imPost(path, payload, cmd) {
    const res = await this.request('POST', 'https://imapi.douyin.com' + path, {
      bodyRaw: payload,
      host: 'imapi.douyin.com',
      binaryResp: true,
      headers: {
        'Content-Type': 'application/x-protobuf',
        'Accept': 'application/x-protobuf',
        'Origin': 'https://www.douyin.com',
        'Referer': 'https://www.douyin.com/'
      }
    });
    if (!res.buf || res.buf.length === 0) {
      throw new DouyinApiError('IM 返回空响应 (HTTP ' + res.status + ')', res.status);
    }
    const env = parseProto(res.buf);
    const errCode = numField(env[3]);
    const errMsg = strField(firstField(env, 4, ''));
    if (errCode !== 0) {
      throw new DouyinApiError('IM 错误 ' + errCode + ': ' + errMsg, errCode);
    }
    return parseImResponse(res.buf, cmd);
  }

  async imGetInit() {
    const body = concatBytes([pbInt(2, 0, true), pbInt(3, 20, true), pbInt(4, 1, true)]);
    const payload = buildImEnvelope(2043, 1, body, this.ua);
    const cmdBody = await this.imPost('/v1/message/get_message_by_init', payload, 2043);
    const conversations = [];
    const entries = asList(cmdBody[1]);
    for (let i = 0; i < entries.length; i++) {
      const entryRaw = entries[i];
      if (!(entryRaw instanceof Uint8Array)) continue;
      const e = parseProto(entryRaw);
      const coreBuf = firstField(e, 1);
      if (!(coreBuf instanceof Uint8Array)) continue;
      const c = parseProto(coreBuf);
      const lastRaw = firstField(e, 2);
      const participants = [];
      const f6 = firstField(c, 6);
      if (f6 instanceof Uint8Array) {
        const pList = asList(parseProto(f6)[1]);
        for (let j = 0; j < pList.length; j++) {
          if (!(pList[j] instanceof Uint8Array)) continue;
          const pm = parseProto(pList[j]);
          const pUid = idField(pm[1]);
          const pSecUid = strField(firstField(pm, 5, ''));
          if (pUid || pSecUid) {
            participants.push({ uid: pUid, secUid: pSecUid });
          }
        }
      }
      let coreInfo = null;
      const f50 = firstField(c, 50);
      if (f50 instanceof Uint8Array) {
        const ci = parseProto(f50);
        coreInfo = {
          name: strField(firstField(ci, 5, '')),
          desc: strField(firstField(ci, 6, '')),
          icon: strField(firstField(ci, 7, '')),
          ext: parsePbStringMap(ci[11])
        };
      }
      let settingInfo = null;
      const f51 = firstField(c, 51);
      if (f51 instanceof Uint8Array) {
        const si = parseProto(f51);
        settingInfo = {
          minIndex: idField(si[4]),
          readIndex: idField(si[5]),
          ext: parsePbStringMap(si[9])
        };
      }
      conversations.push({
        conversationId: strField(firstField(c, 1, '')),
        conversationShortId: idField(c[2]),
        conversationType: numField(c[3]),
        ticket: strField(firstField(c, 4, '')),
        participants: participants,
        coreInfo: coreInfo,
        settingInfo: settingInfo,
        lastMessage: lastRaw instanceof Uint8Array ? parseOneMessage(lastRaw) : null
      });
    }
    return { conversations: conversations };
  }

  async imGetSpotlightRelation(opts) {
    const o = opts || {};
    if (!this.jar.uifid) await this.ensureUifid(false);
    const params = this.commonParams({
      count: o.count || 100,
      source: 'coldup_full',
      with_fstatus: 1,
      max_time: o.maxTime || 0,
      min_time: o.minTime || 0,
      address_book_access: 1,
      new_user_login: 0,
      need_sorted_info: 'true',
      need_network_recommend: 'true',
      need_real_network: 'true',
      need_remove_share_panel: 'true'
    });
    return this.getJson('/aweme/v1/web/im/spotlight/relation', params, {
      host: 'www.douyin.com',
      referer: 'https://www.douyin.com/chat?isPopup=1',
      extraHeaders: { 'Accept': 'application/json, text/plain, */*' }
    });
  }

  async imGetUserProfileScene(opts) {
    const o = opts || {};
    if (!o.secUserId && !o.userId) return null;
    if (!this.jar.uifid) await this.ensureUifid(false);
    const extra = {
      wish_flag: 1,
      scene: 5,
      source: 4
    };
    if (o.secUserId) extra.sec_user_id = String(o.secUserId);
    if (o.userId) extra.user_id = String(o.userId);
    const params = this.commonParams(extra);
    return this.getJson('/aweme/v1/web/user/profile/scene/', params, {
      host: 'www-hj.douyin.com',
      referer: 'https://www.douyin.com/chat?isPopup=1',
      extraHeaders: {
        'Origin': 'https://www.douyin.com',
        'Accept': 'application/json, text/plain, */*'
      }
    });
  }

  async imGetConversationHistory(conversationId, opts) {
    const o = opts || {};
    const count = Math.max(1, Math.min(o.count || 30, 50));
    const body = concatBytes([
      pbStr(1, conversationId),
      pbInt(2, o.conversationType || 1, true),
      pbInt(3, String(o.conversationShortId || '0'), true),
      pbInt(4, o.direction || 1, true),
      pbInt(5, String(o.anchorIndex || '0'), true),
      pbInt(6, count, true)
    ]);
    const payload = buildImEnvelope(301, 1, body, this.ua);
    const cmdBody = await this.imPost('/v1/message/get_by_conversation', payload, 301);
    const messages = [];
    const list = asList(cmdBody[1]);
    for (let i = 0; i < list.length; i++) {
      if (list[i] instanceof Uint8Array) messages.push(parseOneMessage(list[i]));
    }
    return {
      messages: messages,
      nextIndex: idField(cmdBody[2]),
      hasMore: numField(cmdBody[3]) !== 0
    };
  }

  ensureImSendTokens() {
    let fp = this.jar.get('s_v_web_id');
    if (!fp) {
      fp = generateSVWebId();
      this.jar.set('s_v_web_id', fp);
    }
    let msToken = this.jar.get('msToken');
    if (!msToken) {
      msToken = generateMsToken();
      this.jar.set('msToken', msToken);
    }
    return { fp: fp, msToken: msToken };
  }

  async imGetIdentitySecurityToken(opts) {
    const o = opts || {};
    const path = '/passport/safe/get_identity_security_token/';
    this.initPassportState();
    const tokens = this.ensureImSendTokens();
    const fetchOnce = async (force) => {
      const q = {
        passport_jssdk_version: '4.2.3',
        passport_jssdk_type: 'lite',
        is_from_ttaccountsdk: '1',
        aid: APP_ID,
        language: 'zh',
        scene: 'web_im',
        auto_retry_req: force ? '1' : '0',
        skip_verify: 'false',
        identity_token_force_get_tag: force ? '1' : '0',
        biz_trace_id: randomHex(4),
        id_token_version: '1.2.10',
        msToken: this.jar.get('msToken') || tokens.msToken
      };
      const qstr = buildSignedQuery(q, this.ua, { host: 'www.douyin.com' });
      const res = await this.request('GET', 'https://www.douyin.com' + path + '?' + qstr, {
        headers: {
          'accept': 'application/json, text/javascript',
          'x-tt-passport-csrf-token': this.jar.get('passport_csrf_token') || '',
          'x-tt-passport-trace-id': this.bizTraceId
        },
        referer: 'https://www.douyin.com/chat?isPopup=1'
      });
      const p = safeJsonParse(res.body);
      const j = p.ok ? p.data : {};
      const d = (j && j.data) || {};
      return { token: d.identity_security_token || '', deviceId: String(d.device_id || '') };
    };
    let out = await fetchOnce(!!o.force);
    if (!out.token && !o.force) {
      out = await fetchOnce(true);
    }
    return out;
  }

  async imCreateSingleConversation(targetUid, selfUid, opts) {
    const o = opts || {};
    const tUid = String(targetUid || '').trim();
    const sUid = String(selfUid || '').trim();
    if (!tUid) {
      return { ok: false, errorDesc: '缺少好友 UID' };
    }
    const parts = [pbInt(1, 1, true), pbInt(2, tUid, true)];
    if (sUid) parts.push(pbInt(2, sUid, true));
    const body = concatBytes(parts);
    const inbox = o.inboxType !== undefined ? o.inboxType : 0;
    const payload = buildImEnvelope(609, inbox, body, this.ua, { 'flow-tag': 'new' });
    const cmdBody = await this.imPost('/v2/conversation/create', payload, 609);
    const status = numField(cmdBody[5]);
    const checkMsg = strField(firstField(cmdBody, 3, ''));
    const convRaw = firstField(cmdBody, 1);
    if (!(convRaw instanceof Uint8Array)) {
      return { ok: false, status: status, errorDesc: checkMsg || ('创建会话失败 (' + status + ')') };
    }
    const c = parseProto(convRaw);
    const conversationId = strField(firstField(c, 1, ''));
    const conversationShortId = idField(c[2]);
    const conversationType = numField(c[3]) || 1;
    const ticket = strField(firstField(c, 4, ''));
    if (!conversationId) {
      return { ok: false, status: status, errorDesc: checkMsg || '未能获取会话 ID' };
    }
    return {
      ok: true,
      conversation: {
        conversationId: conversationId,
        conversationShortId: conversationShortId,
        conversationType: conversationType,
        ticket: ticket
      }
    };
  }

  async imSendVideoMessage(opts) {
    const o = opts || {};
    if (!o.itemId) {
      return { ok: false, errorDesc: '缺少视频 ID' };
    }
    let conversationId = String(o.conversationId || '');
    let conversationShortId = String(o.conversationShortId || '0');
    let conversationType = Number(o.conversationType) || 1;
    let ticket = String(o.ticket || '');

    if (!conversationId && o.targetUid) {
      const created = await this.imCreateSingleConversation(o.targetUid, o.selfUid, { inboxType: 0 });
      if (!created || !created.ok || !created.conversation) {
        return { ok: false, errorDesc: (created && created.errorDesc) || '创建私信会话失败' };
      }
      conversationId = created.conversation.conversationId;
      conversationShortId = created.conversation.conversationShortId;
      conversationType = created.conversation.conversationType || 1;
      ticket = created.conversation.ticket || '';
    }
    if (!conversationId) {
      return { ok: false, errorDesc: '缺少目标会话信息' };
    }

    const identity = await this.imGetIdentitySecurityToken();
    if (!identity.token) {
      return { ok: false, errorDesc: '未获取安全令牌，请在手机抖音完成验证' };
    }

    const isPhotoNote = Number(o.awemeType) === 68;
    const msgType = isPhotoNote ? 77 : 8;
    const coverList = (Array.isArray(o.coverUrlList) && o.coverUrlList.length > 0)
      ? o.coverUrlList
      : (o.cover ? [String(o.cover)] : []);
    const thumbList = (Array.isArray(o.authorAvatarUrlList) && o.authorAvatarUrlList.length > 0)
      ? o.authorAvatarUrlList
      : (o.authorAvatar ? [String(o.authorAvatar)] : []);
    const contentObj = {
      itemId: String(o.itemId),
      aweType: isPhotoNote ? 0 : 800,
      content_title: String(o.desc || ''),
      cover_width: Number(o.width) || 720,
      cover_height: Number(o.height) || 1280,
      cover_url: {
        url_list: coverList,
        uri: String(o.coverUri || '')
      },
      uid: String(o.authorUid || ''),
      content_thumb: {
        url_list: thumbList,
        uri: String(o.authorAvatarUri || '')
      }
    };
    const content = JSON.stringify(contentObj);
    const clientMsgId = generateUuidV4();
    const tokens = this.ensureImSendTokens();

    const bodyParts = [
      pbStr(1, conversationId),
      pbInt(2, conversationType, true),
      pbInt(3, conversationShortId || '0', true),
      pbStr(4, content),
      pbMapEntry(5, 'im_sdk_client_send_msg_time', String(Date.now())),
      pbInt(6, msgType, true)
    ];
    if (ticket) bodyParts.push(pbStr(7, ticket));
    bodyParts.push(pbStr(8, clientMsgId));
    bodyParts.push(pbMapEntry(12, 's:send_ignore_ticket', 'true'));
    bodyParts.push(pbMapEntry(12, 's:im_creator_chat_opt_exp', '0'));
    bodyParts.push(pbMapEntry(12, 's:reverse_creator_im_ex', '0'));
    bodyParts.push(pbMapEntry(12, 's:im_chat_priv_opt_exp', '1'));

    const inbox = o.inboxType !== undefined ? o.inboxType : 0;
    const payload = buildImEnvelope(100, inbox, concatBytes(bodyParts), this.ua, {
      'flow-tag': 'new',
      identity_security_token: identity.token,
      identity_security_device_id: identity.deviceId,
      identity_security_aid: APP_ID
    });
    const fp = this.jar.get('s_v_web_id') || tokens.fp;
    const msToken = this.jar.get('msToken') || tokens.msToken;
    const qstr = buildSignedQuery({ msToken: msToken }, this.ua, { host: 'www.douyin.com' }) +
      '&verifyFp=' + encodeURIComponent(fp) + '&fp=' + encodeURIComponent(fp);
    const res = await this.request('POST', 'https://imapi.douyin.com/v1/message/send?' + qstr, {
      bodyRaw: payload,
      host: 'imapi.douyin.com',
      binaryResp: true,
      headers: {
        'Content-Type': 'application/x-protobuf',
        'Accept': 'application/x-protobuf',
        'Origin': 'https://www.douyin.com',
        'Referer': 'https://www.douyin.com/'
      }
    });
    const parsed = parseImSendResponse(res, clientMsgId);
    if (!parsed.ok) {
      return {
        ok: false,
        errorCode: parsed.errorCode || 0,
        errorDesc: parsed.errorDesc || '分享失败'
      };
    }
    const serverMessageId = parsed.serverMessageId;
    // Best-effort share report (matches Douyin Web behavior)
    if (o.targetSecUid && conversationShortId && conversationShortId !== '0') {
      this.imShareReport([{
        conv_type: conversationType,
        sec_uid: String(o.targetSecUid),
        conv_id: String(conversationShortId)
      }]).catch(function () { /* non-fatal */ });
    }
    return {
      ok: true,
      clientMsgId: clientMsgId,
      serverMessageId: serverMessageId,
      conversationId: conversationId,
      conversationShortId: conversationShortId,
      conversationType: conversationType,
      ticket: ticket
    };
  }

  async imShareReport(items) {
    if (!Array.isArray(items) || items.length === 0) return null;
    const params = this.commonParams({});
    const qstr = buildSignedQuery(params, this.ua, { host: 'www.douyin.com' });
    const res = await this.request('POST', 'https://www.douyin.com/aweme/v1/web/im_communication/share_report/?' + qstr, {
      body: JSON.stringify(items),
      host: 'www.douyin.com',
      referer: 'https://www.douyin.com/',
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
        'Accept': 'application/json, text/plain, */*',
        'Origin': 'https://www.douyin.com'
      }
    });
    const p = safeJsonParse(res.body);
    return p.ok ? p.data : null;
  }

  async imGetReadIndex(conv, opts) {
    const o = opts || {};
    const c = conv || {};
    const convId = String(c.conversationId || o.conversationId || '');
    const convShortId = String(c.conversationShortId || o.conversationShortId || '0');
    const convType = Number(c.conversationType || o.conversationType) || 1;
    if (!convId && (!convShortId || convShortId === '0')) {
      return { indexes: [] };
    }
    const parts = [
      pbInt(1, convShortId, true),
      pbInt(2, convType, true),
      pbStr(3, convId)
    ];
    const uids = Array.isArray(o.userIds) ? o.userIds : [];
    for (let i = 0; i < uids.length; i++) {
      const uid = String(uids[i] || '').trim();
      if (uid && /^\d+$/.test(uid)) parts.push(pbInt(4, uid, true));
    }
    const inbox = o.inboxType !== undefined ? o.inboxType : 1;
    const payload = buildImEnvelope(2000, inbox, concatBytes(parts), this.ua);
    const cmdBody = await this.imPost('/v3/conversation/get_read_index', payload, 2000);
    const indexes = [];
    const list = asList(cmdBody[1]);
    for (let i = 0; i < list.length; i++) {
      const raw = list[i];
      if (!(raw instanceof Uint8Array)) continue;
      const p = parseProto(raw);
      indexes.push({
        userId: idField(p[1]),
        secUid: strField(firstField(p, 2, '')),
        index: idField(p[3]),
        indexV2: idField(p[4]),
        indexMin: idField(p[5]),
        groupIndex: idField(p[6])
      });
    }
    return { indexes: indexes };
  }

  async imMarkConversationRead(conv, opts) {
    const o = opts || {};
    const c = conv || {};
    const convId = String(c.conversationId || o.conversationId || '');
    const convShortId = String(c.conversationShortId || o.conversationShortId || '0');
    const convType = Number(c.conversationType || o.conversationType) || 1;
    const readIdx = String(o.readIndex || '0');
    if (!convId || !readIdx || readIdx === '0') return { ok: false };
    const parts = [
      pbStr(1, convId),
      pbInt(2, convShortId, true),
      pbInt(3, convType, true),
      pbInt(4, readIdx, true),
      pbInt(5, 0, true)
    ];
    const ticket = String(c.ticket || o.ticket || '');
    if (ticket) parts.push(pbStr(9, ticket));
    const smid = String(o.serverMessageId || '');
    if (smid && /^\d+$/.test(smid)) parts.push(pbInt(10, smid, true));
    const inbox = o.inboxType !== undefined ? o.inboxType : 1;
    const payload = buildImEnvelope(2002, inbox, concatBytes(parts), this.ua, null, 604);
    await this.imPost('/v3/conversation/mark_read', payload, 2002);
    return { ok: true };
  }

  async imCheckMsgReadSwitch(msgEntries) {
    if (!Array.isArray(msgEntries) || msgEntries.length === 0) return null;
    const params = this.commonParams({});
    const qstr = buildSignedQuery(params, this.ua, { host: 'www.douyin.com' });
    const res = await this.request('POST', 'https://www.douyin.com/aweme/v1/web/im_communication/msg_read_switch/?' + qstr, {
      body: JSON.stringify({
        msg_ids: msgEntries,
        is_retry: false,
        source: 'msg_tab'
      }),
      host: 'www.douyin.com',
      referer: 'https://www.douyin.com/chat?isPopup=1',
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
        'Accept': 'application/json, text/plain, */*',
        'Origin': 'https://www.douyin.com'
      }
    });
    const p = safeJsonParse(res.body);
    return p.ok ? p.data : null;
  }

  async imSendTextMessage(opts) {
    const o = opts || {};
    const conversationId = String(o.conversationId || '').trim();
    const text = String(o.text || '');
    if (!conversationId) {
      return { ok: false, errorDesc: '缺少目标会话信息' };
    }
    if (!text.trim()) {
      return { ok: false, errorDesc: '消息内容不能为空' };
    }
    const conversationShortId = String(o.conversationShortId || '0');
    const conversationType = Number(o.conversationType) || 1;
    const ticket = String(o.ticket || '');
    const inbox = o.inboxType !== undefined ? o.inboxType : 1;
    const content = JSON.stringify({ aweType: 700, type: 0, richTextInfos: [], text: text });
    const clientMsgId = generateUuidV4();

    const doSend = async (forceToken) => {
      const tokens = this.ensureImSendTokens();
      const identity = await this.imGetIdentitySecurityToken({ force: forceToken });
      if (!identity.token) {
        return { ok: false, retryable: false, errorDesc: '未获取安全令牌，请在手机抖音完成验证' };
      }
      const bodyParts = [
        pbStr(1, conversationId),
        pbInt(2, conversationType, true),
        pbInt(3, conversationShortId || '0', true),
        pbStr(4, content),
        pbMapEntry(5, 'im_sdk_client_send_msg_time', String(Date.now())),
        pbInt(6, 7, true)
      ];
      if (ticket) bodyParts.push(pbStr(7, ticket));
      bodyParts.push(pbStr(8, clientMsgId));
      bodyParts.push(pbMapEntry(12, 's:send_ignore_ticket', 'true'));
      bodyParts.push(pbMapEntry(12, 's:im_creator_chat_opt_exp', '0'));
      bodyParts.push(pbMapEntry(12, 's:reverse_creator_im_ex', '0'));
      bodyParts.push(pbMapEntry(12, 's:im_chat_priv_opt_exp', '1'));

      const payload = buildImEnvelope(100, inbox, concatBytes(bodyParts), this.ua, {
        'flow-tag': 'new',
        identity_security_token: identity.token,
        identity_security_device_id: identity.deviceId,
        identity_security_aid: APP_ID
      });
      const fp = this.jar.get('s_v_web_id') || tokens.fp;
      const msToken = this.jar.get('msToken') || tokens.msToken;
      const qstr = buildSignedQuery({ msToken: msToken }, this.ua, { host: 'www.douyin.com' }) +
        '&verifyFp=' + encodeURIComponent(fp) + '&fp=' + encodeURIComponent(fp);
      const res = await this.request('POST', 'https://imapi.douyin.com/v1/message/send?' + qstr, {
        bodyRaw: payload,
        host: 'imapi.douyin.com',
        binaryResp: true,
        headers: {
          'Content-Type': 'application/x-protobuf',
          'Accept': 'application/x-protobuf',
          'Origin': 'https://www.douyin.com',
          'Referer': 'https://www.douyin.com/'
        }
      });
      return parseImSendResponse(res, clientMsgId);
    };

    let parsed = await doSend(false);
    if (!parsed.ok && parsed.retryable) {
      parsed = await doSend(true);
    }
    if (!parsed.ok) {
      return {
        ok: false,
        errorCode: parsed.errorCode || 0,
        errorDesc: parsed.errorDesc || '发送失败'
      };
    }
    return {
      ok: true,
      clientMsgId: parsed.clientMsgId,
      serverMessageId: parsed.serverMessageId
    };
  }

  async imGetFavoriteStickers(opts) {
    const o = opts || {};
    const tokens = this.ensureImSendTokens();
    const msToken = this.jar.get('msToken') || tokens.msToken || '';
    const params = {
      aid: '1128',
      app_id: '1128',
      scenes: 'CUSTOM_STICKER_PAGE',
      custom_cursor: String(o.cursor !== undefined && o.cursor !== null ? o.cursor : 0),
      custom_page_size: String(o.pageSize !== undefined && o.pageSize !== null ? o.pageSize : 20),
      msToken: msToken
    };
    return await this.getJson('/aweme/v1/web/im/resource/list/aggregation', params, {
      host: 'www.douyin.com',
      referer: 'https://www.douyin.com/chat?isPopup=1',
      extraHeaders: {
        'Accept': 'application/json, text/plain, */*'
      }
    });
  }

  async imSendStickerMessage(opts) {
    const o = opts || {};
    const conversationId = String(o.conversationId || '').trim();
    if (!conversationId) {
      return { ok: false, errorDesc: '缺少目标会话信息' };
    }
    const rawId = (o.idStr !== undefined && o.idStr !== null && String(o.idStr).trim() !== '')
      ? o.idStr
      : (o.id !== undefined && o.id !== null ? o.id : '');
    const idStr = String(rawId).trim();
    if (!/^\d+$/.test(idStr)) {
      return { ok: false, errorDesc: '无效的表情标识' };
    }
    const rawUrls = Array.isArray(o.urlList) && o.urlList.length > 0
      ? o.urlList
      : (o.url ? [o.url] : []);
    const urlList = [];
    for (let i = 0; i < rawUrls.length; i++) {
      const u = String(rawUrls[i] || '').trim().replace(/^http:\/\//i, 'https://');
      if (/^https:\/\//i.test(u)) urlList.push(u);
    }
    if (urlList.length === 0) {
      return { ok: false, errorDesc: '缺少表情图片地址' };
    }
    const conversationShortId = String(o.conversationShortId || '0');
    const conversationType = Number(o.conversationType) || 1;
    const ticket = String(o.ticket || '');
    const inbox = o.inboxType !== undefined ? o.inboxType : 1;
    const idPlaceholder = '__DY_BIGINT_IMG_ID__';
    const contentObj = {
      aweType: Number(o.aweType) || 501,
      createdAt: 0,
      display_name: String(o.displayName || ''),
      height: Number(o.height) || 160,
      width: Number(o.width) || 160,
      image_id: idPlaceholder,
      image_type: 'gif',
      is_card: false,
      may_show_special_effect: false,
      msgHint: '',
      package_id: Number(o.packageId) || 0,
      updateConversationTime: true,
      url: {
        height: 0,
        uri: String(o.uri || ''),
        url_list: urlList,
        width: 0
      }
    };
    const content = JSON.stringify(contentObj).replace(
      '"image_id":"' + idPlaceholder + '"',
      '"image_id":' + idStr
    );
    const clientMsgId = generateUuidV4();

    const doSend = async (forceToken) => {
      const tokens = this.ensureImSendTokens();
      const identity = await this.imGetIdentitySecurityToken({ force: forceToken });
      if (!identity.token) {
        return { ok: false, retryable: false, errorDesc: '未获取安全令牌，请在手机抖音完成验证' };
      }
      const bodyParts = [
        pbStr(1, conversationId),
        pbInt(2, conversationType, true),
        pbInt(3, conversationShortId || '0', true),
        pbStr(4, content),
        pbMapEntry(5, 'im_sdk_client_send_msg_time', String(Date.now())),
        pbInt(6, 5, true)
      ];
      if (ticket) bodyParts.push(pbStr(7, ticket));
      bodyParts.push(pbStr(8, clientMsgId));
      bodyParts.push(pbMapEntry(12, 's:send_ignore_ticket', 'true'));
      bodyParts.push(pbMapEntry(12, 's:im_creator_chat_opt_exp', '0'));
      bodyParts.push(pbMapEntry(12, 's:reverse_creator_im_ex', '0'));
      bodyParts.push(pbMapEntry(12, 's:im_chat_priv_opt_exp', '1'));

      const payload = buildImEnvelope(100, inbox, concatBytes(bodyParts), this.ua, {
        'flow-tag': 'new',
        identity_security_token: identity.token,
        identity_security_device_id: identity.deviceId,
        identity_security_aid: APP_ID
      });
      const fp = this.jar.get('s_v_web_id') || tokens.fp;
      const msToken = this.jar.get('msToken') || tokens.msToken;
      const qstr = buildSignedQuery({ msToken: msToken }, this.ua, { host: 'www.douyin.com' }) +
        '&verifyFp=' + encodeURIComponent(fp) + '&fp=' + encodeURIComponent(fp);
      const res = await this.request('POST', 'https://imapi.douyin.com/v1/message/send?' + qstr, {
        bodyRaw: payload,
        host: 'imapi.douyin.com',
        binaryResp: true,
        headers: {
          'Content-Type': 'application/x-protobuf',
          'Accept': 'application/x-protobuf',
          'Origin': 'https://www.douyin.com',
          'Referer': 'https://www.douyin.com/'
        }
      });
      return parseImSendResponse(res, clientMsgId);
    };

    let parsed = await doSend(false);
    if (!parsed.ok && parsed.retryable) {
      parsed = await doSend(true);
    }
    if (!parsed.ok) {
      return {
        ok: false,
        errorCode: parsed.errorCode || 0,
        errorDesc: parsed.errorDesc || '发送失败'
      };
    }
    return {
      ok: true,
      clientMsgId: parsed.clientMsgId,
      serverMessageId: parsed.serverMessageId
    };
  }
}

/* ---------------- Stream Extractors (H.264 priority for RK3562 MPP) ---------------- */
function toHttps(url) {
  return String(url || '').replace(/^http:\/\//i, 'https://');
}

function playUrlPriority(url) {
  const u = String(url || '').toLowerCase();
  if (u.indexOf('web-prime') >= 0 || u.indexOf('tk=webid') >= 0) return 3;
  if (u.indexOf('douyinvod.com') >= 0) return 0;
  if (u.indexOf('/aweme/v1/play/') >= 0) return 1;
  return 2;
}

function sortPlayableUrls(list) {
  const arr = [];
  for (let i = 0; i < list.length; i++) {
    if (list[i]) arr.push({ url: toHttps(list[i]), idx: i, pri: playUrlPriority(list[i]) });
  }
  arr.sort(function (a, b) {
    return a.pri !== b.pri ? (a.pri - b.pri) : (a.idx - b.idx);
  });
  return arr.map(function (x) { return x.url; });
}

function isH265Gear(br) {
  if (!br) return false;
  if (Number(br.is_h265) === 1 || Number(br.is_bytevc1) === 1) return true;
  const gn = String(br.gear_name || '').toLowerCase();
  if (gn.indexOf('bytevc') >= 0 || gn.indexOf('h265') >= 0 || gn.indexOf('hevc') >= 0) return true;
  return false;
}

export function extractVideoPlayUrls(aweme) {
  const video = (aweme && aweme.video) || {};
  const isPhotoPost = !!(aweme && (
    Number(aweme.aweme_type) === 68 ||
    (Array.isArray(aweme.images) && aweme.images.length > 0 && !video.duration)
  ));
  if (isPhotoPost) return [];

  const h264Out = [];
  const h265Out = [];
  if (Array.isArray(video.bit_rate) && video.bit_rate.length > 0) {
    const sorted = video.bit_rate.slice().sort(function (a, b) {
      const aw = (a && a.play_addr && a.play_addr.width) || 0;
      const bw = (b && b.play_addr && b.play_addr.width) || 0;
      return bw - aw;
    });
    for (let i = 0; i < sorted.length; i++) {
      const br = sorted[i];
      const list = (br && br.play_addr && Array.isArray(br.play_addr.url_list)) ? br.play_addr.url_list : [];
      const urls = sortPlayableUrls(list);
      if (urls.length === 0) continue;
      const h265 = isH265Gear(br);
      const entry = {
        gear: br.gear_name || 'default',
        bitRate: Number(br.bit_rate) || 0,
        width: Number(br.play_addr && br.play_addr.width) || Number(video.width) || 720,
        height: Number(br.play_addr && br.play_addr.height) || Number(video.height) || 1280,
        durationMs: Number(video.duration) || 0,
        isH265: h265,
        urls: urls,
        cdnUrl: urls[0]
      };
      if (h265) h265Out.push(entry);
      else h264Out.push(entry);
    }
  }
  // Mobile App feed often puts only H.265 in bit_rate while providing clean H.264 in play_addr_h264
  if (video.play_addr_h264 && Array.isArray(video.play_addr_h264.url_list) && video.play_addr_h264.url_list.length > 0) {
    const h264Urls = sortPlayableUrls(video.play_addr_h264.url_list);
    if (h264Urls.length > 0) {
      h264Out.push({
        gear: 'h264',
        bitRate: 0,
        width: Number(video.play_addr_h264.width) || Number(video.width) || 576,
        height: Number(video.play_addr_h264.height) || Number(video.height) || 1024,
        durationMs: Number(video.duration) || 0,
        isH265: false,
        urls: h264Urls,
        cdnUrl: h264Urls[0]
      });
    }
  }
  const out = h264Out.concat(h265Out);
  // Fallback play_addr
  if (video.play_addr && Array.isArray(video.play_addr.url_list) && video.play_addr.url_list.length > 0) {
    const fbUrls = sortPlayableUrls(video.play_addr.url_list);
    if (fbUrls.length > 0) {
      out.push({
        gear: 'fallback',
        bitRate: 0,
        width: Number(video.width) || 720,
        height: Number(video.height) || 1280,
        durationMs: Number(video.duration) || 0,
        isH265: Number(video.is_h265) === 1,
        urls: fbUrls,
        cdnUrl: fbUrls[0]
      });
    }
  }
  return out;
}

// Keep unused import check happy
export { varintEncodeStr };
