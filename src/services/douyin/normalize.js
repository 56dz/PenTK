// Pre-computed UI normalizers for Douyin API payloads (avoids per-frame template expressions on 4xA35).
import { extractVideoPlayUrls } from './client.js';

export function stripEmoji(text) {
  return String(text == null ? '' : text)
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')
    .replace(/[\u2600-\u27BF\uFE0F\u200D]/g, '');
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
  const v = a.video || {};
  const author = a.author || {};
  const stats = a.statistics || {};
  const playUrls = extractVideoPlayUrls(a);
  if (playUrls.length === 0) return null;
  const w = Number(v.width) || (playUrls[0] && playUrls[0].width) || 720;
  const h = Number(v.height) || (playUrls[0] && playUrls[0].height) || 1280;
  const durMs = Number(v.duration) || 0;
  const desc = String(a.desc || '').replace(/\s+/g, ' ').trim();
  const digg = Number(stats.digg_count) || 0;
  const cmt = Number(stats.comment_count) || 0;
  const col = Number(stats.collect_count) || 0;
  const nick = String(author.nickname || '抖音用户');
  return {
    kind: 'video',
    id: String(a.aweme_id),
    desc: desc || '无标题视频',
    sTitle: clipText(desc || '无标题视频', 22),
    lTitle: clipText(desc || '无标题视频', 48),
    authorName: nick,
    sAuthor: clipText('@' + nick, 11),
    authorUid: String(author.uid || ''),
    authorSecUid: String(author.sec_uid || ''),
    authorAvatar: firstUrl(author.avatar_thumb) || firstUrl(author.avatar_medium),
    cover: pickCoverUrl(v),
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

export function normalizeComment(c) {
  if (!c || !c.cid) return null;
  const u = c.user || {};
  const nick = String(u.nickname || '用户');
  const replyTotal = Number(c.reply_comment_total) || 0;
  const digg = Number(c.digg_count) || 0;
  const loc = String(c.ip_label || '');
  const t = formatTimeAgo(c.create_time);
  return {
    cid: String(c.cid),
    text: stripEmoji(c.text).replace(/\s+/g, ' ').trim() || '[评论内容]',
    nick: clipText(nick, 10),
    avatar: firstUrl(u.avatar_thumb),
    secUid: String(u.sec_uid || ''),
    uid: String(u.uid || ''),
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
  const want = String(preferQuality || '720p');
  const targetMin = want === '1080p' ? 1080 : want === '540p' ? 540 : 720;
  // Compare shorter side (e.g. 720x1280 has short side 720)
  let best = playUrls[0];
  let bestDiff = 999999;
  for (let i = 0; i < playUrls.length; i++) {
    const p = playUrls[i];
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

function pickImStickerUrl(c) {
  if (!c || typeof c !== 'object') return '';
  const candidates = [c.url, c.static_url, c.animate_url];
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
    return title ? (tag + ' ' + title) : tag;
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
    messageType: mt,
    isMe: isMe,
    senderUid: String(msg.senderUid || ''),
    senderSecUid: String(msg.senderSecUid || ''),
    senderLabel: senderLabel,
    timeText: msg.timestampMs ? formatTimeAgo(Math.floor(Number(msg.timestampMs) / 1000)) : ''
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
    const stickerUrl = pickImStickerUrl(c);
    const stickerName = clipText(c.display_name || '', 14);
    const nw = Number(c.width) || 100;
    const nh = Number(c.height) || 100;
    return Object.assign(base, {
      kind: 'sticker',
      stickerUrl: stickerUrl,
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
  return Object.assign(base, {
    kind: 'text',
    bodyText: formatImMessageText(c, mt, o.peerName)
  });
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
