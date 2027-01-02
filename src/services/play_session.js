// Douyin playback session orchestrator (pure state normalization + player2 session control).
import { ensureProfile, playVideoRectsFor } from './device_profile.js';
import { UA_DEFAULT } from './douyin/sign.js';
import { pickVideoGear } from './douyin/normalize.js';
import { videoFpsCapFor } from './video_settings.js';

export const SEEK_STEP_MS = 10000;
export const END_TAIL_MS = 1000;
export const END_TAIL_FLOOR_MS = 400;
export const END_TAIL_SHARE = 0.04;
export const END_DEAD_TAIL_MS = 3000;

export function num(v, dflt) {
  const d = typeof dflt === 'number' ? dflt : 0;
  const n = typeof v === 'number' ? v : (typeof v === 'string' && v !== '' ? Number(v) : NaN);
  return isFinite(n) && n >= 0 ? n : d;
}

export function numSigned(v, dflt) {
  const d = typeof dflt === 'number' ? dflt : 0;
  if (typeof v === 'number') return isFinite(v) ? v : d;
  if (v === null || v === undefined || v === '') return d;
  const n = Number(v);
  return isFinite(n) ? n : d;
}

export function numLatency(v) {
  if (typeof v === 'number') return isFinite(v) ? v : -1;
  if (v === null || v === undefined || v === '') return -1;
  const n = Number(v);
  return isFinite(n) ? n : -1;
}

const KNOWN_STATES = {
  idle: 'idle',
  opening: 'opening',
  playing: 'playing',
  paused: 'paused',
  seeking: 'seeking',
  ended: 'ended',
  error: 'error',
  stopped: 'idle'
};

export function normalizeState(raw) {
  if (typeof raw === 'string' && KNOWN_STATES[raw] !== undefined) return KNOWN_STATES[raw];
  return 'error';
}

export function endTailMs(durationMs) {
  const dur = num(durationMs, 0);
  if (dur <= 0) return END_TAIL_MS;
  return Math.min(END_TAIL_MS, Math.max(END_TAIL_FLOOR_MS, dur * END_TAIL_SHARE));
}

export function endDeadTailMs(durationMs) {
  const tail = endTailMs(durationMs);
  return Math.max(tail, Math.min(END_DEAD_TAIL_MS, tail * 3));
}

export function isStreamEnded(st, durationMs) {
  if (!st || typeof st !== 'object') return false;
  const dur = num(durationMs !== undefined ? durationMs : st.durationMs, 0);
  if (dur <= 0) return false;
  const pos = num(st.positionMs, 0);
  if (pos <= 0) return false;
  if (pos >= dur - endTailMs(dur)) return true;
  if (st.pipelineAlive === false && pos >= dur - endDeadTailMs(dur)) return true;
  return false;
}

function cancelled(ctx) {
  return !!(ctx && ctx.cancelled && ctx.cancelled());
}

export function isScreenOff(st) {
  if (!st || typeof st !== 'object') return false;
  return st.screenOff === true;
}

