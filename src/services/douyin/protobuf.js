// Pure-JS 64-bit-safe Protobuf encoder/decoder (NO BigInt, QuickJS 20200705 safe).
// Uses decimal string arithmetic for unsigned 64-bit IDs (conversationShortId, serverMessageId, uid).
import { utf8Encode, utf8Decode, concatBytes, toBytes } from './utf8.js';
import { UA_DEFAULT, APP_ID } from './sign.js';

// Divide decimal string by 128, return { q: quotientStr, r: remainder(0..127) }
function divMod128(decStr) {
  let rem = 0;
  let q = '';
  for (let i = 0; i < decStr.length; i++) {
    const d = decStr.charCodeAt(i) - 48;
    const cur = rem * 10 + d;
    const digit = Math.floor(cur / 128);
    rem = cur % 128;
    if (q.length > 0 || digit > 0) q += String(digit);
  }
  return { q: q || '0', r: rem };
}

// Convert unsigned 64-bit value (decimal string or number) to base-128 varint bytes
function isAllDigits(s) {
  if (!s || s.length === 0) return false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 48 || c > 57) return false;
  }
  return true;
}

function stripLeadingZeros(s) {
  let i = 0;
  const last = s.length - 1;
  while (i < last && s.charCodeAt(i) === 48) i++;
  return i > 0 ? s.slice(i) : s;
}

export function varintEncodeStr(val) {
  if (typeof val === 'number') {
    let n = Math.floor(val || 0);
    if (!isFinite(n) || n <= 0) return new Uint8Array([0]);
    if (n <= 0x1fffffffffffff) {
      const out = [];
      while (n >= 128) {
        out.push((n % 128) | 0x80);
        n = Math.floor(n / 128);
      }
      out.push(n);
      return new Uint8Array(out);
    }
  }
  let s = typeof val === 'string' ? val.trim() : String(Math.floor(Number(val) || 0));
  if (!isAllDigits(s)) s = '0';
  s = stripLeadingZeros(s);
  if (s === '0') return new Uint8Array([0]);
  if (s.length <= 15) {
    let n = Number(s);
    const out = [];
    while (n >= 128) {
      out.push((n % 128) | 0x80);
      n = Math.floor(n / 128);
    }
    out.push(n);
    return new Uint8Array(out);
  }
  const out = [];
  let guard = 0;
  while (s !== '0' && guard < 12) {
    const dm = divMod128(s);
    s = dm.q;
    out.push(s !== '0' ? (dm.r | 0x80) : dm.r);
    guard++;
  }
  return new Uint8Array(out);
}

// Multiply decimal string by 2^7=128 and add r (0..127)
function mulAddDec(decStr, mult, add) {
  let carry = add;
  let out = '';
  for (let i = decStr.length - 1; i >= 0; i--) {
    const prod = (decStr.charCodeAt(i) - 48) * mult + carry;
    out = String(prod % 10) + out;
    carry = Math.floor(prod / 10);
  }
  while (carry > 0) {
    out = String(carry % 10) + out;
    carry = Math.floor(carry / 10);
  }
  return stripLeadingZeros(out) || '0';
}

// Decode varint at offset into { str: exactDecimalStr, num: safeNumber, next: offset }
// Fast-paths values <= 7 bytes (<= 49 bits, exact in IEEE-754 double) without decimal string math.
export function readVarintPair(u8, offset) {
  let i = offset;
  let b0 = 0;
  if (i >= u8.length) throw new Error('varint truncated');
  b0 = u8[i++];
  if (!(b0 & 0x80)) {
    return { str: String(b0), num: b0, next: i };
  }
  let num = b0 & 0x7f;
  let mult = 128;
  let count = 1;
  let bytes = null;
  while (i < u8.length) {
    const b = u8[i++];
    const low = b & 0x7f;
    count++;
    if (count <= 7) {
      num += low * mult;
      mult *= 128;
      if (!(b & 0x80)) {
        return { str: String(num), num: num, next: i };
      }
    } else {
      if (!bytes) {
        bytes = [];
        for (let p = offset; p < i - 1; p++) bytes.push(u8[p] & 0x7f);
      }
      bytes.push(low);
      if (!(b & 0x80)) {
        let dec = '0';
        let fullNum = 0;
        for (let k = bytes.length - 1; k >= 0; k--) {
          dec = mulAddDec(dec, 128, bytes[k]);
          fullNum = fullNum * 128 + bytes[k];
        }
        return { str: dec, num: fullNum, next: i };
      }
      if (count >= 10) throw new Error('varint overflow');
    }
  }
  throw new Error('varint truncated');
}

