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
    assert.equal(L.nav + L.douyin.drawerLeftW + L.douyin.drawerVideoW + L.douyin.drawerRightW + L.douyin.drawerW, 960);
    assert.equal(L.douyin.stageH, 266);
    assert.equal(L.douyin.stageHBar + L.douyin.barH, 266);
    assert.equal(L.douyin.videoBoxWide.height, 266);
    assert.equal(L.douyin.videoBoxDrawer.height, 266);
    const rects = playVideoRectsFor(1280, 720, p, false, L.douyin.videoBoxWide, false);
    assert.ok(rects.physical.width > 0 && rects.physical.height > 0);
    const rectsDrawer = playVideoRectsFor(720, 1280, p, false, L.douyin.videoBoxDrawer, false);
    assert.ok(rectsDrawer.physical.width > 0 && rectsDrawer.physical.height > 0);
  });

  await test('play_session state & end detectors', () => {
    assert.equal(normalizeState('playing'), 'playing');
    assert.equal(normalizeState('stopped'), 'idle');
    assert.equal(normalizeState('mystery'), 'error');
    assert.equal(isStreamEnded({ positionMs: 14500 }, 15000), true);
    assert.equal(isStreamEnded({ positionMs: 5000 }, 15000), false);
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

  console.log(`\nUnit tests complete: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
