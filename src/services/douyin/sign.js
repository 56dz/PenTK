// Douyin Web signing & token generation (QuickJS 20200705 compatible, NO BigInt, NO node:crypto).
// Ported from 56dz/DouyinAPI/douyin-api.mjs.
import { sm3 } from './sm3.js';
import { sha256Hex, hmacSha256Bytes, hmacSha256Hex } from './sha256.js';
import { md5Hex } from './md5.js';
import { utf8Encode, base64Encode } from './utf8.js';

export const UA_DEFAULT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
export const APP_ID = '6383';
export const PASSPORT_APP_KEY = '163e7ce78d58971a41f5b969996d85c2';
const WEBSIGN_CONST = 'A96D855A08C0A9707F8BEF0D9A527E4E';

const AB_SALT = 'dhzx';
const ALPHABET_S3 = 'ckdp1h4ZKsUB80/Mfvw36XIgR25+WQAlEi7NLboqYTOPuzmFjJnryx9HVGDaStCe';
const ALPHABET_S4 = 'Dkdpgh2ZmsQB80/MfvV36XI1R45-WUAlEixNLwoqYTOPuzKFjJnry79HbGcaStCe';

const HOST_APP_IDS = {
  'www.douyin.com': [6383, 11881],
  'www-hj.douyin.com': [6383, 11881],
  'live.douyin.com': [6383, 7571],
  'creator.douyin.com': [2906, 33638],
  'login.douyin.com': [6383, 6241]
};

const HOST_ABOGUS_CFG = {
  'www.douyin.com': { sdk_minor: 8, l40: 132, l41: 1, l42: 1 },
  'www-hj.douyin.com': { sdk_minor: 8, l40: 132, l41: 1, l42: 1 },
  'login.douyin.com': { sdk_minor: 14, l40: 0, l41: 0, l42: 0 }
};

const A98_PERM = [
  34, 44, 56, 61, 73, 29, 70, 45, 35, 49, 38, 66, 51, 68, 28, 48, 64, 47,
  30, 71, 26, 55, 31, 69, 59, 40, 62, 63, 27, 72, 41, 74, 57, 52, 42, 39,
  33, 67, 53, 43, 65, 46, 36, 24, 60, 32, 79, 80, 84, 85
];

const BROWSER_OFFSET = { Chrome: 0, Firefox: 40, Safari: 81, Edge: 125, Huawei: 170 };

function b64Custom(arr, alphabet) {
  return base64Encode(arr, alphabet);
}

function rc4Variant(key, data) {
  const sbox = new Array(256);
  for (let x = 0; x < 256; x++) sbox[x] = 255 - x;
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j * sbox[i] + j + key[i % key.length]) % 256;
    const tmp = sbox[i];
    sbox[i] = sbox[j];
    sbox[j] = tmp;
  }
  const out = [];
  let i = 0;
  j = 0;
  for (let k = 0; k < data.length; k++) {
    i = (i + 1) % 256;
    j = (j + sbox[i]) % 256;
    const tmp = sbox[i];
    sbox[i] = sbox[j];
    sbox[j] = tmp;
    out.push(data[k] ^ sbox[(sbox[i] + sbox[j]) % 256]);
  }
  return out;
}

function strToBytes(s) {
  const out = [];
  const str = String(s || '');
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c & 0xff00) out.push((c >> 8) & 255, c & 255);
    else out.push(c & 255);
  }
  return out;
}

// NO BigInt: safe for timestamps up to 2^53 (~year 287396)
function leBytes(value, count) {
  const out = [];
  let v = Math.floor(Number(value) || 0);
  if (v < 0) v = 0;
  for (let i = 0; i < count; i++) {
    out.push(v % 256);
    v = Math.floor(v / 256);
  }
  return out;
}

function toInt32(x) {
  x = x & 0xffffffff;
  return x >= 0x80000000 ? x - 0x100000000 : x;
}

function z146Blend(c0, c1, r0, r1) {
  return [
    (r0 & 170) | (c0 & 85),
    (r0 & 85) | (c0 & 170),
    (r1 & 170) | (c1 & 85),
    (r1 & 85) | (c1 & 170)
  ];
}

function z148Expand(arr, rand) {
  const out = [];
  let i = 0;
  const n = arr.length;
  while (i < n) {
    if (i + 2 < n) {
      const r = Math.floor(rand() * 1000) & 255;
      out.push(
        (r & 145) | (arr[i] & 110),
        (r & 66) | (arr[i + 1] & 189),
        (r & 44) | (arr[i + 2] & 211),
        (arr[i] & 145) | (arr[i + 1] & 66) | (arr[i + 2] & 44)
      );
    } else {
      out.push(arr[i]);
      if (i + 1 < n && arr[i + 1]) out.push(arr[i + 1]);
    }
    i += 3;
  }
  return out;
}