const _tagCache = {};
function makeTag(field, wire) {
  const key = field * 8 + wire;
  if (key < 512 && _tagCache[key]) return _tagCache[key];
  const b = varintEncodeStr(key);
  if (key < 512) _tagCache[key] = b;
  return b;
}

export function pbInt(field, value, always) {
  const s = typeof value === 'string' ? value.trim() : String(Math.floor(Number(value) || 0));
  if (!always && (s === '0' || s === '')) return new Uint8Array(0);
  return concatBytes([makeTag(field, 0), varintEncodeStr(s)]);
}

export function pbBytes(field, data, always) {
  const b = toBytes(data);
  if (!always && b.length === 0) return new Uint8Array(0);
  return concatBytes([makeTag(field, 2), varintEncodeStr(String(b.length)), b]);
}

export function pbStr(field, value, always) {
  const b = utf8Encode(String(value || ''));
  if (!always && b.length === 0) return new Uint8Array(0);
  return concatBytes([makeTag(field, 2), varintEncodeStr(String(b.length)), b]);
}

export function pbMapEntry(field, key, value) {
  return pbBytes(field, concatBytes([pbStr(1, key, true), pbStr(2, String(value == null ? '' : value), true)]), true);
}

function headerEntry(k, v) {
  return concatBytes([pbStr(1, k), pbStr(2, String(v))]);
}

// Exact unsigned 64-bit decimal string comparison (QuickJS-safe, no BigInt, zero regex).
export function compareDecStr(a, b) {
  const ra = String(a == null ? '0' : a).trim();
  const rb = String(b == null ? '0' : b).trim();
  if (!isAllDigits(ra) || !isAllDigits(rb)) return 0;
  const sa = stripLeadingZeros(ra);
  const sb = stripLeadingZeros(rb);
  if (sa.length !== sb.length) return sa.length > sb.length ? 1 : -1;
  return sa === sb ? 0 : (sa > sb ? 1 : -1);
}

// Parse protobuf map<string, string> repeated submessages { 1: key, 2: value }
export function parsePbStringMap(entries) {
  const map = {};
  const list = asList(entries);
  for (let i = 0; i < list.length; i++) {
    const raw = list[i];
    if (!(raw instanceof Uint8Array)) continue;
    const kv = parseProto(raw);
    const k = strField(firstField(kv, 1, ''));
    if (!k) continue;
    map[k] = strField(firstField(kv, 2, ''));
  }
  return map;
}

