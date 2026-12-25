// Pure-JS GM/T 0004-2012 SM3 hash (QuickJS 20200705 safe, 32-bit unsigned ops only).
import { toBytes, bytesToHex } from './utf8.js';

const IV = [
  0x7380166f, 0x4914b2b9, 0x172442d7, 0xda8a0600,
  0xa96f30bc, 0x163138aa, 0xe38dee4d, 0xb0fb0e4e
];

function rotl(x, n) {
  n &= 31;
  return n === 0 ? (x >>> 0) : (((x << n) | (x >>> (32 - n))) >>> 0);
}

function p0(x) {
  return (x ^ rotl(x, 9) ^ rotl(x, 17)) >>> 0;
}

function p1(x) {
  return (x ^ rotl(x, 15) ^ rotl(x, 23)) >>> 0;
}

function ff(x, y, z, j) {
  return (j < 16 ? (x ^ y ^ z) : ((x & y) | (x & z) | (y & z))) >>> 0;
}

function gg(x, y, z, j) {
  return (j < 16 ? (x ^ y ^ z) : ((x & y) | ((~x) & z))) >>> 0;
}

const TJ = new Array(64);
for (let j = 0; j < 64; j++) {
  TJ[j] = j < 16 ? 0x79cc4519 : 0x7a879d8a;
}

export function sm3(input) {
  const msg = toBytes(input);
  const bitLen = msg.length * 8;
  const hiLen = Math.floor(bitLen / 4294967296) >>> 0;
  const loLen = bitLen >>> 0;

  const rem = (msg.length + 9) % 64;
  const padLen = msg.length + 9 + (rem === 0 ? 0 : 64 - rem);
  const buf = new Uint8Array(padLen);
  buf.set(msg, 0);
  buf[msg.length] = 0x80;

  buf[padLen - 8] = (hiLen >>> 24) & 0xff;
  buf[padLen - 7] = (hiLen >>> 16) & 0xff;
  buf[padLen - 6] = (hiLen >>> 8) & 0xff;
  buf[padLen - 5] = hiLen & 0xff;
  buf[padLen - 4] = (loLen >>> 24) & 0xff;
  buf[padLen - 3] = (loLen >>> 16) & 0xff;
  buf[padLen - 2] = (loLen >>> 8) & 0xff;
  buf[padLen - 1] = loLen & 0xff;

  const V = IV.slice();
  const W = new Uint32Array(68);
  const W1 = new Uint32Array(64);

  for (let off = 0; off < padLen; off += 64) {
    for (let j = 0; j < 16; j++) {
      const p = off + j * 4;
      W[j] = ((buf[p] << 24) | (buf[p + 1] << 16) | (buf[p + 2] << 8) | buf[p + 3]) >>> 0;
    }
    for (let j = 16; j < 68; j++) {
      W[j] = (p1(W[j - 16] ^ W[j - 9] ^ rotl(W[j - 3], 15)) ^ rotl(W[j - 13], 7) ^ W[j - 6]) >>> 0;
    }
    for (let j = 0; j < 64; j++) {
      W1[j] = (W[j] ^ W[j + 4]) >>> 0;
    }

    let A = V[0];
    let B = V[1];
    let C = V[2];
    let D = V[3];
    let E = V[4];
    let F = V[5];
    let G = V[6];
    let H = V[7];

    for (let j = 0; j < 64; j++) {
      const A12 = rotl(A, 12);
      const SS1 = rotl((A12 + E + rotl(TJ[j], j)) >>> 0, 7);
      const SS2 = (SS1 ^ A12) >>> 0;
      const TT1 = (ff(A, B, C, j) + D + SS2 + W1[j]) >>> 0;
      const TT2 = (gg(E, F, G, j) + H + SS1 + W[j]) >>> 0;
      D = C;
      C = rotl(B, 9);
      B = A;
      A = TT1;
      H = G;
      G = rotl(F, 19);
      F = E;
      E = p0(TT2);
    }

    V[0] = (V[0] ^ A) >>> 0;
    V[1] = (V[1] ^ B) >>> 0;
    V[2] = (V[2] ^ C) >>> 0;
    V[3] = (V[3] ^ D) >>> 0;
    V[4] = (V[4] ^ E) >>> 0;
    V[5] = (V[5] ^ F) >>> 0;
    V[6] = (V[6] ^ G) >>> 0;
    V[7] = (V[7] ^ H) >>> 0;
  }

  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    out[i * 4] = (V[i] >>> 24) & 0xff;
    out[i * 4 + 1] = (V[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (V[i] >>> 8) & 0xff;
    out[i * 4 + 3] = V[i] & 0xff;
  }
  return out;
}

export function sm3Hex(input) {
  return bytesToHex(sm3(input));
}