function escapeDigest(digest, idx, reserved, fallback, force) {
  let v = idx < digest.length ? digest[idx] : fallback;
  while (v === reserved) {
    idx++;
    v = idx < digest.length ? digest[idx] : fallback;
  }
  return force ? reserved : v;
}

function browserName(ua) {
  if (/edg(e)?\//i.test(ua)) return 'Edge';
  if (/chrome\/([\w.]+)/i.test(ua) && !/chromium/i.test(ua)) return 'Chrome';
  if (/firefox\//i.test(ua)) return 'Firefox';
  if (/safari\//i.test(ua) && !/chrome/i.test(ua)) return 'Safari';
  return 'Other';
}

let abCounter = 2;
const _uaDigestCache = {};
let _uaDigestKeys = 0;
let _emptyBodyH2 = null;

function getEmptyBodyH2() {
  if (!_emptyBodyH2) _emptyBodyH2 = sm3(sm3(utf8Encode(AB_SALT)));
  return _emptyBodyH2;
}

function getUaDigest(ua, v129, v14) {
  const uaTrim = ua.trim();
  const ck = uaTrim + '|' + v129 + '|' + v14;
  if (_uaDigestCache[ck]) return _uaDigestCache[ck];
  const uaKey = [Math.floor(v129 / 256), v129 % 256, v14 % 256];
  const uaCodes = new Array(uaTrim.length);
  for (let i = 0; i < uaTrim.length; i++) uaCodes[i] = uaTrim.charCodeAt(i);
  const uaCipherOrd = rc4Variant(uaKey, uaCodes);
  const digest = sm3(utf8Encode(b64Custom(uaCipherOrd, ALPHABET_S3)));
  if (_uaDigestKeys < 16) {
    _uaDigestCache[ck] = digest;
    _uaDigestKeys++;
  }
  return digest;
}

export function generateABogus(query, body, userAgent, host, opts) {
  abCounter++;
  const ua = userAgent || UA_DEFAULT;
  const h = host || 'www.douyin.com';
  const o = opts || {};
  const rand = typeof o.rand === 'function' ? o.rand : Math.random;
  const t = typeof o.now === 'number' ? o.now : Date.now();
  const cnt = typeof o.counter === 'number' ? o.counter : abCounter;

  const pair = HOST_APP_IDS[h] || HOST_APP_IDS['www.douyin.com'];
  const aid = pair[0];
  const pageId = pair[1];
  const hostCfg = HOST_ABOGUS_CFG[h] || {};
  const v129 = hostCfg.sdk_version !== undefined ? hostCfg.sdk_version : 1;
  const v14 = hostCfg.sdk_minor !== undefined ? hostCfg.sdk_minor : 12;

  const L = {};
  L[12] = 3;
  L[14] = t;
  const h1 = sm3(sm3(utf8Encode(String(query || '') + AB_SALT)));
  const bodyStr = body == null ? '' : String(body);
  const h2 = bodyStr === '' ? getEmptyBodyH2() : sm3(sm3(utf8Encode(bodyStr + AB_SALT)));
  const hUa = getUaDigest(ua, v129, v14);

  L[23] = [3, 82];
  L[24] = 41;
  L[25] = [1, 0, 1, 0, 1];
  L[26] = Math.trunc((t - 1721836800000) / 86400000 / 14);
  L[27] = cnt > 10745 ? 3 : cnt > 1283 ? 4 : cnt > 139 ? 5 : 6;
  L[28] = 3 & 255;
  const tsBytes = leBytes(t, 6);
  for (let i = 0; i < 6; i++) L[29 + i] = tsBytes[i];
  const v129b = leBytes(v129, 2);
  L[35] = v129b[0];
  L[36] = v129b[1];
  const flags = 1;
  L[37] = [0, 0, 0, 0, flags];
  const fb = leBytes(flags, 2);
  L[38] = fb[0];
  L[39] = fb[1];
  L[40] = hostCfg.l40 !== undefined ? hostCfg.l40 : 0;
  L[41] = hostCfg.l41 !== undefined ? hostCfg.l41 : 0;
  L[42] = hostCfg.l42 !== undefined ? hostCfg.l42 : 0;
  L[43] = 0;
  const v14b = leBytes(v14, 4);
  for (let i = 0; i < 4; i++) L[44 + i] = v14b[i];
  L[48] = h1[9];
  L[49] = h1[18];
  L[51] = escapeDigest(h1, 3, 11, 12, !!(flags & 2));
  L[52] = h2[10];
  L[53] = h2[19];
  L[55] = escapeDigest(h2, 4, 8, 9, !!(flags & 4));
  L[56] = hUa[11];
  L[57] = hUa[21];
  L[59] = escapeDigest(hUa, 5, 12, 13, !!(flags & 8));
  const tsPrev = leBytes(t - 1, 6);
  for (let i = 0; i < 6; i++) L[60 + i] = tsPrev[i];
  L[66] = L[12];
  const pidB = leBytes(pageId, 4);
  for (let i = 0; i < 4; i++) L[67 + i] = pidB[i];
  const aidB = leBytes(aid, 4);
  for (let i = 0; i < 4; i++) L[71 + i] = aidB[i];
  L[77] = strToBytes([2560, 1215, 2560, 1392, 2560, 1392, 2560, 1440, 'Win32'].join('|'));
  L[78] = L[77].length;
  const l78b = leBytes(L[78], 2);
  L[79] = l78b[0];
  L[80] = l78b[1];
  L[81] = ((t + 3) & 255) + ',';
  L[82] = strToBytes(L[81]);
  L[83] = L[82].length;
  const l83b = leBytes(L[83], 2);
  L[84] = l83b[0];
  L[85] = l83b[1];

  const v6 = rand() * 65535;
  let a8 = z146Blend(L[25][0], L[25][1], Math.floor(v6) & 255, Math.floor(v6 >> 8) & 255);
  rand();
  const z144 = Math.floor(rand() * 240);
  const z144b = z144 > 109 ? z144 + (z144 % 2) + 1 : z144;
  const z145 = (Math.floor(rand() * 255) & 77) | 2 | 16 | 32 | 128;
  a8 = a8.concat(z146Blend(L[25][2], L[25][3], z144b, z145));
  L[86] = a8;

  let chk = 0;
  const chkIdx = [
    24, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49,
    51, 52, 53, 55, 56, 57, 59, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 79, 80, 84, 85
  ];
  for (let i = 0; i < a8.length; i++) chk ^= a8[i];
  for (let i = 0; i < chkIdx.length; i++) chk ^= L[chkIdx[i]];
  L[87] = toInt32(chk);

  const a98 = [];
  for (let i = 0; i < A98_PERM.length; i++) a98.push(L[A98_PERM[i]]);
  for (let i = 0; i < L[77].length; i++) a98.push(L[77][i]);
  for (let i = 0; i < L[82].length; i++) a98.push(L[82][i]);
  a98.push(L[87]);

  const bOff = BROWSER_OFFSET[browserName(ua)];
  const z143 = Math.floor(rand() * 40) + (bOff !== undefined ? bOff : 210);
  L[89] = z146Blend(3, 82, Math.floor(rand() * 65535) & 255, z143);

  const expanded = z148Expand(a98, rand);
  const plain = a8.concat(expanded);
  for (let i = 0; i < plain.length; i++) plain[i] = plain[i] & 0xffff;
  const cipher = rc4Variant([211], plain);
  const packed = L[89].slice();
  for (let i = 0; i < cipher.length; i++) packed.push(cipher[i] & 255);
  return b64Custom(packed, ALPHABET_S4);
}

function encRFC3986(s) {
  return encodeURIComponent(String(s)).replace(/[!'()*]/g, function (c) {
    return '%' + c.charCodeAt(0).toString(16).toUpperCase();
  });
}

export function serializeQuery(params) {
  const keys = Object.keys(params || {});
  const parts = [];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const v = params[k];
    if (v === undefined) continue;
    parts.push(encRFC3986(k) + '=' + encRFC3986(v === null ? '' : v));
  }
  return parts.join('&');
}

export function buildSignedQuery(params, ua, opts) {
  const o = opts || {};
  const base = serializeQuery(params);
  let bodyStr = '';
  if (o.body !== undefined && o.body !== null) {
    bodyStr = typeof o.body === 'string' ? o.body : serializeQuery(o.body);
  }
  const ab = generateABogus(base, bodyStr, ua || UA_DEFAULT, o.host || 'www.douyin.com', o);
  return base + '&a_bogus=' + encodeURIComponent(ab);
}

function canonicalQuery(query) {
  const pairs = String(query || '').split('&');
  const out = [];
  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i];
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const rawK = eq < 0 ? pair : pair.slice(0, eq);
    const rawV = eq < 0 ? '' : pair.slice(eq + 1);
    const k = decodeURIComponent(rawK.replace(/\+/g, ' '));
    const v = decodeURIComponent(rawV.replace(/\+/g, ' '));
    out.push(k + '=' + encodeURIComponent(v));
  }
  return out.join('&');
}