export function buildImEnvelope(command, inboxType, bodyBytes, userAgent, extraHeaders, bodyField) {
  const ua = userAgent || UA_DEFAULT;
  const reqBodyField = bodyField !== undefined && bodyField !== null ? bodyField : command;
  const headers = [
    ['session_aid', APP_ID], ['session_did', '0'], ['app_name', 'douyin_pc'], ['priority_region', 'cn'],
    ['user_agent', ua], ['cookie_enabled', 'true'], ['browser_language', 'zh-CN'], ['browser_platform', 'Win32'],
    ['browser_name', 'Mozilla'], ['browser_version', ua.replace(/^Mozilla\//, '')], ['browser_online', 'true'],
    ['screen_width', '1920'], ['screen_height', '1080'], ['referer', 'https://www.douyin.com/'],
    ['timezone_name', 'Asia/Shanghai'], ['deviceId', '0'], ['is-retry', '0']
  ];
  if (extraHeaders && typeof extraHeaders === 'object') {
    const keys = Object.keys(extraHeaders);
    for (let i = 0; i < keys.length; i++) {
      headers.push([keys[i], extraHeaders[keys[i]]]);
    }
  }
  const parts = [
    pbInt(1, command, true),
    pbInt(2, 1000, true),
    pbStr(3, '', true),
    pbStr(4, '', true),
    pbInt(5, 3, true),
    pbInt(6, inboxType, true),
    pbStr(7, '', true),
    pbBytes(8, pbBytes(reqBodyField, bodyBytes), true),
    pbStr(9, '0'),
    pbStr(11, 'douyin_pc'),
    pbStr(14, '0')
  ];
  for (let i = 0; i < headers.length; i++) {
    parts.push(pbBytes(15, headerEntry(headers[i][0], headers[i][1])));
  }
  parts.push(pbInt(18, 1, true));
  parts.push(pbStr(21, 'douyin_web'));
  parts.push(pbStr(22, 'web_sdk'));
  return concatBytes(parts);
}

// Parse protobuf wire buffer into { [fieldNum]: val | val[] }
// Varint fields are stored as { __varint: true, str, num } to preserve 64-bit precision.
export function parseProto(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf || 0);
  const out = {};
  let i = 0;
  while (i < u8.length) {
    const t = readVarintPair(u8, i);
    i = t.next;
    const field = Math.floor(t.num / 8);
    const wire = t.num & 7;
    let val;
    if (wire === 0) {
      const v = readVarintPair(u8, i);
      i = v.next;
      val = { __varint: true, str: v.str, num: v.num };
    } else if (wire === 1) {
      val = u8.subarray(i, i + 8);
      i += 8;
    } else if (wire === 2) {
      const len = readVarintPair(u8, i);
      i = len.next;
      val = u8.subarray(i, i + len.num);
      i += len.num;
    } else if (wire === 5) {
      val = u8.subarray(i, i + 4);
      i += 4;
    } else {
      break;
    }
    if (out[field] === undefined) out[field] = val;
    else if (Array.isArray(out[field])) out[field].push(val);
    else out[field] = [out[field], val];
  }
  return out;
}

export function firstField(obj, key, fallback) {
  const v = obj ? obj[key] : undefined;
  if (v === undefined) return fallback;
  return Array.isArray(v) ? v[0] : v;
}

export function asList(v) {
  if (v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}

export function strField(v) {
  if (v instanceof Uint8Array) return utf8Decode(v);
  if (v && v.__varint) return v.str;
  return v == null ? '' : String(v);
}

export function numField(v) {
  const x = Array.isArray(v) ? v[0] : v;
  if (x && x.__varint) return x.num;
  return Number(x || 0);
}

export function idField(v) {
  const x = Array.isArray(v) ? v[0] : v;
  if (x && x.__varint) return x.str;
  return x == null ? '' : String(x);
}

export function parseImResponse(buf, command) {
  const env = parseProto(buf);
  const err = numField(env[3]);
  if (err) {
    const e = new Error('IM error ' + err + ': ' + strField(firstField(env, 4, '')));
    e.status = err;
    throw e;
  }
  const body = firstField(env, 6);
  if (!(body instanceof Uint8Array)) return {};
  const cmdBody = firstField(parseProto(body), command);
  if (!(cmdBody instanceof Uint8Array)) return {};
  return parseProto(cmdBody);
}

export function parseOneMessage(raw) {
  const m = parseProto(raw);
  let content = strField(firstField(m, 8, ''));
  if (content && (content.charCodeAt(0) === 123 || content.charCodeAt(0) === 91)) {
    try { content = JSON.parse(content); } catch (e) { /* keep text */ }
  }
  return {
    conversationId: strField(firstField(m, 1, '')),
    conversationType: numField(m[2]),
    serverMessageId: idField(m[3]),
    indexInConversation: numField(m[4]),
    indexInConversationStr: idField(m[4]),
    conversationShortId: idField(m[5]),
    messageType: numField(m[6]),
    senderUid: idField(m[7]),
    timestampMs: numField(m[10]),
    senderSecUid: strField(firstField(m, 14, '')),
    content: content
  };
}

export function extractChatMessages(cmdBody) {
  const list = [];
  const items = asList(cmdBody[1]);
  for (let i = 0; i < items.length; i++) {
    if (items[i] instanceof Uint8Array) list.push(parseOneMessage(items[i]));
  }
  return list;
}
