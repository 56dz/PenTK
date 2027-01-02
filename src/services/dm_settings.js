// Persistent settings & lightweight IM metadata for background Douyin DM reception.
// QuickJS 20200705 compatible: no BigInt, no optional chaining, no nullish coalescing, no Node globals.
import { getJson, setJson } from './storage.js';
import { stripEmoji } from './douyin/normalize.js';

export const DM_BG_SETTINGS_KEY = 'dy_dm_bg_settings';
export const DM_META_KEY = 'dy_dm_meta';
export const MAX_PEER_NAMES = 200;

export function isPlaceholderPeerName(name) {
  const s = String(name == null ? '' : name).trim();
  if (!s) return true;
  if (s === '抖音用户' || s === '抖音好友' || s === '抖音私信' || s === '未知用户' || s === '未知') {
    return true;
  }
  if (/^好友\s*\d*$/.test(s)) return true;
  return false;
}

export function normalizePeerNames(raw, maxEntries) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  const limit = (typeof maxEntries === 'number' && maxEntries > 0) ? Math.floor(maxEntries) : MAX_PEER_NAMES;
  const keys = Object.keys(raw);
  let count = 0;
  for (let i = 0; i < keys.length && count < limit; i++) {
    const uid = String(keys[i] || '').trim();
    if (!uid || uid.indexOf('MS4w') === 0 || uid.length > 32) continue;
    const val = stripEmoji(raw[keys[i]] == null ? '' : raw[keys[i]]).replace(/\s+/g, ' ').trim();
    if (isPlaceholderPeerName(val)) continue;
    out[uid] = val;
    count++;
  }
  return out;
}

export const DEFAULT_DM_SETTINGS = {
  bgReceive: false,
  bootAutoStart: false
};

export function normalizeDmSettings(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      bgReceive: DEFAULT_DM_SETTINGS.bgReceive,
      bootAutoStart: DEFAULT_DM_SETTINGS.bootAutoStart
    };
  }
  let bgReceive = !!raw.bgReceive;
  let bootAutoStart = !!raw.bootAutoStart;
  if (raw.bgReceive === false) {
    bgReceive = false;
    bootAutoStart = false;
  } else if (bootAutoStart) {
    bgReceive = true;
  }
  return {
    bgReceive: bgReceive,
    bootAutoStart: bootAutoStart
  };
}

export function mergeDmSettings(current, patch) {
  const base = normalizeDmSettings(current);
  if (!patch || typeof patch !== 'object') {
    return base;
  }
  let bgReceive = base.bgReceive;
  let bootAutoStart = base.bootAutoStart;
  const hasBg = Object.prototype.hasOwnProperty.call(patch, 'bgReceive');
  const hasAuto = Object.prototype.hasOwnProperty.call(patch, 'bootAutoStart');

  if (hasAuto) {
    bootAutoStart = !!patch.bootAutoStart;
    if (bootAutoStart) {
      bgReceive = true;
    }
  }
  if (hasBg) {
    bgReceive = !!patch.bgReceive;
    if (!bgReceive) {
      bootAutoStart = false;
    }
  }
  return {
    bgReceive: bgReceive,
    bootAutoStart: bootAutoStart
  };
}

let _settingsWriteChain = Promise.resolve();
let _metaWriteChain = Promise.resolve();

export async function loadDmSettings() {
  const raw = await getJson(DM_BG_SETTINGS_KEY, null);
  return normalizeDmSettings(raw);
}

export function saveDmSettings(patch) {
  const p = (patch && typeof patch === 'object') ? Object.assign({}, patch) : patch;
  const run = async function () {
    const current = await loadDmSettings();
    const next = mergeDmSettings(current, p);
    await setJson(DM_BG_SETTINGS_KEY, next);
    return next;
  };
  const nextPromise = _settingsWriteChain.then(run, run);
  _settingsWriteChain = nextPromise.then(function () {}, function () {});
  return nextPromise;
}

export async function loadDmMeta() {
  const raw = await getJson(DM_META_KEY, null);
  if (!raw || typeof raw !== 'object') {
    return { selfUid: '', localReadIdxMap: {}, peerNames: {} };
  }
  const selfUid = typeof raw.selfUid === 'string' ? raw.selfUid.trim() : '';
  const map = (raw.localReadIdxMap && typeof raw.localReadIdxMap === 'object')
    ? Object.assign({}, raw.localReadIdxMap)
    : {};
  const peerNames = normalizePeerNames(raw.peerNames, MAX_PEER_NAMES);
  return {
    selfUid: selfUid,
    localReadIdxMap: map,
    peerNames: peerNames
  };
}

export function saveDmMeta(patch) {
  const p = (patch && typeof patch === 'object') ? {
    hasSelfUid: Object.prototype.hasOwnProperty.call(patch, 'selfUid'),
    selfUid: patch.selfUid,
    localReadIdxMap: (patch.localReadIdxMap && typeof patch.localReadIdxMap === 'object')
      ? Object.assign({}, patch.localReadIdxMap)
      : null,
    hasPeerNames: Object.prototype.hasOwnProperty.call(patch, 'peerNames'),
    peerNames: (patch.peerNames && typeof patch.peerNames === 'object')
      ? Object.assign({}, patch.peerNames)
      : patch.peerNames
  } : null;
  const run = async function () {
    const cur = await loadDmMeta();
    const next = {
      selfUid: (p && p.hasSelfUid)
        ? String(p.selfUid || '').trim()
        : cur.selfUid,
      localReadIdxMap: (p && p.localReadIdxMap)
        ? Object.assign({}, cur.localReadIdxMap, p.localReadIdxMap)
        : cur.localReadIdxMap,
      peerNames: (p && p.hasPeerNames)
        ? normalizePeerNames(p.peerNames, MAX_PEER_NAMES)
        : cur.peerNames
    };
    await setJson(DM_META_KEY, next);
    return next;
  };
  const nextPromise = _metaWriteChain.then(run, run);
  _metaWriteChain = nextPromise.then(function () {}, function () {});
  return nextPromise;
}