export function webSignQuery(query, uifid, ts) {
  const stamp = typeof ts === 'number' ? ts : Math.floor(Date.now() / 1000);
  let canon = canonicalQuery(query);
  if (uifid && !canon.split('&').some(function (p) { return p.indexOf('uifid=') === 0; })) {
    canon += (canon ? '&' : '') + 'uifid=' + encodeURIComponent(uifid);
  }
  const signedQuery = canon ? (canon + '&timestamp=' + stamp) : ('timestamp=' + stamp);
  const sig = md5Hex((uifid || '') + '_' + stamp + '_' + WEBSIGN_CONST + '_' + signedQuery);
  return signedQuery + '&x-secsdk-web-signature=' + sig;
}

export const WEBSIGN_PATHS = {
  '/aweme/v1/web/aweme/detail/': true,
  '/aweme/v1/web/aweme/post/': true,
  '/aweme/v1/web/aweme/favorite/': true,
  '/aweme/v1/web/aweme/listcollection/': true,
  '/aweme/v1/web/mix/aweme/': true,
  '/aweme/v1/web/tab/feed/': true,
  '/aweme/v1/web/follow/feed/': true,
  '/aweme/v1/web/mix/list/': true,
  '/aweme/v1/web/mix/listcollection/': true,
  '/aweme/v1/web/collects/list/': true,
  '/aweme/v1/web/collects/video/list/': true
};