export async function openVideo(ctx, item, opts) {
  const o = opts || {};
  if (!item) return { ok: false, stage: 'param', message: '视频条目为空' };
  const quality = (ctx.videoSettings && ctx.videoSettings.quality) || '720p';
  const picked = pickVideoGear(item.playUrls, quality);
  if (!picked || !picked.urls || picked.urls.length === 0) {
    return { ok: false, stage: 'playurl', message: '未获取到视频播放地址' };
  }
  const width = Number(picked.width) || Number(item.width) || 720;
  const height = Number(picked.height) || Number(item.height) || 1280;
  const durationMs = Number(picked.durationMs) || Number(item.durationMs) || 0;
  const gear = picked.gear || quality;
  const startIdx = Math.max(0, Math.min(Number(o.urlIndex) || 0, picked.urls.length - 1));
  const url = picked.urls[startIdx];
  const fallbackUrls = picked.urls;

  if (cancelled(ctx)) return { ok: false, stage: 'cancel', message: '已取消' };
  const profile = await ensureProfile();
  if (cancelled(ctx)) return { ok: false, stage: 'cancel', message: '已取消' };
  const portrait = o.portrait === true;
  const full = o.full === true;
  const areaBox = o.areaBox
    ? o.areaBox
    : (portrait
      ? (full
        ? (profile.nativePortrait
          ? { x: 0, y: 0, width: profile.physical.width, height: profile.physical.height }
          : { x: 0, y: 0, width: profile.logical.width, height: profile.logical.height })
        : {
          x: profile.portraitVideoArea.x,
          y: profile.portraitVideoArea.y,
          width: profile.portraitVideoArea.width,
          height: profile.portraitVideoArea.height
        })
      : (full
        ? { x: 0, y: 0, width: profile.logical.width, height: profile.logical.height }
        : {
          x: profile.videoArea.x,
          y: profile.videoArea.y,
          width: profile.videoArea.width,
          height: profile.videoArea.height || profile.logical.height
        }));

  const rects = playVideoRectsFor(width, height, profile, false, areaBox, portrait);
  const fpsCap = videoFpsCapFor(ctx.videoSettings);
  const openArgs = {
    input: url,
    input2: '',
    startMs: Math.max(0, Math.floor(Number(o.startMs) || 0)),
    durationMs: durationMs,
    fps: fpsCap > 0 ? Math.min(30, fpsCap) : 30,
    audio: true,
    transpose: portrait ? 0 : profile.transpose,
    rect: rects.physical,
    panelOffset: profile.panelXOffset,
    planeId: profile.planeId,
    swScale: profile.swScale,
    bufScale: profile.bufScale,
    cropX: 0,
    cropY: 0,
    logicalW: (profile.nativePortrait && portrait) ? profile.physical.width : (profile.logical ? profile.logical.width : 960),
    logicalH: (profile.nativePortrait && portrait) ? profile.physical.height : (profile.logical ? profile.logical.height : 266),
    audioDevice: '',
    userAgent: UA_DEFAULT,
    referer: 'https://www.douyin.com/',
    fpsCap: fpsCap,
    isLive: false
  };

  let openRes = null;
  let usedUrl = url;
  // Try distinct fallback CDN URLs using modular indexing from startIdx
  const maxAttempts = Math.min(fallbackUrls.length, 3);
  const cancelCheck = ctx && typeof ctx.cancelled === 'function' ? ctx.cancelled : null;
  for (let i = 0; i < maxAttempts; i++) {
    const idx = (startIdx + i) % fallbackUrls.length;
    openArgs.input = fallbackUrls[idx];
    usedUrl = fallbackUrls[idx];
    if (cancelled(ctx)) return { ok: false, stage: 'cancel', message: '已取消' };
    openRes = await ctx.player.openSession(openArgs, cancelCheck);
    if (openRes && openRes.ok === true) break;
    if (openRes && openRes.code === 'PLAYER_CANCELLED') {
      return { ok: false, stage: 'cancel', message: '已取消' };
    }
  }

  if (!openRes || openRes.ok !== true) {
    return {
      ok: false,
      stage: 'open',
      code: openRes ? openRes.code : undefined,
      message: (openRes && ((openRes.code || '') + ': ' + (openRes.error || ''))) || '播放器启动失败'
    };
  }

  if (ctx.log) {
    ctx.log('[douyin] open ok MP4 ' + width + 'x' + height + ' rect=' + JSON.stringify(rects.physical));
  }

  return {
    ok: true,
    session: {
      kind: 'video',
      live: false,
      id: item.id,
      url: usedUrl,
      width: width,
      height: height,
      durationMs: durationMs,
      gear: gear,
      portrait: portrait,
      rectPhysical: rects.physical,
      deviceProfile: profile.name,
      openArgs: openArgs
    }
  };
}

