// Pre-computed UI normalizers for Douyin API payloads (avoids per-frame template expressions on 4xA35).
import { extractVideoPlayUrls } from './client.js';
import { compareDecStr } from './protobuf.js';

export function stripEmoji(text) {
  return String(text == null ? '' : text)
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')
    .replace(/[\u0300-\u036F\u0F00-\u0FFF\u200B-\u200F\u202A-\u202E\u2060-\u206F\u2190-\u25FF\u2600-\u27BF\u2B00-\u2BFF\u2E00-\u2E7F\u3200-\u33FF\uA980-\uA9DF\uFE00-\uFE0F\uFFF0-\uFFFF]/g, '');
}

export function clipText(text, maxLen) {
  const s = stripEmoji(text).replace(/\s+/g, ' ').trim();
  const n = maxLen || 24;
  return s.length > n ? s.slice(0, n) + '…' : s;
}

export function formatCount(n) {
  const v = Number(n) || 0;
  if (v >= 100000000) return (v / 100000000).toFixed(1).replace(/\.0$/, '') + '亿';
  if (v >= 10000) return (v / 10000).toFixed(1).replace(/\.0$/, '') + '万';
  return String(Math.max(0, Math.floor(v)));
}

export function formatDuration(ms) {
  const totalSec = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}

export function formatTimeAgo(secTs) {
  const t = Number(secTs) || 0;
  if (t <= 0) return '';
  const nowSec = Math.floor(Date.now() / 1000);
  const diff = Math.max(0, nowSec - t);
  if (diff < 60) return '刚刚';
  if (diff < 3600) return Math.floor(diff / 60) + '分钟前';
  if (diff < 86400) return Math.floor(diff / 3600) + '小时前';
  if (diff < 86400 * 30) return Math.floor(diff / 86400) + '天前';
  const d = new Date(t * 1000);
  return (d.getMonth() + 1) + '-' + d.getDate();
}