// UTF-8 byte XOR 5 -> unpadded lowercase hex
export function passportEncrypt(text) {
  const bytes = utf8Encode(String(text == null ? '' : text));
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += (bytes[i] ^ 5).toString(16);
  }
  return out;
}

export function todayNoonTs(nowMs) {
  const d = typeof nowMs === 'number' ? new Date(nowMs) : new Date();
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12, 0, 0) / 1000);
}

export function passportAidSign(pathname, ts, aid) {
  const stamp = typeof ts === 'number' ? ts : todayNoonTs();
  const appId = aid || APP_ID;
  const prk = hmacSha256Bytes(String(stamp), PASSPORT_APP_KEY);
  const okm = hmacSha256Bytes(prk, new Uint8Array([1]));
  return hmacSha256Hex(okm, 'aid=' + appId + '&path=' + pathname + '&ts=' + stamp);
}

export function passportSign(query, body) {
  const skip = { sign: true, qs: true, msToken: true, a_bogus: true };
  const signable = {};
  const qKeys = Object.keys(query || {});
  for (let i = 0; i < qKeys.length; i++) {
    const k = qKeys[i];
    if (skip[k]) continue;
    const v = query[k];
    if (v !== undefined) signable[k] = v === null ? '' : String(v);
  }
  const keys = Object.keys(signable).sort().slice(0, 10);
  const qstr = keys.map(function (k) { return k + '=' + signable[k]; }).join('&');
  let bstr = '';
  if (body && typeof body === 'object') {
    bstr = Object.keys(body)
      .filter(function (k) { return body[k] !== undefined; })
      .sort()
      .map(function (k) { return k + '=' + body[k]; })
      .join('&');
  }
  const sign = sha256Hex(qstr + '&' + bstr + '&app_key=' + PASSPORT_APP_KEY);
  return { sign: sign, qs: passportEncrypt(keys.join(',')) };
}

export function randomHex(byteCount) {
  let out = '';
  for (let i = 0; i < byteCount; i++) {
    const b = Math.floor(Math.random() * 256) & 0xff;
    out += (b < 0x10 ? '0' : '') + b.toString(16);
  }
  return out;
}

export function randomUuid() {
  const h = randomHex(16).split('');
  h[12] = '4';
  h[16] = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  const s = h.join('');
  return s.slice(0, 8) + '-' + s.slice(8, 12) + '-' + s.slice(12, 16) + '-' + s.slice(16, 20) + '-' + s.slice(20);
}

function randChars(n, chars) {
  let out = '';
  for (let i = 0; i < n; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
  return out;
}

export function generateSVWebId() {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  return 'verify_' + Date.now().toString(36) + '_' +
    randChars(8, chars) + '_' + randChars(4, chars) + '_' +
    randChars(4, chars) + '_' + randChars(4, chars) + '_' + randChars(12, chars);
}

export function generateMsToken(len) {
  const chars = 'ABCDEFGHIGKLMNOPQRSTUVWXYZabcdefghigklmnopqrstuvwxyz0123456789=';
  return randChars(len || 107, chars);
}

export function generatePassportCookieUids() {
  return {
    bizTraceId: randomHex(4),
    verifyPortrait: randomUuid() + '.login'
  };
}