export async function openAudioBgm(ctx, opts) {
  const o = typeof opts === 'string' ? { url: opts } : (opts || {});
  const urlList = [];
  if (Array.isArray(o.urls)) {
    for (let i = 0; i < o.urls.length; i++) {
      if (typeof o.urls[i] === 'string' && o.urls[i]) urlList.push(o.urls[i]);
    }
  }
  if (typeof o.url === 'string' && o.url && urlList.indexOf(o.url) < 0) {
    urlList.unshift(o.url);
  }
  if (urlList.length === 0) {
    return { ok: false, stage: 'param', message: 'BGM 地址为空' };
  }
  if (cancelled(ctx)) return { ok: false, stage: 'cancel', message: '已取消' };
  const startIdx = Math.max(0, Math.min(Number(o.urlIndex) || 0, urlList.length - 1));
  const durationMs = Math.max(0, Math.floor(Number(o.durationMs) || 0));
  const openArgs = {
    input: urlList[startIdx],
    input2: '',
    startMs: Math.max(0, Math.floor(Number(o.startMs) || 0)),
    durationMs: durationMs,
    fps: 1,
    audio: true,
    video: false,
    transpose: 0,
    rect: { x: 0, y: 0, width: 0, height: 0 },
    panelOffset: -1,
    planeId: 0,
    swScale: 0,
    bufScale: 100,
    cropX: 0,
    cropY: 0,
    logicalW: 0,
    logicalH: 0,
    audioDevice: typeof o.audioDevice === 'string' ? o.audioDevice : '',
    userAgent: typeof o.userAgent === 'string' && o.userAgent ? o.userAgent : UA_DEFAULT,
    referer: typeof o.referer === 'string' && o.referer ? o.referer : 'https://www.douyin.com/',
    fpsCap: 0,
    isLive: false
  };

  let openRes = null;
  let usedUrl = openArgs.input;
  const maxAttempts = Math.min(urlList.length, 3);
  const cancelCheck = ctx && typeof ctx.cancelled === 'function' ? ctx.cancelled : null;
  for (let i = 0; i < maxAttempts; i++) {
    const idx = (startIdx + i) % urlList.length;
    openArgs.input = urlList[idx];
    usedUrl = urlList[idx];
    if (cancelled(ctx)) return { ok: false, stage: 'cancel', message: '已取消' };
    openRes = await ctx.player.openSession(openArgs, cancelCheck);
    if (openRes && openRes.ok === true) break;
    if (openRes && openRes.code === 'PLAYER_CANCELLED') {
      return { ok: false, stage: 'cancel', message: '已取消' };
    }
  }

  if (!openRes || openRes.ok !== true) {
    return {
      ok: false,
      stage: 'open',
      code: openRes ? openRes.code : undefined,
      message: (openRes && ((openRes.code || '') + ': ' + (openRes.error || ''))) || 'BGM 启动失败'
    };
  }

  if (typeof o.volume === 'number' && isFinite(o.volume) && ctx.player && typeof ctx.player.setVolume === 'function') {
    try {
      await ctx.player.setVolume(o.volume);
    } catch (e) { /* best-effort */ }
  }

  if (ctx.log) {
    ctx.log('[douyin] openAudioBgm ok url=' + usedUrl.slice(0, 80));
  }

  return {
    ok: true,
    session: {
      kind: 'audio',
      live: false,
      audioOnly: true,
      url: usedUrl,
      durationMs: durationMs,
      rectPhysical: { x: 0, y: 0, width: 0, height: 0 },
      openArgs: openArgs
    }
  };
}

export async function setVolume(ctx, pct) {
  if (!ctx || !ctx.player || typeof ctx.player.setVolume !== 'function') {
    return { ok: false, code: 'PLAYER_UNSUPPORTED' };
  }
  const r = await ctx.player.setVolume(pct);
  return { ok: !!(r && r.ok !== false) };
}

export async function setRate(ctx, rate) {
  if (!ctx || !ctx.player || typeof ctx.player.setRate !== 'function') {
    return { ok: false, code: 'PLAYER_NO_RATE' };
  }
  const r = await ctx.player.setRate(rate);
  if (!r || r.ok === false) {
    return { ok: false, code: (r && r.code) || 'PLAYER_CALL_FAILED' };
  }
  return { ok: true, rate: num(r.rate, Number(rate) >= 1.5 ? 2 : 1) >= 1.5 ? 2 : 1 };
}

export async function closeSession(ctx) {
  if (!ctx || !ctx.player) return;
  try {
    await ctx.player.stop();
  } catch (e) { /* ignore */ }
}

export function easeOutDrawer(t) {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return 1 - Math.pow(1 - x, 1.75);
}

export function lerpRectBox(fromBox, toBox, t) {
  const p = easeOutDrawer(t);
  return {
    x: Math.round(fromBox.x + (toBox.x - fromBox.x) * p),
    y: Math.round(fromBox.y + (toBox.y - fromBox.y) * p),
    width: Math.round(fromBox.width + (toBox.width - fromBox.width) * p),
    height: Math.round(fromBox.height + (toBox.height - fromBox.height) * p)
  };
}

