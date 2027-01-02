// Playback & UX preferences for PenDouyin.
import { getJson, setJson, KEYS } from './storage.js';

export const MODE_PICKER_VERSION = '2.3.0';
export const NETWORK_NOTICE_VERSION = '2.3.0';

export const DEFAULT_VIDEO_SETTINGS = {
  quality: '720p',            // '540p' | '720p' | '1080p'
  autoPlayNext: true,         // Douyin-style auto-advance on video end
  autoRotatePortrait: false,  // Default landscape theater; toggleable to 90° vertical grip
  fpsCap: 0,                  // 0 (unlimited) | 30 | 60
  uiMode: 'landscape',        // 'landscape' | 'portrait'
  uiModeChosen: false,        // false triggers first-run orientation picker modal
  portraitFilter: 'portrait_only', // 'portrait_only' | 'all'
  modePickerVersion: '',      // version string when user last completed mode picker
  networkNoticeVersion: ''    // version string when user last dismissed network notice
};

export function normalizeUiMode(v) {
  return v === 'portrait' ? 'portrait' : 'landscape';
}

export function normalizePortraitFilter(v) {
  return v === 'all' ? 'all' : 'portrait_only';
}

export function normalizeVideoSettings(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const q = o.quality === '540p' || o.quality === '1080p' ? o.quality : '720p';
  const fps = Number(o.fpsCap) === 30 ? 30 : Number(o.fpsCap) === 60 ? 60 : 0;
  return {
    quality: q,
    autoPlayNext: o.autoPlayNext !== false,
    autoRotatePortrait: o.autoRotatePortrait === true,
    fpsCap: fps,
    uiMode: normalizeUiMode(o.uiMode),
    uiModeChosen: o.uiModeChosen === true,
    portraitFilter: normalizePortraitFilter(o.portraitFilter),
    modePickerVersion: typeof o.modePickerVersion === 'string' ? o.modePickerVersion : '',
    networkNoticeVersion: typeof o.networkNoticeVersion === 'string' ? o.networkNoticeVersion : ''
  };
}

export async function loadVideoSettings() {
  const raw = await getJson(KEYS.settings, null);
  return normalizeVideoSettings(raw);
}

export function saveVideoSettings(s) {
  return setJson(KEYS.settings, normalizeVideoSettings(s));
}

export function isAutoRotatePortrait(s) {
  return !!(s && s.autoRotatePortrait === true);
}

export function isPortraitUi(s) {
  return !!(s && s.uiMode === 'portrait');
}

export function shouldShowModePicker(s) {
  return !(s && s.uiModeChosen === true && s.modePickerVersion === MODE_PICKER_VERSION);
}

export function shouldShowNetworkNotice(s) {
  return !(s && s.networkNoticeVersion === NETWORK_NOTICE_VERSION);
}

export function nextUiMode(cur) {
  return cur === 'portrait' ? 'landscape' : 'portrait';
}

export function nextPortraitFilter(cur) {
  return cur === 'all' ? 'portrait_only' : 'all';
}

export function videoFpsCapFor(s) {
  return (s && Number(s.fpsCap) > 0) ? Number(s.fpsCap) : 0;
}

export function nextQuality(cur) {
  if (cur === '540p') return '720p';
  if (cur === '720p') return '1080p';
  return '540p';
}

export function nextFpsCap(cur) {
  const n = Number(cur) || 0;
  if (n === 0) return 30;
  if (n === 30) return 60;
  return 0;
}
