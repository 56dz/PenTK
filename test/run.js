// Comprehensive unit tests + Falcon/Weex/PStore compliance static checks for PenDouyin.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
  } catch (e) {
    failed++;
    console.error('FAIL:', name, '\n ', e && e.message ? e.message : e);
  }
}

async function main() {
  const { sm3Hex } = await import('../src/services/douyin/sm3.js');
  const { sha256Hex, hmacSha256Hex } = await import('../src/services/douyin/sha256.js');
  const { md5Hex } = await import('../src/services/douyin/md5.js');
  const {
    generateABogus,
    webSignQuery,
    passportEncrypt,
    passportAidSign,
    passportSign,
    UA_DEFAULT
  } = await import('../src/services/douyin/sign.js');
  const {
    varintEncodeStr,
    readVarintPair,
    buildImEnvelope,
    parseProto,
    pbInt,
    pbStr,
    idField
  } = await import('../src/services/douyin/protobuf.js');
  const { buildProfile, playVideoRectsFor } = await import('../src/services/device_profile.js');
  const { buildLayout } = await import('../src/services/layout.js');
  const { isStreamEnded, normalizeState } = await import('../src/services/play_session.js');

  const vectors = ['', 'abc', 'hello world', '抖音网页版 X6 Pro 词典笔测试', 'a'.repeat(130)];

  for (const v of vectors) {
    await test('sm3 matches node:crypto for ' + JSON.stringify(v.slice(0, 12)), () => {
      const expect = crypto.createHash('sm3').update(v, 'utf8').digest('hex');
      assert.equal(sm3Hex(v), expect);
    });
    await test('sha256 matches node:crypto for ' + JSON.stringify(v.slice(0, 12)), () => {
      const expect = crypto.createHash('sha256').update(v, 'utf8').digest('hex');
      assert.equal(sha256Hex(v), expect);
    });
    await test('md5 matches node:crypto for ' + JSON.stringify(v.slice(0, 12)), () => {
      const expect = crypto.createHash('md5').update(v, 'utf8').digest('hex');
      assert.equal(md5Hex(v), expect);
    });
  }

  await test('hmacSha256 matches node:crypto', () => {
    const key = '1798113600';
    const msg = '163e7ce78d58971a41f5b969996d85c2';
    const expect = crypto.createHmac('sha256', key).update(msg).digest('hex');
    assert.equal(hmacSha256Hex(key, msg), expect);
  });

  await test('passportEncrypt("39") === "363c"', () => {
    assert.equal(passportEncrypt('39'), '363c');
    assert.equal(passportEncrypt('123456'), '343736313033');
  });

  await test('passportAidSign returns 64-char hex matching node:crypto', () => {
    const ts = 1798113600;
    const p = '/passport/web/get_qrcode/';
    const got = passportAidSign(p, ts, '6383');
    const prk = crypto.createHmac('sha256', String(ts)).update('163e7ce78d58971a41f5b969996d85c2').digest();
    const okm = crypto.createHmac('sha256', prk).update(Buffer.from([1])).digest();
    const exp = crypto.createHmac('sha256', okm).update(`aid=6383&path=${p}&ts=${ts}`).digest('hex');
    assert.equal(got, exp);
  });

  await test('passportSign computes deterministic sign and qs', () => {
    const r = passportSign({ aid: '6383', language: 'zh', msToken: 'ignored' }, { token: 'abc' });
    assert.equal(r.sign.length, 64);
    assert.ok(r.qs.length > 0);
    assert.ok(!r.qs.includes('msToken'));
  });

  await test('generateABogus deterministic with fixed rand/now/counter', () => {
    const a1 = generateABogus('aid=6383&count=10', '', UA_DEFAULT, 'www.douyin.com', {
      rand: () => 0.42, now: 1798113600123, counter: 5
    });
    const a2 = generateABogus('aid=6383&count=10', '', UA_DEFAULT, 'www.douyin.com', {
      rand: () => 0.42, now: 1798113600123, counter: 5
    });
    assert.equal(a1, a2);
    assert.ok(a1.length > 80 && a1.length < 300, 'unexpected a_bogus len ' + a1.length);
  });

  await test('webSignQuery matches exact MD5 formula', () => {
    const q = 'aid=6383&aweme_id=7518425';
    const ts = 1798113600;
    const uifid = 'uif_test';
    const res = webSignQuery(q, uifid, ts);
    const canon = 'aid=6383&aweme_id=7518425&uifid=uif_test&timestamp=1798113600';
    const exp = crypto.createHash('md5').update(`${uifid}_${ts}_A96D855A08C0A9707F8BEF0D9A527E4E_${canon}`).digest('hex');
    assert.equal(res, `${canon}&x-secsdk-web-signature=${exp}`);
  });

  await test('protobuf 64-bit varint roundtrip > 2^53', () => {
    const big = '7518425123456789012';
    const enc = varintEncodeStr(big);
    const dec = readVarintPair(enc, 0);
    assert.equal(dec.str, big);
    assert.equal(dec.next, enc.length);
  });

  await test('protobuf buildImEnvelope and parseProto roundtrip', () => {
    const body = new Uint8Array([
      ...pbStr(1, '0:1:123:456'),
      ...pbInt(3, '7518425123456789012', true)
    ]);
    const env = buildImEnvelope(301, 1, body, UA_DEFAULT);
    const parsed = parseProto(env);
    assert.equal(parsed[1].num, 301);
    assert.equal(parsed[6].num, 1);
    const reqBody = parseProto(parsed[8]);
    const inner = parseProto(reqBody[301]);
    assert.equal(idField(inner[3]), '7518425123456789012');
  });

  await test('device_profile X6 Pro 960x266 & Douyin Web layout math', () => {
    const p = buildProfile({ env: { width: 480, height: 960, model: 'YDPX6 Pro' } });
    assert.equal(p.cfg.width, 960);
    assert.equal(p.cfg.height, 266);
    assert.equal(p.planeId, 76);
    assert.equal(p.panelXOffset, 107);
    const L = buildLayout(960, 266);
    assert.equal(L.play.left + L.play.mid + L.play.right, 960);
    assert.equal(L.nav + L.search.leftW + L.search.rightW, 960);
    assert.equal(L.nav + L.douyin.wideLeftW + L.douyin.wideVideoW + L.douyin.wideRightW, 960);
    assert.equal(L.douyin.drawerLeftW, 0);
    assert.equal(L.douyin.drawerVideoW, L.douyin.wideVideoW);
    assert.equal(L.nav + L.douyin.drawerLeftW + L.douyin.drawerVideoW + L.douyin.drawerRightW + L.douyin.drawerW, 960);
    assert.equal(L.douyin.stageH, 266);
    assert.equal(L.douyin.stageHBar + L.douyin.barH, 266);
    assert.equal(L.douyin.videoBoxWide.height, 266);
    assert.equal(L.douyin.videoBoxDrawer.height, 266);
    assert.equal(L.douyin.videoBoxDrawer.width, L.douyin.videoBoxWide.width);
    assert.equal(L.douyin.videoBoxDrawer.x, L.nav);
    assert.equal(L.douyin.videoBoxWide.x - L.douyin.videoBoxDrawer.x, L.douyin.wideLeftW);

    // Zero shrink on both 16:9 and 9:16 videos when opening comment drawer (X6 Pro & X7 Pro)
    const pX7 = buildProfile({ env: { width: 480, height: 960, model: 'YDPX7 Pro' } });
    const LX7 = buildLayout(936, 280);
    assert.equal(LX7.douyin.drawerLeftW, 0);
    assert.equal(LX7.douyin.drawerVideoW, LX7.douyin.wideVideoW);
    assert.equal(LX7.nav + LX7.douyin.drawerVideoW + LX7.douyin.drawerRightW + LX7.douyin.drawerW, 936);
    for (const [prof, lay] of [[p, L], [pX7, LX7]]) {
      for (const [vw, vh] of [[1280, 720], [720, 1280]]) {
        const rWide = playVideoRectsFor(vw, vh, prof, false, lay.douyin.videoBoxWide, false);
        const rDrw = playVideoRectsFor(vw, vh, prof, false, lay.douyin.videoBoxDrawer, false);
        assert.ok(rWide.physical.width > 0 && rWide.physical.height > 0);
        assert.equal(rDrw.physical.width, rWide.physical.width);
        assert.equal(rDrw.physical.height, rWide.physical.height);
        assert.ok(rDrw.physical.y > rWide.physical.y, 'shifting logical x left moves physical y up (270deg)');
      }
    }
  });

  await test('play_session state, end detectors, and drawer rect lerp', async () => {
    const { easeOutDrawer, lerpRectBox } = await import('../src/services/play_session.js');
    assert.equal(normalizeState('playing'), 'playing');
    assert.equal(normalizeState('stopped'), 'idle');
    assert.equal(normalizeState('mystery'), 'error');
    assert.equal(isStreamEnded({ positionMs: 14500 }, 15000), true);
    assert.equal(isStreamEnded({ positionMs: 5000 }, 15000), false);
    assert.equal(easeOutDrawer(0), 0);
    assert.equal(easeOutDrawer(1), 1);
    assert.ok(easeOutDrawer(0.5) > 0.5 && easeOutDrawer(0.5) < 0.8);
    const L = buildLayout(960, 266);
    const b0 = lerpRectBox(L.douyin.videoBoxWide, L.douyin.videoBoxDrawer, 0);
    const bMid = lerpRectBox(L.douyin.videoBoxWide, L.douyin.videoBoxDrawer, 0.5);
    const b1 = lerpRectBox(L.douyin.videoBoxWide, L.douyin.videoBoxDrawer, 1);
    assert.deepEqual(b0, L.douyin.videoBoxWide);
    assert.deepEqual(b1, L.douyin.videoBoxDrawer);
    assert.equal(bMid.width, L.douyin.videoBoxWide.width);
    assert.equal(bMid.height, L.douyin.videoBoxWide.height);
    assert.ok(bMid.x < L.douyin.videoBoxWide.x && bMid.x > L.douyin.videoBoxDrawer.x);
  });

  await test('DouyinClient follow/feed signing, pagination, and aweme normalization', async () => {
    const { DouyinClient } = await import('../src/services/douyin/client.js');
    const { setHttpTransport } = await import('../src/services/douyin/http.js');
    const { normalizeFollowFeedItems } = await import('../src/services/douyin/normalize.js');
    const calls = [];
    setHttpTransport(async (req) => {
      calls.push(req);
      if (req.url.startsWith('https://live.douyin.com/')) {
        return { status: 404, headersMap: {}, setCookies: ['UIFID_TEMP=uif_follow_1; Path=/'], body: 'not found', buf: null };
      }
      if (req.url.includes('/aweme/v1/web/follow/feed/')) {
        return {
          status: 200,
          headersMap: {},
          setCookies: [],
          body: JSON.stringify({
            status_code: 0,
            has_more: 1,
            cursor: 1798176100615,
            level: 1,
            data: [
              {
                feed_type: 1,
                aweme: {
                  aweme_id: '7710001',
                  desc: 'Followed creator video',
                  author: { nickname: 'CreatorA', uid: '10', sec_uid: 'sec10', follow_status: 1 },
                  statistics: { digg_count: 55, comment_count: 3, collect_count: 2 },
                  video: {
                    width: 1280,
                    height: 720,
                    duration: 20000,
                    cover: { url_list: ['https://p3.douyinpic.com/c.jpeg'] },
                    play_addr: { url_list: ['https://v11-weba.douyinvod.com/v1.mp4'] }
                  }
                }
              },
              { feed_type: 2, web_live: { room_id: 'live1' } }
            ]
          }),
          buf: null
        };
      }
      return { status: 200, headersMap: {}, setCookies: [], body: '{}', buf: null };
    });
    try {
      const c = new DouyinClient({ cookies: { sessionid: 'sid_test', ttwid: 'tt_test' } });
      const res1 = await c.getFollowFeed({ cursor: 0, level: 1, count: 20, pullType: 0 });
      const c1 = calls.find((x) => x.url.includes('/aweme/v1/web/follow/feed/'));
      assert.ok(c1, 'follow/feed called');
      assert.equal(c1.method, 'GET');
      assert.ok(c1.url.includes('cursor=0'), 'page 1 cursor=0');
      assert.ok(c1.url.includes('pull_type=0'), 'page 1 pull_type=0');
      assert.ok(c1.url.includes('x-secsdk-web-signature='), 'follow/feed websigned');
      const items = normalizeFollowFeedItems(res1);
      assert.equal(items.length, 1, 'live card skipped, video normalized');
      assert.equal(items[0].id, '7710001');
      assert.equal(items[0].followed, true);

      await c.getFollowFeed({ cursor: res1.cursor, level: res1.level, count: 20, pullType: 2 });
      const c2 = calls.filter((x) => x.url.includes('/aweme/v1/web/follow/feed/'))[1];
      assert.ok(c2.url.includes('cursor=1798176100615'), 'page 2 cursor passed');
      assert.ok(c2.url.includes('pull_type=2'), 'page 2 pull_type=2');
    } finally {
      setHttpTransport(null);
    }
  });

  await test('DouyinClient tab/feed, module/feed, ensureUifid, and write-op signing', async () => {
    const { DouyinClient } = await import('../src/services/douyin/client.js');
    const { setHttpTransport } = await import('../src/services/douyin/http.js');
    const calls = [];
    setHttpTransport(async (req) => {
      calls.push(req);
      if (req.url.startsWith('https://live.douyin.com/')) {
        return { status: 404, headersMap: {}, setCookies: ['UIFID_TEMP=uif_mock_123; Path=/'], body: 'not found', buf: null };
      }
      if (req.url.includes('/aweme/v1/web/tab/feed/')) {
        return { status: 200, headersMap: {}, setCookies: [], body: JSON.stringify({ status_code: 0, aweme_list: [] }), buf: null };
      }
      if (req.url.includes('/aweme/v2/web/module/feed/')) {
        return { status: 200, headersMap: {}, setCookies: [], body: JSON.stringify({ status_code: 0, aweme_list: [] }), buf: null };
      }
      if (req.url.includes('/aweme/v1/web/commit/item/digg/')) {
        return { status: 200, headersMap: {}, setCookies: [], body: JSON.stringify({ status_code: 0, is_digg: 0 }), buf: null };
      }
      if (req.url.includes('/aweme/v1/web/aweme/collect/')) {
        return { status: 200, headersMap: {}, setCookies: [], body: JSON.stringify({ status_code: 0 }), buf: null };
      }
      if (req.url.includes('/aweme/v1/web/commit/follow/user/')) {
        return {
          status: 200,
          headersMap: { 'x-tt-verify-passport-decision': JSON.stringify({ account_flow: 'verify', encrypt_uid: 'enc123' }) },
          setCookies: [],
          body: '',
          buf: null
        };
      }
      return { status: 200, headersMap: {}, setCookies: [], body: '{}', buf: null };
    });
    try {
      const c = new DouyinClient({ cookies: { sessionid: 'sid_test', ttwid: 'tt_test' } });
      c.selfUid = '123456';
      await c.getTabFeed({ count: 10, refreshIndex: 1 });
      const tabCall = calls.find((x) => x.url.includes('/aweme/v1/web/tab/feed/'));
      assert.ok(tabCall, 'tab/feed called');
      assert.equal(tabCall.method, 'GET');
      assert.ok(tabCall.url.includes('video_type_select=1'), 'video_type_select=1 present');
      assert.ok(tabCall.url.includes('x-secsdk-web-signature='), 'tab/feed websigned');
      assert.equal(c.jar.uifid, 'uif_mock_123');

      await c.getModuleFeed({ count: 16, refreshIndex: 1 });
      const modCall = calls.find((x) => x.url.includes('/aweme/v2/web/module/feed/'));
      assert.ok(modCall, 'module/feed called');
      assert.ok(modCall.url.includes('use_lite_type=0'), 'module/feed uses full feed (use_lite_type=0)');

      const diggRes = await c.diggAweme('7700001', { diggType: 1 });
      assert.equal(diggRes.ok, true);
      const diggCall = calls.find((x) => x.url.includes('/aweme/v1/web/commit/item/digg/'));
      assert.ok(diggCall.url.startsWith('https://www-hj.douyin.com/'), 'digg uses www-hj');
      assert.ok(diggCall.url.includes('&uid=' + md5Hex('123456')), 'digg appends md5 uid after a_bogus');

      const colRes = await c.collectAweme('7700001', { action: 1 });
      assert.equal(colRes.ok, true);

      const folRes = await c.followUser({ userId: '999', secUserId: 'sec999', actionType: 1 });
      assert.equal(folRes.ok, false);
      assert.equal(folRes.needMfa, true);
      assert.equal(folRes.verifyDecision.encrypt_uid, 'enc123');
    } finally {
      setHttpTransport(null);
    }
  });

  await test('extractVideoPlayUrls deprioritizes web-prime and normalizeAweme prefers JPEG covers', async () => {
    const { extractVideoPlayUrls } = await import('../src/services/douyin/client.js');
    const { normalizeAweme } = await import('../src/services/douyin/normalize.js');
    const sample = {
      aweme_id: '7701234',
      desc: 'CS2 test',
      author: { nickname: 'Tester', uid: '1', sec_uid: 's1' },
      statistics: { digg_count: 10, comment_count: 2, collect_count: 3 },
      video: {
        width: 1920,
        height: 1080,
        duration: 30000,
        cover: { url_list: ['https://p3.douyinpic.com/a.webp', 'https://p3.douyinpic.com/a.jpeg?x=1'] },
        bit_rate: [{
          gear_name: 'normal_720_0',
          bit_rate: 1200000,
          is_h265: 0,
          play_addr: {
            width: 1280,
            height: 720,
            url_list: [
              'https://v26-web-prime.douyinvod.com/v?tk=webid',
              'https://www.douyin.com/aweme/v1/play/?video_id=123'
            ]
          }
        }]
      }
    };
    const urls = extractVideoPlayUrls(sample);
    assert.equal(urls[0].urls[0], 'https://www.douyin.com/aweme/v1/play/?video_id=123');
    const norm = normalizeAweme(sample);
    assert.equal(norm.cover, 'https://p3.douyinpic.com/a.jpeg?x=1');
  });

  await test('IM peer resolution, message normalization (video/sticker/system), and multi-aweme hydration', async () => {
    const {
      normalizeImUser,
      resolveImPeer,
      normalizeImMessage,
      applyImAwemeDetail,
      formatImMessageText
    } = await import('../src/services/douyin/normalize.js');

    const u = normalizeImUser({
      uid: '20001',
      sec_uid: 'MS4w_peer',
      nickname: '原始昵称',
      remark_name: '好友备注',
      avatar_thumb: { url_list: ['https://p3.douyinpic.com/a.webp', 'https://p3.douyinpic.com/a.jpeg'] }
    });
    assert.equal(u.displayName, '好友备注');
    assert.equal(u.avatar, 'https://p3.douyinpic.com/a.jpeg');

    const peer1 = resolveImPeer({
      conversationId: '0:1:10001:20001',
      conversationType: 1,
      participants: [
        { uid: '10001', secUid: 'MS4w_me' },
        { uid: '20001', secUid: 'MS4w_peer' }
      ]
    }, '10001');
    assert.equal(peer1.isGroup, false);
    assert.equal(peer1.peerUid, '20001');
    assert.equal(peer1.peerSecUid, 'MS4w_peer');

    const peerGroup = resolveImPeer({
      conversationId: '100:2:999',
      conversationType: 2,
      coreInfo: { name: '硬件交流群', icon: 'https://p3.douyinpic.com/g.png' }
    }, '10001');
    assert.equal(peerGroup.isGroup, true);
    assert.equal(peerGroup.groupName, '硬件交流群');

    // Shared video (msgType 8, aweType 800) prefers JPEG cover
    const vMsg = normalizeImMessage({
      serverMessageId: '9001',
      messageType: 8,
      senderUid: '20001',
      timestampMs: 1700000000000,
      content: {
        aweType: 800,
        itemId: '7701234',
        content_title: '测试转发视频标题',
        content_name: '硬核UP',
        cover_url: {
          url_list: [
            'https://p26-sign.douyinpic.com/obj/raw_webp_noext',
            'https://p11-sign.douyinpic.com/obj/foo~tplv-dy-im-sharing.jpeg'
          ]
        }
      }
    }, { selfUid: '10001', senderName: '好友备注', peerName: '好友备注' });
    assert.equal(vMsg.kind, 'video');
    assert.equal(vMsg.itemId, '7701234');
    assert.equal(vMsg.mediaBadge, '视频');
    assert.equal(vMsg.cover, 'https://p11-sign.douyinpic.com/obj/foo~tplv-dy-im-sharing.jpeg');
    assert.equal(vMsg.authorName, '@硬核UP');
    assert.equal(vMsg.senderLabel, '好友备注');

    const hydrated = applyImAwemeDetail(vMsg, {
      id: '7701234',
      cover: 'https://p3.douyinpic.com/hydrated.jpeg',
      durationMs: 83000,
      durationText: '01:23',
      playUrls: [{ urls: ['https://v11.douyinvod.com/a.mp4'] }]
    });
    assert.equal(hydrated.durationText, '01:23');
    assert.ok(hydrated.aweme);

    // Custom GIF sticker (msgType 5, aweType 501) and built-in PNG sticker (507)
    const gifSticker = normalizeImMessage({
      serverMessageId: '9002',
      messageType: 5,
      senderUid: '20001',
      content: {
        aweType: 501,
        width: 300,
        height: 216,
        url: { url_list: ['https://p11-sign.douyinpic.com/obj/tos-cn-o-0812/abc123'] }
      }
    }, { selfUid: '10001', senderName: '好友备注' });
    assert.equal(gifSticker.kind, 'sticker');
    assert.equal(gifSticker.stickerCompact, false);
    assert.equal(gifSticker.stickerUrl, 'https://p11-sign.douyinpic.com/obj/tos-cn-o-0812/abc123');

    const pngSticker = normalizeImMessage({
      serverMessageId: '9003',
      messageType: 5,
      senderUid: '10001',
      content: {
        aweType: 507,
        display_name: '[星星]',
        width: 100,
        height: 100,
        url: { url_list: ['https://p26-sign.douyinpic.com/obj/tos-cn-o-0812/star'] }
      }
    }, { selfUid: '10001', senderName: '我' });
    assert.equal(pngSticker.kind, 'sticker');
    assert.equal(pngSticker.isMe, true);
    assert.equal(pngSticker.stickerCompact, true);
    assert.equal(pngSticker.stickerName, '[星星]');

    // System template message & preview text
    const sysMsg = normalizeImMessage({
      serverMessageId: '9004',
      messageType: 1,
      senderUid: '20001',
      content: {
        aweType: 126,
        tips: '{1} 拍了拍你 {2}',
        template: [
          { key: 1, name: '对方', extra: { use_peer_user_name: '1' } },
          { key: 2, name: '一下' }
        ]
      }
    }, { selfUid: '10001', peerName: '好友备注' });
    assert.equal(sysMsg.kind, 'system');
    assert.equal(sysMsg.bodyText, '好友备注 拍了拍你 一下');
    assert.equal(formatImMessageText({ aweType: 800, itemId: '1', content_title: '演示' }, 8), '[视频] 演示');
    assert.equal(formatImMessageText({ duration: 2400 }, 17), '[语音 2秒]');
  });

  await test('DouyinClient IM init participants/coreInfo, spotlight/relation, and multi/aweme/detail', async () => {
    const { DouyinClient } = await import('../src/services/douyin/client.js');
    const { setHttpTransport } = await import('../src/services/douyin/http.js');
    const { pbBytes } = await import('../src/services/douyin/protobuf.js');
    const { concatBytes } = await import('../src/services/douyin/utf8.js');

    // Build mock imGetInit (cmd 2043) protobuf response with participants (field 6) + coreInfo (field 50)
    const p1 = concatBytes([pbInt(1, '10001', true), pbStr(5, 'MS4w_me')]);
    const p2 = concatBytes([pbInt(1, '20001', true), pbStr(5, 'MS4w_peer')]);
    const f6 = concatBytes([pbBytes(1, p1), pbBytes(1, p2)]);
    const f50 = concatBytes([pbStr(5, '测试群'), pbStr(7, 'https://p3.douyinpic.com/g.png')]);
    const conv = concatBytes([
      pbStr(1, '0:1:10001:20001'),
      pbInt(2, '7712345678901234567', true),
      pbInt(3, 1, true),
      pbStr(4, 'tkt_1'),
      pbBytes(6, f6),
      pbBytes(50, f50)
    ]);
    const entry = pbBytes(1, conv);
    const cmdBody = pbBytes(1, entry);
    const respEnv = concatBytes([pbInt(3, 0, true), pbBytes(6, pbBytes(2043, cmdBody))]);

    const calls = [];
    setHttpTransport(async (req) => {
      calls.push(req);
      if (req.url.includes('live.douyin.com')) {
        return { status: 200, headersMap: {}, setCookies: ['UIFID_TEMP=uif_im_1; Path=/'], body: '', buf: null };
      }
      if (req.url.includes('/v1/message/get_message_by_init')) {
        return { status: 200, headersMap: {}, setCookies: [], body: '', buf: respEnv };
      }
      if (req.url.includes('/v1/message/get_by_conversation')) {
        const m1 = concatBytes([
          pbStr(1, '0:1:10001:20001'),
          pbInt(2, 1, true),
          pbInt(3, '7723087859599033893', true),
          pbInt(4, '1672502454170000', true),
          pbInt(5, '7712345678901234567', true),
          pbInt(6, 7, true),
          pbInt(7, '20001', true),
          pbStr(8, JSON.stringify({ text: '早一点的消息' })),
          pbInt(10, 1798171522614, true)
        ]);
        const hBody = concatBytes([
          pbBytes(1, m1),
          pbInt(2, '1672502454170000', true),
          pbInt(3, 1, true)
        ]);
        const hEnv = concatBytes([pbInt(3, 0, true), pbBytes(6, pbBytes(301, hBody))]);
        return { status: 200, headersMap: {}, setCookies: [], body: '', buf: hEnv };
      }
      if (req.url.includes('/aweme/v1/web/im/spotlight/relation')) {
        return {
          status: 200,
          headersMap: {},
          setCookies: [],
          body: JSON.stringify({ followings: [{ uid: '20001', sec_uid: 'MS4w_peer', nickname: 'Alice', remark_name: '阿狸' }] }),
          buf: null
        };
      }
      if (req.url.includes('/aweme/v1/web/multi/aweme/detail/')) {
        return {
          status: 200,
          headersMap: {},
          setCookies: [],
          body: JSON.stringify({ aweme_details: [{ aweme_id: '7701234', desc: 'Hi' }] }),
          buf: null
        };
      }
      return { status: 200, headersMap: {}, setCookies: [], body: '{}', buf: null };
    });
    try {
      const c = new DouyinClient({ cookies: { sessionid: 'sid_test', ttwid: 'tt_test' } });
      const init = await c.imGetInit();
      assert.equal(init.conversations.length, 1);
      assert.equal(init.conversations[0].participants.length, 2);
      assert.equal(init.conversations[0].participants[1].uid, '20001');
      assert.equal(init.conversations[0].participants[1].secUid, 'MS4w_peer');
      assert.equal(init.conversations[0].coreInfo.name, '测试群');

      const rel = await c.imGetSpotlightRelation();
      assert.equal(rel.followings.length, 1);
      assert.equal(rel.followings[0].remark_name, '阿狸');

      const multi = await c.getMultiAwemeDetail(['7701234', '7701234'], { conversationShortId: '7712345678901234567' });
      assert.equal(multi.aweme_details.length, 1);
      const multiCall = calls.find((x) => x.url.includes('/aweme/v1/web/multi/aweme/detail/'));
      assert.equal(multiCall.method, 'POST');
      assert.ok(multiCall.url.includes('aweme_ids=%5B7701234%5D'), 'multi aweme_ids deduped and encoded');
      assert.ok(multiCall.url.includes('origin_type=chat'), 'origin_type=chat set');

      const hist = await c.imGetConversationHistory('0:1:10001:20001', {
        conversationShortId: '7712345678901234567',
        conversationType: 1,
        anchorIndex: '0',
        count: 20
      });
      assert.equal(hist.messages.length, 1);
      assert.equal(hist.messages[0].indexInConversationStr, '1672502454170000');
      assert.equal(hist.nextIndex, '1672502454170000');
      assert.equal(hist.hasMore, true);
    } finally {
      setHttpTransport(null);
    }
  });

  await test('DouyinClient search endpoints (hot/suggest/general/video/user) & normalizers', async () => {
    const { DouyinClient } = await import('../src/services/douyin/client.js');
    const { setHttpTransport } = await import('../src/services/douyin/http.js');
    const {
      normalizeHotWords,
      normalizeSuggestWords,
      normalizeSearchVideos,
      normalizeSearchUsers
    } = await import('../src/services/douyin/normalize.js');

    const calls = [];
    setHttpTransport(async (req) => {
      calls.push(req);
      if (req.url.includes('/aweme/v1/web/hot/search/list/')) {
        return {
          status: 200, headersMap: {}, setCookies: [], buf: null,
          body: JSON.stringify({
            status_code: 0,
            data: {
              word_list: [
                { word: '人工智能新突破', hot_value: 12345678, label: 4 },
                { word: '词典笔开发', hot_value: 560000, label: 3 },
                { word: '开源硬件', hot_value: 80000, label: 1 }
              ]
            }
          })
        };
      }
      if (req.url.includes('/aweme/v1/web/api/suggest_words/')) {
        return {
          status: 200, headersMap: {}, setCookies: [], buf: null,
          body: JSON.stringify({
            errno: 0,
            data: [{ words: [{ id: '1', word: 'AI芯片' }, { id: '2', word: 'Rust教程' }] }]
          })
        };
      }
      if (req.url.includes('/aweme/v1/web/general/search/single/')) {
        return {
          status: 200, headersMap: {}, setCookies: [], buf: null,
          body: JSON.stringify({
            status_code: 0,
            cursor: 10,
            has_more: 1,
            log_pb: { impr_id: 'impr_gen_1' },
            data: [{
              type: 1,
              aweme_info: {
                aweme_id: '7800001',
                desc: 'AI 芯片深度解析',
                author: { nickname: '极客湾', uid: '301', sec_uid: 'sec301' },
                statistics: { digg_count: 98000, comment_count: 1200, collect_count: 4500 },
                video: {
                  width: 1920, height: 1080, duration: 185000,
                  cover: { url_list: ['https://p3.douyinpic.com/ai.jpeg'] },
                  play_addr: { url_list: ['https://v11-weba.douyinvod.com/ai.mp4'] }
                }
              }
            }]
          })
        };
      }
      if (req.url.includes('/aweme/v1/web/search/item/')) {
        return {
          status: 200, headersMap: {}, setCookies: [], buf: null,
          body: JSON.stringify({ status_code: 2483, status_msg: '请先登录，再继续搜索吧' })
        };
      }
      if (req.url.includes('/aweme/v1/web/discover/search/')) {
        return {
          status: 200, headersMap: {}, setCookies: [], buf: null,
          body: JSON.stringify({
            status_code: 0,
            cursor: 10,
            has_more: 1,
            log_pb: { impr_id: 'impr_user_1' },
            user_list: [{
              user_info: {
                uid: '301', sec_uid: 'sec301', nickname: '极客湾',
                unique_id: 'geekerwan', custom_verify: '优质科技领域创作者',
                signature: '专注硬件评测', follower_count: 3200000, total_favorited: 54000000,
                follow_status: 0,
                avatar_thumb: { url_list: ['https://p3.douyinpic.com/av.jpeg'] }
              }
            }]
          })
        };
      }
      return { status: 200, headersMap: {}, setCookies: [], body: '{}', buf: null };
    });

    try {
      const c = new DouyinClient({ cookies: { sessionid: 'sid_test', ttwid: 'tt_test' } });
      const hot = normalizeHotWords(await c.getHotSearch());
      assert.equal(hot.length, 3);
      assert.equal(hot[0].badge, '爆');
      assert.equal(hot[0].rankCls, 'dy-hot-rank dy-hot-rank-1');
      assert.equal(hot[1].badge, '热');
      assert.equal(hot[2].badge, '新');

      const sug = normalizeSuggestWords(await c.getSuggestWords());
      assert.equal(sug.length, 2);
      assert.equal(sug[0].word, 'AI芯片');

      const gen = normalizeSearchVideos(await c.searchGeneral('人工智能', { offset: 0, sortType: '1', publishTime: '7' }));
      assert.equal(gen.items.length, 1);
      assert.equal(gen.items[0].id, '7800001');
      assert.equal(gen.searchId, 'impr_gen_1');
      assert.equal(gen.hasMore, true);
      const genCall = calls.find((x) => x.url.includes('/aweme/v1/web/general/search/single/'));
      assert.ok(genCall.url.includes('is_filter_search=1'), 'general filter flag set');
      assert.ok(genCall.url.includes('filter_selected='), 'general filter_selected set');

      const vid = normalizeSearchVideos(await c.searchVideos('人工智能', { sortType: '2', publishTime: '1' }));
      assert.equal(vid.needLogin, true);
      const vidCall = calls.find((x) => x.url.includes('/aweme/v1/web/search/item/'));
      assert.ok(vidCall.url.includes('sort_type=2'), 'video sort_type passed');
      assert.ok(vidCall.url.includes('publish_time=1'), 'video publish_time passed');

      const usr = normalizeSearchUsers(await c.searchUsers('极客湾'));
      assert.equal(usr.users.length, 1);
      assert.equal(usr.users[0].sNick, '极客湾');
      assert.equal(usr.users[0].verifyText, '优质科技领域创作者');
      assert.ok(usr.users[0].statsText.includes('抖音号 geekerwan'));
    } finally {
      setHttpTransport(null);
    }
  });

  // ---- Static Falcon/Weex/PStore compliance checks ----
  const srcFiles = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(js|vue|less)$/.test(ent.name)) srcFiles.push(full);
    }
  }
  walk(path.join(ROOT, 'src'));

  await test('compliance: no font-size/line-height in px', () => {
    const lessFiles = srcFiles.filter((f) => f.endsWith('.less'));
    for (const f of lessFiles) {
      const txt = fs.readFileSync(f, 'utf8');
      assert.equal(/font-size:[^;]*px/.test(txt), false, `font-size px in ${f}`);
      assert.equal(/line-height:[^;]*px/.test(txt), false, `line-height px in ${f}`);
    }
  });

  function stripComments(text) {
    return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  }

  await test('compliance: no flex: 1 shorthand in LESS', () => {
    for (const f of srcFiles.filter((x) => x.endsWith('.less'))) {
      const txt = stripComments(fs.readFileSync(f, 'utf8'));
      assert.equal(/\bflex\s*:\s*1\b/.test(txt), false, `flex: 1 found in ${f}`);
    }
  });

  await test('compliance: no position:absolute or z-index in LESS', () => {
    for (const f of srcFiles.filter((x) => x.endsWith('.less'))) {
      const txt = stripComments(fs.readFileSync(f, 'utf8'));
      assert.equal(/position\s*:\s*absolute/.test(txt), false, `position:absolute in ${f}`);
      assert.equal(/z-index\s*:/.test(txt), false, `z-index in ${f}`);
    }
  });

  await test('compliance: single-class selectors only in LESS', () => {
    const txt = fs.readFileSync(path.join(ROOT, 'src/styles/base.less'), 'utf8');
    const lines = txt.split(/\r?\n/);
    for (const line of lines) {
      const t = line.trim();
      if (t.startsWith('//') || t.startsWith('/*') || t.startsWith('*') || t.startsWith('@')) continue;
      if (t.endsWith('{')) {
        const sel = t.slice(0, -1).trim();
        assert.equal(/\.[a-z0-9_-]+\s+\.[a-z0-9_-]+/i.test(sel), false, `descendant selector: ${sel}`);
        assert.equal(/\.[a-z0-9_-]+\.[a-z0-9_-]+/i.test(sel), false, `compound selector: ${sel}`);
      }
    }
  });

  await test('compliance: no BigInt in src/', () => {
    for (const f of srcFiles.filter((x) => x.endsWith('.js') || x.endsWith('.vue'))) {
      const txt = stripComments(fs.readFileSync(f, 'utf8'));
      assert.equal(/\bBigInt\b/.test(txt), false, `BigInt found in ${f}`);
    }
  });

  await test('compliance: every .vue has <style lang="less" scoped>@import "base.less";', () => {
    for (const f of srcFiles.filter((x) => x.endsWith('.vue'))) {
      const txt = fs.readFileSync(f, 'utf8');
      assert.ok(txt.includes('<style lang="less" scoped>@import "base.less";</style>'), `missing style block in ${f}`);
    }
  });

  await test('compliance: no emoji in .vue templates', () => {
    const emojiRe = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;
    for (const f of srcFiles.filter((x) => x.endsWith('.vue'))) {
      const txt = fs.readFileSync(f, 'utf8');
      const m = txt.match(emojiRe);
      assert.equal(m, null, `emoji ${m && m[0]} found in ${f}`);
    }
  });

  await test('security: isAllowedDouyinRedirect enforces https and allowlisted domains', async () => {
    const { isAllowedDouyinRedirect } = await import('../src/services/douyin/client.js');
    assert.equal(isAllowedDouyinRedirect('https://www.douyin.com/passport/callback'), true);
    assert.equal(isAllowedDouyinRedirect('https://sso.douyin.com/check'), true);
    assert.equal(isAllowedDouyinRedirect('https://api.snssdk.com/auth'), true);
    assert.equal(isAllowedDouyinRedirect('http://www.douyin.com/insecure'), false);
    assert.equal(isAllowedDouyinRedirect('https://evil.com/steal'), false);
    assert.equal(isAllowedDouyinRedirect('https://douyin.com.evil.com/steal'), false);
    assert.equal(isAllowedDouyinRedirect('https://evil.com@www.douyin.com/steal'), false);
    assert.equal(isAllowedDouyinRedirect('https://evil.com\\@www.douyin.com/steal'), false);
    assert.equal(isAllowedDouyinRedirect('javascript:alert(1)'), false);
  });

  await test('security: CookieJar enforces Domain, Path, Secure, and Max-Age=0 deletion', async () => {
    const { CookieJar } = await import('../src/services/douyin/client.js');
    const jar = new CookieJar();
    jar.absorb({
      setCookies: [
        'sid=secret; Domain=.douyin.com; Path=/; Secure; Max-Age=3600',
        'sub=onlyapi; Domain=api.douyin.com; Path=/aweme; Max-Age=3600',
        'gone=bye; Domain=.douyin.com; Path=/; Max-Age=0'
      ]
    }, 'https://api.douyin.com/aweme/v1/');
    assert.equal(jar.get('gone'), undefined);
    assert.ok(jar.cookieHeaderFor('https://api.douyin.com/aweme/v1/feed').includes('sid=secret'));
    assert.ok(jar.cookieHeaderFor('https://api.douyin.com/aweme/v1/feed').includes('sub=onlyapi'));
    assert.equal(jar.cookieHeaderFor('https://www.douyin.com/').includes('sub=onlyapi'), false);
    assert.equal(jar.cookieHeaderFor('http://www.douyin.com/').includes('sid=secret'), false);
    assert.equal(jar.cookieHeaderFor('https://evil.com/'), '');
    // Refresh without attrs clears stale meta (e.g. old domain/expiry)
    jar.set('sub', 'newval');
    assert.ok(jar.cookieHeaderFor('https://www.douyin.com/').includes('sub=newval'));
    // Expired cookie pruned in toJSON()
    jar.set('old', 'v', { expiresAt: Date.now() - 1000 });
    assert.equal(jar.toJSON().old, undefined);
  });

  await test('security: native C has zero popen/system, zero TLS downgrade, and redacted MAC', () => {
    const walkC = (dir) => {
      const out = [];
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, ent.name);
        if (ent.isDirectory()) out.push(...walkC(p));
        else if (ent.name.endsWith('.c') || ent.name.endsWith('.h')) out.push(p);
      }
      return out;
    };
    const cFiles = walkC(path.join(ROOT, 'native/csrc'));
    for (const f of cFiles) {
      const raw = fs.readFileSync(f, 'utf8');
      const codeOnly = stripComments(raw);
      assert.equal(/\bpopen\s*\(/.test(codeOnly), false, `popen found in ${f}`);
      assert.equal(/\bsystem\s*\(/.test(codeOnly), false, `system found in ${f}`);
      assert.equal(/B0:A3:F2:AD:7E:FA/i.test(raw), false, `hardcoded MAC found in ${f}`);
      assert.equal(/Redmi Buds/i.test(raw), false, `personal BT name found in ${f}`);
    }
    const dyhttp = fs.readFileSync(path.join(ROOT, 'native/csrc/dyhttp.c'), 'utf8');
    assert.equal(/CURLOPT_SSL_VERIFYPEER\s*,\s*0L/.test(dyhttp), false, 'TLS VERIFYPEER downgrade found');
    assert.equal(/CURLOPT_SSL_VERIFYHOST\s*,\s*0L/.test(dyhttp), false, 'TLS VERIFYHOST downgrade found');
    assert.equal(/CURLOPT_FOLLOWLOCATION\s*,\s*1L/.test(dyhttp), false, 'libcurl FOLLOWLOCATION must be disabled');
  });

  await test('play_session: fallback URL loop tries distinct modular indices', async () => {
    const { openVideo } = await import('../src/services/play_session.js');
    const tried = [];
    const ctx = {
      videoSettings: { quality: '720p' },
      player: {
        openSession: async (args) => {
          tried.push(args.input);
          return { ok: false, error: 'fail' };
        }
      }
    };
    const item = {
      id: '123',
      durationMs: 10000,
      playUrls: [{
        gear: '720p',
        width: 1280,
        height: 720,
        urls: ['https://a.example/0.mp4', 'https://b.example/1.mp4', 'https://c.example/2.mp4']
      }]
    };
    await openVideo(ctx, item, { urlIndex: 1 });
    assert.deepEqual(tried, [
      'https://b.example/1.mp4',
      'https://c.example/2.mp4',
      'https://a.example/0.mp4'
    ]);
  });

  await test('normalizeShareFriends & normalizeAweme share metadata', async () => {
    const { normalizeAweme, normalizeShareFriends } = await import('../src/services/douyin/normalize.js');

    const aweme = normalizeAweme({
      aweme_id: '77123456',
      aweme_type: 0,
      desc: '测试分享视频',
      author: {
        uid: '88001',
        sec_uid: 'MS4w_author',
        nickname: '作者甲',
        avatar_thumb: { uri: 'aweme-avatar/a1', url_list: ['https://p3.douyinpic.com/a1.jpeg'] }
      },
      video: {
        width: 1280,
        height: 720,
        duration: 15000,
        cover: { uri: 'tos-cn-p/c1', url_list: ['https://p3.douyinpic.com/c1.jpeg'] },
        play_addr: { url_list: ['https://v26.douyinvod.com/demo.mp4'] }
      },
      statistics: { digg_count: 10, comment_count: 2, collect_count: 3, share_count: 12800 }
    });
    assert.equal(aweme.shareCount, 12800);
    assert.equal(aweme.shareText, '1.3万');
    assert.equal(aweme.coverUri, 'tos-cn-p/c1');
    assert.deepEqual(aweme.coverUrlList, ['https://p3.douyinpic.com/c1.jpeg']);
    assert.equal(aweme.authorAvatarUri, 'aweme-avatar/a1');

    const friends = normalizeShareFriends({
      selfUid: '10001',
      convViews: [
        {
          conversationId: '0:1:10001:20001',
          conversationShortId: '999001',
          conversationType: 1,
          ticket: 'tk1',
          isGroup: false,
          peerUid: '20001',
          peerSecUid: 'MS4w_20001',
          titleText: '老王',
          avatar: 'https://p3.douyinpic.com/u1.jpeg'
        },
        {
          conversationId: '0:2:group_1',
          conversationShortId: '999002',
          conversationType: 2,
          ticket: 'tk2',
          isGroup: true,
          peerUid: '',
          peerSecUid: '',
          titleText: '技术交流群',
          avatar: ''
        }
      ],
      relationRes: {
        remove_share_panel_info: [{ uid: '20003' }],
        mix_recent_share_users: [
          { uid: '20001', sec_uid: 'MS4w_20001', nickname: '老王' },
          { uid: '20002', sec_uid: 'MS4w_20002', nickname: '小红', follow_status: 2 }
        ],
        followings: [
          { uid: '10001', sec_uid: 'MS4w_me', nickname: '自己' },
          { uid: '20003', sec_uid: 'MS4w_20003', nickname: '已屏蔽好友' },
          { uid: '20004', sec_uid: 'MS4w_20004', nickname: '小明', remark_name: '明哥', follow_status: 2 }
        ]
      },
      userMap: {
        '20001': { uid: '20001', secUid: 'MS4w_20001', displayName: '老王备注', nickname: '老王', remarkName: '老王备注', avatar: 'https://p3.douyinpic.com/u1.jpeg' }
      }
    });
    // Expect order: recent conv 20001 -> group_1 -> recent share 20002 -> following 20004 (10001 self and 20003 removed excluded, 20001 deduped)
    assert.deepEqual(friends.map((f) => f.key), ['u_20001', 'g_0:2:group_1', 'u_20002', 'u_20004']);
    assert.equal(friends[0].displayName, '老王备注');
    assert.equal(friends[0].conversationId, '0:1:10001:20001');
    assert.equal(friends[1].subText, '群聊');
    assert.equal(friends[2].subText, '最近分享');
    assert.equal(friends[3].displayName, '明哥');
    assert.equal(friends[3].subText, '互相关注');
  });

  await test('DouyinClient imCreateSingleConversation (cmd 609) & imSendVideoMessage (cmd 100, msgType 8)', async () => {
    const { DouyinClient } = await import('../src/services/douyin/client.js');
    const { setHttpTransport } = await import('../src/services/douyin/http.js');
    const { pbBytes, firstField, strField, numField, asList } = await import('../src/services/douyin/protobuf.js');
    const { concatBytes } = await import('../src/services/douyin/utf8.js');

    const calls = [];
    setHttpTransport(async (req) => {
      calls.push(req);
      if (req.url.includes('/v2/conversation/create')) {
        const convInfo = concatBytes([
          pbStr(1, '0:1:10001:30001'),
          pbInt(2, '888888888888888888', true),
          pbInt(3, 1, true),
          pbStr(4, 'new_ticket_1')
        ]);
        const cBody = concatBytes([pbBytes(1, convInfo), pbInt(5, 0, true)]);
        const env = concatBytes([pbInt(3, 0, true), pbBytes(6, pbBytes(609, cBody))]);
        return { status: 200, headersMap: {}, setCookies: [], body: '', buf: env };
      }
      if (req.url.includes('/passport/safe/get_identity_security_token/')) {
        return {
          status: 200, headersMap: {}, setCookies: [], buf: null,
          body: JSON.stringify({ data: { identity_security_token: 'sec_tok_1', device_id: '7654321' } })
        };
      }
      if (req.url.includes('/v1/message/send')) {
        const sBody = concatBytes([pbInt(1, '99887766554433', true), pbInt(3, 0, true)]);
        const env = concatBytes([pbInt(3, 0, true), pbBytes(6, pbBytes(100, sBody))]);
        return { status: 200, headersMap: {}, setCookies: [], body: '', buf: env };
      }
      if (req.url.includes('/aweme/v1/web/im_communication/share_report/')) {
        return { status: 200, headersMap: {}, setCookies: [], buf: null, body: '{"status_code":0}' };
      }
      return { status: 200, headersMap: {}, setCookies: [], body: '{}', buf: null };
    });

    try {
      const c = new DouyinClient({ cookies: { sessionid: 'sid_share', msToken: 'ms_share', s_v_web_id: 'verify_abc' } });
      const res = await c.imSendVideoMessage({
        itemId: '7799001122',
        desc: '分享测试视频',
        width: 1280,
        height: 720,
        cover: 'https://p3.douyinpic.com/c.jpeg',
        coverUri: 'tos/c1',
        authorUid: '55555',
        authorAvatar: 'https://p3.douyinpic.com/a.jpeg',
        authorAvatarUri: 'tos/a1',
        targetUid: '30001',
        targetSecUid: 'MS4w_30001',
        selfUid: '10001'
      });
      assert.equal(res.ok, true);
      assert.equal(res.conversationId, '0:1:10001:30001');
      assert.equal(res.conversationShortId, '888888888888888888');
      assert.equal(res.serverMessageId, '99887766554433');

      const createCall = calls.find((x) => x.url.includes('/v2/conversation/create'));
      assert.ok(createCall, 'called create_conversation_v2 when no conversationId');
      const createEnv = parseProto(createCall.body);
      assert.equal(numField(createEnv[1]), 609);
      const createBody = parseProto(firstField(parseProto(firstField(createEnv, 8)), 609));
      assert.equal(numField(createBody[1]), 1);
      const participants = asList(createBody[2]).map((v) => idField(v));
      assert.deepEqual(participants, ['30001', '10001']);

      const sendCall = calls.find((x) => x.url.includes('/v1/message/send'));
      assert.ok(sendCall, 'called /v1/message/send');
      const sendEnv = parseProto(sendCall.body);
      assert.equal(numField(sendEnv[1]), 100);
      const sendBody = parseProto(firstField(parseProto(firstField(sendEnv, 8)), 100));
      assert.equal(strField(firstField(sendBody, 1)), '0:1:10001:30001');
      assert.equal(numField(sendBody[2]), 1);
      assert.equal(idField(sendBody[3]), '888888888888888888');
      assert.equal(numField(sendBody[6]), 8);
      assert.equal(strField(firstField(sendBody, 7)), 'new_ticket_1');
      const contentJson = JSON.parse(strField(firstField(sendBody, 4)));
      assert.equal(contentJson.itemId, '7799001122');
      assert.equal(contentJson.aweType, 800);
      assert.equal(contentJson.content_title, '分享测试视频');
      assert.equal(contentJson.uid, '55555');
      assert.equal(contentJson.cover_url.uri, 'tos/c1');
      assert.equal(contentJson.content_thumb.uri, 'tos/a1');

      const clientExtEntries = asList(sendBody[12]).map((b) => {
        const kv = parseProto(b);
        return [strField(firstField(kv, 1)), strField(firstField(kv, 2))];
      });
      assert.ok(clientExtEntries.some(([k, v]) => k === 's:send_ignore_ticket' && v === 'true'));
    } finally {
      setHttpTransport(null);
    }
  });

  await test('portrait feed: getMobileFeed forwards session cookies, falls back to snssdk, and isolates CookieJar', async () => {
    const { DouyinClient, generateMobileDeviceIdentity } = await import('../src/services/douyin/client.js');
    const { setHttpTransport } = await import('../src/services/douyin/http.js');

    const g1 = generateMobileDeviceIdentity();
    const g2 = generateMobileDeviceIdentity();
    assert.match(g1.deviceId, /^73\d{17}$/);
    assert.match(g1.iid, /^41\d{17}$/);
    assert.match(g1.openudid, /^[0-9a-f]{16}$/);
    assert.notEqual(g1.deviceId, g2.deviceId);
    assert.notEqual(g1.iid, g2.iid);

    const calls = [];
    setHttpTransport(async (req) => {
      calls.push(req);
      if (req.url.includes('amemv.com')) {
        return { status: 500, headersMap: {}, setCookies: ['poison=1; Domain=.douyin.com'], body: 'err', buf: null };
      }
      return {
        status: 200,
        headersMap: {},
        setCookies: ['poison2=1; Domain=.douyin.com'],
        body: JSON.stringify({
          status_code: 0,
          max_cursor: 0,
          aweme_list: [{ aweme_id: '9001' }]
        }),
        buf: null
      };
    });

    try {
      const c = new DouyinClient({ cookies: { sessionid: 'sid_mob', ttwid: 'tt_mob' } });
      const res = await c.getMobileFeed({ count: 6, maxCursor: 0, pullType: 0, cachedItemNum: 0 });
      assert.equal(res.status_code, 0);
      assert.equal(res.aweme_list.length, 1);
      assert.equal(calls.length, 2, 'fell back from amemv to snssdk');
      assert.ok(calls[0].url.includes('api5-normal-c-hl.amemv.com/aweme/v1/feed/'));
      assert.ok(calls[1].url.includes('aweme.snssdk.com/aweme/v1/feed/'));
      assert.ok(calls[0].headers.Cookie.includes('sessionid=sid_mob'));
      assert.ok(calls[1].headers.Cookie.includes('sessionid=sid_mob'));
      assert.equal(c.jar.get('poison'), undefined, 'amemv set-cookie must not pollute douyin jar');
      assert.equal(c.jar.get('poison2'), undefined, 'snssdk set-cookie must not pollute douyin jar');

      const dev1 = c.exportMobileDevice();
      const q0 = new URL(calls[0].url).searchParams;
      const q1 = new URL(calls[1].url).searchParams;
      for (const q of [q0, q1]) {
        assert.equal(q.get('device_id'), dev1.deviceId);
        assert.equal(q.get('iid'), dev1.iid);
        assert.equal(q.get('openudid'), dev1.openudid);
        assert.equal(q.get('pull_type'), '0');
        assert.equal(q.get('is_cold_start'), '1');
        assert.equal(q.get('cached_item_num'), '0');
      }

      // logout() must keep mobileDevice intact; subsequent pull reuses same identity
      c.logout();
      assert.deepEqual(c.exportMobileDevice(), dev1);
      await c.getMobileFeed({ count: 6, maxCursor: 0, pullType: 2, cachedItemNum: 6 });
      const q2 = new URL(calls[2].url).searchParams;
      assert.equal(q2.get('device_id'), dev1.deviceId);
      assert.equal(q2.get('iid'), dev1.iid);
      assert.equal(q2.get('openudid'), dev1.openudid);
      assert.equal(q2.get('pull_type'), '2');
      assert.equal(q2.get('is_cold_start'), '0');
      assert.equal(q2.get('cached_item_num'), '6');

      // setMobileDevice rejects invalid payloads and accepts valid ones
      c.setMobileDevice({ deviceId: 'bad', iid: '123', openudid: 'xyz' });
      assert.deepEqual(c.exportMobileDevice(), dev1);
      const customDev = { deviceId: '7312345678901234567', iid: '4112345678901234567', openudid: 'abcdef0123456789' };
      assert.deepEqual(c.setMobileDevice(customDev), customDev);
      assert.deepEqual(c.exportMobileDevice(), customDev);
    } finally {
      setHttpTransport(null);
    }
  });

  await test('storage: mobileDevice validation/round-trip and portraitSeen dedup + 200 cap', async () => {
    const st = await import('../src/services/storage.js');
    assert.equal(st.KEYS.mobileDevice, 'dy_mobile_device');
    assert.equal(st.KEYS.portraitSeen, 'dy_portrait_seen');

    assert.equal(await st.loadMobileDevice(), null);
    await st.saveMobileDevice({ deviceId: '123', iid: '456', openudid: 'zzz' });
    assert.equal(await st.loadMobileDevice(), null);

    const validDev = {
      deviceId: '7300112233445566778',
      iid: '4100112233445566778',
      openudid: '0123456789abcdef'
    };
    await st.saveMobileDevice(validDev);
    assert.deepEqual(await st.loadMobileDevice(), validDev);

    const rawSeen = [];
    for (let i = 1; i <= 250; i++) rawSeen.push('id_' + i);
    rawSeen.push('id_200'); // duplicate should stay only at tail
    rawSeen.push('', '   ', null, 999);
    await st.savePortraitSeen(rawSeen);
    const loadedSeen = await st.loadPortraitSeen();
    assert.equal(loadedSeen.length, 200);
    assert.equal(loadedSeen[loadedSeen.length - 1], 'id_200');
    assert.equal(loadedSeen.filter((x) => x === 'id_200').length, 1);
    assert.equal(loadedSeen[0], 'id_51');
  });

  await test('portrait media: play_addr_h264 priority, pickVideoGear H.264-first, aweme_type 68 photo posts, and ad/live filter', async () => {
    const { extractVideoPlayUrls } = await import('../src/services/douyin/client.js');
    const { normalizeAweme, pickVideoGear } = await import('../src/services/douyin/normalize.js');

    // H.265-only bit_rate + play_addr_h264 -> H.264 must win
    const mobVideo = {
      aweme_id: '77001122',
      aweme_type: 0,
      desc: '竖屏视频',
      author: { uid: '1', sec_uid: 's1', nickname: '作者' },
      video: {
        width: 1080,
        height: 1920,
        duration: 21000,
        is_h265: 1,
        bit_rate: [{
          gear_name: '540_2_1',
          bit_rate: 200000,
          is_h265: 1,
          play_addr: { width: 720, height: 1280, url_list: ['https://v27.douyinvod.com/hevc.mp4'] }
        }],
        play_addr_h264: { width: 576, height: 1024, url_list: ['https://v27.douyinvod.com/h264.mp4'] },
        play_addr: { width: 576, height: 1024, url_list: ['https://v27.douyinvod.com/fallback.mp4'] }
      },
      statistics: { digg_count: 5, comment_count: 1, collect_count: 2, share_count: 3 }
    };
    const urls = extractVideoPlayUrls(mobVideo);
    assert.equal(urls[0].isH265, false);
    assert.equal(urls[0].cdnUrl, 'https://v27.douyinvod.com/h264.mp4');
    const picked = pickVideoGear(urls, '720p');
    assert.equal(picked.isH265, false);
    assert.equal(picked.cdnUrl, 'https://v27.douyinvod.com/h264.mp4');

    // Photo post (aweme_type=68) -> JPEG preferred + BGM MP3 + empty playUrls
    const photoAweme = {
      aweme_id: '77009988',
      aweme_type: 68,
      desc: '八宝轴图文评测',
      author: { uid: '2', sec_uid: 's2', nickname: '外设君' },
      images: [
        {
          width: 990,
          height: 1920,
          url_list: ['https://p3.douyinpic.com/1.webp', 'https://p3.douyinpic.com/1.jpeg']
        },
        {
          width: 990,
          height: 1920,
          url_list: ['https://p3.douyinpic.com/2.webp'],
          download_url_list: ['https://p3.douyinpic.com/2_dl.jpeg']
        }
      ],
      music: {
        title: '原声配乐',
        duration: 38,
        play_url: { url_list: ['https://sf6.douyinstatic.com/obj/ies-music/bgm.mp3'] }
      },
      video: { play_addr: { url_list: ['https://sf6.douyinstatic.com/obj/ies-music/bgm.mp3'] } },
      statistics: { digg_count: 862, comment_count: 80, collect_count: 51, share_count: 137 }
    };
    assert.deepEqual(extractVideoPlayUrls(photoAweme), []);
    const normPhoto = normalizeAweme(photoAweme);
    assert.equal(normPhoto.kind, 'images');
    assert.equal(normPhoto.isImages, true);
    assert.equal(normPhoto.imageCount, 2);
    assert.equal(normPhoto.images[0].url, 'https://p3.douyinpic.com/1.jpeg');
    assert.equal(normPhoto.images[1].url, 'https://p3.douyinpic.com/2_dl.jpeg');
    assert.equal(normPhoto.bgmUrl, 'https://sf6.douyinstatic.com/obj/ies-music/bgm.mp3');
    assert.equal(normPhoto.isPortrait, true);

    // Ads and live rooms filtered out
    assert.equal(normalizeAweme(Object.assign({}, mobVideo, { is_ads: true })), null);
    assert.equal(normalizeAweme(Object.assign({}, mobVideo, { aweme_type: 101 })), null);
  });

  await test('portrait layout & settings: even heights, exact slot sums, and mode helpers', async () => {
    const { buildLayout, layoutStyles } = await import('../src/services/layout.js');
    const vs = await import('../src/services/video_settings.js');

    for (const [w, h] of [[960, 266], [936, 280]]) {
      const L = buildLayout(w, h);
      const P = L.portrait;
      assert.equal(P.pW, h);
      assert.equal(P.pH, w);
      assert.equal(P.topH % 2, 0);
      assert.equal(P.navH % 2, 0);
      assert.equal(P.infoH % 2, 0);
      assert.equal(P.videoH % 2, 0);
      assert.equal(P.sheetH % 2, 0);
      assert.equal(P.sheetVideoH % 2, 0);
      assert.equal(P.topH + P.videoH + P.infoH + P.navH, P.pH);
      assert.equal(P.topH + P.sheetVideoH + P.sheetH, P.pH);
      const S = layoutStyles(L);
      assert.ok(S.pt.ptFullCanvas.transform.includes('rotate(90deg)'));
      assert.equal(S.pt.ptFullCanvas.transform.includes('.5px'), false);
      assert.deepEqual(S.boxes.ptMain, P.videoBox);
      assert.deepEqual(S.boxes.ptSheet, P.videoBoxSheet);
    }

    assert.equal(vs.shouldShowModePicker(vs.DEFAULT_VIDEO_SETTINGS), true);
    assert.equal(vs.shouldShowModePicker({ uiModeChosen: true }), true, 'upgraded user without modePickerVersion must see picker once');
    assert.equal(vs.shouldShowModePicker({ uiModeChosen: true, modePickerVersion: '2.0.0' }), true, 'older version user must see picker once');
    assert.equal(vs.shouldShowModePicker({ uiModeChosen: true, modePickerVersion: vs.MODE_PICKER_VERSION }), false, 'user on current version must not see picker again');
    assert.equal(vs.shouldShowModePicker({ uiModeChosen: false, modePickerVersion: vs.MODE_PICKER_VERSION }), true);
    assert.equal(vs.shouldShowNetworkNotice(vs.DEFAULT_VIDEO_SETTINGS), true);
    assert.equal(vs.shouldShowNetworkNotice({ networkNoticeVersion: '2.0.0' }), true);
    assert.equal(vs.shouldShowNetworkNotice({ networkNoticeVersion: vs.NETWORK_NOTICE_VERSION }), false);

    // normalizeVideoSettings preserves versioned notice flags and defaults missing ones to ''
    const upgraded = vs.normalizeVideoSettings({ uiMode: 'portrait', uiModeChosen: true, quality: '1080p' });
    assert.equal(upgraded.uiMode, 'portrait');
    assert.equal(upgraded.uiModeChosen, true);
    assert.equal(upgraded.quality, '1080p');
    assert.equal(upgraded.modePickerVersion, '');
    assert.equal(upgraded.networkNoticeVersion, '');
    const seen = vs.normalizeVideoSettings({
      uiMode: 'landscape',
      uiModeChosen: true,
      modePickerVersion: vs.MODE_PICKER_VERSION,
      networkNoticeVersion: vs.NETWORK_NOTICE_VERSION
    });
    assert.equal(seen.modePickerVersion, vs.MODE_PICKER_VERSION);
    assert.equal(seen.networkNoticeVersion, vs.NETWORK_NOTICE_VERSION);
    assert.equal(vs.MODE_PICKER_VERSION, JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version);
    assert.equal(vs.NETWORK_NOTICE_VERSION, JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version);

    assert.equal(vs.isPortraitUi({ uiMode: 'portrait' }), true);
    assert.equal(vs.isPortraitUi({ uiMode: 'landscape' }), false);
    assert.equal(vs.nextUiMode('landscape'), 'portrait');
    assert.equal(vs.nextUiMode('portrait'), 'landscape');
    assert.equal(vs.nextPortraitFilter('portrait_only'), 'all');
    assert.equal(vs.nextPortraitFilter('all'), 'portrait_only');
  });

  await test('play_session: openAudioBgm opens zero-rect audio-only session with CDN fallback', async () => {
    const { openAudioBgm } = await import('../src/services/play_session.js');
    const calls = [];
    const ctx = {
      player: {
        openSession: async (args) => {
          calls.push(args);
          if (calls.length === 1) return { ok: false, error: 'cdn1_fail' };
          return { ok: true };
        }
      }
    };
    const r = await openAudioBgm(ctx, {
      urls: ['https://cdn1.example/a.mp3', 'https://cdn2.example/a.mp3'],
      durationMs: 38000
    });
    assert.equal(r.ok, true);
    assert.equal(calls.length, 2);
    assert.equal(calls[0].video, false);
    assert.deepEqual(calls[0].rect, { x: 0, y: 0, width: 0, height: 0 });
    assert.equal(r.session.audioOnly, true);
    assert.equal(r.session.url, 'https://cdn2.example/a.mp3');
  });

  await test('compliance: all .dy-* classes in index.vue exist in base.less', () => {
    const vue = fs.readFileSync(path.join(ROOT, 'src/pages/index/index.vue'), 'utf8');
    const less = fs.readFileSync(path.join(ROOT, 'src/styles/base.less'), 'utf8');
    const used = new Set();
    for (const m of vue.matchAll(/\bdy-(?:picker|notice|pt|cmt|state)-[a-z0-9-]+\b/g)) used.add(m[0]);
    const defined = new Set();
    for (const m of less.matchAll(/\.(dy-(?:picker|notice|pt|cmt|state)-[a-z0-9-]+)\b/g)) defined.add(m[1]);
    const missing = [...used].filter((c) => !defined.has(c));
    assert.deepEqual(missing, [], `missing classes in base.less: ${missing.join(', ')}`);

    // Verify startup modal copy, holeVisible guard, and sequential one-time flow
    assert.ok(vue.indexOf("onPickUiMode('landscape')") < vue.indexOf("onPickUiMode('portrait')"), 'landscape option should be shown first as recommended');
    assert.ok(vue.includes('竖屏无个性化推荐，是无法解决的底层问题'), 'portrait limitation notice must be explicit');
    assert.ok(vue.includes('PenXray'), 'network notice must recommend PenXray');
    assert.ok(vue.includes('封禁或限速抖音'), 'network notice must mention school network blocking/throttling');
    assert.ok(vue.includes('if (this.sponsorModalVisible || this.showModePicker || this.showNetworkNotice) return false;'), 'holeVisible must stay false during startup modals');
    assert.ok(vue.includes('shouldShowNetworkNotice(this.settings)'), 'initApp and onPickUiMode must check shouldShowNetworkNotice');
    assert.ok(vue.includes('onDismissNetworkNotice'), 'network notice must have dismiss handler');
  });

  await test('comments: buildEmojiMap, parseCommentTokens, sticker & photo attachments, and cacheRemoteImage', async () => {
    const { buildEmojiMap, parseCommentTokens, normalizeComment } = await import('../src/services/douyin/normalize.js');
    const { cacheRemoteImage, getCachedImagePath, setImageCacher, clearImageMemoryCache } = await import('../src/services/douyin/http.js');

    const emoMap = buildEmojiMap({
      emoji_list: [
        { display_name: '[看]', origin_uri: 'kan.png', emoji_url: { url_list: ['https://p3-pc-sign.douyinpic.com/obj/kan'] } },
        { display_name: '[捂脸]', origin_uri: 'wulian.png', emoji_url: { url_list: ['https://p3-pc-sign.douyinpic.com/obj/wulian'] } }
      ]
    });
    assert.ok(emoMap['[看]'] && emoMap['[看]'].key === 'emo_kan');
    assert.equal(emoMap['[看]'].url, 'https://p3-pc-sign.douyinpic.com/obj/kan');

    const parsed = parseCommentTokens('真不错[看]哈哈[未知][捂脸]', emoMap, (k) => k === 'emo_kan' ? 'file:///tmp/dy_img/emo_kan.png' : '');
    assert.equal(parsed.hasEmoji, true);
    const emoTokens = parsed.tokens.filter((t) => t.type === 'emoji');
    assert.equal(emoTokens.length, 2);
    assert.equal(emoTokens[0].name, '[看]');
    assert.equal(emoTokens[0].src, 'file:///tmp/dy_img/emo_kan.png');
    assert.equal(emoTokens[1].name, '[捂脸]');
    assert.equal(emoTokens[1].src, '');

    const cmt = normalizeComment({
      cid: '9911',
      text: '',
      user: { nickname: '网友', uid: '1', sec_uid: 's1', avatar_thumb: { url_list: ['https://p3.douyinpic.com/a.jpeg'] } },
      sticker: { id_str: '736645', static_url: { url_list: ['https://p26-sign.douyinpic.com/obj/stk1'] } },
      image_list: [{ medium_url: { url_list: ['https://p3.douyinpic.com/1.image', 'https://p3.douyinpic.com/1.jpeg'] } }]
    }, { emojiMap: emoMap });
    assert.equal(cmt.text, '');
    assert.equal(cmt.stickerKey, 'stk_736645');
    assert.equal(cmt.stickerNeedsCache, true);
    assert.equal(cmt.images.length, 1);
    assert.equal(cmt.images[0].src, 'https://p3.douyinpic.com/1.jpeg');
    assert.equal(cmt.images[0].needsCache, false);

    // High-res origin_url & stickerUrls preserved alongside thumbnail fields
    const hiCmt = normalizeComment({
      cid: '7654321098765432109',
      text: '原图测试',
      user: { nickname: '测试', uid: '2', sec_uid: 's2', avatar_thumb: { url_list: ['https://p3.douyinpic.com/a.jpeg'] } },
      sticker: {
        id_str: '88990011',
        static_url: { url_list: ['https://p26.douyinpic.com/stk_static.webp', 'https://p26.douyinpic.com/stk_static.png'] },
        animate_url: { url_list: ['https://p26.douyinpic.com/stk_anim.webp'] }
      },
      image_list: [{
        medium_url: { url_list: ['https://p3.douyinpic.com/med.jpeg'], width: 480, height: 640 },
        origin_url: { url_list: ['https://p3.douyinpic.com/orig.webp', 'https://p3.douyinpic.com/orig.png'], width: 1080, height: 1440 },
        crop_url: { url_list: ['https://p3.douyinpic.com/crop.jpeg'] }
      }]
    }, { emojiMap: emoMap });
    assert.equal(hiCmt.images[0].src, 'https://p3.douyinpic.com/med.jpeg');
    assert.equal(hiCmt.images[0].needsCache, false);
    assert.equal(hiCmt.images[0].originUrl, 'https://p3.douyinpic.com/orig.png');
    assert.ok(hiCmt.images[0].originUrls.indexOf('https://p3.douyinpic.com/orig.png') === 0);
    assert.ok(hiCmt.images[0].originUrls.indexOf('https://p3.douyinpic.com/med.jpeg') >= 0);
    assert.ok(hiCmt.images[0].originKey.length <= 48 && hiCmt.images[0].originKey.indexOf('cimgo_') === 0);
    assert.equal(hiCmt.images[0].width, 1080);
    assert.equal(hiCmt.images[0].height, 1440);
    assert.equal(hiCmt.stickerUrls.length, 3);
    assert.equal(hiCmt.stickerUrls[0], 'https://p26.douyinpic.com/stk_static.png');

    clearImageMemoryCache();
    let calls = 0;
    setImageCacher(async (url, key) => {
      calls++;
      return 'file:///tmp/dy_img/' + key + '.png';
    });
    try {
      const [p1, p2] = await Promise.all([
        cacheRemoteImage('https://p3.douyinpic.com/obj/kan', 'emo_kan'),
        cacheRemoteImage('https://p3.douyinpic.com/obj/kan', 'emo_kan')
      ]);
      assert.equal(calls, 1, 'concurrent requests deduped');
      assert.equal(p1, 'file:///tmp/dy_img/emo_kan.png');
      assert.equal(p2, p1);
      assert.equal(getCachedImagePath('emo_kan'), p1);
    } finally {
      setImageCacher(null);
      clearImageMemoryCache();
    }
  });

  await test('portrait UI audit regressions: tofu strip, IM prefix dedupe, PNG emoji fallback, hot podium & search user clip', async () => {
    const {
      stripEmoji,
      formatImMessageText,
      normalizeHotWords,
      normalizeSearchUsers,
      parseCommentTokens,
      buildEmojiMap
    } = await import('../src/services/douyin/normalize.js');

    // Javanese/Tibetan ornamental tofu chars stripped cleanly while preserving CJK & standard punctuation
    assert.equal(stripEmoji('꧁༺无尽夏༻꧂'), '无尽夏');
    assert.equal(stripEmoji('A·B—C…“好”'), 'A·B—C…“好”');

    // No duplicate [视频] [分享视频]
    assert.equal(
      formatImMessageText({ aweme_id: '123', aweme_title: '[分享视频]冠军点#元旦晚会' }, 8),
      '[分享视频]冠军点#元旦晚会'
    );
    assert.equal(
      formatImMessageText({ aweme_id: '123', aweme_title: '普通视频标题' }, 8),
      '[视频] 普通视频标题'
    );

    // Direct .png emoji URL resolves immediately before async cache finishes
    const pngMap = buildEmojiMap({
      emoji_list: [
        { display_name: '[冷漠]', origin_uri: 'lengmo.png', emoji_url: { url_list: ['https://p3.douyinpic.com/obj/lengmo.png'] } }
      ]
    });
    const parsedPng = parseCommentTokens('什么意思[冷漠]', pngMap);
    const emoTok = parsedPng.tokens.find((t) => t.type === 'emoji');
    assert.ok(emoTok && emoTok.src === 'https://p3.douyinpic.com/obj/lengmo.png');

    // Hot words podium classes
    const hot = normalizeHotWords({
      data: {
        word_list: [
          { word: '热搜第一名非常长标题需要截断测试', label: 4 },
          { word: '热搜第二', label: 3 },
          { word: '热搜第三', label: 1 },
          { word: '热搜第四', label: 0 }
        ]
      }
    });
    assert.equal(hot[0].ptRankCls, 'dy-pt-hot-rank dy-pt-hot-r1');
    assert.equal(hot[1].ptRankCls, 'dy-pt-hot-rank dy-pt-hot-r2');
    assert.equal(hot[2].ptRankCls, 'dy-pt-hot-rank dy-pt-hot-r3');
    assert.equal(hot[3].ptRankCls, 'dy-pt-hot-rank');
    assert.equal(hot[0].badge, '爆');
    assert.ok(hot[0].ptWord.length <= 15);

    // Search users portrait-clipped fields
    const su = normalizeSearchUsers({
      user_list: [{
        user_info: {
          uid: '100',
          sec_uid: 'sec100',
          unique_id: '36863642308',
          nickname: '超级长的抖音测试用户名昵称',
          follower_count: 12345,
          total_favorited: 67890
        }
      }]
    });
    assert.equal(su.users.length, 1);
    assert.ok(su.users[0].ptNick.length <= 10);
    assert.ok(su.users[0].ptStatsText.length <= 14);
  });

  await test('IM friend streak (火花) & read receipts (已读/未读): protobuf, parseImStreak, imGetReadIndex, imMarkConversationRead, applyImReadReceipts', async () => {
    const {
      compareDecStr,
      parsePbStringMap,
      pbInt,
      pbStr,
      pbBytes,
      pbMapEntry,
      parseProto
    } = await import('../src/services/douyin/protobuf.js');
    const { concatBytes } = await import('../src/services/douyin/utf8.js');
    const {
      parseImStreak,
      applyImReadReceipts,
      isConvLastMsgRead
    } = await import('../src/services/douyin/normalize.js');
    const { DouyinClient } = await import('../src/services/douyin/client.js');
    const { setHttpTransport } = await import('../src/services/douyin/http.js');

    // 64-bit decimal comparison without BigInt
    assert.equal(compareDecStr('7723460936589772345', '7723460936589772344'), 1);
    assert.equal(compareDecStr('7723460936589772345', '7723460936589772345'), 0);
    assert.equal(compareDecStr('999', '1000'), -1);

    // parsePbStringMap roundtrip
    const mapBytes = parseProto(concatBytes([
      pbMapEntry(11, 'a:consecutive_chat_data', '{"flame_infos":[{"days":93}]}'),
      pbMapEntry(11, 'other', 'v2')
    ]));
    const decodedMap = parsePbStringMap(mapBytes[11]);
    assert.equal(decodedMap['a:consecutive_chat_data'], '{"flame_infos":[{"days":93}]}');
    assert.equal(decodedMap.other, 'v2');

    // parseImStreak states & switch-off
    const now = 1798250000;
    const convWithFlame = {
      coreInfo: {
        ext: {
          'a:consecutive_chat_data': JSON.stringify({
            flame_infos: [
              { start: 1798214400, end: 1798300799, days: 93, level: 'normal', state: 1, text: '' }
            ]
          })
        }
      },
      settingInfo: { ext: {} }
    };
    const st = parseImStreak(convWithFlame, now);
    assert.ok(st && st.days === 93 && st.text === '93' && st.iconKey === 'normal' && st.colorCls === 'dy-spark-normal');

    const convPurple = {
      coreInfo: {
        ext: {
          'a:consecutive_chat_data': JSON.stringify({
            flame_infos: [{ start: 1, end: 9999999999, days: 120, level: 'purple', state: 1 }]
          })
        }
      }
    };
    assert.equal(parseImStreak(convPurple, now).iconKey, 'purple');

    const convGray = {
      coreInfo: {
        ext: {
          'a:consecutive_chat_data': JSON.stringify({
            flame_infos: [{ start: 1, end: 9999999999, days: 5, level: 'normal', state: 2 }]
          })
        }
      }
    };
    assert.equal(parseImStreak(convGray, now).iconKey, 'gray');

    const convRecover = {
      coreInfo: {
        ext: {
          'a:consecutive_chat_data': JSON.stringify({
            flame_infos: [{ start: 1, end: 9999999999, days: 0, level: 'normal', state: 3 }]
          })
        }
      }
    };
    assert.equal(parseImStreak(convRecover, now).text, '重燃中');

    const convSwitchOff = Object.assign({}, convWithFlame, {
      settingInfo: { ext: { 'a:consecutive_conv_switch_off': '1' } }
    });
    assert.equal(parseImStreak(convSwitchOff, now), null);

    // applyImReadReceipts + isConvLastMsgRead
    const msgs = [
      { key: 'm1', kind: 'text', isMe: true, serverMessageId: '1001', indexInConversationStr: '1000010', readReceiptText: '', readReceiptShowAvatar: false, readReceiptUnread: false },
      { key: 'm2', kind: 'text', isMe: false, serverMessageId: '1002', indexInConversationStr: '1000020', readReceiptText: '', readReceiptShowAvatar: false, readReceiptUnread: false },
      { key: 'm3', kind: 'text', isMe: true, serverMessageId: '1003', indexInConversationStr: '1000030', readReceiptText: '', readReceiptShowAvatar: false, readReceiptUnread: false }
    ];
    const readOut = applyImReadReceipts(msgs, {
      selfUid: '999',
      isGroup: false,
      readIndexes: [{ userId: '888', index: '1000030' }]
    });
    assert.equal(readOut[0].readReceiptText, '');
    assert.equal(readOut[2].readReceiptText, '已读');
    assert.equal(readOut[2].readReceiptShowAvatar, true);
    assert.equal(readOut[2].readReceiptUnread, false);

    const unreadOut = applyImReadReceipts(msgs, {
      selfUid: '999',
      isGroup: false,
      readIndexes: [{ userId: '888', index: '1000025' }]
    });
    assert.equal(unreadOut[2].readReceiptText, '未读');
    assert.equal(unreadOut[2].readReceiptUnread, true);

    const hiddenOut = applyImReadReceipts(msgs, {
      selfUid: '999',
      isGroup: false,
      readIndexes: [{ userId: '888', index: '1000030' }],
      switchData: { current_user_switch: -1 }
    });
    assert.equal(hiddenOut[2].readReceiptText, '');

    assert.equal(
      isConvLastMsgRead({ isGroup: false, lastMessage: { senderUid: '999', indexInConversationStr: '1000030' } }, [{ userId: '888', index: '1000030' }], '999'),
      true
    );
    assert.equal(
      isConvLastMsgRead({ isGroup: false, lastMessage: { senderUid: '888', indexInConversationStr: '1000030' } }, [{ userId: '888', index: '1000030' }], '999'),
      false
    );

    // Client imGetReadIndex (IMCMD 2000) & imMarkConversationRead (IMCMD 2002, bodyField 604)
    const reqs = [];
    setHttpTransport(async (req) => {
      reqs.push(req);
      if (req.url.includes('/v3/conversation/get_read_index')) {
        const pri = concatBytes([pbInt(1, '3534245113896729', true), pbStr(2, 'MS4w_peer'), pbInt(3, '1000030', true)]);
        const respBody = pbBytes(2000, pbBytes(1, pri, true), true);
        const env = concatBytes([pbInt(1, 2000, true), pbInt(3, 0, true), pbBytes(6, respBody, true)]);
        return { status: 200, headersMap: {}, setCookies: [], body: '', buf: env };
      }
      if (req.url.includes('/v3/conversation/mark_read')) {
        const env = concatBytes([pbInt(1, 2002, true), pbInt(3, 0, true), pbBytes(6, pbBytes(2002, new Uint8Array(0), true), true)]);
        return { status: 200, headersMap: {}, setCookies: [], body: '', buf: env };
      }
      return { status: 200, headersMap: {}, setCookies: [], body: '{}', buf: null };
    });
    try {
      const c = new DouyinClient({ cookies: { sessionid: 'sid_im' } });
      const ri = await c.imGetReadIndex({ conversationId: '0:1:3534245113896729:7518425234114905148', conversationShortId: '12345', conversationType: 1 });
      assert.equal(ri.indexes.length, 1);
      assert.equal(ri.indexes[0].userId, '3534245113896729');
      assert.equal(ri.indexes[0].index, '1000030');

      const mr = await c.imMarkConversationRead({ conversationId: '0:1:3534245113896729:7518425234114905148', conversationShortId: '12345', conversationType: 1, ticket: 'tk1' }, { readIndex: '1000030', serverMessageId: '1003' });
      assert.equal(mr.ok, true);
      const mrEnv = parseProto(reqs[1].body);
      assert.equal(mrEnv[1].num, 2002);
      const mrWrap = parseProto(mrEnv[8]);
      assert.ok(mrWrap[604] instanceof Uint8Array, 'mark_read uses RequestBody field 604');
    } finally {
      setHttpTransport(null);
    }
  });

  await test('IM sticker cache routing (WebP/extensionless/static_url priority) & isConvUnread', async () => {
    const { normalizeImMessage, isConvUnread } = await import('../src/services/douyin/normalize.js');

    // Extensionless / WebP sticker must set stickerNeedsCache=true and retain all candidate URLs
    const webpSticker = normalizeImMessage({
      serverMessageId: '77290001',
      messageType: 5,
      senderUid: '20001',
      content: {
        aweType: 501,
        sticker_id: 'stk_9988',
        display_name: '哈哈',
        width: 240,
        height: 240,
        url: { url_list: ['https://p3-im-sign.byteimg.com/tos-cn-i-xxx/a~tplv-obj.awebp', 'https://p9-im-sign.byteimg.com/tos-cn-i-xxx/a~tplv-obj.webp'] }
      }
    }, { selfUid: '10001' });
    assert.equal(webpSticker.kind, 'sticker');
    assert.equal(webpSticker.stickerKey, 'imstk_stk_9988');
    assert.equal(webpSticker.stickerUrls.length, 2);
    assert.equal(webpSticker.stickerSrc, '');
    assert.equal(webpSticker.stickerNeedsCache, true);

    // When already cached on disk, lookupCache returns file:// immediately with stickerNeedsCache=false
    const cachedSticker = normalizeImMessage({
      serverMessageId: '77290002',
      messageType: 5,
      senderUid: '20001',
      content: {
        aweType: 501,
        sticker_id: 'stk_9988',
        url: { url_list: ['https://p3-im-sign.byteimg.com/tos-cn-i-xxx/a~tplv-obj.awebp'] }
      }
    }, {
      selfUid: '10001',
      lookupCache: (k) => (k === 'imstk_stk_9988' ? 'file:///tmp/dy_img/imstk_stk_9988.png' : '')
    });
    assert.equal(cachedSticker.stickerSrc, 'file:///tmp/dy_img/imstk_stk_9988.png');
    assert.equal(cachedSticker.stickerNeedsCache, false);

    // Direct .png in static_url beats animated .webp in url
    const mixedSticker = normalizeImMessage({
      serverMessageId: '77290003',
      messageType: 5,
      senderUid: '10001',
      content: {
        aweType: 507,
        url: { url_list: ['https://p3.douyinpic.com/anim.awebp'] },
        static_url: { url_list: ['https://p3.douyinpic.com/still.png'] }
      }
    }, { selfUid: '10001' });
    assert.equal(mixedSticker.stickerUrl, 'https://p3.douyinpic.com/still.png');
    assert.equal(mixedSticker.stickerSrc, 'https://p3.douyinpic.com/still.png');
    assert.equal(mixedSticker.stickerNeedsCache, false);

    // isConvUnread checks peer index > server readIndex and honors local read watermark
    const unreadConv = {
      settingInfo: { readIndex: '1000020' },
      lastMessage: { senderUid: '20001', indexInConversationStr: '1000025' }
    };
    assert.equal(isConvUnread(unreadConv, '10001', ''), true);
    assert.equal(isConvUnread(unreadConv, '10001', '1000025'), false);
    assert.equal(isConvUnread({
      settingInfo: { readIndex: '1000020' },
      lastMessage: { senderUid: '10001', indexInConversationStr: '1000030' }
    }, '10001', ''), false);
    assert.equal(isConvUnread({
      settingInfo: { readIndex: '0' },
      lastMessage: { senderUid: '20001', indexInConversationStr: '1000030' }
    }, '10001', ''), false);

    // Native dyhttp.c animated WebP extractor present
    const dyhttpSrc = fs.readFileSync(path.join(ROOT, 'native/csrc/dyhttp.c'), 'utf8');
    assert.ok(dyhttpSrc.includes('extract_webp_first_frame'), 'dyhttp.c includes animated WebP first-frame extractor');
  });

  await test('perf: applyImReadReceipts preserves array ref when unchanged, fast varints & dyhttp pool', async () => {
    const { applyImReadReceipts } = await import('../src/services/douyin/normalize.js');
    const { varintEncodeStr, readVarintPair, compareDecStr } = await import('../src/services/douyin/protobuf.js');

    const msgs = [
      { key: '1', isMe: true, kind: 'text', indexInConversationStr: '100', serverMessageId: '501', readReceiptText: '已读', readReceiptShowAvatar: true, readReceiptUnread: false }
    ];
    const unchanged = applyImReadReceipts(msgs, {
      selfUid: '10001',
      isGroup: false,
      readIndexes: [{ userId: '20001', index: '100' }]
    });
    assert.equal(unchanged, msgs, 'applyImReadReceipts must return same array reference when nothing changed');

    // Fast-path + 64-bit exact varint roundtrip
    for (const v of ['0', '1', '127', '128', '16384', '9007199254740991', '7677931333657575461', '18446744073709551615']) {
      const enc = varintEncodeStr(v);
      const dec = readVarintPair(enc, 0);
      assert.equal(dec.str, v, `varint roundtrip mismatch for ${v}`);
      assert.equal(dec.next, enc.length);
    }

    assert.equal(compareDecStr('000123', '123'), 0);
    assert.equal(compareDecStr('7677931333657575461', '7677931333657575460'), 1);
    assert.equal(compareDecStr('99', '100'), -1);

    const dyhttpSrc = fs.readFileSync(path.join(ROOT, 'native/csrc/dyhttp.c'), 'utf8');
    assert.ok(dyhttpSrc.includes('curl_global_init'), 'dyhttp calls curl_global_init');
    assert.ok(dyhttpSrc.includes('curl_share_init'), 'dyhttp shares DNS/TLS cache');
    assert.ok(dyhttpSrc.includes('CURLOPT_XFERINFOFUNCTION'), 'dyhttp supports abortable curl transfers');
    assert.ok(dyhttpSrc.includes('DYIMG_FFMPEG_TIMEOUT_MS'), 'dyhttp enforces ffmpeg conversion timeout');
    assert.ok(dyhttpSrc.includes('cancelCacheImage'), 'dyhttp exports cancelCacheImage');
  });

  await test('fix: pickMfaWays prefers primary mobile_sms_verify, QR MFA honors way, hwModel set', async () => {
    const { DouyinClient, pickMfaWays } = await import('../src/services/douyin/client.js');
    const { setHttpTransport } = await import('../src/services/douyin/http.js');
    const { buildProfile } = await import('../src/services/device_profile.js');

    // Primary mobile must come first when unspecified or both present
    const d0 = pickMfaWays({});
    assert.equal(d0[0].way, 'mobile_sms_verify');
    assert.equal(d0[0].type, '22');
    assert.equal(d0[1].way, 'assist_mobile_sms_verify');
    assert.equal(d0[1].type, '39');

    const dBoth = pickMfaWays({ verify_way_name_list: 'assist_mobile_sms_verify,mobile_sms_verify' });
    assert.equal(dBoth[0].way, 'mobile_sms_verify');
    assert.equal(dBoth[0].type, '22');

    // Only pick assist first when explicitly assist-only
    const dAssistOnly = pickMfaWays({ verify_way_name_list: 'assist_mobile_sms_verify' });
    assert.equal(dAssistOnly[0].way, 'assist_mobile_sms_verify');
    assert.equal(dAssistOnly[0].type, '39');
    assert.equal(dAssistOnly[1].way, 'mobile_sms_verify');

    // sendSmsCodeForQr defaults to mobile_sms_verify + type=22 and checkQrConnect preserves std_verify_way
    const seen = [];
    setHttpTransport(async (req) => {
      seen.push({ url: req.url, body: String(req.body || '') });
      return { status: 200, headersMap: {}, setCookies: [], body: JSON.stringify({ message: 'success', data: {} }) };
    });
    try {
      const cli = new DouyinClient();
      await cli.sendSmsCodeForQr({ encrypt_uid: 'eu1', std_verify_flow_id: 'f1' });
      assert.ok(seen[0].body.indexOf('std_verify_way=mobile_sms_verify') >= 0, 'sendSmsCodeForQr must default to mobile_sms_verify');

      await cli.checkQrConnect('tok1', {
        passport_mfa_retry_tag: '1',
        std_verify_way: 'assist_mobile_sms_verify',
        std_verify_token: 'vt1'
      });
      assert.ok(seen[1].body.indexOf('std_verify_way=assist_mobile_sms_verify') >= 0, 'checkQrConnect must preserve std_verify_way');
    } finally {
      setHttpTransport(null);
    }

    // buildProfile returns accurate hwModel for settings subtitle
    assert.equal(buildProfile({ env: { width: 936, height: 280, model: 'YDPY02' } }).hwModel, 'X7 Pro');
    assert.equal(buildProfile({ env: { width: 960, height: 266, model: 'YDPY01' } }).hwModel, 'X7');
    assert.equal(buildProfile({ env: { width: 960, height: 266, model: 'YDPX6' } }).hwModel, 'X6 Pro');
    assert.equal(buildProfile({ env: { width: 960, height: 266, model: 'YDPP5' } }).hwModel, 'P5');

    // session.c teardown safety checks
    const sessionSrc = fs.readFileSync(path.join(ROOT, 'native/csrc/session/session.c'), 'utf8');
    assert.ok(sessionSrc.includes('skip unref to prevent SIGSEGV'), 'session.c skips unref if stuck != NULL');
    assert.ok(sessionSrc.includes('closing before bin_add'), 'session.c re-checks g_pad_closing before bin_add');
    assert.ok(sessionSrc.includes('sync_state_with_parent failed'), 'session.c drops branch when sync_state_with_parent fails');
  });

  await test('fix: portrait overlay-over-hole geometry & anti-ghosting guards', async () => {
    const { layoutFor, layoutStyles } = await import('../src/services/layout.js');

    const l7 = layoutFor(936, 280);
    const s7 = layoutStyles(l7);
    assert.equal(s7.pt.ptVideoOverlayOverHole.marginTop, '-280px');
    assert.equal(s7.pt.ptVideoOverlayOverHole.width, '280px');
    assert.equal(s7.pt.ptVideoOverlayOverHole.height, l7.portrait.videoH + 'px');
    assert.equal(l7.portrait.videoH, 726);
    assert.equal(s7.pt.ptVideoOverlayOverHole.transform, s7.pt.ptVideoOverlayInner.transform);

    const l6 = layoutFor(960, 266);
    const s6 = layoutStyles(l6);
    assert.equal(s6.pt.ptVideoOverlayOverHole.marginTop, '-266px');
    assert.equal(s6.pt.ptVideoOverlayOverHole.width, '266px');
    assert.equal(s6.pt.ptVideoOverlayOverHole.height, l6.portrait.videoH + 'px');
    assert.equal(l6.portrait.videoH, 750);
    assert.equal(s6.pt.ptVideoOverlayOverHole.transform, s6.pt.ptVideoOverlayInner.transform);

    const vueSrc = fs.readFileSync(path.join(ROOT, 'src/pages/index/index.vue'), 'utf8');
    assert.ok(vueSrc.includes('key="pt-live-hole"'), 'portrait live video must render <video> hole');
    assert.ok(vueSrc.includes('key="pt-sh-hole"'), 'portrait sheet video must render <video> hole');
    assert.ok(!vueSrc.includes(':class="ptActAnimClass"'), 'portrait action rail over transparent hole must not animate');
  });

  await test('fix: IM text/video send protocol, inner rejection checks, token retry, and read-receipt/index sync safety', async () => {
    const { DouyinClient } = await import('../src/services/douyin/client.js');
    const { setHttpTransport } = await import('../src/services/douyin/http.js');
    const { pbInt, pbStr, pbBytes, firstField, strField, numField, idField, asList, parseProto } = await import('../src/services/douyin/protobuf.js');
    const { concatBytes } = await import('../src/services/douyin/utf8.js');
    const { applyImReadReceipts, matchSentImMessageIndex } = await import('../src/services/douyin/normalize.js');

    // 1. imSendTextMessage sends full Douyin Web fields, auto-populates tokens, retries empty identity token & transient empty send response with same clientMsgId
    let secTokenCalls = 0;
    let sendCalls = 0;
    const seenClientIds = [];
    let lastSendReq = null;
    setHttpTransport(async (req) => {
      if (req.url.includes('/passport/safe/get_identity_security_token/')) {
        secTokenCalls++;
        // First call returns empty token; retry with identity_token_force_get_tag=1 succeeds
        if (secTokenCalls === 1) {
          assert.ok(req.url.includes('identity_token_force_get_tag=0'));
          return { status: 200, headersMap: {}, setCookies: [], body: JSON.stringify({ data: {} }), buf: null };
        }
        assert.ok(req.url.includes('identity_token_force_get_tag=1'));
        return {
          status: 200, headersMap: {}, setCookies: [], buf: null,
          body: JSON.stringify({ data: { identity_security_token: 'sec_tok_ok', device_id: '7654321' } })
        };
      }
      if (req.url.includes('/v1/message/send')) {
        sendCalls++;
        lastSendReq = req;
        const env = parseProto(req.body);
        const body = parseProto(firstField(parseProto(firstField(env, 8)), 100));
        seenClientIds.push(strField(firstField(body, 8)));
        if (sendCalls === 1) {
          // Transient empty response -> must retry once with identical clientMsgId
          return { status: 200, headersMap: {}, setCookies: [], body: '', buf: new Uint8Array(0) };
        }
        const sBody = concatBytes([pbInt(1, '7788990011223344', true), pbInt(3, 0, true)]);
        const respEnv = concatBytes([pbInt(3, 0, true), pbBytes(6, pbBytes(100, sBody))]);
        return { status: 200, headersMap: {}, setCookies: [], body: '', buf: respEnv };
      }
      return { status: 200, headersMap: {}, setCookies: [], body: '{}', buf: null };
    });
    try {
      const cli = new DouyinClient({ cookies: { sessionid: 'sid_txt' } });
      const res = await cli.imSendTextMessage({
        conversationId: '0:1:10001:20001',
        conversationShortId: '999888777',
        conversationType: 1,
        ticket: 'tk_old',
        text: '你好呀'
      });
      assert.equal(res.ok, true);
      assert.equal(res.serverMessageId, '7788990011223344');
      assert.equal(sendCalls, 2, 'retried transient empty send response');
      assert.equal(seenClientIds[0], seenClientIds[1], 'retry must reuse identical clientMsgId for idempotency');
      assert.match(res.clientMsgId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
      assert.ok(cli.jar.get('s_v_web_id'), 'ensureImSendTokens generated s_v_web_id');
      assert.ok(cli.jar.get('msToken'), 'ensureImSendTokens generated msToken');
      assert.ok(lastSendReq.url.includes('verifyFp=verify_'), 'verifyFp must be non-empty');

      const sendEnv = parseProto(lastSendReq.body);
      const envHeaders = asList(sendEnv[15]).map((b) => {
        const kv = parseProto(b);
        return [strField(firstField(kv, 1)), strField(firstField(kv, 2))];
      });
      assert.ok(envHeaders.some(([k, v]) => k === 'flow-tag' && v === 'new'), 'flow-tag header present');

      const sendBody = parseProto(firstField(parseProto(firstField(sendEnv, 8)), 100));
      assert.equal(numField(sendBody[6]), 7);
      const ext5 = asList(sendBody[5]).map((b) => {
        const kv = parseProto(b);
        return [strField(firstField(kv, 1)), strField(firstField(kv, 2))];
      });
      assert.ok(ext5.some(([k]) => k === 'im_sdk_client_send_msg_time'), 'field 5 send time present');
      const ext12 = asList(sendBody[12]).map((b) => {
        const kv = parseProto(b);
        return [strField(firstField(kv, 1)), strField(firstField(kv, 2))];
      });
      assert.ok(ext12.some(([k, v]) => k === 's:send_ignore_ticket' && v === 'true'), 's:send_ignore_ticket present');

      // 2. Inner SendMessageResponseBody rejections must NOT return ok=true
      const rejectCases = [
        {
          name: 'check_code with JSON check_message',
          body: concatBytes([pbInt(1, '0', true), pbInt(3, 3, true), pbInt(5, 7180, true), pbStr(6, '{"status_msg":"对方已开启私信隐私保护"}')]),
          expectDesc: '对方已开启私信隐私保护'
        },
        {
          name: 'status=4 (DENY_SEND_MSG) even when check_code=0',
          body: concatBytes([pbInt(1, '0', true), pbInt(3, 4, true), pbInt(5, 0, true)]),
          expectDesc: '对方设置限制，暂无法发送'
        },
        {
          name: 'status=0 but server_message_id=0 (not persisted)',
          body: concatBytes([pbInt(1, '0', true), pbInt(3, 0, true), pbInt(5, 0, true)]),
          expectDesc: '发送被对方隐私或风控限制'
        }
      ];
      for (const tc of rejectCases) {
        setHttpTransport(async (req) => {
          if (req.url.includes('/passport/safe/get_identity_security_token/')) {
            return { status: 200, headersMap: {}, setCookies: [], buf: null, body: JSON.stringify({ data: { identity_security_token: 'tok', device_id: '1' } }) };
          }
          const respEnv = concatBytes([pbInt(3, 0, true), pbBytes(6, pbBytes(100, tc.body))]);
          return { status: 200, headersMap: {}, setCookies: [], body: '', buf: respEnv };
        });
        const r = await cli.imSendTextMessage({
          conversationId: '0:1:10001:20001',
          conversationShortId: '999888777',
          text: '测试拦截'
        });
        assert.equal(r.ok, false, `must reject: ${tc.name}`);
        assert.equal(r.errorDesc, tc.expectDesc, `errorDesc mismatch for ${tc.name}`);
      }
    } finally {
      setHttpTransport(null);
    }

    // 3. applyImReadReceipts must NEVER skip an unindexed newly-sent self message and mark an older message 已读
    const pendingMsgs = [
      { key: 'old1', kind: 'text', isMe: true, serverMessageId: '1001', indexInConversationStr: '5000', readReceiptText: '', readReceiptShowAvatar: false, readReceiptUnread: false },
      { key: 'new2', kind: 'text', isMe: true, serverMessageId: '1002', indexInConversationStr: '', readReceiptText: '未读', readReceiptShowAvatar: false, readReceiptUnread: true }
    ];
    const afterReceipt = applyImReadReceipts(pendingMsgs, {
      selfUid: '999',
      isGroup: false,
      readIndexes: [{ userId: '888', index: '5000' }]
    });
    assert.equal(afterReceipt[0].readReceiptText, '', 'older message must not get 已读 while newer message is pending');
    assert.equal(afterReceipt[1].readReceiptText, '未读', 'newly sent message must remain 未读 until server indexes it');
    assert.equal(afterReceipt[1].readReceiptUnread, true);

    // 4. matchSentImMessageIndex must NEVER steal an older already-claimed self message's index when new message isn't indexed yet
    const nowTs = Date.now();
    const listWithPending = [
      { key: '1001', kind: 'text', isMe: true, serverMessageId: '1001', indexInConversationStr: '5000', timestampMs: nowTs - 60000, bodyText: '早安', readReceiptText: '', readReceiptShowAvatar: false, readReceiptUnread: false },
      { key: '1002', kind: 'text', isMe: true, serverMessageId: '1002', indexInConversationStr: '', timestampMs: nowTs, bodyText: '早安', readReceiptText: '未读', readReceiptShowAvatar: false, readReceiptUnread: true }
    ];
    // Server history only has old message 1001 so far
    const notYetIndexed = matchSentImMessageIndex(listWithPending, [
      { serverMessageId: '1001', indexInConversation: 5000, indexInConversationStr: '5000', senderUid: '999', messageType: 7, timestampMs: nowTs - 60000, content: { text: '早安' } }
    ], '999');
    assert.equal(notYetIndexed.changed, false, 'must NOT overwrite new message with older message index');
    assert.equal(notYetIndexed.items[1].indexInConversationStr, '');
    assert.equal(notYetIndexed.items[1].serverMessageId, '1002');

    // Once server returns message 1002 with index 5001, it backfills cleanly and stays 未读 against peer readIndex=5000
    const indexed = matchSentImMessageIndex(listWithPending, [
      { serverMessageId: '1001', indexInConversation: 5000, indexInConversationStr: '5000', senderUid: '999', messageType: 7, timestampMs: nowTs - 60000, content: { text: '早安' } },
      { serverMessageId: '1002', indexInConversation: 5001, indexInConversationStr: '5001', senderUid: '999', messageType: 7, timestampMs: nowTs, content: { text: '早安' } }
    ], '999');
    assert.equal(indexed.changed, true);
    assert.equal(indexed.items[1].indexInConversationStr, '5001');
    const finalReceipts = applyImReadReceipts(indexed.items, {
      selfUid: '999',
      isGroup: false,
      readIndexes: [{ userId: '888', index: '5000' }]
    });
    assert.equal(finalReceipts[1].readReceiptText, '未读', 'new index 5001 > peer readIndex 5000 must stay 未读');
    const peerReadReceipts = applyImReadReceipts(indexed.items, {
      selfUid: '999',
      isGroup: false,
      readIndexes: [{ userId: '888', index: '5001' }]
    });
    assert.equal(peerReadReceipts[1].readReceiptText, '已读', 'once peer readIndex reaches 5001, shows 已读');
  });

  await test('DM emoji picker items, inline [emoji] rendering, long >48-char messages & matchSentImMessageIndex', async () => {
    const {
      buildEmojiMap,
      buildEmojiPickerItems,
      normalizeImMessage,
      matchSentImMessageIndex
    } = await import('../src/services/douyin/normalize.js');

    const emoMap = buildEmojiMap({
      emoji_list: [
        { display_name: '[微笑]', origin_uri: 'weixiao.png', emoji_url: { url_list: ['https://p3-pc-sign.douyinpic.com/obj/weixiao'] } },
        { display_name: '[捂脸]', origin_uri: 'wulian.png', emoji_url: { url_list: ['https://p3-pc-sign.douyinpic.com/obj/wulian'] } },
        { display_name: '[赞]', origin_uri: 'zan.png', emoji_url: { url_list: ['https://p3.douyinpic.com/obj/zan.png'] } }
      ]
    });

    const pickerItems = buildEmojiPickerItems(emoMap, (key) => (key === 'emo_weixiao' ? 'file:///tmp/dy_img/emo_weixiao.png' : ''));
    assert.equal(pickerItems.length, 3);
    assert.deepEqual(pickerItems.map((x) => x.name), ['[微笑]', '[捂脸]', '[赞]']);
    assert.equal(pickerItems[0].src, 'file:///tmp/dy_img/emo_weixiao.png');
    assert.equal(pickerItems[1].src, '');
    assert.equal(pickerItems[2].src, 'https://p3.douyinpic.com/obj/zan.png');

    // Inline emoji parsing in DM text bubbles
    const msg = normalizeImMessage({
      serverMessageId: '7001',
      indexInConversation: 10,
      indexInConversationStr: '10',
      timestampMs: 1700000000000,
      messageType: 7,
      senderUid: '999',
      content: { aweType: 700, type: 0, text: '你好[微笑][捂脸]' }
    }, {
      selfUid: '999',
      emojiMap: emoMap,
      lookupCache: (key) => (key === 'emo_weixiao' ? 'file:///tmp/dy_img/emo_weixiao.png' : '')
    });
    assert.equal(msg.kind, 'text');
    assert.equal(msg.bodyText, '你好[微笑][捂脸]');
    assert.equal(msg.hasEmoji, true);
    const emoTokens = msg.tokens.filter((t) => t.type === 'emoji');
    assert.equal(emoTokens.length, 2);
    assert.equal(emoTokens[0].name, '[微笑]');
    assert.equal(emoTokens[0].src, 'file:///tmp/dy_img/emo_weixiao.png');
    assert.equal(emoTokens[1].name, '[捂脸]');
    assert.equal(emoTokens[1].src, '');

    // Long >48-char DM must NOT truncate trailing [emoji] token during inline parsing
    const longPrefix = '这是一段超过四十八个字符的非常长的私信测试内容用来验证表情不会在四十八字处被截断啊哈一二三四五六七八九十甲乙丙丁';
    const longRaw = longPrefix + '[捂脸]';
    assert.ok(longRaw.length > 48);
    const longMsg = normalizeImMessage({
      serverMessageId: '7002',
      indexInConversation: 11,
      indexInConversationStr: '11',
      timestampMs: 1700000001000,
      messageType: 7,
      senderUid: '888',
      content: { aweType: 700, type: 0, text: longRaw }
    }, { selfUid: '999', emojiMap: emoMap });
    assert.equal(longMsg.hasEmoji, true);
    assert.equal(longMsg.rawText, longRaw);
    assert.ok(longMsg.tokens.some((t) => t.type === 'emoji' && t.name === '[捂脸]'));

    // Emoji-only message compatibility with matchSentImMessageIndex
    const ts = Date.now();
    const pendingEmoji = [{
      key: 'local_1',
      kind: 'text',
      isMe: true,
      serverMessageId: '',
      indexInConversationStr: '',
      timestampMs: ts,
      bodyText: '[捂脸]',
      hasEmoji: true,
      tokens: [{ tid: 't0', type: 'emoji', name: '[捂脸]', key: 'emo_wulian', url: 'https://p3-pc-sign.douyinpic.com/obj/wulian', src: '' }]
    }];
    const matched = matchSentImMessageIndex(pendingEmoji, [{
      serverMessageId: '7003',
      indexInConversation: 12,
      indexInConversationStr: '12',
      senderUid: '999',
      messageType: 7,
      timestampMs: ts + 500,
      content: { aweType: 700, type: 0, text: '[捂脸]' }
    }], '999');
    assert.equal(matched.changed, true);
    assert.equal(matched.items[0].indexInConversationStr, '12');
    assert.equal(matched.items[0].serverMessageId, '7003');
  });

  await test('IM favorite stickers: imGetFavoriteStickers, normalizeFavoriteStickers & imSendStickerMessage', async () => {
    const { DouyinClient } = await import('../src/services/douyin/client.js');
    const { normalizeFavoriteStickers } = await import('../src/services/douyin/normalize.js');
    const { setHttpTransport } = await import('../src/services/douyin/http.js');
    const { parseProto, firstField, strField, numField, asList, pbInt, pbStr, pbBytes } = await import('../src/services/douyin/protobuf.js');
    const { concatBytes } = await import('../src/services/douyin/utf8.js');

    const cli = new DouyinClient();
    const bigStickerId = '7312345678901234567'; // 19-digit ID (exceeds JS safe integer!)
    const captured = [];

    try {
      setHttpTransport(async (req) => {
        captured.push(req);
        if (req.url.includes('/aweme/v1/web/im/resource/list/aggregation')) {
          return {
            status: 200,
            headersMap: {},
            setCookies: [],
            buf: null,
            body: JSON.stringify({
              status_code: 0,
              custom_sticker_page_list: {
                next_cursor: 30,
                is_completed: false,
                total_counts: 2,
                resources: [{
                  stickers: [
                    {
                      id_str: bigStickerId,
                      display_name: '哈哈',
                      width: 240,
                      height: 240,
                      origin_package_id: 123,
                      sticker_type: 2,
                      animate_url: {
                        uri: 'tos-cn-i-obj/stk1',
                        url_list: ['https://p3-sign.douyinpic.com/obj/stk1_anim']
                      },
                      static_url: {
                        uri: 'tos-cn-i-obj/stk1_s',
                        url_list: ['https://p3-sign.douyinpic.com/obj/stk1_static.png']
                      }
                    },
                    // Duplicate ID should be deduped
                    {
                      id_str: bigStickerId,
                      display_name: '重复',
                      animate_url: { url_list: ['https://p3-sign.douyinpic.com/obj/dup'] }
                    },
                    {
                      id_str: '7312345678901234568',
                      display_name: '',
                      width: 180,
                      height: 180,
                      animate_url: {
                        uri: 'tos-cn-i-obj/stk2',
                        url_list: ['https://p3-sign.douyinpic.com/obj/stk2']
                      }
                    }
                  ]
                }]
              }
            })
          };
        }
        if (req.url.includes('/passport/safe/get_identity_security_token/')) {
          return {
            status: 200,
            headersMap: {},
            setCookies: [],
            buf: null,
            body: JSON.stringify({ data: { identity_security_token: 'tok_stk', device_id: '42' } })
          };
        }
        if (req.url.includes('/v1/message/send')) {
          const sendCalls = captured.filter((c) => c.url.includes('/v1/message/send'));
          if (sendCalls.length === 1) {
            // Transient empty response triggers retry with same clientMsgId
            return { status: 200, headersMap: {}, setCookies: [], body: '', buf: new Uint8Array(0) };
          }
          const respBody = concatBytes([pbInt(1, '9000123456789012345', true), pbInt(3, 0, true), pbInt(5, 0, true)]);
          const respEnv = concatBytes([pbInt(3, 0, true), pbBytes(6, pbBytes(100, respBody))]);
          return { status: 200, headersMap: {}, setCookies: [], body: '', buf: respEnv };
        }
        return { status: 404, headersMap: {}, setCookies: [], body: '', buf: null };
      });

      // 1. imGetFavoriteStickers request + signature
      const favRes = await cli.imGetFavoriteStickers({ cursor: 0, pageSize: 30 });
      const favReq = captured.find((c) => c.url.includes('/aweme/v1/web/im/resource/list/aggregation'));
      assert.ok(favReq, 'aggregation endpoint requested');
      assert.ok(favReq.url.includes('aid=1128'), 'aid=1128 present');
      assert.ok(favReq.url.includes('scenes=CUSTOM_STICKER_PAGE'), 'scenes=CUSTOM_STICKER_PAGE present');
      assert.ok(favReq.url.includes('custom_cursor=0'), 'custom_cursor=0 present');
      assert.ok(favReq.url.includes('custom_page_size=30'), 'custom_page_size=30 present');
      assert.ok(favReq.url.includes('a_bogus='), 'signed with a_bogus');

      // 2. normalizeFavoriteStickers parsing, dedupe, newest-first order & cache key
      const norm = normalizeFavoriteStickers(favRes, (k) => (k === 'imstk_' + bigStickerId ? 'file:///tmp/dy_img/stk1.png' : ''));
      assert.equal(norm.stickers.length, 2, 'duplicate sticker ID must be deduped');
      assert.equal(norm.nextCursor, 30);
      assert.equal(norm.isCompleted, false);
      assert.equal(norm.totalCount, 2);
      // Reversed to newest-first: stk2 (newer) at index 0, bigStickerId (older) at index 1
      assert.equal(norm.stickers[0].id, '7312345678901234568');
      assert.equal(norm.stickers[0].src, '');
      assert.equal(norm.stickers[0].needsCache, true);
      assert.equal(norm.stickers[1].id, bigStickerId);
      assert.equal(norm.stickers[1].key, 'imstk_' + bigStickerId);
      assert.equal(norm.stickers[1].src, 'file:///tmp/dy_img/stk1.png');
      assert.equal(norm.stickers[1].needsCache, false);
      assert.equal(norm.stickers[1].displayName, '哈哈');

      // 3. imSendStickerMessage protobuf msgType=5, aweType=501, unquoted 19-digit image_id, idempotent retry
      const sendRes = await cli.imSendStickerMessage({
        conversationId: '0:1:10001:20001',
        conversationShortId: '999888777',
        conversationType: 1,
        idStr: bigStickerId,
        uri: norm.stickers[1].uri,
        urlList: norm.stickers[1].urlList,
        displayName: '哈哈',
        width: 240,
        height: 240,
        packageId: 123,
        aweType: 501
      });
      assert.equal(sendRes.ok, true);
      assert.equal(sendRes.serverMessageId, '9000123456789012345');

      const sendReqs = captured.filter((c) => c.url.includes('/v1/message/send'));
      assert.equal(sendReqs.length, 2, 'transient empty response should trigger 1 idempotent retry');
      const parseSendBody = (raw) => {
        const env = parseProto(raw);
        const reqBody = parseProto(firstField(env, 8));
        return parseProto(firstField(reqBody, 100));
      };
      const b1 = parseSendBody(sendReqs[0].body);
      const b2 = parseSendBody(sendReqs[1].body);
      assert.equal(strField(firstField(b1, 8)), strField(firstField(b2, 8)), 'retry must reuse identical clientMsgId');
      assert.equal(numField(b1[6]), 5, 'protobuf msgType must be 5');
      const contentRaw = strField(firstField(b1, 4));
      assert.ok(contentRaw.includes('"image_id":' + bigStickerId + ','), 'image_id must be unquoted exact 19-digit integer');
      assert.ok(contentRaw.includes('"aweType":501'), 'aweType must be 501');
      assert.ok(contentRaw.includes('"display_name":"哈哈"'), 'display_name preserved');
      const ext12 = asList(b1[12]).map((entry) => {
        const kv = parseProto(entry);
        return [strField(firstField(kv, 1)), strField(firstField(kv, 2))];
      });
      assert.ok(ext12.some(([k, v]) => k === 's:send_ignore_ticket' && v === 'true'), 's:send_ignore_ticket present');

      // 4. Inner rejection check on imSendStickerMessage
      setHttpTransport(async (req) => {
        if (req.url.includes('/passport/safe/get_identity_security_token/')) {
          return { status: 200, headersMap: {}, setCookies: [], buf: null, body: JSON.stringify({ data: { identity_security_token: 'tok_stk', device_id: '42' } }) };
        }
        const rejBody = concatBytes([pbInt(1, '0', true), pbInt(3, 3, true), pbInt(5, 7180, true), pbStr(6, '{"status_msg":"暂不支持发送该表情"}')]);
        const rejEnv = concatBytes([pbInt(3, 0, true), pbBytes(6, pbBytes(100, rejBody))]);
        return { status: 200, headersMap: {}, setCookies: [], body: '', buf: rejEnv };
      });
      const rejRes = await cli.imSendStickerMessage({
        conversationId: '0:1:10001:20001',
        conversationShortId: '999888777',
        idStr: bigStickerId,
        uri: 'tos-cn-i-obj/stk1',
        urlList: ['https://p3-sign.douyinpic.com/obj/stk1_anim']
      });
      assert.equal(rejRes.ok, false);
      assert.equal(rejRes.errorDesc, '暂不支持发送该表情');
    } finally {
      setHttpTransport(null);
    }
  });

  await test('spacex: native portrait profile, layout, video rects & zero regression', async () => {
    const { buildProfile, isKnownModelText, playVideoRectsFor } = await import('../src/services/device_profile.js');
    const { buildLayout, layoutStyles } = await import('../src/services/layout.js');

    // Model recognition
    assert.equal(isKnownModelText('RK3562_Y07'), true);
    assert.equal(isKnownModelText('YDPY07'), true);
    assert.equal(isKnownModelText('YDPX7-7'), true);
    assert.equal(isKnownModelText('SpaceX'), true);

    // Build profile from env portrait (568x1210) — SpaceX defaults to rotated landscape (1210x568)
    const sp = buildProfile({ env: { width: 568, height: 1210, model: 'RK3562_Y07' } });
    assert.equal(sp.name, 'spacex');
    assert.equal(sp.hwModel, 'SpaceX');
    assert.equal(sp.nativePortrait, true);
    assert.equal(sp.cfg.width, 568);
    assert.equal(sp.cfg.height, 1210);
    assert.equal(sp.logical.width, 1210);
    assert.equal(sp.logical.height, 568);
    assert.equal(sp.physical.width, 568);
    assert.equal(sp.physical.height, 1210);
    assert.equal(sp.direction, 270);
    assert.equal(sp.transpose, 2);
    assert.equal(sp.planeId, -1);
    assert.equal(sp.panelXOffset, 0);

    // YDPX7-7 must NOT be misclassified as x7p/x7
    const sp2 = buildProfile({ env: { width: 0, height: 0, model: 'YDPX7-7' } });
    assert.equal(sp2.name, 'spacex');
    assert.equal(sp2.cfg.width, 568);
    assert.equal(sp2.cfg.height, 1210);

    // SpaceX dual-mode layout: landscape 1210x568 rotated -90deg; portrait 568x1210 unrotated
    const Lsp = buildLayout(1210, 568, { nativePortraitPanel: true });
    assert.equal(Lsp.nativePortrait, true);
    assert.equal(Lsp.width, 1210);
    assert.equal(Lsp.height, 568);
    assert.ok(Lsp.lsRot && Lsp.lsRot.tx === -321 && Lsp.lsRot.ty === 321);
    assert.equal(Lsp.portrait.pW, 568);
    assert.equal(Lsp.portrait.pH, 1210);
    assert.equal(Lsp.portrait.videoBox.x, 0);
    assert.equal(Lsp.portrait.videoBox.width, 568);
    assert.ok(Lsp.portrait.videoBox.y > 0 && Lsp.portrait.videoBox.height > 400);
    const Ssp = layoutStyles(Lsp);
    assert.equal(Ssp.lsRotInner.transform, 'translate(-321px, 321px) rotate(-90deg)');
    assert.equal(Ssp.pt.ptTopInner.transform, undefined);
    assert.equal(Ssp.pt.ptVideoOverlayInner.transform, undefined);
    assert.equal(Ssp.pt.ptVideoOverlayOverHole.marginTop, '-' + Lsp.portrait.videoH + 'px');

    // Landscape video rects (direction=270, 1210x568 -> 568x1210)
    const rLand = playVideoRectsFor(1280, 720, sp, false, Lsp.douyin.videoBoxWide, false);
    assert.ok(rLand.physical.width > 0 && rLand.physical.width <= 568);
    assert.ok(rLand.physical.height > 0 && rLand.physical.height <= 1210);
    assert.ok(rLand.physical.height > rLand.physical.width);

    // Portrait video rects (direction=0, unrotated 568x1210)
    const rVert = playVideoRectsFor(720, 1280, sp, false, Lsp.portrait.videoBox, true);
    assert.ok(rVert.physical.width > 0 && rVert.physical.width <= 568);
    assert.ok(rVert.physical.height > 0 && rVert.physical.height <= 1210);
    assert.ok(rVert.physical.height > rVert.physical.width);

    const rHoriz = playVideoRectsFor(1280, 720, sp, false, Lsp.portrait.videoBox, true);
    assert.ok(rHoriz.physical.width > 0 && rHoriz.physical.width <= 568);
    assert.ok(rHoriz.physical.width > rHoriz.physical.height);

    // Zero regression for X6 Pro / X7 / X7 Pro / P5
    const x6 = buildProfile({ env: { width: 960, height: 266, model: 'YDPX6' } });
    assert.equal(x6.nativePortrait, false);
    assert.equal(x6.physical.width, 266);
    assert.equal(x6.physical.height, 960);
    const x7p = buildProfile({ env: { width: 936, height: 280, model: 'YDPY02' } });
    assert.equal(x7p.nativePortrait, false);
    assert.equal(x7p.physical.width, 280);
    assert.equal(x7p.physical.height, 936);
  });

  await test('spacex UI audit fixes: slot order, holeVisible guards, author fallback & dy-sx CSS hygiene', async () => {
    const { normalizeAweme } = await import('../src/services/douyin/normalize.js');
    const vue = fs.readFileSync(path.join(__dirname, '../src/pages/index/index.vue'), 'utf8');
    const less = fs.readFileSync(path.join(__dirname, '../src/styles/base.less'), 'utf8');

    // 1. Native portrait drawer renders video slot BEFORE sheet slot (Top -> Video -> Sheet)
    const npVideoIdx = vue.indexOf('v-if="showDrawer && isNativePortrait"');
    const sheetIdx = vue.indexOf('<!-- Slot 1 (Sheet Mode): Bottom Sheet Comments / Share -->');
    assert.ok(npVideoIdx > 0 && sheetIdx > 0 && npVideoIdx < sheetIdx, 'native portrait video slot must precede sheet');

    // 2. holeVisible blocks all top-level modals including loginModal & cmtImgViewer
    const hvStart = vue.indexOf('holeVisible() {');
    const hvBlock = vue.slice(hvStart, hvStart + 420);
    assert.ok(hvBlock.includes('this.loginModal.visible'), 'holeVisible must guard loginModal');
    assert.ok(hvBlock.includes('this.cmtImgViewer.visible'), 'holeVisible must guard cmtImgViewer');
    assert.ok(hvBlock.includes('this.sponsorModalVisible'), 'holeVisible must guard sponsorModalVisible');

    // 3. Landscape splash binds .dy-sx-splash and dyDrawerIn does not start at opacity: 0
    assert.ok(vue.includes("isRotatedLandscape ? 'dy-splash-page dy-sx-splash'"), 'splash-land must bind dy-sx-splash');
    const dInStart = less.indexOf('@keyframes dyDrawerIn');
    const dInBlock = less.slice(dInStart, dInStart + 180);
    assert.ok(!dInBlock.includes('opacity: 0'), 'dyDrawerIn must not start at opacity: 0');

    // 4. Zero duplicate .dy-sx-* selectors and zero vh units inside any .dy-sx-* rule
    const seenSx = new Set();
    const reSx = /^\.(dy-sx-[A-Za-z0-9_-]+)\s*\{([^}]*)\}/gm;
    let m;
    while ((m = reSx.exec(less)) !== null) {
      assert.ok(!seenSx.has(m[1]), 'duplicate selector .' + m[1]);
      seenSx.add(m[1]);
      assert.ok(!/\b\d+(\.\d+)?vh\b/.test(m[2]), 'vh unit inside .' + m[1]);
    }
    assert.ok(seenSx.size >= 150, 'expected full dy-sx override set, got ' + seenSx.size);

    // 5. normalizeAweme handles whitespace/emoji-only nicknames without leaving bare '@'
    const item = normalizeAweme({
      aweme_id: '999000111',
      desc: 'test video',
      author: { nickname: '   \uD83D\uDE00  ', uid: '123' },
      video: { duration: 5000, play_addr: { url_list: ['https://example.com/v.mp4'] } }
    });
    assert.ok(item && item.authorName === '抖音用户', 'emoji/whitespace nickname must fall back');
  });

  await test('quickshade_notify: address builder/parser, conversation mapping, and deduped sync/launch', async () => {
    const {
      QUICKSHADE_BASE_URL,
      DOUYIN_APP_ID,
      buildDouyinMsgAddress,
      parseDouyinLaunchAddress,
      conversationsToQuickShadeItems,
      syncDouyinDmsToQuickShade,
      consumeQuickShadeLaunch,
      resetQuickShadeSyncState
    } = await import('../src/services/quickshade_notify.js');

    assert.equal(QUICKSHADE_BASE_URL, 'http://127.0.0.1:19527');
    assert.equal(DOUYIN_APP_ID, '8002026122400001');

    const addr = buildDouyinMsgAddress('0:1:10001:20001', '20001');
    assert.equal(addr, 'falcon://8002026122400001/index?tab=im&convId=0%3A1%3A10001%3A20001&uid=20001');
    assert.deepEqual(parseDouyinLaunchAddress(addr), {
      tab: 'im',
      convId: '0:1:10001:20001',
      uid: '20001'
    });
    const addrNoUid = buildDouyinMsgAddress('conv_99');
    assert.equal(addrNoUid, 'falcon://8002026122400001/index?tab=im&convId=conv_99');
    assert.deepEqual(parseDouyinLaunchAddress(addrNoUid), {
      tab: 'im',
      convId: 'conv_99',
      uid: ''
    });
    assert.equal(parseDouyinLaunchAddress('falcon://999999/index?tab=im&convId=1'), null);
    assert.equal(parseDouyinLaunchAddress('https://example.com/index?tab=im'), null);
    assert.equal(parseDouyinLaunchAddress('falcon://8002026122400001/index'), null);
    assert.equal(parseDouyinLaunchAddress(''), null);

    // Map mixed view + raw conversations (only unread included, sorted newest first)
    const convs = [
      {
        conversationId: '0:1:100:200',
        peerUid: '200',
        titleText: '阿泽 😀',
        avatar: 'https://p3.douyinpic.com/a.jpeg',
        lastText: '晚上一起刷视频',
        hasUnread: true,
        unreadCount: 2,
        lastMessage: { serverMessageId: 'm_9001', timestampMs: 1735689300000, senderUid: '200' }
      },
      {
        conversationId: '0:1:100:300',
        peerUid: '300',
        titleText: '已读好友',
        lastText: 'ok',
        hasUnread: false,
        lastMessage: { serverMessageId: 'm_9002', timestampMs: 1735689350000, senderUid: '300' }
      },
      {
        conversationId: '0:1:100:400',
        participants: [{ uid: '100', secUid: 's1' }, { uid: '400', secUid: 's4' }],
        settingInfo: { readIndex: '100' },
        lastMessage: {
          serverMessageId: 'm_9003',
          indexInConversationStr: '200',
          messageType: 7,
          senderUid: '400',
          timestampMs: 1735689400000,
          content: { text: 'raw unread msg' }
        }
      },
      {
        conversationId: '0:1:100:500',
        participants: [{ uid: '100' }, { uid: '500' }],
        settingInfo: { readIndex: '100' },
        lastMessage: {
          serverMessageId: 'm_9004',
          indexInConversationStr: '300',
          messageType: 7,
          senderUid: '100',
          timestampMs: 1735689500000,
          content: { text: 'sent by self' }
        }
      }
    ];
    const items = conversationsToQuickShadeItems(convs, { selfUid: '100', nowMs: 1735689999000 });
    assert.equal(items.length, 2);
    assert.equal(items[0].id, 'dy_dm_0:1:100:400_m_9003');
    assert.equal(items[0].sender, '抖音私信');
    assert.equal(items[0].body, 'raw unread msg');
    assert.equal(items[0].unreadCount, 1);
    assert.equal(items[0].address, 'falcon://8002026122400001/index?tab=im&convId=0%3A1%3A100%3A400&uid=400');

    assert.equal(items[1].id, 'dy_dm_0:1:100:200_m_9001');
    assert.equal(items[1].appId, '8002026122400001');
    assert.equal(items[1].appName, '抖音');
    assert.equal(items[1].sender, '阿泽');
    assert.equal(items[1].title, '阿泽');
    assert.equal(items[1].body, '晚上一起刷视频');
    assert.equal(items[1].avatar, 'https://p3.douyinpic.com/a.jpeg');
    assert.equal(items[1].timestamp, 1735689300000);
    assert.equal(items[1].unreadCount, 2);
    assert.equal(items[1].address, 'falcon://8002026122400001/index?tab=im&convId=0%3A1%3A100%3A200&uid=200');

    // Sync deduplication + replaceApp batch payload
    resetQuickShadeSyncState();
    const calls = [];
    const mockTransport = async (req) => {
      calls.push(req);
      if (req.url.includes('/api/v1/notify/batch')) {
        return { status: 200, body: JSON.stringify({ ok: true, added: 2, count: 2, seq: 1 }) };
      }
      if (req.url.includes('/api/v1/pending-launch')) {
        return {
          status: 200,
          body: JSON.stringify({
            ok: true,
            pending: {
              appId: '8002026122400001',
              page: 'index',
              address: 'falcon://8002026122400001/index?tab=im&convId=0%3A1%3A100%3A200&uid=200',
              query: 'tab=im&convId=0%3A1%3A100%3A200&uid=200',
              ts: 1735689400000
            }
          })
        };
      }
      return { status: 404, body: '{"ok":false}' };
    };
    const r1 = await syncDouyinDmsToQuickShade(convs, { selfUid: '100', transport: mockTransport });
    assert.equal(r1.ok, true);
    assert.equal(r1.count, 2);
    assert.equal(calls.length, 1);
    const body1 = JSON.parse(calls[0].body);
    assert.equal(body1.appId, '8002026122400001');
    assert.equal(body1.replaceApp, true);
    assert.equal(body1.items.length, 2);

    const r2 = await syncDouyinDmsToQuickShade(convs, { selfUid: '100', transport: mockTransport });
    assert.equal(r2.ok, true);
    assert.equal(r2.skipped, true);
    assert.equal(calls.length, 1);

    // Dedupes unchanged conversations without server timestampMs/lastMsgId even > 120s later
    resetQuickShadeSyncState();
    const noTsCalls = [];
    const noTsTransport = async (req) => {
      noTsCalls.push(req);
      return { status: 200, body: JSON.stringify({ ok: true, added: 1, count: 1 }) };
    };
    const noTsConvs = [{
      conversationId: '0:1:100:500',
      peerUid: '500',
      titleText: '小陈',
      lastText: '在吗',
      unreadCount: 1
    }];
    const n1 = await syncDouyinDmsToQuickShade(noTsConvs, { selfUid: '100', nowMs: 1735689000000, transport: noTsTransport });
    assert.equal(n1.ok, true);
    assert.equal(noTsCalls.length, 1);
    const n1Body = JSON.parse(noTsCalls[0].body);
    assert.equal(n1Body.items[0].id, 'dy_dm_0:1:100:500_0');
    assert.equal(n1Body.items[0].timestamp, 1735689000000);

    // 3 minutes later (well past old 120s TTL) with different nowMs -> must skip
    const prevDateNow = Date.now;
    try {
      Date.now = () => 1735689200000;
      const n2 = await syncDouyinDmsToQuickShade(noTsConvs, { selfUid: '100', nowMs: 1735689200000, transport: noTsTransport });
      assert.equal(n2.ok, true);
      assert.equal(n2.skipped, true);
      assert.equal(noTsCalls.length, 1);
    } finally {
      Date.now = prevDateNow;
    }

    // force: true still re-POSTs even when signature is unchanged
    const n3 = await syncDouyinDmsToQuickShade(noTsConvs, { selfUid: '100', force: true, nowMs: 1735689250000, transport: noTsTransport });
    assert.equal(n3.ok, true);
    assert.equal(n3.skipped, undefined);
    assert.equal(noTsCalls.length, 2);

    // Real content change triggers a new POST
    const n4 = await syncDouyinDmsToQuickShade([{
      conversationId: '0:1:100:500',
      peerUid: '500',
      titleText: '小陈',
      lastText: '新消息',
      unreadCount: 2
    }], { selfUid: '100', nowMs: 1735689260000, transport: noTsTransport });
    assert.equal(n4.ok, true);
    assert.equal(noTsCalls.length, 3);

    const launch = await consumeQuickShadeLaunch({ transport: mockTransport });
    assert.deepEqual(launch, {
      tab: 'im',
      convId: '0:1:100:200',
      uid: '200',
      address: 'falcon://8002026122400001/index?tab=im&convId=0%3A1%3A100%3A200&uid=200'
    });

    const failLaunch = await consumeQuickShadeLaunch({
      transport: async () => { throw new Error('ECONNREFUSED'); }
    });
    assert.equal(failLaunch, null);

    resetQuickShadeSyncState();
  });

  await test('dm_settings: defaults and bgReceive/bootAutoStart linkage normalization', async () => {
    const {
      DM_BG_SETTINGS_KEY,
      DEFAULT_DM_SETTINGS,
      normalizeDmSettings,
      mergeDmSettings,
      loadDmSettings,
      saveDmSettings
    } = await import('../src/services/dm_settings.js');

    assert.equal(DM_BG_SETTINGS_KEY, 'dy_dm_bg_settings');
    assert.deepEqual(DEFAULT_DM_SETTINGS, { bgReceive: false, bootAutoStart: false });
    assert.deepEqual(normalizeDmSettings(null), { bgReceive: false, bootAutoStart: false });
    assert.deepEqual(normalizeDmSettings({ bootAutoStart: true }), { bgReceive: true, bootAutoStart: true });
    assert.deepEqual(normalizeDmSettings({ bgReceive: false, bootAutoStart: true }), { bgReceive: false, bootAutoStart: false });

    assert.deepEqual(mergeDmSettings({ bgReceive: false, bootAutoStart: false }, { bootAutoStart: true }), {
      bgReceive: true,
      bootAutoStart: true
    });
    assert.deepEqual(mergeDmSettings({ bgReceive: true, bootAutoStart: true }, { bgReceive: false }), {
      bgReceive: false,
      bootAutoStart: false
    });
    assert.deepEqual(mergeDmSettings({ bgReceive: true, bootAutoStart: true }, { bootAutoStart: false }), {
      bgReceive: true,
      bootAutoStart: false
    });

    // Storage roundtrip (in-memory fallback in Node)
    const init = await loadDmSettings();
    assert.deepEqual(init, { bgReceive: false, bootAutoStart: false });
    const s1 = await saveDmSettings({ bootAutoStart: true });
    assert.deepEqual(s1, { bgReceive: true, bootAutoStart: true });
    assert.deepEqual(await loadDmSettings(), { bgReceive: true, bootAutoStart: true });
    const s2 = await saveDmSettings({ bgReceive: false });
    assert.deepEqual(s2, { bgReceive: false, bootAutoStart: false });
    assert.deepEqual(await loadDmSettings(), { bgReceive: false, bootAutoStart: false });
  });

  await test('formatImMessageText: image/video/album/sticker/emoji DM previews', async () => {
    const { formatImMessageText } = await import('../src/services/douyin/normalize.js');

    assert.equal(formatImMessageText({ url_list: ['https://p3.douyinpic.com/img.jpeg'] }, 27), '[图片]');
    assert.equal(formatImMessageText({}, 2), '[图片]');
    assert.equal(formatImMessageText({ resource_url: 'https://p3.douyinpic.com/r.jpeg' }, 99), '[图片]');
    assert.equal(formatImMessageText({ origin_url: 'https://p3.douyinpic.com/o.jpeg' }, 99), '[图片]');
    assert.equal(formatImMessageText({ img_url: 'https://p3.douyinpic.com/i.jpeg' }, 99), '[图片]');
    assert.equal(formatImMessageText({ image: { url_list: ['https://p3.douyinpic.com/nested.jpeg'] } }, 99), '[图片]');
    assert.equal(formatImMessageText({ content_title: '精彩瞬间' }, 8), '[视频] 精彩瞬间');
    assert.equal(formatImMessageText({ content_title: '九宫格' }, 77), '[图文] 九宫格');
    assert.equal(formatImMessageText({ display_name: '[赞]' }, 5), '[表情] [赞]');
    assert.equal(formatImMessageText({}, 5), '[表情包]');
  });

  await test('quickshade_notify: health, bg-worker register/unregister helpers', async () => {
    const {
      checkQuickShadeHealth,
      registerDouyinBgWorker,
      unregisterDouyinBgWorker
    } = await import('../src/services/quickshade_notify.js');

    const calls = [];
    const mockTransport = async (req) => {
      calls.push(req);
      if (req.url.endsWith('/api/v1/health')) {
        return { status: 200, body: JSON.stringify({ ok: true, version: '1.2.0' }) };
      }
      if (req.url.endsWith('/api/v1/bg-worker/register')) {
        return { status: 200, body: JSON.stringify({ ok: true, registered: true }) };
      }
      if (req.url.endsWith('/api/v1/bg-worker/unregister')) {
        return { status: 200, body: JSON.stringify({ ok: true, removed: true }) };
      }
      return { status: 404, body: '{"ok":false}' };
    };

    const health = await checkQuickShadeHealth({ transport: mockTransport });
    assert.deepEqual(health, { ok: true, version: '1.2.0' });
    assert.equal(calls[0].method, 'GET');
    assert.equal(calls[0].timeoutMs, 1000);

    const offline = await checkQuickShadeHealth({
      transport: async () => { throw new Error('ECONNREFUSED'); }
    });
    assert.deepEqual(offline, { ok: false, version: '' });

    const workerCfg = {
      cookie: 'sessionid=sid_1; ttwid=tt_1; UIFID_TEMP=uif_1',
      cookies: 'sessionid=sid_1; ttwid=tt_1; UIFID_TEMP=uif_1',
      uifid: 'uif_1',
      imToken: 'tok_1',
      deviceId: '7300000000000000001',
      iid: '4100000000000000001',
      openudid: '0123456789abcdef',
      selfUid: '10001',
      localReadIdxMap: { '0:1:10001:20001': '999' },
      peerNames: { '20001': '阿泽', '20002': '小明' }
    };
    const expectedIcon = '';
    const regRes = await registerDouyinBgWorker(workerCfg, { bootAutoStart: true, transport: mockTransport });
    assert.equal(regRes.ok, true);
    assert.equal(calls[1].method, 'POST');
    assert.equal(calls[1].url, 'http://127.0.0.1:19527/api/v1/bg-worker/register');
    assert.equal(workerCfg.appIcon, undefined, 'registerDouyinBgWorker must not mutate caller workerConfig');
    assert.deepEqual(JSON.parse(calls[1].body), {
      appId: '8002026122400001',
      appIcon: expectedIcon,
      kind: 'douyin_dm',
      enabled: true,
      bootAutoStart: true,
      intervalSec: 45,
      config: Object.assign({}, workerCfg, { appIcon: expectedIcon })
    });

    const regDef = await registerDouyinBgWorker(workerCfg, { transport: mockTransport });
    assert.equal(regDef.ok, true);
    assert.equal(JSON.parse(calls[2].body).bootAutoStart, false);
    assert.equal(JSON.parse(calls[2].body).intervalSec, 45);
    assert.equal(JSON.parse(calls[2].body).appIcon, expectedIcon);
    assert.equal(JSON.parse(calls[2].body).config.appIcon, expectedIcon);
    assert.deepEqual(JSON.parse(calls[2].body).config.peerNames, { '20001': '阿泽', '20002': '小明' });

    const unregRes = await unregisterDouyinBgWorker({ transport: mockTransport });
    assert.equal(unregRes.ok, true);
    assert.equal(calls[3].method, 'POST');
    assert.equal(calls[3].url, 'http://127.0.0.1:19527/api/v1/bg-worker/unregister');
    assert.deepEqual(JSON.parse(calls[3].body), {
      appId: '8002026122400001'
    });

    const offlineReg = await registerDouyinBgWorker(workerCfg, {
      transport: async () => { throw new Error('ECONNREFUSED'); }
    });
    assert.equal(offlineReg.ok, false);
  });

  await test('compliance: no blocked Bootup persistent service and QuickShade worker wiring intact', () => {
    const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/app.json'), 'utf8'));
    assert.equal(Boolean(appJson.services && appJson.services.dmService), false, 'src/app.json must not declare dmService');
    assert.equal(Boolean(appJson.props && Array.isArray(appJson.props.Bootup) && appJson.props.Bootup.includes('dmService')), false, 'src/app.json must not Bootup dmService');

    const pkgJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.equal(Boolean(pkgJson.props && Array.isArray(pkgJson.props.Bootup) && pkgJson.props.Bootup.includes('dmService')), false, 'package.json must not Bootup dmService');

    assert.equal(fs.existsSync(path.join(ROOT, 'src/services/dm_service.js')), false, 'unused src/services/dm_service.js should be removed');

    const qsSrc = fs.readFileSync(path.join(ROOT, 'src/services/quickshade_notify.js'), 'utf8');
    const vueSrc = fs.readFileSync(path.join(ROOT, 'src/pages/index/index.vue'), 'utf8');
    for (const forbidden of ['requestStartDmService', 'setQuickShadeAutoStart', '/api/v1/service/start', '/api/v1/autostart']) {
      assert.equal(qsSrc.includes(forbidden), false, 'quickshade_notify.js must not contain ' + forbidden);
      assert.equal(vueSrc.includes(forbidden), false, 'index.vue must not contain ' + forbidden);
    }
    assert.ok(vueSrc.includes('_buildQuickShadeWorkerConfig()'), 'index.vue must define _buildQuickShadeWorkerConfig');
    assert.ok(vueSrc.includes('registerDouyinBgWorker('), 'index.vue must call registerDouyinBgWorker');
    assert.ok(vueSrc.includes('unregisterDouyinBgWorker('), 'index.vue must call unregisterDouyinBgWorker');
    assert.ok(vueSrc.includes('私信通知（QuickShade）'), 'index.vue must keep QuickShade settings UI');
    assert.ok(vueSrc.includes('后台接收私信'), 'index.vue must keep bg receive toggle');
    assert.ok(vueSrc.includes('开机自启私信模块'), 'index.vue must keep boot auto-start toggle');
  });

  await test('quickshade_notify: resolveDouyinAppIconPath and appIcon propagation', async () => {
    const {
      DOUYIN_DEFAULT_APP_ICON_PATH,
      resolveDouyinAppIconPath,
      resetDouyinAppIconCache,
      conversationsToQuickShadeItems,
      registerDouyinBgWorker
    } = await import('../src/services/quickshade_notify.js');

    const prevFalcon = globalThis.$falcon;
    const prevFileExists = globalThis.fileExists;
    try {
      // 1. Return '' when no $falcon.env and no fileExists (let QuickShade resolve active slot from packages.json)
      delete globalThis.$falcon;
      delete globalThis.fileExists;
      resetDouyinAppIconCache();
      assert.equal(resolveDouyinAppIconPath(), '');
      assert.equal(DOUYIN_DEFAULT_APP_ICON_PATH, '/userdisk/miniapp/data/mini_app/pkg/8002026122400001/a/app_icon_note.png');

      // 1b. Return '' when fileExists returns false for both slots (do not cache fallback slot)
      globalThis.fileExists = () => false;
      resetDouyinAppIconCache();
      assert.equal(resolveDouyinAppIconPath(), '');
      delete globalThis.fileExists;

      // 2. $falcon.env appPath / installPath / pkgPath (with trailing slash normalization)
      globalThis.$falcon = { env: { appPath: '/custom/app/dir/' } };
      resetDouyinAppIconCache();
      assert.equal(resolveDouyinAppIconPath(), '/custom/app/dir/app_icon_note.png');
      // Cached result should stick even if env mutates until cache is reset
      globalThis.$falcon = { env: { installPath: '/other/dir' } };
      assert.equal(resolveDouyinAppIconPath(), '/custom/app/dir/app_icon_note.png');

      resetDouyinAppIconCache();
      assert.equal(resolveDouyinAppIconPath(), '/other/dir/app_icon_note.png');

      globalThis.$falcon = { env: { pkgPath: '/pkg/dir' } };
      resetDouyinAppIconCache();
      assert.equal(resolveDouyinAppIconPath(), '/pkg/dir/app_icon_note.png');

      // 3. global.fileExists picks slot /b/ when /a/ does not exist
      delete globalThis.$falcon;
      globalThis.fileExists = (p) => p === '/userdisk/miniapp/data/mini_app/pkg/8002026122400001/b/app_icon_note.png';
      resetDouyinAppIconCache();
      const bIcon = resolveDouyinAppIconPath();
      assert.equal(bIcon, '/userdisk/miniapp/data/mini_app/pkg/8002026122400001/b/app_icon_note.png');

      // 3b. $falcon.jsapi.global.Global constructor pattern + numeric/object return
      delete globalThis.fileExists;
      globalThis.$falcon = {
        jsapi: {
          global: {
            Global: function () {
              this.fileExists = (p) => p.endsWith('/b/app_icon_note.png') ? { exists: true } : false;
            }
          }
        }
      };
      resetDouyinAppIconCache();
      assert.equal(resolveDouyinAppIconPath(), bIcon);

      // 3c. Un-warmed $falcon without jsapi.global returns '' and does not prematurely cache slot /a/
      globalThis.$falcon = {};
      resetDouyinAppIconCache();
      assert.equal(resolveDouyinAppIconPath(), '');
      globalThis.$falcon = {
        jsapi: {
          global: {
            fileExists: (p) => (p.endsWith('/b/app_icon_note.png') ? 1 : 0)
          }
        }
      };
      assert.equal(resolveDouyinAppIconPath(), bIcon);

      // 4. conversationsToQuickShadeItems includes appIcon on every item
      const items = conversationsToQuickShadeItems([
        {
          conversationId: '0:1:100:200',
          peerUid: '200',
          titleText: '小王',
          lastText: '你好',
          hasUnread: true,
          lastMessage: { serverMessageId: 'm1', timestampMs: 1735689300000 }
        },
        {
          conversationId: '0:1:100:201',
          peerUid: '201',
          titleText: '小李',
          lastText: '在吗',
          hasUnread: true,
          lastMessage: { serverMessageId: 'm2', timestampMs: 1735689400000 }
        }
      ], { selfUid: '100' });
      assert.equal(items.length, 2);
      assert.equal(items[0].appIcon, bIcon);
      assert.equal(items[1].appIcon, bIcon);

      // 5. registerDouyinBgWorker puts resolved appIcon at top-level and config.appIcon
      let sentBody = null;
      const r = await registerDouyinBgWorker({
        cookie: 'sid=1',
        cookies: 'sid=1',
        uifid: 'u1',
        peerNames: { '200': '小王' }
      }, {
        transport: async (req) => {
          sentBody = JSON.parse(req.body);
          return { status: 200, body: '{"ok":true}' };
        }
      });
      assert.equal(r.ok, true);
      assert.equal(sentBody.appIcon, bIcon);
      assert.equal(sentBody.config.appIcon, bIcon);
      assert.equal(sentBody.config.uifid, 'u1');
      assert.equal(sentBody.config.cookies, 'sid=1');
      assert.deepEqual(sentBody.config.peerNames, { '200': '小王' });
    } finally {
      if (prevFalcon === undefined) delete globalThis.$falcon;
      else globalThis.$falcon = prevFalcon;
      if (prevFileExists === undefined) delete globalThis.fileExists;
      else globalThis.fileExists = prevFileExists;
      resetDouyinAppIconCache();
    }
  });

  await test('dm_settings & index.vue: peerNames normalization, persistence, and worker export wiring', async () => {
    const {
      MAX_PEER_NAMES,
      isPlaceholderPeerName,
      normalizePeerNames,
      loadDmMeta,
      saveDmMeta
    } = await import('../src/services/dm_settings.js');

    assert.equal(MAX_PEER_NAMES, 200);
    assert.equal(isPlaceholderPeerName('好友 6729'), true);
    assert.equal(isPlaceholderPeerName('好友6729'), true);
    assert.equal(isPlaceholderPeerName('抖音用户'), true);
    assert.equal(isPlaceholderPeerName('抖音好友'), true);
    assert.equal(isPlaceholderPeerName('抖音私信'), true);
    assert.equal(isPlaceholderPeerName(''), true);
    assert.equal(isPlaceholderPeerName('好友小王'), false);
    assert.equal(isPlaceholderPeerName('阿泽'), false);

    const big = {
      '1001': '阿泽 😀',
      '1002': '好友 6729',
      '1003': '抖音用户',
      'MS4wLjABAAAA_secuid': 'should_skip',
      '1004': '小明'
    };
    for (let i = 0; i < 250; i++) {
      big[String(2000 + i)] = '朋友_' + i;
    }
    const clean = normalizePeerNames(big, MAX_PEER_NAMES);
    assert.equal(Object.keys(clean).length, 200);
    assert.equal(clean['1001'], '阿泽');
    assert.equal(clean['1002'], undefined);
    assert.equal(clean['1003'], undefined);
    assert.equal(clean['MS4wLjABAAAA_secuid'], undefined);
    assert.equal(clean['1004'], '小明');

    await saveDmMeta({ selfUid: '100', localReadIdxMap: { c1: '10' }, peerNames: { '200': '张三', '201': '好友 1234' } });
    const meta = await loadDmMeta();
    assert.equal(meta.selfUid, '100');
    assert.deepEqual(meta.localReadIdxMap, { c1: '10' });
    assert.deepEqual(meta.peerNames, { '200': '张三' });

    const vueSrc = fs.readFileSync(path.join(ROOT, 'src/pages/index/index.vue'), 'utf8');
    assert.ok(vueSrc.includes('cookie: cookie'), 'index.vue must export cookie');
    assert.ok(!vueSrc.includes('cookies: cookie'), 'index.vue must not export duplicate cookies alias');
    assert.ok(vueSrc.includes('uifid: uifid'), 'index.vue must export uifid');
    assert.ok(vueSrc.includes('peerNames: peerNames'), 'index.vue must export peerNames');
    assert.ok(vueSrc.includes('loadDmMeta()'), 'index.vue must restore persisted peerNames via loadDmMeta');
    assert.ok(vueSrc.includes('_collectQuickShadePeerNames()'), 'index.vue must define _collectQuickShadePeerNames');
  });

  await test('play_session: openVideo and openAudioBgm pass cancel check and abort before/on PLAYER_CANCELLED', async () => {
    const { openVideo, openAudioBgm } = await import('../src/services/play_session.js');
    let isCancelled = true;
    let calls = 0;
    const ctx = {
      videoSettings: { quality: '720p' },
      cancelled: () => isCancelled,
      player: {
        openSession: async (args, cancelFn) => {
          calls++;
          if (typeof cancelFn === 'function' && cancelFn()) {
            return { ok: false, code: 'PLAYER_CANCELLED', error: 'cancelled' };
          }
          return { ok: true };
        }
      }
    };
    const item = {
      id: 'bg-test-1',
      durationMs: 10000,
      playUrls: [{ gear: '720p', width: 1280, height: 720, urls: ['https://a.example/0.mp4', 'https://b.example/1.mp4'] }]
    };

    const r1 = await openVideo(ctx, item, {});
    assert.equal(r1.ok, false);
    assert.equal(r1.stage, 'cancel');
    assert.equal(calls, 0);

    // Cancelled right inside openSession (simulates cancel during await getPlayerModule)
    let checks = 0;
    const ctxMid = {
      videoSettings: { quality: '720p' },
      cancelled: () => {
        checks++;
        return checks > 3;
      },
      player: {
        openSession: async (args, cancelFn) => {
          calls++;
          assert.equal(typeof cancelFn, 'function');
          if (cancelFn()) return { ok: false, code: 'PLAYER_CANCELLED', error: 'cancelled' };
          return { ok: true };
        }
      }
    };
    const r2 = await openVideo(ctxMid, item, {});
    assert.equal(r2.ok, false);
    assert.equal(r2.stage, 'cancel');
    assert.equal(calls, 1);

    // Audio BGM cancelled before open
    calls = 0;
    const r3 = await openAudioBgm(ctx, { urls: ['https://cdn1.example/a.mp3'], durationMs: 10000 });
    assert.equal(r3.ok, false);
    assert.equal(r3.stage, 'cancel');
    assert.equal(calls, 0);
  });

  await test('lifecycle: index.vue guards background playback, BGM, timers, and boot recovery', () => {
    const vueSrc = fs.readFileSync(path.join(ROOT, 'src/pages/index/index.vue'), 'utf8');

    // onAppHide unconditionally increments this.gen++ outside if (this.mode === 'play')
    const hideIdx = vueSrc.indexOf('    onAppHide() {');
    const resumeIdx = vueSrc.indexOf('    _resumeAfterAppShow() {');
    assert.ok(hideIdx > 0 && resumeIdx > hideIdx, 'onAppHide and _resumeAfterAppShow must exist');
    const hideBody = vueSrc.slice(hideIdx, resumeIdx);
    const genIncIdx = hideBody.indexOf('this.gen++;');
    const modePlayIdx = hideBody.indexOf("if (this.mode === 'play')");
    assert.ok(genIncIdx > 0 && modePlayIdx > genIncIdx, 'onAppHide must increment this.gen++ unconditionally before mode check');

    // onUnload sets _unloaded = true
    const unloadIdx = vueSrc.indexOf('    onUnload() {');
    assert.ok(unloadIdx > 0);
    const unloadBody = vueSrc.slice(unloadIdx, unloadIdx + 200);
    assert.ok(unloadBody.includes('this._unloaded = true;'), 'onUnload must set _unloaded = true');

    // playItem guards entry, after closeSession, openAudioBgm.then, and after openVideo
    const playIdx = vueSrc.indexOf('    async playItem(item, startMs, dir, opts) {');
    const pollIdx = vueSrc.indexOf('    startPoll(myGen) {');
    assert.ok(playIdx > 0 && pollIdx > playIdx);
    const playBody = vueSrc.slice(playIdx, pollIdx);
    const bgChecks = playBody.match(/this\._isBackground \|\| this\._unloaded/g) || [];
    assert.ok(bgChecks.length >= 6, 'playItem must guard entry, closeSession, BGM, prefetch, and openVideo');
    const stopSyncCalls = playBody.match(/player\.stopSync\(\);/g) || [];
    assert.ok(stopSyncCalls.length >= 2, 'playItem must call player.stopSync() if BGM or video resolves while backgrounded');

    // makeCtx cancelled checks _isBackground and _unloaded
    assert.ok(vueSrc.includes('cancelled: () => this.gen !== myGen || !!this._isBackground || !!this._unloaded'));

    // Boot & tab recovery guards
    assert.ok(vueSrc.includes('this._bootDeferred = true;'), 'deferred boot flag must be set when backgrounded during boot');
    assert.ok(vueSrc.includes("this.feedError === 'DYHTTP_CANCELLED'"), 'onAppShow must recover from DYHTTP_CANCELLED boot');
    assert.ok(vueSrc.includes('startInitialFeedBoot()'), 'index.vue must retain startInitialFeedBoot');
    assert.ok(vueSrc.includes('if (this.gen !== myGen || this._isBackground || this._unloaded) return;'), 'startPoll must guard against background/unload');
    assert.ok(vueSrc.includes('if (this._isBackground || this._unloaded) return;\n      this._photoTimer = setInterval(') || vueSrc.includes('if (this._isBackground || this._unloaded) return;\r\n      this._photoTimer = setInterval('), 'startPhotoTimer must return early when backgrounded');
  });

  await test('x3s: RK3566 CHERRY 800x254 profile, Wayland rect & FFmpeg 4.1.3 compat', async () => {
    const {
      X3S_DEFAULTS,
      ensureProfile,
      isKnownModelText
    } = await import('../src/services/device_profile.js');

    assert.equal(X3S_DEFAULTS.width, 800);
    assert.equal(X3S_DEFAULTS.height, 254);
    assert.equal(X3S_DEFAULTS.panelWidth, 480);
    assert.equal(X3S_DEFAULTS.panelHeight, 800);
    assert.equal(X3S_DEFAULTS.panelXOffset, 0);
    assert.equal(X3S_DEFAULTS.planeId, -1);
    assert.equal(X3S_DEFAULTS.swScale, 0);
    assert.equal(X3S_DEFAULTS.barOverlay, true);

    for (const m of ['CHERRY', 'Rockchip RK3566 CHERRY', 'YDPX3s', 'X3s', 'x3s342']) {
      assert.equal(isKnownModelText(m), true, 'isKnownModelText(' + m + ')');
      const p = buildProfile({ env: { width: 800, height: 480, model: m } });
      assert.equal(p.name, 'x3s');
      assert.equal(p.hwModel, 'X3s');
      assert.equal(p.cfg.width, 800);
      assert.equal(p.cfg.height, 254);
      assert.equal(p.panelXOffset, 0);
      assert.equal(p.planeId, -1);
      assert.equal(p.swScale, 0);
      assert.equal(p.nativePortrait, false);
    }

    for (const env of [
      { width: 800, height: 254, model: 'HaaS UI' },
      { width: 800, height: 254, model: '' }
    ]) {
      const p = buildProfile({ env });
      assert.equal(p.name, 'x3s');
      assert.equal(p.hwModel, 'X3s');
      assert.equal(p.cfg.width, 800);
      assert.equal(p.cfg.height, 254);
      assert.equal(p.panelXOffset, 0);
    }

    // Real X6 Pro firmware reports placeholder 800x480 + "HaaS UI" at boot before native info loads;
    // must default to X6 Pro (960x266), NEVER misdetect as X3s (800x254).
    for (const env of [
      { width: 800, height: 480, model: 'HaaS UI' },
      { width: 480, height: 800, model: 'HaaS UI' }
    ]) {
      const p = buildProfile({ env });
      assert.equal(p.name, 'x6p');
      assert.equal(p.hwModel, 'X6 Pro');
      assert.equal(p.cfg.width, 960);
      assert.equal(p.cfg.height, 266);
      assert.equal(p.panelXOffset, 107);
      assert.equal(p.planeId, 76);
    }

    const pAsync = await ensureProfile({
      env: { width: 800, height: 480, model: 'HaaS UI' },
      override: {},
      getHardwareInfo: async () => ({
        hardwareModel: 'X3s',
        boardModel: 'Rockchip RK3566 CHERRY',
        osBuild: 'x3s342'
      })
    });
    assert.equal(pAsync.name, 'x3s');
    assert.equal(pAsync.hwModel, 'X3s');

    const L = buildLayout(800, 254);
    assert.equal(L.nav + L.douyin.wideLeftW + L.douyin.wideVideoW + L.douyin.wideRightW, 800);
    assert.equal(L.nav + L.douyin.drawerLeftW + L.douyin.drawerVideoW + L.douyin.drawerRightW + L.douyin.drawerW, 800);
    assert.equal(L.nav + L.search.leftW + L.search.rightW, 800);
    assert.equal(L.portrait.topH + L.portrait.videoH + L.portrait.bottomH, 800);

    const pX3s = buildProfile({ env: { width: 800, height: 254, model: 'CHERRY' } });
    for (const [box, portrait] of [
      [L.douyin.videoBoxWide, false],
      [L.douyin.videoBoxDrawer, false],
      [L.douyin.videoBoxFull, false],
      [L.portrait.videoBox, true]
    ]) {
      for (const [vw, vh] of [[1280, 720], [720, 1280]]) {
        const r = playVideoRectsFor(vw, vh, pX3s, false, box, portrait);
        const wlX = Math.max(0, pX3s.logical.width - (r.physical.y + r.physical.height));
        const wlY = Math.max(0, pX3s.panelXOffset + r.physical.x);
        const wlW = Math.max(32, r.physical.height);
        const wlH = Math.max(32, r.physical.width);
        assert.ok(wlX + wlW <= 800 && wlY + wlH <= 254);
        assert.ok(Math.abs(wlX - r.logical.x) <= 2 && Math.abs(wlY - r.logical.y) <= 2);
      }
    }

    const srcHttp = fs.readFileSync(path.join(ROOT, 'native/csrc/source/src_http.c'), 'utf8');
    const srcHttpCode = srcHttp.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '');
    assert.ok(srcHttp.includes('ffmpeg_supports_reconnect_http_error'));
    assert.ok(!/\b(system|popen)\s*\(/.test(srcHttpCode));
    assert.ok(!/\/bin\/sh/.test(srcHttpCode));

    const jsapiP2 = fs.readFileSync(path.join(ROOT, 'native/csrc/jsapi_player2.c'), 'utf8');
    assert.ok(jsapiP2.includes('"Cherry"') && jsapiP2.includes('"YDPX3s"') && jsapiP2.includes('"X3s"'));

    const sessionC = fs.readFileSync(path.join(ROOT, 'native/csrc/session/session.c'), 'utf8');
    assert.ok(sessionC.includes('!g_w.sw_scale && !g_w.use_wayland && has_gst_factory("videocrop")'));
    assert.ok(sessionC.includes('has_gst_factory("avdec_aac")'));
  });

  await test('SpaceX 568x1210 safe-area layout geometry & non-SpaceX isolation', () => {
    const sx = buildProfile({ name: 'spacex' });
    const L = sx.layout;
    assert.equal(L.safeArea.lsLeft, 32);
    assert.equal(L.safeArea.ptBottom, 32);
    assert.equal(L.nav, 120);
    assert.equal(L.contentW, 1090);
    assert.equal(L.nav + L.douyin.wideLeftW + L.douyin.wideVideoW + L.douyin.wideRightW, 1210);
    assert.equal(L.nav + L.douyin.drawerVideoW + L.douyin.drawerRightW + L.douyin.drawerW, 1210);
    assert.deepEqual(L.douyin.videoBoxWide, { x: 360, y: 0, width: 684, height: 568 });
    assert.deepEqual(L.douyin.videoBoxDrawer, { x: 120, y: 0, width: 684, height: 568 });
    assert.equal(L.douyin.barH, 68);
    assert.equal(L.douyin.stageHBar + L.douyin.barH, 568);
    assert.equal(L.portrait.topH, 72);
    assert.equal(L.portrait.navH, 108);
    assert.equal(L.portrait.bodyH, 1030);
    assert.equal(L.portrait.videoH, 914);
    assert.equal(L.portrait.topH + L.portrait.videoH + L.portrait.infoH + L.portrait.navH, 1210);
    assert.deepEqual(L.portrait.videoBox, { x: 0, y: 72, width: 568, height: 914 });
    assert.equal(L.portrait.topH % 2, 0);
    assert.equal(L.portrait.navH % 2, 0);
    assert.equal(L.portrait.bodyH % 2, 0);
    assert.equal(L.portrait.videoH % 2, 0);
    assert.equal(L.portrait.sheetH % 2, 0);

    // Confirm X6 Pro, X7 Pro & X3s unchanged
    for (const [w, h] of [[960, 266], [936, 280], [800, 254]]) {
      const lay = buildLayout(w, h);
      assert.equal(lay.nav, 88);
      assert.equal(lay.portrait.navH, 54);
      assert.equal(lay.douyin.barH, 42);
    }
  });

  await test('Batch 1: storage sync MEMORY + debounced cookie reuse/flush', async () => {
    const storage = await import('../src/services/storage.js');
    const dm = await import('../src/services/dm_settings.js');
    const origFalcon = globalThis.$falcon;
    const savedMap = {};
    let setCalls = 0;
    try {
      globalThis.$falcon = {
        jsapi: {
          storage: {
            getStorage: async ({ key }) => {
              await new Promise((r) => setTimeout(r, 20));
              return { data: savedMap[key] || '' };
            },
            setStorage: async ({ key, data }) => {
              setCalls++;
              await new Promise((r) => setTimeout(r, 25));
              savedMap[key] = data;
            }
          }
        }
      };
      // Sync MEMORY visibility immediately before async setStorage completes
      const pWrite = storage.setString('__b1_sync_key', 'instant_val');
      assert.equal(savedMap.__b1_sync_key, undefined);
      const readBack = await storage.getString('__b1_sync_key', '');
      assert.equal(readBack, 'instant_val');
      await pWrite;
      assert.equal(savedMap.__b1_sync_key, 'instant_val');

      // saveCookiesDebounced + flushPendingCookies
      const baseCalls = setCalls;
      storage.saveCookiesDebounced({ sessionid: 'abc123' }, 5000);
      storage.saveCookiesDebounced({ sessionid: 'abc123' }, 5000); // dedup same JSON
      await storage.flushPendingCookies();
      assert.equal(setCalls, baseCalls + 1);
      const loadedCookies = await storage.loadCookies();
      assert.equal(loadedCookies.sessionid, 'abc123');

      // Concurrent saveDmSettings & saveDmMeta preserve all fields
      await dm.saveDmSettings({ bgReceive: false, bootAutoStart: false });
      const sRes = await Promise.all([
        dm.saveDmSettings({ bgReceive: true }),
        dm.saveDmSettings({ bootAutoStart: true })
      ]);
      assert.equal(sRes[1].bgReceive, true);
      assert.equal(sRes[1].bootAutoStart, true);

      await dm.saveDmMeta({ selfUid: '100', localReadIdxMap: { c1: '10' }, peerNames: { u1: 'Alice' } });
      await Promise.all([
        dm.saveDmMeta({ localReadIdxMap: { c2: '20' } }),
        dm.saveDmMeta({ selfUid: '200' })
      ]);
      const meta = await dm.loadDmMeta();
      assert.equal(meta.selfUid, '200');
      assert.equal(meta.localReadIdxMap.c1, '10');
      assert.equal(meta.localReadIdxMap.c2, '20');
      assert.equal(meta.peerNames.u1, 'Alice');
    } finally {
      globalThis.$falcon = origFalcon;
    }
  });

  await test('Batch 1: http image cache true LRU, long key hashing & cancelAllImageJobs', async () => {
    const http = await import('../src/services/douyin/http.js');
    http.clearImageMemoryCache();
    http.setImageCacher(async (url, safeKey) => 'file:///tmp/dy_img/' + safeKey + '.png');
    try {
      // Long cacheKey (>48 chars) with identical 48-char prefix must produce distinct keys
      const prefix = 'cimg_760012345678901234567890123456789012345678901234_';
      const p1 = await http.cacheRemoteImage('https://example.com/a.jpg', prefix + 'A');
      const p2 = await http.cacheRemoteImage('https://example.com/b.jpg', prefix + 'B');
      assert.ok(p1 && p2 && p1 !== p2, 'Long cache keys must not collide after truncation');

      // True LRU: fill 80 entries, touch k0, add k80 -> k1 should be evicted, k0 retained
      http.clearImageMemoryCache();
      for (let i = 0; i < 80; i++) {
        await http.cacheRemoteImage('https://example.com/' + i + '.jpg', 'lru_' + i);
      }
      assert.ok(http.getCachedImagePath('lru_0'), 'lru_0 should exist and be refreshed');
      await http.cacheRemoteImage('https://example.com/80.jpg', 'lru_80');
      assert.ok(http.getCachedImagePath('lru_0'), 'lru_0 must stay retained after touch');
      assert.equal(http.getCachedImagePath('lru_1'), '', 'lru_1 (least recently used) must be evicted');

      // cancelAllImageJobs clears cleanly without throwing
      await http.cancelAllImageJobs();
    } finally {
      http.setImageCacher(null);
      http.clearImageMemoryCache();
    }
  });

  await test('Batch 1: static guards for Native C & index.vue fixes', () => {
    const sessionC = fs.readFileSync(path.join(ROOT, 'native/csrc/session/session.c'), 'utf8');
    const cmdC = fs.readFileSync(path.join(ROOT, 'native/csrc/session/cmd.c'), 'utf8');
    const srcHttp = fs.readFileSync(path.join(ROOT, 'native/csrc/source/src_http.c'), 'utf8');
    const dyhttpC = fs.readFileSync(path.join(ROOT, 'native/csrc/dyhttp.c'), 'utf8');
    const jsapiP2 = fs.readFileSync(path.join(ROOT, 'native/csrc/jsapi_player2.c'), 'utf8');
    const clockC = fs.readFileSync(path.join(ROOT, 'native/csrc/core/clock.c'), 'utf8');
    const vueSrc = fs.readFileSync(path.join(ROOT, 'src/pages/index/index.vue'), 'utf8');

    assert.ok(sessionC.includes('g_wl_mu'), 'on_bus_sync/teardown protected by g_wl_mu');
    assert.ok(sessionC.includes('g_w.no_direct_http = 1;'), 'direct_http seek switches to FIFO');
    assert.ok(sessionC.includes('pb2_bt_pcm_cached'), 'session uses cached BT probe');
    assert.ok(sessionC.includes('g_wl_api.bus_set_sync_handler(g_w.bus, NULL, NULL, NULL)'), 'teardown clears bus sync handler');
    assert.ok(cmdC.includes('FD_CLOEXEC'), 'cmd.c pipe sets FD_CLOEXEC');
    assert.ok(dyhttpC.includes('FD_CLOEXEC'), 'dyhttp.c pipe sets FD_CLOEXEC');
    assert.ok(dyhttpC.includes('utimensat'), 'dyhttp.c refreshes mtime for true LRU');
    assert.ok(dyhttpC.includes('cancelAllImages'), 'dyhttp.c exports cancelAllImages');
    assert.ok(srcHttp.includes('err-pb2-'), 'src_http.c cleans stale err-pb2-*');
    assert.ok(srcHttp.includes('g_ffmpeg_reconnect_http_err = 0;'), 'src_http.c caches inconclusive ffmpeg probe');
    assert.ok(jsapiP2.includes('(uint64_t)'), 'jsapi_player2.c avoids signed shift UB');
    assert.ok(clockC.includes('pthread_once'), 'clock.c uses pthread_once');

    assert.ok(vueSrc.includes('clearAllTimers()'), 'index.vue defines clearAllTimers');
    assert.ok(vueSrc.includes('cancelAllImageJobs()'), 'index.vue cancels image jobs on hide/unload');
    assert.ok(vueSrc.includes('Promise.all([\n        loadVideoSettings(),') || vueSrc.includes('Promise.all([\r\n        loadVideoSettings(),'), 'initApp parallelizes storage reads');
    assert.ok(vueSrc.includes('this.play && (this.play.session || this._openingPlay)'), 'IME open guards _openingPlay');
    assert.ok(vueSrc.includes('VIDEO_RECT_ANIM_STEP_MS = 40;'), 'drawer video rect anim step throttled');
    const qsOrientIdx = vueSrc.indexOf('    async onQuickSwitchOrientation() {');
    const qsOrientEnd = vueSrc.indexOf('    async onToggleUiMode() {');
    assert.ok(qsOrientIdx > 0 && qsOrientEnd > qsOrientIdx);
    const qsOrientBody = vueSrc.slice(qsOrientIdx, qsOrientEnd);
    assert.ok(!qsOrientBody.includes('await saveVideoSettings('), 'onQuickSwitchOrientation must not await saveVideoSettings');
    const toggleUiEnd = vueSrc.indexOf('    async onTogglePortraitFilter() {');
    const toggleUiBody = vueSrc.slice(qsOrientEnd, toggleUiEnd);
    assert.ok(!toggleUiBody.includes('await saveVideoSettings('), 'onToggleUiMode must not await saveVideoSettings');
  });

  await test('2x speed native engine: player/play_session contracts & C safety guards', async () => {
    const ps = await import('../src/services/play_session.js');
    const pl = await import('../src/services/player.js');
    const r1 = await ps.readStatus({
      player: { status: async () => ({ ok: true, state: 'playing', positionMs: 1000, durationMs: 10000 }) }
    });
    assert.equal(r1.rate, 1);
    const r2 = await ps.readStatus({
      player: { status: async () => ({ ok: true, state: 'playing', positionMs: 5000, durationMs: 10000, rate: 2 }) }
    });
    assert.equal(r2.rate, 2);
    const missing = await ps.setRate({ player: {} }, 2);
    assert.equal(missing.ok, false);
    assert.equal(missing.code, 'PLAYER_NO_RATE');
    let seen = null;
    const okSet = await ps.setRate({
      player: { setRate: async (r) => { seen = r; return { ok: true, rate: r >= 1.5 ? 2 : 1 }; } }
    }, 2);
    assert.equal(seen, 2);
    assert.equal(okSet.ok, true);
    assert.equal(okSet.rate, 2);

    pl.resetPlayerModuleCache();
    assert.equal(pl.setRateSync(2), false);
    const unloaded = await pl.setRate(2);
    assert.equal(unloaded.ok, false);
    assert.equal(unloaded.code, 'PLAYER_NO_RATE');

    const sessionH = fs.readFileSync(path.join(ROOT, 'native/csrc/session/session.h'), 'utf8');
    const sessionC = fs.readFileSync(path.join(ROOT, 'native/csrc/session/session.c'), 'utf8');
    const jsapiC = fs.readFileSync(path.join(ROOT, 'native/csrc/jsapi_player2.c'), 'utf8');
    assert.match(sessionH, /int\s+pb2_session_set_rate\s*\(\s*int\s+rate_q100\s*\)/);
    assert.match(jsapiC, /X\("setRate",\s*js_set_rate,\s*1\)/);
    assert.match(sessionC, /gst_mini_object_make_writable/);
    assert.match(sessionC, /gst_buffer_get_meta/);
    assert.match(sessionC, /gst_buffer_add_meta/);
    assert.match(sessionC, /gst_video_crop_meta_api_get_type/);
    assert.match(sessionC, /gst_video_crop_meta_get_info/);
    assert.ok(!/dlsym\([^)]*"gst_buffer_get_video_crop_meta"/.test(sessionC), 'must not dlsym header macro gst_buffer_get_video_crop_meta');
    assert.ok(!/dlsym\([^)]*"gst_buffer_add_video_crop_meta"/.test(sessionC), 'must not dlsym header macro gst_buffer_add_video_crop_meta');
    assert.match(sessionC, /audio\/x-raw,format=S16LE,rate=48000,channels=2/);
    assert.match(sessionC, /on_video_rate_probe/);
    assert.match(sessionC, /on_audio_rate_probe/);
    assert.match(sessionC, /pb2_rate_reset\(1\)/);
    assert.match(sessionC, /pb2_rate_pos_to_media_ms/);
    assert.match(sessionC, /_Static_assert\(offsetof\(pb2_probe_info_t, data\) == 16/);
    assert.ok(!/audio\/x-raw,rate=48000,channels=2/.test(sessionC), 'all audio caps must specify format=S16LE');

    const mainSo = fs.readFileSync(path.join(ROOT, 'libs/libjsapi_player2.so'));
    for (const sub of ['arm64', 'arm64-y01_1', 'arm64-y01', 'arm64-y02_1', 'arm64-y02', 'arm64-y07_1', 'arm64-y07', 'y07']) {
      assert.ok(mainSo.equals(fs.readFileSync(path.join(ROOT, 'libs', sub, 'libjsapi_player2.so'))), 'mirror match ' + sub);
    }
  });

  await test('2x speed gesture & UI: lock/unlock state machine, click suppression & multi-model prompts', async () => {
    const sg = await import('../src/services/speed_gesture.js');
    assert.equal(sg.canUseSpeed2x({ mode: 'play', itemId: '1', isImages: false, playState: 'playing', hasModal: false }), true);
    assert.equal(sg.canUseSpeed2x({ mode: 'play', itemId: '1', isImages: true, playState: 'playing', hasModal: false }), false);
    assert.equal(sg.canUseSpeed2x({ mode: 'play', itemId: '1', isImages: false, playState: 'paused', hasModal: false }), false);
    assert.equal(sg.speedPromptTexts({ pressing: true, pressMode: 'lock', slideReady: false }).promptText, '下滑松手锁定二倍速');
    assert.equal(sg.speedPromptTexts({ pressing: true, pressMode: 'unlock', slideReady: false }).promptText, '下滑松手取消二倍速');

    let now = 10000;
    let tid = 1;
    const timers = new Map();
    const advance = (ms) => {
      now += ms;
      for (const [id, t] of Array.from(timers.entries())) {
        if (t.at <= now) { timers.delete(id); t.fn(); }
      }
    };
    const rates = [];
    const g = sg.createSpeedGesture({
      now: () => now,
      setTimer: (fn, ms) => { const id = tid++; timers.set(id, { fn, at: now + ms }); return id; },
      clearTimer: (id) => timers.delete(id),
      onRateChange: (r) => rates.push(r)
    });
    const ev = (x, y) => ({ changedTouches: [{ pageX: x, pageY: y }] });

    // Hold -> release without sliding down -> 2x then back to 1x, click suppressed
    g.onTouchStart(ev(200, 100));
    advance(sg.LONG_PRESS_MS);
    assert.deepEqual(rates, [2]);
    const e1 = g.onTouchEnd(ev(200, 105));
    assert.equal(e1.handled, true);
    assert.equal(e1.action, 'released');
    assert.equal(g.isClickSuppressed(), true);
    assert.deepEqual(rates, [2, 1]);

    // Hold -> slide down >= 28 -> lock 2x; next long-press + slide down -> unlock 1x
    advance(500);
    g.onTouchStart(ev(200, 100));
    advance(sg.LONG_PRESS_MS);
    g.onTouchMove(ev(200, 134));
    assert.equal(g.getState().slideReady, true);
    const eLock = g.onTouchEnd(ev(200, 134));
    assert.equal(eLock.action, 'locked');
    assert.equal(g.getState().locked, true);
    assert.equal(g.getState().rate, 2);

    advance(500);
    g.onTouchStart(ev(200, 100));
    advance(sg.LONG_PRESS_MS);
    assert.equal(g.getState().pressMode, 'unlock');
    const eUnlock = g.onTouchEnd(ev(200, 136));
    assert.equal(eUnlock.action, 'unlocked');
    assert.equal(g.getState().locked, false);
    assert.equal(g.getState().rate, 1);

    // Locked -> switch to next video reset() forces 1x
    advance(500);
    g.onTouchStart(ev(200, 100));
    advance(sg.LONG_PRESS_MS);
    g.onTouchEnd(ev(200, 136));
    assert.equal(g.getState().locked, true);
    const rReset = g.reset();
    assert.equal(rReset.rate, 1);
    assert.equal(g.getState().locked, false);
    assert.equal(g.getState().active, false);

    // Verify Vue template covers prompts and SpaceX / rotated portrait classes
    const vueSrc = fs.readFileSync(path.join(ROOT, 'src/pages/index/index.vue'), 'utf8');
    const sgSrc = fs.readFileSync(path.join(ROOT, 'src/services/speed_gesture.js'), 'utf8');
    assert.ok(sgSrc.includes('下滑松手锁定二倍速') && sgSrc.includes('下滑松手取消二倍速'));
    assert.ok(vueSrc.includes('applyPlaybackRate('), 'index.vue wires applyPlaybackRate');
    assert.ok(vueSrc.includes('dy-speed-card') && vueSrc.includes('dy-sx-speed-card'));
    assert.ok(vueSrc.includes('dy-pt-speed-box') && vueSrc.includes('dy-sx-pt-speed-box'));
    assert.ok(vueSrc.includes('dy-speed-inline') && vueSrc.includes('dy-pt-speed-head'));
    const sgCode = sgSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    assert.ok(!/\?\./.test(sgCode) && !/\?\?/.test(sgCode) && !/\.replaceAll\(/.test(sgCode) && !/\bBigInt\b/.test(sgCode));
  });

  console.log(`\nUnit tests complete: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