function isFalconImageUrl(u) {
  return /\.(?:jpe?g|png|gif)(?:[?#]|$)/i.test(String(u || ''));
}

function isUnsupportedImageUrl(u) {
  return /\.(?:webp|awebp|heic|heif|avif)(?:[?#]|$)/i.test(String(u || ''));
}

function firstUrl(obj) {
  if (!obj) return '';
  if (typeof obj === 'string') return obj.replace(/^http:\/\//i, 'https://');
  if (Array.isArray(obj.url_list) && obj.url_list.length > 0) {
    // Falcon <image> decodes JPEG/PNG reliably; avoid WebP/HEIC when a JPEG/PNG variant exists
    for (let i = 0; i < obj.url_list.length; i++) {
      const u = String(obj.url_list[i] || '');
      if (u && isFalconImageUrl(u)) return u.replace(/^http:\/\//i, 'https://');
    }
    for (let i = 0; i < obj.url_list.length; i++) {
      const u = String(obj.url_list[i] || '');
      if (u && !isUnsupportedImageUrl(u)) return u.replace(/^http:\/\//i, 'https://');
    }
    return String(obj.url_list[0] || '').replace(/^http:\/\//i, 'https://');
  }
  return '';
}

function collectUniqueHttpsUrls(obj, seenMap, outList, limit) {
  if (!obj) return;
  const max = limit || 6;
  const seen = seenMap || {};
  const direct = [];
  const compat = [];
  const other = [];

  function pushRaw(raw) {
    const s = String(raw || '').trim().replace(/^http:\/\//i, 'https://');
    if (!/^https:\/\//i.test(s) || seen[s]) return;
    if (isFalconImageUrl(s)) direct.push(s);
    else if (!isUnsupportedImageUrl(s)) compat.push(s);
    else other.push(s);
  }

  if (typeof obj === 'string') {
    pushRaw(obj);
  } else if (Array.isArray(obj.url_list)) {
    for (let i = 0; i < obj.url_list.length; i++) {
      pushRaw(obj.url_list[i]);
    }
  }

  const ordered = direct.concat(compat, other);
  for (let i = 0; i < ordered.length && outList.length < max; i++) {
    const u = ordered[i];
    if (!seen[u]) {
      seen[u] = true;
      outList.push(u);
    }
  }
}

function pickCoverUrl(v) {
  if (!v) return '';
  const candidates = [v.cover, v.origin_cover, v.cover_original_scale, v.dynamic_cover];
  for (let i = 0; i < candidates.length; i++) {
    const u = firstUrl(candidates[i]);
    if (u && isFalconImageUrl(u)) return u;
  }
  for (let i = 0; i < candidates.length; i++) {
    const u = firstUrl(candidates[i]);
    if (u) return u;
  }
  return '';
}

export function normalizeAweme(a) {
  if (!a || !a.aweme_id) return null;
  if (a.is_ads || a.ad_aweme_source) return null;
  if (a.cell_room || Number(a.aweme_type) === 101) return null;
  const v = a.video || {};
  const author = a.author || {};
  const stats = a.statistics || {};
  const isImages = Number(a.aweme_type) === 68 || (Array.isArray(a.images) && a.images.length > 0 && (!a.video || !a.video.duration));
  const desc = String(a.desc || '').replace(/\s+/g, ' ').trim();
  const digg = Number(stats.digg_count) || 0;
  const cmt = Number(stats.comment_count) || 0;
  const col = Number(stats.collect_count) || 0;
  const share = Number(stats.share_count) || 0;
  const nick = stripEmoji(String(author.nickname || '')).trim() || '抖音用户';
  const avatarObj = (author && (author.avatar_thumb || author.avatar_medium)) || null;
  const avatarUrl = firstUrl(author.avatar_thumb) || firstUrl(author.avatar_medium);
  const avatarUri = String((avatarObj && avatarObj.uri) || '');
  const avatarUrlList = (avatarObj && Array.isArray(avatarObj.url_list) && avatarObj.url_list.length > 0)
    ? avatarObj.url_list.slice(0, 3).map(function (u) { return String(u || '').replace(/^http:\/\//i, 'https://'); }).filter(Boolean)
    : (avatarUrl ? [avatarUrl] : []);

  if (isImages) {
    const rawImages = Array.isArray(a.images) ? a.images : [];
    const images = [];
    let firstImgObj = null;
    for (let i = 0; i < rawImages.length; i++) {
      const img = rawImages[i];
      if (!img) continue;
      const primary = firstUrl(img);
      const dl = Array.isArray(img.download_url_list) ? firstUrl({ url_list: img.download_url_list }) : '';
      const url = (primary && isFalconImageUrl(primary))
        ? primary
        : ((dl && isFalconImageUrl(dl)) ? dl : (primary || dl));
      if (!url) continue;
      const rawList = (Array.isArray(img.url_list) && img.url_list.length > 0)
        ? img.url_list
        : (Array.isArray(img.download_url_list) ? img.download_url_list : []);
      const urlList = rawList.length > 0
        ? rawList.map(function (u) { return String(u || '').replace(/^http:\/\//i, 'https://'); }).filter(Boolean)
        : [url];
      if (!firstImgObj) firstImgObj = img;
      images.push({
        url: url,
        width: Number(img.width) || 990,
        height: Number(img.height) || 1920,
        urlList: urlList
      });
    }
    if (images.length === 0) return null;
    const rawBgm = firstUrl(a.music && a.music.play_url) || firstUrl(v && v.play_addr);
    const bgmUrl = /^https?:\/\//i.test(rawBgm) ? rawBgm : '';
    const bgmTitle = clipText((a.music && a.music.title) || '', 18);
    const bgmDurationMs = (Number(a.music && a.music.duration) || 30) * 1000;
    const imgTitle = desc || '无标题图文';
    Object.freeze(images);
    Object.freeze(avatarUrlList);
    const frozenCoverList = Object.freeze(images[0].urlList.slice(0, 3));
    return {
      kind: 'images',
      isImages: true,
      images: images,
      imageCount: images.length,
      bgmUrl: bgmUrl,
      bgmTitle: bgmTitle,
      id: String(a.aweme_id),
      awemeType: Number(a.aweme_type) || 0,
      desc: imgTitle,
      sTitle: clipText(imgTitle, 22),
      ptTitle: clipText(imgTitle, 16),
      lTitle: clipText(imgTitle, 48),
      authorName: nick,
      sAuthor: clipText('@' + nick, 11),
      authorUid: String(author.uid || ''),
      authorSecUid: String(author.sec_uid || ''),
      authorAvatar: avatarUrl,
      authorAvatarUri: avatarUri,
      authorAvatarUrlList: avatarUrlList,
      cover: images[0].url,
      coverUri: String((firstImgObj && firstImgObj.uri) || ''),
      coverUrlList: frozenCoverList,
      width: images[0].width,
      height: images[0].height,
      isPortrait: images[0].height >= images[0].width,
      durationMs: bgmDurationMs,
      durationText: formatDuration(bgmDurationMs),
      diggCount: digg,
      diggText: formatCount(digg),
      commentCount: cmt,
      commentText: formatCount(cmt),
      collectCount: col,
      collectText: formatCount(col),
      shareCount: share,
      shareText: share > 0 ? formatCount(share) : '分享',
      liked: Number(a.user_digged) === 1,
      collected: Number(a.collect_stat) === 1,
      followed: Number(author.follow_status) > 0,
      createTimeText: formatTimeAgo(a.create_time),
      playUrls: Object.freeze([])
    };
  }

  const playUrls = extractVideoPlayUrls(a);
  if (playUrls.length === 0) return null;
  const w = Number(v.width) || (playUrls[0] && playUrls[0].width) || 720;
  const h = Number(v.height) || (playUrls[0] && playUrls[0].height) || 1280;
  const durMs = Number(v.duration) || 0;
  const coverUrl = pickCoverUrl(v);
  const coverObj = (v && (v.cover || v.origin_cover || v.cover_original_scale)) || null;
  const coverUri = String((coverObj && coverObj.uri) || '');
  const coverUrlList = (coverObj && Array.isArray(coverObj.url_list) && coverObj.url_list.length > 0)
    ? coverObj.url_list.slice(0, 3).map(function (u) { return String(u || '').replace(/^http:\/\//i, 'https://'); }).filter(Boolean)
    : (coverUrl ? [coverUrl] : []);
  Object.freeze(playUrls);
  Object.freeze(avatarUrlList);
  Object.freeze(coverUrlList);
  return {
    kind: 'video',
    isImages: false,
    images: Object.freeze([]),
    imageCount: 0,
    bgmUrl: '',
    bgmTitle: '',
    id: String(a.aweme_id),
    awemeType: Number(a.aweme_type) || 0,
    desc: desc || '无标题视频',
    sTitle: clipText(desc || '无标题视频', 22),
    ptTitle: clipText(desc || '无标题视频', 16),
    lTitle: clipText(desc || '无标题视频', 48),
    authorName: nick,
    sAuthor: clipText('@' + nick, 11),
    authorUid: String(author.uid || ''),
    authorSecUid: String(author.sec_uid || ''),
    authorAvatar: avatarUrl,
    authorAvatarUri: avatarUri,
    authorAvatarUrlList: avatarUrlList,
    cover: coverUrl,
    coverUri: coverUri,
    coverUrlList: coverUrlList,
    width: w,
    height: h,
    isPortrait: h > w,
    durationMs: durMs,
    durationText: formatDuration(durMs),
    diggCount: digg,
    diggText: formatCount(digg),
    commentCount: cmt,
    commentText: formatCount(cmt),
    collectCount: col,
    collectText: formatCount(col),
    shareCount: share,
    shareText: share > 0 ? formatCount(share) : '分享',
    liked: Number(a.user_digged) === 1,
    collected: Number(a.collect_stat) === 1,
    followed: Number(author.follow_status) > 0,
    createTimeText: formatTimeAgo(a.create_time),
    playUrls: playUrls
  };
}

export function normalizeFollowFeedItems(res) {
  const list = (res && Array.isArray(res.data))
    ? res.data
    : ((res && Array.isArray(res.aweme_list)) ? res.aweme_list : []);
  const out = [];
  const seen = {};
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    if (!entry) continue;
    const aweme = entry.aweme || entry;
    const item = normalizeAweme(aweme);
    if (item && !seen[item.id]) {
      seen[item.id] = true;
      out.push(item);
    }
  }
  return out;
}

function firstHttpsRawUrl(obj) {
  if (!obj) return '';
  if (typeof obj === 'string') {
    const s = obj.trim().replace(/^http:\/\//i, 'https://');
    return /^https:\/\//i.test(s) ? s : '';
  }
  if (Array.isArray(obj.url_list) && obj.url_list.length > 0) {
    let fallback = '';
    for (let i = 0; i < obj.url_list.length; i++) {
      const raw = String(obj.url_list[i] || '').trim();
      if (!raw) continue;
      if (/^https:\/\//i.test(raw)) return raw;
      if (!fallback && /^http:\/\//i.test(raw)) fallback = raw.replace(/^http:\/\//i, 'https://');
    }
    return fallback;
  }
  return '';
}

function makeEmojiSafeKey(originUri, index, usedKeys) {
  let raw = String(originUri || '').trim();
  if (raw) {
    raw = raw.split('?')[0].split('#')[0];
    const parts = raw.split('/');
    raw = parts[parts.length - 1] || '';
    raw = raw.replace(/\.[^.]+$/, '');
    raw = raw.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  }
  let stem = raw ? raw.slice(0, 36) : ('e' + index);
  let key = 'emo_' + stem;
  if (usedKeys[key]) {
    const suffix = '_' + index;
    key = 'emo_' + stem.slice(0, Math.max(1, 36 - suffix.length)) + suffix;
  }
  usedKeys[key] = true;
  return key;
}

export function buildEmojiMap(res) {
  const map = {};
  if (!res || typeof res !== 'object') return map;
  const list = Array.isArray(res.emoji_list)
    ? res.emoji_list
    : ((res.data && Array.isArray(res.data.emoji_list)) ? res.data.emoji_list : []);
  const usedKeys = {};
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (!it || typeof it !== 'object') continue;
    const name = String(it.display_name || '').trim();
    if (!name) continue;
    const url = firstHttpsRawUrl(it.emoji_url);
    if (!url) continue;
    const key = makeEmojiSafeKey(it.origin_uri, i, usedKeys);
    map[name] = {
      name: name,
      key: key,
      url: url
    };
  }
  return map;
}

export function buildEmojiPickerItems(emojiMap, lookupCacheFn) {
  const out = [];
  if (!emojiMap || typeof emojiMap !== 'object') return out;
  const cacheFn = typeof lookupCacheFn === 'function' ? lookupCacheFn : null;
  const keys = Object.keys(emojiMap);
  for (let i = 0; i < keys.length; i++) {
    const it = emojiMap[keys[i]];
    if (!it || !it.name || !it.key || !it.url) continue;
    out.push({
      name: it.name,
      key: it.key,
      url: it.url,
      src: (cacheFn && cacheFn(it.key)) || (isFalconImageUrl(it.url) ? it.url : '')
    });
  }
  return out;
}

function splitTextForEmojiWrap(text, maxLen) {
  const limit = maxLen || 6;
  const s = String(text || '');
  if (!s) return [];
  const atoms = s.match(/[A-Za-z0-9_]+|[\s\S]/g) || [];
  const out = [];
  let buf = '';
  for (let i = 0; i < atoms.length; i++) {
    const a = atoms[i];
    if (buf.length + a.length <= limit) {
      buf += a;
    } else {
      if (buf) {
        out.push(buf);
        buf = '';
      }
      if (a.length > 16) {
        for (let j = 0; j < a.length; j += 12) {
          out.push(a.slice(j, j + 12));
        }
      } else {
        buf = a;
      }
    }
  }
  if (buf) out.push(buf);
  return out;
}

export function parseCommentTokens(rawText, emojiMap, lookupCacheFn) {
  const cleaned = stripEmoji(rawText).replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return { text: '', hasEmoji: false, tokens: [] };
  }
  const hasMap = !!(emojiMap && typeof emojiMap === 'object');
  const cacheFn = typeof lookupCacheFn === 'function' ? lookupCacheFn : null;
  if (!hasMap) {
    return {
      text: cleaned,
      hasEmoji: false,
      tokens: [{ tid: 't0', type: 'text', text: cleaned }]
    };
  }

  const re = /\[[^\[\]\s]{1,12}\]/g;
  const rawParts = [];
  let lastIndex = 0;
  let hasEmoji = false;
  let match;

  function pushText(seg) {
    if (!seg) return;
    const prev = rawParts.length > 0 ? rawParts[rawParts.length - 1] : null;
    if (prev && prev.type === 'text') prev.text += seg;
    else rawParts.push({ type: 'text', text: seg });
  }

  while ((match = re.exec(cleaned)) !== null) {
    const tok = match[0];
    const entry = Object.prototype.hasOwnProperty.call(emojiMap, tok) ? emojiMap[tok] : null;
    if (entry && entry.key && entry.url) {
      if (match.index > lastIndex) pushText(cleaned.slice(lastIndex, match.index));
      hasEmoji = true;
      rawParts.push({
        type: 'emoji',
        name: tok,
        key: entry.key,
        url: entry.url,
        src: (cacheFn && cacheFn(entry.key)) || (isFalconImageUrl(entry.url) ? entry.url : '')
      });
      lastIndex = match.index + tok.length;
    }
  }
  if (lastIndex < cleaned.length) {
    pushText(cleaned.slice(lastIndex));
  }

  if (!hasEmoji) {
    return {
      text: cleaned,
      hasEmoji: false,
      tokens: Object.freeze([Object.freeze({ tid: 't0', type: 'text', text: cleaned })])
    };
  }

  const tokens = [];
  for (let i = 0; i < rawParts.length; i++) {
    const p = rawParts[i];
    if (p.type === 'emoji') {
      tokens.push(Object.freeze({
        tid: 't' + tokens.length,
        type: 'emoji',
        name: p.name,
        key: p.key,
        url: p.url,
        src: p.src
      }));
    } else {
      const chunks = splitTextForEmojiWrap(p.text, 6);
      for (let j = 0; j < chunks.length; j++) {
        tokens.push(Object.freeze({
          tid: 't' + tokens.length,
          type: 'text',
          text: chunks[j]
        }));
      }
    }
  }
  return {
    text: cleaned,
    hasEmoji: true,
    tokens: Object.freeze(tokens)
  };
}

export function normalizeComment(c, opts) {
  if (!c || !c.cid) return null;
  const o = opts || {};
  const emojiMap = o.emojiMap || null;
  const lookupCache = typeof o.lookupCache === 'function' ? o.lookupCache : null;
  const u = c.user || {};
  const nick = String(u.nickname || '用户');
  const replyTotal = Number(c.reply_comment_total) || 0;
  const digg = Number(c.digg_count) || 0;
  const loc = String(c.ip_label || '');
  const t = formatTimeAgo(c.create_time);

  // Comment sticker (表情包)
  let rawStickerUrl = '';
  let stickerKey = '';
  let stickerSrc = '';
  let stickerNeedsCache = false;
  let stickerUrls = [];
  let stickerWidth = 0;
  let stickerHeight = 0;
  if (c.sticker && typeof c.sticker === 'object') {
    const stkSeen = {};
    collectUniqueHttpsUrls(c.sticker.static_url, stkSeen, stickerUrls, 6);
    collectUniqueHttpsUrls(c.sticker.animate_url, stkSeen, stickerUrls, 6);
    rawStickerUrl = firstUrl(c.sticker.static_url) || firstUrl(c.sticker.animate_url);
    stickerWidth = Number(c.sticker.width || (c.sticker.static_url && c.sticker.static_url.width) || 0) || 0;
    stickerHeight = Number(c.sticker.height || (c.sticker.static_url && c.sticker.static_url.height) || 0) || 0;
    if (rawStickerUrl) {
      const sid = String(c.sticker.id_str || c.sticker.id || c.cid || '')
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 36);
      stickerKey = 'stk_' + (sid || '0');
      const falconOk = isFalconImageUrl(rawStickerUrl);
      stickerSrc = (lookupCache && stickerKey ? lookupCache(stickerKey) : '') || (falconOk ? rawStickerUrl : '');
      stickerNeedsCache = !falconOk;
    }
  }

  // Comment photo attachments (评论配图), up to 3
  const images = [];
  if (Array.isArray(c.image_list) && c.image_list.length > 0) {
    const safeCid = String(c.cid).replace(/[^a-zA-Z0-9_-]/g, '').slice(-36) || '0';
    for (let i = 0; i < c.image_list.length && images.length < 3; i++) {
      const img = c.image_list[i];
      if (!img || typeof img !== 'object') continue;
      const cands = [img.medium_url, img.origin_url, img.thumb_url, img.crop_url];
      let imgUrl = '';
      let fallbackUrl = '';
      for (let j = 0; j < cands.length; j++) {
        const candUrl = firstUrl(cands[j]);
        if (candUrl && !fallbackUrl) fallbackUrl = candUrl;
        if (candUrl && isFalconImageUrl(candUrl)) {
          imgUrl = candUrl;
          break;
        }
      }
      if (!imgUrl) imgUrl = fallbackUrl;
      if (!imgUrl) continue;

      const originOnly = [];
      collectUniqueHttpsUrls(img.origin_url, {}, originOnly, 4);
      const originUrls = [];
      const oSeen = {};
      collectUniqueHttpsUrls(img.origin_url, oSeen, originUrls, 6);
      collectUniqueHttpsUrls(img.medium_url, oSeen, originUrls, 6);
      collectUniqueHttpsUrls(img.crop_url, oSeen, originUrls, 6);
      collectUniqueHttpsUrls(img.thumb_url, oSeen, originUrls, 6);
      const originUrl = originOnly.length > 0 ? originOnly[0] : (originUrls[0] || imgUrl);

      const idx = images.length;
      const imgKey = 'cimg_' + String(c.cid) + '_' + idx;
      const originKey = 'cimgo_' + safeCid + '_' + idx;
      const falconImgOk = isFalconImageUrl(imgUrl);
      const imgW = Number((img.origin_url && img.origin_url.width) || img.width || (img.medium_url && img.medium_url.width) || 0) || 0;
      const imgH = Number((img.origin_url && img.origin_url.height) || img.height || (img.medium_url && img.medium_url.height) || 0) || 0;
      images.push(Object.freeze({
        id: 'img_' + idx,
        url: imgUrl,
        key: imgKey,
        src: falconImgOk ? imgUrl : ((lookupCache && lookupCache(imgKey)) || ''),
        needsCache: !falconImgOk,
        originUrl: originUrl,
        originUrls: Object.freeze(originUrls),
        originKey: originKey,
        originSrc: (lookupCache && originKey ? lookupCache(originKey) : '') || '',
        width: imgW,
        height: imgH
      }));
    }
  }

  const parsed = parseCommentTokens(c.text, emojiMap, lookupCache);
  const hasMedia = !!(rawStickerUrl || images.length > 0);
  const finalText = parsed.text ? parsed.text : (hasMedia ? '' : '[评论内容]');
  const finalTokens = parsed.text
    ? parsed.tokens
    : (hasMedia ? Object.freeze([]) : Object.freeze([Object.freeze({ tid: 't0', type: 'text', text: '[评论内容]' })]));

  return {
    cid: String(c.cid),
    text: finalText,
    hasEmoji: parsed.hasEmoji,
    tokens: finalTokens,
    stickerUrl: rawStickerUrl,
    stickerUrls: Object.freeze(stickerUrls),
    stickerWidth: stickerWidth,
    stickerHeight: stickerHeight,
    stickerKey: stickerKey,
    stickerSrc: stickerSrc,
    stickerNeedsCache: stickerNeedsCache,
    images: Object.freeze(images),
    nick: clipText(nick, 10),
    avatar: firstUrl(u.avatar_thumb),
    secUid: String(u.sec_uid || ''),
    uid: String(u.uid || ''),
    diggCount: digg,
    diggText: formatCount(digg),
    metaText: [t, loc].filter(Boolean).join(' · '),
    replyTotal: replyTotal,
    replyBtnText: replyTotal > 0 ? '展开 ' + replyTotal + ' 条回复' : '',
    replies: [],
    repliesOpen: false,
    repliesLoading: false
  };
}

export function normalizeUser(u) {
  if (!u) return null;
  const nick = String(u.nickname || '抖音用户');
  return {
    uid: String(u.uid || ''),
    secUid: String(u.sec_uid || ''),
    nickname: nick,
    sNick: clipText(nick, 12),
    uniqueId: String(u.unique_id || u.short_id || ''),
    signature: clipText(String(u.signature || '暂无简介'), 36),
    avatar: firstUrl(u.avatar_medium) || firstUrl(u.avatar_thumb),
    followingCount: Number(u.following_count) || 0,
    followingText: formatCount(u.following_count || 0),
    followerCount: Number(u.follower_count) || 0,
    followerText: formatCount(u.follower_count || 0),
    favoritedText: formatCount(u.total_favorited || 0),
    awemeCountText: formatCount(u.aweme_count || 0),
    followed: Number(u.follow_status) > 0
  };
}

export function pickVideoGear(playUrls, preferQuality) {
  if (!Array.isArray(playUrls) || playUrls.length === 0) return null;
  const h264Pool = [];
  for (let i = 0; i < playUrls.length; i++) {
    if (playUrls[i] && !playUrls[i].isH265) h264Pool.push(playUrls[i]);
  }
  const pool = h264Pool.length > 0 ? h264Pool : playUrls;
  const want = String(preferQuality || '720p');
  const targetMin = want === '1080p' ? 1080 : want === '540p' ? 540 : 720;
  // Compare shorter side (e.g. 720x1280 has short side 720)
  let best = pool[0];
  let bestDiff = 999999;
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i];
    const shortSide = Math.min(Number(p.width) || 0, Number(p.height) || 0) || Number(p.width) || 0;
    const diff = Math.abs(shortSide - targetMin);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = p;
    }
  }
  return best;
}

export function normalizeImUser(u) {
  if (!u) return null;
  const uid = String(u.uid || u.user_id || '');
  const secUid = String(u.sec_uid || u.sec_user_id || '');
  const nickname = stripEmoji(u.nickname || '').trim();
  const remarkName = stripEmoji(u.remark_name || '').trim();
  const rawName = remarkName || nickname || (uid ? '好友 ' + uid.slice(-4) : '抖音好友');
  return {
    uid: uid,
    secUid: secUid,
    nickname: nickname || rawName,
    remarkName: remarkName,
    displayName: clipText(rawName, 12),
    avatar: firstUrl(u.avatar_thumb) || firstUrl(u.avatar_small) || firstUrl(u.avatar_medium)
  };
}

export function resolveImPeer(conv, selfUid) {
  const c = conv || {};
  const me = String(selfUid || '');
  const isGroup = Number(c.conversationType) === 2;
  const core = c.coreInfo || {};
  const groupName = stripEmoji(core.name || '').trim();
  const groupIcon = firstUrl(core.icon);
  let peerUid = '';
  let peerSecUid = '';

  const parts = Array.isArray(c.participants) ? c.participants : [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!p) continue;
    const uid = String(p.uid || '');
    const sec = String(p.secUid || '');
    if (uid && uid !== me) {
      peerUid = uid;
      peerSecUid = sec;
      break;
    }
  }
  if (!peerUid && c.conversationId) {
    const segs = String(c.conversationId).split(':');
    if (segs.length >= 4) {
      const a = segs[2];
      const b = segs[3];
      peerUid = (me && a === me) ? b : ((me && b === me) ? a : (b || a));
    }
  }
  if (!peerSecUid && c.lastMessage) {
    const lm = c.lastMessage;
    if (lm.senderUid && String(lm.senderUid) !== me && lm.senderSecUid) {
      peerSecUid = String(lm.senderSecUid);
    }
  }
  return {
    isGroup: isGroup,
    peerUid: peerUid,
    peerSecUid: peerSecUid,
    groupName: groupName,
    groupIcon: groupIcon
  };
}

function formatImSystemTips(content, peerName) {
  if (!content || typeof content !== 'object') return '';
  let tips = String(content.tips || content.hint_tips || content.hint_text || content.hello_text || '');
  if (!tips) return '';
  const tpl = Array.isArray(content.template) ? content.template : [];
  for (let i = 0; i < tpl.length; i++) {
    const t = tpl[i];
    if (!t) continue;
    const key = t.key !== undefined ? String(t.key) : String(i);
    let rep = String(t.name || '');
    if (t.extra && String(t.extra.use_peer_user_name) === '1' && peerName) {
      rep = peerName;
    }
    tips = tips.split('{' + key + '}').join(rep);
  }
  tips = tips.replace(/\{\{\d+\}\}|\{\d+\}/g, '').replace(/\s+/g, ' ').trim();
  return clipText(tips, 44);
}

function pickImVideoCover(c) {
  if (!c || typeof c !== 'object') return '';
  const candidates = [c.cover_url, c.cover_url_v2, c.aweme_info && c.aweme_info.cover_url];
  for (let i = 0; i < candidates.length; i++) {
    const u = firstUrl(candidates[i]);
    if (u && isFalconImageUrl(u)) return u;
  }
  for (let i = 0; i < candidates.length; i++) {
    const u = firstUrl(candidates[i]);
    if (u && !isUnsupportedImageUrl(u)) return u;
  }
  return '';
}

function collectImStickerUrls(c) {
  if (!c || typeof c !== 'object') return [];
  const sources = [c.static_url, c.url, c.thumb_url, c.animate_url, c.origin_url, c.image_url, c.pic_url];
  const direct = [];
  const other = [];
  const seen = {};

  function pushUrl(raw) {
    const s = String(raw || '').trim().replace(/^http:\/\//i, 'https://');
    if (!/^https:\/\//i.test(s) || seen[s]) return;
    seen[s] = true;
    if (/\.(?:jpe?g|png)(?:[?#]|$)/i.test(s)) direct.push(s);
    else other.push(s);
  }

  for (let i = 0; i < sources.length; i++) {
    const src = sources[i];
    if (!src) continue;
    if (typeof src === 'string') {
      pushUrl(src);
    } else if (Array.isArray(src.url_list)) {
      for (let j = 0; j < src.url_list.length; j++) {
        pushUrl(src.url_list[j]);
      }
    }
  }
  return direct.concat(other);
}

function makeImStickerKey(c, msg) {
  const candidates = [
    c && c.sticker_id,
    c && c.id,
    c && c.image_id,
    c && c.static_url && c.static_url.uri,
    c && c.url && c.url.uri,
    c && c.animate_url && c.animate_url.uri,
    msg && msg.serverMessageId
  ];
  let raw = '';
  for (let i = 0; i < candidates.length; i++) {
    const v = String(candidates[i] || '').trim();
    if (v && v !== '0') {
      raw = v;
      break;
    }
  }
  if (raw) {
    raw = raw.split('?')[0].split('#')[0];
    const parts = raw.split('/');
    raw = parts[parts.length - 1] || raw;
    raw = raw.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  }
  const stem = raw ? raw.slice(-36) : ('m_' + String((msg && msg.timestampMs) || 0));
  return 'imstk_' + (stem || '0');
}

function isImVideoMessage(msgType, c) {
  if (!c || typeof c !== 'object') return false;
  if (msgType === 8 || msgType === 77 || msgType === 168 || msgType === 105) return true;
  if (msgType === 110 && (c.item_id || (c.aweme_info && c.aweme_info.item_id))) return true;
  if (c.aweType === 8 || c.aweType === 800 || c.aweType === 805 || c.aweme_id || c.itemId) return true;
  return false;
}

function isImStickerMessage(msgType, c) {
  if (!c || typeof c !== 'object') return false;
  if (msgType === 5) return true;
  const awe = Number(c.aweType) || 0;
  if (awe === 5 || (awe >= 500 && awe < 600)) return true;
  return false;
}

export function formatImMessageText(content, messageType, peerName) {
  const mt = Number(messageType) || 0;
  if (!content) {
    if (mt === 1 || mt === 15) return '[系统通知]';
    if (mt === 7) return '[消息]';
    return '[空消息]';
  }
  if (typeof content === 'string') {
    const t = clipText(content, 48);
    return t || (mt === 1 ? '[系统通知]' : '[空消息]');
  }
  if (isImStickerMessage(mt, content)) {
    const dn = clipText(content.display_name || '', 12);
    return dn ? '[表情] ' + dn : '[表情包]';
  }
  if (isImVideoMessage(mt, content)) {
    const tag = (mt === 77 || Number(content.awemeType) === 68)
      ? '[图文]'
      : (mt === 105 ? '[评论]' : '[视频]');
    const title = clipText(
      content.comment || content.content_title || content.aweme_title || content.description || content.push_detail || '',
      24
    );
    if (!title) return tag;
    if (title.indexOf('[分享') === 0 || title.indexOf('[视频]') === 0 || title.indexOf('[图文]') === 0 || title.indexOf('[评论]') === 0) {
      return title;
    }
    return tag + ' ' + title;
  }
  if (mt === 17) {
    const sec = Math.max(1, Math.round((Number(content.duration) || 0) / 1000));
    const txt = clipText(content.ai_audio_text || '', 24);
    return txt ? ('[语音 ' + sec + '秒] ' + txt) : ('[语音 ' + sec + '秒]');
  }
  if (mt === 22) {
    const title = clipText(content.title || content.push_detail || '', 24);
    return title ? ('[音乐] ' + title) : '[分享音乐]';
  }
  if (mt === 1 || mt === 15) {
    return formatImSystemTips(content, peerName) || (mt === 15 ? '[打招呼]' : '[系统通知]');
  }
  if (mt === 110) {
    const desc = clipText(content.description || content.push_detail || '', 36);
    return desc || '[卡片消息]';
  }
  if (content.text) return clipText(content.text, 48);
  if (
    mt === 27 ||
    mt === 2 ||
    content.url_list ||
    content.resource_url ||
    content.origin_url ||
    content.img_url ||
    (content.image && content.image.url_list)
  ) {
    return '[图片]';
  }
  return '[非文本消息]';
}

export function normalizeImMessage(m, opts) {
  const o = opts || {};
  const msg = m || {};
  const mt = Number(msg.messageType) || 0;
  const c = msg.content;
  const selfUid = String(o.selfUid || '');
  const isMe = !!(selfUid && msg.senderUid && String(msg.senderUid) === selfUid);
  const senderLabel = isMe ? '我' : (o.senderName || (msg.senderUid ? '好友 ' + String(msg.senderUid).slice(-4) : '好友'));
  const base = {
    key: msg.serverMessageId || ('m_' + (o.index || 0) + '_' + (msg.timestampMs || 0)),
    serverMessageId: String(msg.serverMessageId || ''),
    indexInConversation: Number(msg.indexInConversation) || 0,
    indexInConversationStr: String(msg.indexInConversationStr || msg.indexInConversation || ''),
    timestampMs: Number(msg.timestampMs) || 0,
    messageType: mt,
    isMe: isMe,
    senderUid: String(msg.senderUid || ''),
    senderSecUid: String(msg.senderSecUid || ''),
    senderLabel: senderLabel,
    timeText: msg.timestampMs ? formatTimeAgo(Math.floor(Number(msg.timestampMs) / 1000)) : '',
    readReceiptText: '',
    readReceiptShowAvatar: false,
    readReceiptUnread: false
  };

  // System notices & greetings
  if (mt === 1 || mt === 15 || (mt === 110 && c && typeof c === 'object' && !c.item_id && !(c.aweme_info && c.aweme_info.item_id))) {
    const tip = formatImMessageText(c, mt, o.peerName);
    if (!c || (typeof c === 'string' && !c.trim())) {
      return null;
    }
    return Object.assign(base, {
      kind: 'system',
      bodyText: tip
    });
  }

  // Stickers / Emojis (messageType === 5)
  if (isImStickerMessage(mt, c)) {
    const stickerUrls = collectImStickerUrls(c);
    const stickerUrl = stickerUrls[0] || '';
    const stickerKey = stickerUrl ? makeImStickerKey(c, msg) : '';
    const lookupCache = typeof o.lookupCache === 'function' ? o.lookupCache : null;
    const cachedSrc = (lookupCache && stickerKey) ? lookupCache(stickerKey) : '';
    const directOk = /\.(?:jpe?g|png)(?:[?#]|$)/i.test(stickerUrl);
    const stickerSrc = cachedSrc || (directOk ? stickerUrl : '');
    const stickerNeedsCache = !!(stickerUrl && !cachedSrc && !directOk);
    const stickerName = clipText(c.display_name || '', 14);
    const nw = Number(c.width) || 100;
    const nh = Number(c.height) || 100;
    return Object.assign(base, {
      kind: 'sticker',
      stickerUrl: stickerUrl,
      stickerUrls: stickerUrls,
      stickerKey: stickerKey,
      stickerSrc: stickerSrc,
      stickerNeedsCache: stickerNeedsCache,
      stickerName: stickerName || '表情包',
      stickerCompact: Number(c.aweType) === 507 || (nw <= 120 && nh <= 120),
      bodyText: stickerName ? '[表情] ' + stickerName : '[表情包]'
    });
  }

  // Shared Videos / Photo Albums / Comments / Dynamic Video Cards
  if (isImVideoMessage(mt, c)) {
    const itemId = String(c.itemId || c.item_id || c.aweme_id || (c.aweme_info && c.aweme_info.item_id) || '');
    const isAlbum = mt === 77 || Number(c.awemeType) === 68;
    const isCommentShare = mt === 105;
    const badge = isAlbum ? '图文' : (isCommentShare ? '评论' : (c.is_story ? '日常' : '视频'));
    const rawTitle = c.content_title || c.aweme_title || c.description || c.push_detail || '';
    const authorName = clipText(c.content_name || c.comment_user_name || '', 12);
    return Object.assign(base, {
      kind: 'video',
      itemId: itemId,
      mediaBadge: badge,
      cover: pickImVideoCover(c),
      title: clipText(rawTitle || (isAlbum ? '分享图文作品' : '分享视频'), 28),
      authorName: authorName ? ('@' + authorName) : '',
      authorAvatar: firstUrl(c.content_thumb),
      commentText: isCommentShare && c.comment ? clipText(c.comment, 32) : '',
      durationText: '',
      aweme: null,
      unavailable: false,
      bodyText: formatImMessageText(c, mt, o.peerName)
    });
  }

  // Voice & Music
  if (mt === 17 || mt === 22) {
    return Object.assign(base, {
      kind: 'text',
      bodyText: formatImMessageText(c, mt, o.peerName)
    });
  }

  // Plain text (skip completely empty recalled/placeholder text frames)
  if (typeof c === 'string' && !c.trim()) {
    return null;
  }
  const bodyText = formatImMessageText(c, mt, o.peerName);
  const rawText = (c && typeof c === 'object' && typeof c.text === 'string') ? c.text : bodyText;
  const parsed = parseCommentTokens(rawText, o.emojiMap || null, o.lookupCache || null);
  return Object.assign(base, {
    kind: 'text',
    bodyText: bodyText,
    rawText: parsed.text || rawText,
    hasEmoji: parsed.hasEmoji,
    tokens: parsed.tokens
  });
}

export function parseImStreak(conv, nowSec) {
  const c = conv || {};
  const setExt = (c.settingInfo && c.settingInfo.ext) || {};
  if (String(setExt['a:consecutive_conv_switch_off'] || '') === '1') return null;
  const coreExt = (c.coreInfo && c.coreInfo.ext) || {};
  const raw = coreExt['a:consecutive_chat_data'];
  if (!raw || typeof raw !== 'string') return null;
  let parsed = null;
  try { parsed = JSON.parse(raw); } catch (e) { return null; }
  const infos = (parsed && Array.isArray(parsed.flame_infos)) ? parsed.flame_infos : [];
  if (infos.length === 0) return null;

  const now = (typeof nowSec === 'number' && isFinite(nowSec) && nowSec > 0)
    ? nowSec
    : Math.floor(Date.now() / 1000);
  let active = null;
  for (let i = 0; i < infos.length; i++) {
    const it = infos[i];
    if (!it || typeof it !== 'object') continue;
    const st = Number(it.start) || 0;
    const ed = Number(it.end) || 0;
    if (now >= st && (ed === 0 || now <= ed)) {
      active = it;
      break;
    }
  }
  if (!active) return null;

  const state = Number(active.state) || 0;
  // 4 = LIGHT_DOWN (hidden/extinguished)
  if (state === 4) return null;
  const days = Number(active.days) || 0;
  const customText = stripEmoji(active.text || active.simplify_text || '').trim();
  let label = '';
  if (customText) {
    label = clipText(customText, 6);
  } else if ((state === 1 || state === 2) && days > 0) {
    label = String(days);
  } else if (state === 3) {
    label = '重燃中';
  }
  if (!label) return null;

  const rawLevel = String(active.level || '').trim();
  let iconKey = 'normal';
  if (state === 2 || rawLevel === 'gray' || rawLevel === 'to_recover') {
    iconKey = 'gray';
  } else if (rawLevel === 'purple' || rawLevel === 'closeFriend') {
    iconKey = 'purple';
  } else if (rawLevel === 'blue') {
    iconKey = 'blue';
  } else if (rawLevel === 'green' || rawLevel === 'new_friend') {
    iconKey = 'green';
  } else if (state === 3 && (!rawLevel || rawLevel === 'noValue')) {
    iconKey = 'gray';
  } else {
    iconKey = 'normal';
  }
  return {
    days: days,
    state: state,
    level: rawLevel || iconKey,
    iconKey: iconKey,
    text: label,
    colorCls: 'dy-spark-' + iconKey
  };
}

function isReadAllowedForUser(uid, switchEntry) {
  if (!switchEntry || typeof switchEntry !== 'object') return true;
  if (Array.isArray(switchEntry.off) && switchEntry.off.length > 0) {
    for (let i = 0; i < switchEntry.off.length; i++) {
      if (String(switchEntry.off[i]) === uid) return false;
    }
  }
  if (Array.isArray(switchEntry.on) && switchEntry.on.length > 0) {
    for (let i = 0; i < switchEntry.on.length; i++) {
      if (String(switchEntry.on[i]) === uid) return true;
    }
    return false;
  }
  return true;
}

export function isConvUnread(conv, selfUid, localReadIdx) {
  if (!conv || !conv.lastMessage) return false;
  const lm = conv.lastMessage;
  const me = String(selfUid || '');
  if (me && lm.senderUid && String(lm.senderUid) === me) return false;
  const msgIdx = String(lm.indexInConversationStr || lm.indexInConversation || '');
  if (!msgIdx || msgIdx === '0') return false;
  const serverReadIdx = String((conv.settingInfo && conv.settingInfo.readIndex) || '');
  const localIdx = String(localReadIdx || '');
  let bestRead = '';
  if (serverReadIdx && serverReadIdx !== '0') bestRead = serverReadIdx;
  if (localIdx && localIdx !== '0' && (!bestRead || compareDecStr(localIdx, bestRead) > 0)) {
    bestRead = localIdx;
  }
  if (!bestRead) return false;
  return compareDecStr(msgIdx, bestRead) > 0;
}

export function isConvLastMsgRead(conv, readIndexes, selfUid) {
  if (!conv || conv.isGroup || !conv.lastMessage || !selfUid) return false;
  const lm = conv.lastMessage;
  if (String(lm.senderUid || '') !== String(selfUid)) return false;
  const msgIdx = String(lm.indexInConversationStr || lm.indexInConversation || '');
  if (!msgIdx || msgIdx === '0') return false;
  const list = Array.isArray(readIndexes) ? readIndexes : [];
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (!p || !p.userId || String(p.userId) === String(selfUid)) continue;
    if (p.index && compareDecStr(p.index, msgIdx) >= 0) return true;
  }
  return false;
}

export function applyImReadReceipts(msgItems, opts) {
  const list = Array.isArray(msgItems) ? msgItems : [];
  const o = opts || {};
  const selfUid = String(o.selfUid || '');
  const isGroup = !!o.isGroup;
  const readIndexes = Array.isArray(o.readIndexes) ? o.readIndexes : null;
  const switchData = o.switchData || null;
  const switchDisabled = !!(switchData && Number(switchData.current_user_switch) === -1);

  let targetIdx = -1;
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i];
    if (!m || !m.isMe || m.kind === 'system') continue;
    targetIdx = i;
    break;
  }

  let receiptText = '';
  let showAvatar = false;
  let isUnread = false;

  if (targetIdx >= 0 && !switchDisabled) {
    const targetMsg = list[targetIdx];
    const msgIdxStr = String(targetMsg.indexInConversationStr || '');
    if (!msgIdxStr || msgIdxStr === '0') {
      // Newly sent message still awaiting server conversation index: keep 未读 and never stamp an older message
      receiptText = '未读';
      showAvatar = false;
      isUnread = true;
    } else if (readIndexes !== null) {
      let switchEntry = null;
      if (switchData && Array.isArray(switchData.msg_ids_resp) && targetMsg.serverMessageId) {
        for (let i = 0; i < switchData.msg_ids_resp.length; i++) {
          const se = switchData.msg_ids_resp[i];
          if (se && String(se.msg_id) === String(targetMsg.serverMessageId)) {
            switchEntry = se;
            break;
          }
        }
      }

      const expected = [];
      const finished = [];
      for (let i = 0; i < readIndexes.length; i++) {
        const p = readIndexes[i];
        if (!p || !p.userId || String(p.userId) === selfUid) continue;
        if (!isReadAllowedForUser(String(p.userId), switchEntry)) continue;
        if (isGroup && p.indexMin && p.indexMin !== '0' && compareDecStr(p.indexMin, msgIdxStr) > 0) {
          continue;
        }
        expected.push(p);
        if (p.index && p.index !== '0' && compareDecStr(p.index, msgIdxStr) >= 0) {
          finished.push(p);
        }
      }

      if (finished.length > 0) {
        if (!isGroup) {
          receiptText = '已读';
          showAvatar = true;
          isUnread = false;
        } else if (expected.length > 0 && finished.length >= expected.length) {
          receiptText = '全部已读';
          showAvatar = false;
          isUnread = false;
        } else {
          receiptText = finished.length + '人已读';
          showAvatar = false;
          isUnread = false;
        }
      } else if (expected.length > 0 || !isGroup) {
        receiptText = '未读';
        showAvatar = false;
        isUnread = true;
      }
    }
  }

  let changed = false;
  const out = new Array(list.length);
  for (let idx = 0; idx < list.length; idx++) {
    const m = list[idx];
    const nextText = idx === targetIdx ? receiptText : '';
    const nextAv = idx === targetIdx ? showAvatar : false;
    const nextUn = idx === targetIdx ? isUnread : false;
    if (m.readReceiptText === nextText && m.readReceiptShowAvatar === nextAv && m.readReceiptUnread === nextUn) {
      out[idx] = m;
    } else {
      changed = true;
      out[idx] = Object.assign({}, m, {
        readReceiptText: nextText,
        readReceiptShowAvatar: nextAv,
        readReceiptUnread: nextUn
      });
    }
  }
  return changed ? out : list;
}

// Safely backfill server indexInConversationStr onto newly-sent local messages.
// Never matches an older already-claimed message (prevents false "已读" on fresh sends).
export function matchSentImMessageIndex(msgItems, rawList, selfUid) {
  const list = Array.isArray(msgItems) ? msgItems : [];
  const raws = Array.isArray(rawList) ? rawList : [];
  const me = String(selfUid || '');
  if (list.length === 0 || raws.length === 0) {
    return { items: list, matchedRaws: [], changed: false };
  }

  const byId = {};
  const claimedIds = {};
  const claimedIdxs = {};
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (!it) continue;
    if (it.indexInConversationStr && it.indexInConversationStr !== '0') {
      claimedIdxs[it.indexInConversationStr] = true;
      if (it.serverMessageId) claimedIds[it.serverMessageId] = true;
    }
  }
  for (let i = 0; i < raws.length; i++) {
    const rm = raws[i];
    if (rm && rm.serverMessageId) byId[String(rm.serverMessageId)] = rm;
  }

  let changed = false;
  const matchedRaws = [];
  const out = list.map(function (m) {
    if (!m || !m.isMe || (m.indexInConversationStr && m.indexInConversationStr !== '0')) {
      return m;
    }
    let hit = null;
    if (m.serverMessageId && byId[m.serverMessageId]) {
      const cand = byId[m.serverMessageId];
      const cIdx = String((cand && cand.indexInConversationStr) || '');
      if (cIdx && cIdx !== '0' && !claimedIdxs[cIdx]) {
        hit = cand;
      }
    } else if (!m.serverMessageId) {
      for (let i = raws.length - 1; i >= 0; i--) {
        const rm = raws[i];
        if (!rm) continue;
        if (me && String(rm.senderUid || '') !== me) continue;
        const rId = String(rm.serverMessageId || '');
        const rIdx = String(rm.indexInConversationStr || '');
        if (!rIdx || rIdx === '0') continue;
        if ((rId && claimedIds[rId]) || claimedIdxs[rIdx]) continue;
        const rmText = formatImMessageText(rm.content, rm.messageType, '');
        if (rmText !== m.bodyText) continue;
        if (Math.abs((Number(rm.timestampMs) || 0) - (Number(m.timestampMs) || 0)) >= 45000) continue;
        hit = rm;
        break;
      }
    }
    if (!hit) return m;
    const hitId = String(hit.serverMessageId || m.serverMessageId || '');
    const hitIdx = String(hit.indexInConversationStr || '');
    if (hitId) claimedIds[hitId] = true;
    if (hitIdx) claimedIdxs[hitIdx] = true;
    matchedRaws.push(hit);
    changed = true;
    return Object.assign({}, m, {
      key: hitId || m.key,
      serverMessageId: hitId,
      indexInConversation: Number(hit.indexInConversation) || m.indexInConversation || 0,
      indexInConversationStr: hitIdx
    });
  });

  return {
    items: changed ? out : list,
    matchedRaws: matchedRaws,
    changed: changed
  };
}

export function applyImAwemeDetail(msg, awemeItem) {
  if (!msg || msg.kind !== 'video') return msg;
  if (!awemeItem) return msg;
  const nextCover = (awemeItem.cover && isFalconImageUrl(awemeItem.cover))
    ? awemeItem.cover
    : (msg.cover || awemeItem.cover || '');
  const durMs = Number(awemeItem.durationMs) || 0;
  const nextDur = durMs > 0 ? (awemeItem.durationText || formatDuration(durMs)) : '';
  return Object.assign({}, msg, {
    cover: nextCover,
    title: msg.title && msg.title !== '分享视频' && msg.title !== '分享图文作品' ? msg.title : (awemeItem.sTitle || msg.title),
    authorName: msg.authorName || awemeItem.sAuthor || '',
    authorAvatar: msg.authorAvatar || awemeItem.authorAvatar || '',
    durationText: nextDur,
    aweme: awemeItem,
    unavailable: false
  });
}

/* ---------------- Search Normalizers ---------------- */
export function normalizeHotWords(res) {
  const data = (res && res.data) || {};
  const raw = Array.isArray(data.word_list) && data.word_list.length > 0
    ? data.word_list
    : (Array.isArray(data.trending_list) ? data.trending_list : []);
  const out = [];
  const seen = {};
  for (let i = 0; i < raw.length && out.length < 20; i++) {
    const it = raw[i];
    if (!it) continue;
    const word = stripEmoji(it.word || '').trim();
    if (!word || seen[word]) continue;
    seen[word] = true;
    const rank = out.length + 1;
    const lbl = Number(it.label) || 0;
    const badge = lbl === 4 ? '爆' : (lbl === 3 ? '热' : (lbl === 1 ? '新' : ''));
    const badgeCls = lbl === 4
      ? 'dy-hot-tag dy-hot-tag-boom'
      : (lbl === 3 ? 'dy-hot-tag dy-hot-tag-hot' : (lbl === 1 ? 'dy-hot-tag dy-hot-tag-new' : ''));
    const rankCls = rank === 1
      ? 'dy-hot-rank dy-hot-rank-1'
      : (rank === 2 ? 'dy-hot-rank dy-hot-rank-2' : (rank === 3 ? 'dy-hot-rank dy-hot-rank-3' : 'dy-hot-rank'));
    const ptRankCls = rank === 1
      ? 'dy-pt-hot-rank dy-pt-hot-r1'
      : (rank === 2 ? 'dy-pt-hot-rank dy-pt-hot-r2' : (rank === 3 ? 'dy-pt-hot-rank dy-pt-hot-r3' : 'dy-pt-hot-rank'));
    const ptBadgeCls = lbl === 4
      ? 'dy-pt-hot-badge dy-pt-hot-badge-boom'
      : (lbl === 3 ? 'dy-pt-hot-badge dy-pt-hot-badge-hot' : (lbl === 1 ? 'dy-pt-hot-badge dy-pt-hot-badge-new' : ''));
    const hv = Number(it.hot_value) || 0;
    out.push({
      rank: rank,
      rankText: String(rank),
      rankCls: rankCls,
      ptRankCls: ptRankCls,
      ptBadgeCls: ptBadgeCls,
      word: word,
      sWord: clipText(word, 17),
      ptWord: clipText(word, 14),
      hotText: hv > 0 ? formatCount(hv) : '',
      badge: badge,
      badgeCls: badgeCls
    });
  }
  return out;
}

export function normalizeSuggestWords(res) {
  const groups = (res && Array.isArray(res.data)) ? res.data : [];
  const out = [];
  const seen = {};
  for (let g = 0; g < groups.length; g++) {
    const words = (groups[g] && Array.isArray(groups[g].words)) ? groups[g].words : [];
    for (let i = 0; i < words.length && out.length < 10; i++) {
      const w = words[i];
      const text = stripEmoji((w && w.word) || '').trim();
      if (!text || seen[text]) continue;
      seen[text] = true;
      out.push({
        id: String((w && w.id) || ('sw_' + out.length)),
        word: text,
        sWord: clipText(text, 12)
      });
    }
  }
  return out;
}

function extractSearchMeta(res) {
  const r = res || {};
  const sc = Number(r.status_code);
  const nilType = (r.search_nil_info && r.search_nil_info.search_nil_type) || '';
  const searchId = (r.log_pb && r.log_pb.impr_id)
    || (r.extra && (r.extra.search_request_id || r.extra.logid))
    || '';
  return {
    statusCode: isNaN(sc) ? 0 : sc,
    statusMsg: String(r.status_msg || ''),
    needLogin: sc === 2483,
    needVerify: nilType === 'verify_check',
    searchId: String(searchId || ''),
    cursor: Number(r.cursor) || 0,
    hasMore: r.has_more === 1 || r.has_more === true
  };
}

export function normalizeSearchVideos(res) {
  const meta = extractSearchMeta(res);
  const r = res || {};
  const raw = Array.isArray(r.data)
    ? r.data
    : (Array.isArray(r.aweme_list) ? r.aweme_list : []);
  const items = [];
  const seen = {};
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!entry) continue;
    const candidates = [];
    if (entry.aweme_info) candidates.push(entry.aweme_info);
    else if (entry.aweme) candidates.push(entry.aweme);
    else if (entry.aweme_id && entry.video) candidates.push(entry);
    if (entry.aweme_mix_info && Array.isArray(entry.aweme_mix_info.mix_items)) {
      for (let j = 0; j < entry.aweme_mix_info.mix_items.length; j++) {
        candidates.push(entry.aweme_mix_info.mix_items[j]);
      }
    }
    for (let k = 0; k < candidates.length; k++) {
      const norm = normalizeAweme(candidates[k]);
      if (norm && !seen[norm.id]) {
        seen[norm.id] = true;
        items.push(norm);
      }
    }
  }
  return Object.assign(meta, { items: items });
}

export function normalizeShareFriends(opts) {
  const o = opts || {};
  const selfUid = String(o.selfUid || '');
  const convViews = Array.isArray(o.convViews) ? o.convViews : [];
  const relationRes = o.relationRes || {};
  const userMap = o.userMap || {};

  // Build exclusion set from remove_share_panel_info if present
  const removed = {};
  const remList = Array.isArray(relationRes.remove_share_panel_info) ? relationRes.remove_share_panel_info : [];
  for (let i = 0; i < remList.length; i++) {
    const r = remList[i];
    if (!r) continue;
    const rid = String(r.uid || r.user_id || r.sec_uid || r.conversation_id || '');
    if (rid) removed[rid] = true;
  }

  // Index existing conversations by peerUid and conversationId
  const convByUid = {};
  const convById = {};
  for (let i = 0; i < convViews.length; i++) {
    const cv = convViews[i];
    if (!cv || !cv.conversationId) continue;
    convById[cv.conversationId] = cv;
    if (!cv.isGroup && cv.peerUid) {
      convByUid[String(cv.peerUid)] = cv;
    }
  }

  const out = [];
  const seenUid = {};
  const seenConv = {};

  function pushFriend(entry) {
    if (!entry) return;
    if (!entry.isGroup) {
      if (!entry.uid || entry.uid === selfUid) return;
      if (removed[entry.uid] || (entry.secUid && removed[entry.secUid])) return;
      if (seenUid[entry.uid]) return;
      seenUid[entry.uid] = true;
    } else {
      if (!entry.conversationId || removed[entry.conversationId]) return;
      if (seenConv[entry.conversationId]) return;
      seenConv[entry.conversationId] = true;
    }
    if (entry.conversationId) seenConv[entry.conversationId] = true;
    out.push(entry);
  }

  // 1. Recent active IM conversations first (already sorted by recency from imGetInit)
  for (let i = 0; i < convViews.length; i++) {
    const cv = convViews[i];
    if (!cv || !cv.conversationId) continue;
    if (cv.isGroup) {
      pushFriend({
        key: 'g_' + cv.conversationId,
        isGroup: true,
        uid: '',
        secUid: '',
        displayName: clipText(cv.titleText || '群聊', 11),
        searchText: String(cv.titleText || '群聊').toLowerCase(),
        subText: '群聊',
        avatar: cv.avatar || '',
        conversationId: cv.conversationId,
        conversationShortId: String(cv.conversationShortId || '0'),
        conversationType: Number(cv.conversationType) || 2,
        ticket: cv.ticket || ''
      });
    } else if (cv.peerUid && cv.peerUid !== selfUid) {
      const u = userMap[cv.peerUid] || (cv.peerSecUid ? userMap[cv.peerSecUid] : null);
      const disp = (u && u.displayName) || cv.titleText || ('好友 ' + cv.peerUid.slice(-4));
      const searchStr = [disp, u && u.nickname, u && u.remarkName].filter(Boolean).join(' ').toLowerCase();
      pushFriend({
        key: 'u_' + cv.peerUid,
        isGroup: false,
        uid: cv.peerUid,
        secUid: (u && u.secUid) || cv.peerSecUid || '',
        displayName: clipText(disp, 11),
        searchText: searchStr,
        subText: '最近联系',
        avatar: (u && u.avatar) || cv.avatar || '',
        conversationId: cv.conversationId,
        conversationShortId: String(cv.conversationShortId || '0'),
        conversationType: Number(cv.conversationType) || 1,
        ticket: cv.ticket || ''
      });
    }
  }

  // 2. Recent share targets & mutual friends from spotlight/relation
  const recentRaw = Array.isArray(relationRes.mix_recent_share_users) ? relationRes.mix_recent_share_users : [];
  const followRaw = Array.isArray(relationRes.followings) ? relationRes.followings : [];
  const mergedRaw = recentRaw.concat(followRaw);
  for (let i = 0; i < mergedRaw.length; i++) {
    const raw = mergedRaw[i];
    if (!raw) continue;
    const uObj = raw.user_info || raw;
    const nu = normalizeImUser(uObj);
    if (!nu || !nu.uid || nu.uid === selfUid) continue;
    const cv = convByUid[nu.uid] || (raw.conversation_id ? convById[String(raw.conversation_id)] : null);
    const isMutual = Number(uObj.follow_status) === 2;
    const sub = cv ? '最近联系' : (i < recentRaw.length ? '最近分享' : (isMutual ? '互相关注' : '好友'));
    const searchStr = [nu.displayName, nu.nickname, nu.remarkName].filter(Boolean).join(' ').toLowerCase();
    pushFriend({
      key: 'u_' + nu.uid,
      isGroup: false,
      uid: nu.uid,
      secUid: nu.secUid || '',
      displayName: clipText(nu.displayName, 11),
      searchText: searchStr,
      subText: sub,
      avatar: nu.avatar || (cv && cv.avatar) || '',
      conversationId: (cv && cv.conversationId) || '',
      conversationShortId: (cv && String(cv.conversationShortId || '0')) || '0',
      conversationType: (cv && Number(cv.conversationType)) || 1,
      ticket: (cv && cv.ticket) || ''
    });
  }

  return out;
}

export function normalizeSearchUsers(res) {
  const meta = extractSearchMeta(res);
  const r = res || {};
  const raw = Array.isArray(r.user_list)
    ? r.user_list
    : (Array.isArray(r.data) ? r.data : []);
  const users = [];
  const seen = {};
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!entry) continue;
    const u = entry.user_info || entry;
    if (!u || (!u.uid && !u.sec_uid)) continue;
    const norm = normalizeUser(u);
    if (!norm) continue;
    const key = norm.secUid || norm.uid;
    if (seen[key]) continue;
    seen[key] = true;
    const verify = stripEmoji(u.custom_verify || u.enterprise_verify_reason || '').trim();
    const parts = [];
    if (norm.uniqueId) parts.push('抖音号 ' + norm.uniqueId);
    parts.push('粉丝 ' + norm.followerText);
    parts.push('获赞 ' + norm.favoritedText);
    users.push(Object.assign(norm, {
      verifyText: clipText(verify, 18),
      statsText: parts.join(' · '),
      ptNick: clipText(norm.nickname, 9),
      ptStatsText: clipText('粉丝 ' + norm.followerText + ' · 获赞 ' + norm.favoritedText, 13)
    }));
  }
  return Object.assign(meta, { users: users });
}

export function normalizeFavoriteStickers(res, lookupCacheFn) {
  const page = (res && res.custom_sticker_page_list) || {};
  const resources = Array.isArray(page.resources) ? page.resources : [];
  const stickers = [];
  const seenIds = {};

  for (let r = 0; r < resources.length; r++) {
    const resObj = resources[r];
    const list = (resObj && Array.isArray(resObj.stickers)) ? resObj.stickers : [];
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (!s || typeof s !== 'object') continue;
      const id = String(s.id_str || s.id || '').trim();
      if (!/^\d+$/.test(id) || seenIds[id]) continue;
      seenIds[id] = true;

      const urls = [];
      const seenUrls = {};
      collectUniqueHttpsUrls(s.animate_url, seenUrls, urls, 6);
      collectUniqueHttpsUrls(s.static_url, seenUrls, urls, 6);

      const uri = String(
        (s.animate_url && s.animate_url.uri) ||
        (s.static_url && s.static_url.uri) ||
        ''
      );
      const sendSource = (s.animate_url && Array.isArray(s.animate_url.url_list) && s.animate_url.url_list.length > 0)
        ? s.animate_url.url_list
        : ((s.static_url && Array.isArray(s.static_url.url_list)) ? s.static_url.url_list : []);
      const urlList = [];
      const seenSend = {};
      for (let j = 0; j < sendSource.length; j++) {
        const u = String(sendSource[j] || '').trim().replace(/^http:\/\//i, 'https://');
        if (/^https:\/\//i.test(u) && !seenSend[u]) {
          seenSend[u] = true;
          urlList.push(u);
        }
      }

      const key = 'imstk_' + id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 36);
      const cached = typeof lookupCacheFn === 'function' ? String(lookupCacheFn(key) || '') : '';
      const firstDirect = (urls.length > 0 && /\.(?:jpe?g|png)(?:[?#]|$)/i.test(urls[0])) ? urls[0] : '';
      const src = cached || firstDirect;

      stickers.push({
        id: id,
        key: key,
        urls: urls,
        urlList: urlList,
        uri: uri,
        src: src,
        needsCache: !!(urls.length > 0 && !src),
        displayName: clipText(s.display_name || '', 12),
        width: Number(s.width) || Number(s.animate_url && s.animate_url.width) || 160,
        height: Number(s.height) || Number(s.animate_url && s.animate_url.height) || 160,
        packageId: Number(s.origin_package_id) || 0,
        stickerType: Number(s.sticker_type) || 2
      });
    }
  }

  // Douyin aggregation API returns favorite stickers oldest-first; reverse so newest favorites appear first
  stickers.reverse();

  return {
    stickers: stickers,
    nextCursor: Number(page.next_cursor) || 0,
    isCompleted: !!page.is_completed,
    totalCount: Number(page.total_counts) || stickers.length
  };
}
