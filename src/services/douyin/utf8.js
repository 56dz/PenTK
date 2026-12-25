// UTF-8, hex, and Base64 helpers (pure JS, QuickJS 20200705 safe, zero Node deps).

export function utf8Encode(str) {
  const s = String(str == null ? '' : str);
  const out = [];
  for (let i = 0; i < s.length; i++) {
    let c = s.charCodeAt(i);
    if (c < 0x80) {
      out.push(c);
    } else if (c < 0x800) {
      out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      const lo = s.charCodeAt(i + 1);
      const cp = 0x10000 + ((c - 0xd800) << 10) + (lo - 0xdc00);
      i++;
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    } else {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
  }
  return new Uint8Array(out);
}

export function utf8Decode(buf) {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf || 0);
  const parts = [];
  const chunk = [];
  const CHUNK_MAX = 4096;
  let i = 0;
  const n = u.length;
  while (i < n) {
    const c = u[i];
    if (c < 0x80) {
      chunk.push(c);
      i++;
    } else if ((c & 0xe0) === 0xc0 && i + 1 < n) {
      chunk.push(((c & 0x1f) << 6) | (u[i + 1] & 0x3f));
      i += 2;
    } else if ((c & 0xf0) === 0xe0 && i + 2 < n) {
      chunk.push(((c & 0x0f) << 12) | ((u[i + 1] & 0x3f) << 6) | (u[i + 2] & 0x3f));
      i += 3;
    } else if ((c & 0xf8) === 0xf0 && i + 3 < n) {
      const cp = ((c & 0x07) << 18) | ((u[i + 1] & 0x3f) << 12) | ((u[i + 2] & 0x3f) << 6) | (u[i + 3] & 0x3f);
      chunk.push(0xd800 + ((cp - 0x10000) >> 10), 0xdc00 + ((cp - 0x10000) & 0x3ff));
      i += 4;
    } else {
      i++;
    }
    if (chunk.length >= CHUNK_MAX) {
      parts.push(String.fromCharCode.apply(null, chunk));
      chunk.length = 0;
    }
  }
  if (chunk.length > 0) parts.push(String.fromCharCode.apply(null, chunk));
  return parts.length === 1 ? parts[0] : parts.join('');
}

export function toBytes(input) {
  if (input instanceof Uint8Array) return input;
  if (typeof ArrayBuffer !== 'undefined' && input instanceof ArrayBuffer) return new Uint8Array(input);
  if (Array.isArray(input)) return new Uint8Array(input);
  return utf8Encode(input);
}

export function concatBytes(arrays) {
  let total = 0;
  for (let i = 0; i < arrays.length; i++) {
    if (arrays[i]) total += arrays[i].length;
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (let i = 0; i < arrays.length; i++) {
    const a = arrays[i];
    if (!a || a.length === 0) continue;
    out.set(a, off);
    off += a.length;
  }
  return out;
}

export function bytesToHex(bytes) {
  const u = toBytes(bytes);
  let s = '';
  for (let i = 0; i < u.length; i++) {
    const b = u[i] & 0xff;
    s += (b < 0x10 ? '0' : '') + b.toString(16);
  }
  return s;
}

const B64_STD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64Encode(bytes, alphabet) {
  const u = toBytes(bytes);
  const alpha = alphabet || B64_STD;
  let out = '';
  for (let i = 0; i < u.length; i += 3) {
    const n = Math.min(3, u.length - i);
    const b0 = u[i];
    const b1 = n > 1 ? u[i + 1] : 0;
    const b2 = n > 2 ? u[i + 2] : 0;
    const v = (b0 << 16) | (b1 << 8) | b2;
    const c0 = alpha[(v >> 18) & 63];
    const c1 = alpha[(v >> 12) & 63];
    const c2 = alpha[(v >> 6) & 63];
    const c3 = alpha[v & 63];
    if (n === 1) out += c0 + c1 + '==';
    else if (n === 2) out += c0 + c1 + c2 + '=';
    else out += c0 + c1 + c2 + c3;
  }
  return out;
}

export function base64Decode(str) {
  const s = String(str || '').replace(/^data:[^,]+,/, '');
  const out = [];
  const buf = [0, 0, 0, 0];
  let nb = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    if (ch === 61) break; // '='
    let v = -1;
    if (ch >= 65 && ch <= 90) v = ch - 65;
    else if (ch >= 97 && ch <= 122) v = ch - 71;
    else if (ch >= 48 && ch <= 57) v = ch + 4;
    else if (ch === 43 || ch === 45) v = 62;
    else if (ch === 47 || ch === 95) v = 63;
    if (v < 0) continue;
    buf[nb++] = v;
    if (nb === 4) {
      out.push((buf[0] << 2) | (buf[1] >> 4));
      out.push(((buf[1] & 15) << 4) | (buf[2] >> 2));
      out.push(((buf[2] & 3) << 6) | buf[3]);
      nb = 0;
    }
  }
  if (nb === 2) {
    out.push((buf[0] << 2) | (buf[1] >> 4));
  } else if (nb === 3) {
    out.push((buf[0] << 2) | (buf[1] >> 4));
    out.push(((buf[1] & 15) << 4) | (buf[2] >> 2));
  }
  return new Uint8Array(out);
}