export async function updateVideoRect(ctx, session, areaBox, opts) {
  if (!ctx || !ctx.player || !session || !areaBox) return { ok: false };
  const silent = !!(opts && opts.silent);
  try {
    const profile = (opts && opts.profile) || await ensureProfile();
    const rects = playVideoRectsFor(
      session.width,
      session.height,
      profile,
      session.live === true,
      areaBox,
      session.portrait === true
    );
    const r = await ctx.player.setVideoRect(
      rects.physical.x,
      rects.physical.y,
      rects.physical.width,
      rects.physical.height
    );
    session.rectPhysical = rects.physical;
    if (session.openArgs) {
      session.openArgs = Object.assign({}, session.openArgs, { rect: rects.physical });
    }
    if (!silent && ctx.log) {
      ctx.log('[douyin] setVideoRect ' + JSON.stringify(rects.physical) + ' ok=' + (r && r.ok ? 1 : 0));
    }
    return { ok: !!(r && r.ok !== false), rect: rects.physical };
  } catch (e) {
    if (!silent && ctx.log) ctx.log('[douyin] setVideoRect err: ' + ((e && e.message) || e));
    return { ok: false };
  }
}

export async function reopenSession(ctx, session, startMs, rect, extraArgs) {
  if (!session || !session.openArgs) return { ok: false, message: '缺少重开参数' };
  const args = Object.assign({}, session.openArgs, extraArgs || {}, {
    rect: rect || session.openArgs.rect,
    startMs: Math.max(0, Math.floor(Number(startMs) || 0))
  });
  await closeSession(ctx);
  if (cancelled(ctx)) return { ok: false, stage: 'cancel', message: '已取消' };
  const cancelCheck = ctx && typeof ctx.cancelled === 'function' ? ctx.cancelled : null;
  const res = await ctx.player.openSession(args, cancelCheck);
  if (res && res.code === 'PLAYER_CANCELLED') {
    return { ok: false, stage: 'cancel', message: '已取消' };
  }
  if (!res || res.ok !== true) {
    return { ok: false, message: (res && (res.error || res.code)) || '重开失败' };
  }
  session.rectPhysical = args.rect;
  session.openArgs = Object.assign({}, session.openArgs, {
    rect: args.rect,
    transpose: args.transpose,
    swScale: args.swScale
  });
  return { ok: true, rect: args.rect };
}

export async function togglePlay(ctx, playing) {
  const r = playing ? await ctx.player.pause() : await ctx.player.resume();
  if (!r || r.ok === false) {
    return { ok: false, message: (r && (r.error || r.code)) || '控制失败' };
  }
  return { ok: true, state: r.state };
}

export async function seekTo(ctx, targetMs, durationMs) {
  const dur = Number(durationMs) || 0;
  let target = Math.floor(Number(targetMs) || 0);
  if (target < 0) target = 0;
  if (dur > 0 && target > dur - 1000) target = Math.max(0, dur - 1000);
  const r = await ctx.player.seek(target);
  if (!r || r.ok === false) {
    return { ok: false, message: (r && (r.error || r.code)) || '定位失败' };
  }
  return { ok: true, target: target, pending: !!r.seekPending };
}

export async function readStatus(ctx) {
  const raw = await ctx.player.status();
  if (!raw || raw.ok === false) {
    return { ok: false, state: 'error', frames: 0, positionMs: 0, durationMs: 0, pipelineAlive: false, lastError: -1, lastErrorMsg: (raw && raw.error) || '' };
  }
  return {
    ok: true,
    state: normalizeState(raw.state),
    positionMs: num(raw.positionMs, 0),
    durationMs: num(raw.durationMs, 0),
    frames: num(raw.frames, 0),
    fps: num(raw.fps, 0),
    hasAudio: !!raw.hasAudio,
    audioBytes: num(raw.audioBytes, 0),
    videoStallMs: num(raw.videoStallMs, 0),
    seekPending: !!raw.seekPending,
    seekTargetMs: num(raw.seekTargetMs, 0),
    lastError: numSigned(raw.lastError, 0),
    lastErrorMsg: typeof raw.lastErrorMsg === 'string' ? raw.lastErrorMsg : '',
    planeActive: raw.planeActive !== false,
    pipelineAlive: raw.pipelineAlive !== false,
    screenOff: isScreenOff(raw),
    useWayland: !!raw.useWayland,
    ended: !!raw.ended,
    audioOnly: !!raw.audioOnly,
    rate: num(raw.rate, 1) >= 1.5 ? 2 : 1
  };
}
