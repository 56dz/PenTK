// Live Douyin API smoke test running our exact QuickJS-compatible DouyinClient via Node fetch.
import { DouyinClient } from '../src/services/douyin/client.js';
import { setHttpTransport, parseRawHeaders } from '../src/services/douyin/http.js';
import { normalizeAweme, normalizeLiveRoom, normalizeComment, pickVideoGear, pickLiveFlvUrl } from '../src/services/douyin/normalize.js';

setHttpTransport(async ({ method, url, headers, body, timeoutMs, binaryResp }) => {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs || 20000);
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: ['GET', 'HEAD'].includes(method.toUpperCase()) ? undefined : body,
      signal: ctrl.signal
    });
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    const lines = [];
    res.headers.forEach((v, k) => {
      if (k.toLowerCase() !== 'set-cookie') lines.push(`${k}: ${v}`);
    });
    for (const sc of setCookies) lines.push(`set-cookie: ${sc}`);
    const parsed = parseRawHeaders(lines);
    if (binaryResp) {
      const buf = new Uint8Array(await res.arrayBuffer());
      return { status: res.status, headersMap: parsed.headersMap, setCookies: parsed.setCookies, body: '', buf, error: null };
    }
    const text = await res.text();
    return { status: res.status, headersMap: parsed.headersMap, setCookies: parsed.setCookies, body: text, buf: null, error: null };
  } finally {
    clearTimeout(t);
  }
});

async function main() {
  const client = new DouyinClient();
  console.log('1) bootstrap...');
  await client.bootstrap();
  console.log('   ttwid?', !!client.jar.get('ttwid'), 'webid:', client.webid || '(none)', 'msToken len:', (client.jar.get('msToken') || '').length);

  console.log('2) getModuleFeed...');
  const feed = await client.getModuleFeed({ count: 6 });
  console.log('   status_code:', feed.status_code, 'raw count:', (feed.aweme_list || []).length);
  const first = (feed.aweme_list || []).map(normalizeAweme).find(Boolean);
  if (!first) throw new Error('No normalized video in feed');
  const gear = pickVideoGear(first.playUrls, '720p');
  console.log('   sample video:', first.id, first.sTitle, `(${first.width}x${first.height})`, 'url len:', gear.cdnUrl.length);

  // Verify HTTP Range 206 on MP4 CDN URL
  const rangeRes = await fetch(gear.cdnUrl, {
    headers: { 'User-Agent': client.ua, 'Referer': 'https://www.douyin.com/', 'Range': 'bytes=0-1023' }
  });
  console.log('   MP4 Range check HTTP:', rangeRes.status, 'content-type:', rangeRes.headers.get('content-type'));

  console.log('3) getComments...');
  const cmt = await client.getComments(first.id, { cursor: 0, count: 10 });
  const cNorm = (cmt.comments || []).map(normalizeComment).filter(Boolean);
  console.log('   status_code:', cmt.status_code, 'comments:', cNorm.length, 'total:', cmt.total);

  console.log('4) getLiveFeed...');
  const live = await client.getLiveFeed({ count: 10 });
  const rooms = (live.data || []).filter((x) => x && x.type === 1 && x.data).map(normalizeLiveRoom).filter(Boolean);
  console.log('   status_code:', live.status_code, 'rooms:', rooms.length);
  if (rooms.length > 0) {
    const enter = await client.getLiveRoomEnter(rooms[0].webRid, { supportH265: '0' });
    const roomObj = enter && enter.data && enter.data.data && enter.data.data[0];
    const flvUrl = roomObj && roomObj.stream_url ? pickLiveFlvUrl(roomObj.stream_url.flv_pull_url, '720p') : '';
    console.log('   live enter flv len:', flvUrl.length, 'contains h265:', /h265/i.test(flvUrl));
  }

  console.log('5) getQrCode...');
  const qr = await client.getQrCode();
  console.log('   qr token len:', qr.token.length, 'png b64 len:', qr.qrcodeBase64.length);

  console.log('\nLIVE SMOKE OK');
}

main().catch((e) => {
  console.error('LIVE SMOKE FAILED:', e);
  process.exit(1);
});
