// Authentic Douyin Web Edition responsive layout for X6 Pro (960x266) and X7 Pro (936x280).
// Pure functions, Node unit-testable. All returned dimensions are physical design px (setViewPort=width).

export const BASE = { width: 960, height: 266 };
export const NAV_WIDTH = 88;

function round(v) {
  return Math.round(Number(v) || 0);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function buildLayout(width, height) {
  const W = Math.max(320, round(width) || BASE.width);
  const H = Math.max(120, round(height) || BASE.height);

  // Persistent Douyin Web left sidebar (88px) + content shell
  const contentW = W - NAV_WIDTH;
  const padX = 14;
  const gap = 10;
  const availW = Math.max(200, contentW - padX * 2);
  // 4 columns on 960x266 (availW=844 -> cardW=201, thumbH=112)
  const cols = clamp(Math.round((availW + gap) / (210 + gap)), 3, 6);
  const cardW = Math.max(110, Math.floor((availW - gap * cols - 4) / cols));
  const thumbH = Math.max(66, round(cardW * 0.56));

  // Douyin Web Video Theater geometry:
  // Video ALWAYS spans full top-to-bottom height (y=0..H) covering both edges!
  // Floating bottom control bar (barH=42) overlays the bottom of the video on tap and auto-hides after 5s.
  const barH = 42;
  const stageH = H;
  const stageHBar = Math.max(120, H - barH);

  // Wide mode (Comment Drawer closed — default opening screen!)
  const wideLeftW = clamp(round((208 * W) / BASE.width), 160, 240);
  const wideRightW = clamp(round((132 * W) / BASE.width), 116, 152);
  const wideVideoW = Math.max(240, contentW - wideLeftW - wideRightW);
  const wideVideoX = NAV_WIDTH + wideLeftW;

  // Drawer mode (Right Comment / Related Drawer open)
  const drawerW = clamp(round((280 * W) / BASE.width), 240, 300);
  const drawerMainW = Math.max(300, contentW - drawerW);
  const drawerLeftW = clamp(round((164 * W) / BASE.width), 130, 190);
  const drawerRightW = clamp(round((68 * W) / BASE.width), 58, 80);
  const drawerVideoW = Math.max(160, drawerMainW - drawerLeftW - drawerRightW);
  const drawerVideoX = NAV_WIDTH + drawerLeftW;

  const videoBoxWide = { x: wideVideoX, y: 0, width: wideVideoW, height: H };
  const videoBoxDrawer = { x: drawerVideoX, y: 0, width: drawerVideoW, height: H };
  const videoBoxFull = { x: 0, y: 0, width: W, height: H };

  // Portrait 90° vertical grip (optional future toggle)
  const pW = H;
  const pH = W;
  const pTopH = clamp(round((54 * pH) / BASE.width), 46, 62) & ~1;
  const pBottomMin = 240;
  const pVideoIdeal = round((pW * 16) / 9);
  const pVideoH = clamp(pVideoIdeal, 240, Math.max(240, pH - pTopH - pBottomMin)) & ~1;
  const pBottomH = Math.max(180, pH - pTopH - pVideoH);
  const pVideoX = pBottomH;

  // Private message 2-pane
  const msgListW = clamp(round(contentW * 0.30), 190, 280);
  const msgChatW = Math.max(240, contentW - msgListW);

  // Search sub-menu 2-pane (History + Suggest on left, Hot Search board on right)
  const searchLeftW = clamp(round(contentW * 0.46), 300, 440);
  const searchRightW = Math.max(300, contentW - searchLeftW);

  // Horizontal profile page grid (full contentW below top profile banner)
  const mineCols = cols;
  const mineCardW = cardW;
  const mineThumbH = Math.max(62, round(mineCardW * 0.54));

  return {
    width: W,
    height: H,
    nav: NAV_WIDTH,
    contentW: contentW,
    grid: {
      cols: cols,
      cardW: cardW,
      thumbH: thumbH,
      gap: gap,
      padX: padX,
      availW: availW
    },
    mine: {
      cols: mineCols,
      cardW: mineCardW,
      thumbH: mineThumbH
    },
    msg: {
      listW: msgListW,
      chatW: msgChatW
    },
    search: {
      leftW: searchLeftW,
      rightW: searchRightW
    },
    douyin: {
      barH: barH,
      stageH: stageH,
      stageHBar: stageHBar,
      wideMainW: contentW,
      wideLeftW: wideLeftW,
      wideVideoW: wideVideoW,
      wideRightW: wideRightW,
      drawerW: drawerW,
      drawerMainW: drawerMainW,
      drawerLeftW: drawerLeftW,
      drawerVideoW: drawerVideoW,
      drawerRightW: drawerRightW,
      videoBoxWide: videoBoxWide,
      videoBoxDrawer: videoBoxDrawer,
      videoBoxFull: videoBoxFull
    },
    // Keep L.play aligned with wide theater hole for device_profile.js videoArea
    play: {
      left: wideVideoX,
      mid: wideVideoW,
      right: wideRightW,
      videoW: wideVideoW,
      videoH: stageH,
      seekH: barH,
      seekTrackW: Math.max(120, contentW - 24)
    },
    portraitPlay: {
      pw: pW,
      ph: pH,
      topH: pTopH,
      videoH: pVideoH,
      bottomH: pBottomH,
      videoX: pVideoX,
      seekTrackW: Math.max(80, pW - 96)
    }
  };
}

let cachedKey = '';
let cachedLayout = null;

export function layoutFor(width, height) {
  const key = round(width) + 'x' + round(height);
  if (key !== cachedKey) {
    cachedKey = key;
    cachedLayout = buildLayout(width, height);
  }
  return cachedLayout;
}

export function layoutStyles(L) {
  const px = function (n) { return round(n) + 'px'; };
  const D = L.douyin;
  return {
    num: {
      width: L.width,
      height: L.height,
      cols: L.grid.cols,
      cardW: L.grid.cardW,
      thumbH: L.grid.thumbH,
      left: L.play.left,
      mid: L.play.mid,
      right: L.play.right,
      videoW: L.play.videoW,
      videoH: L.play.videoH
    },
    boxes: {
      wide: D.videoBoxWide,
      drawer: D.videoBoxDrawer,
      full: D.videoBoxFull
    },
    page: { width: px(L.width), height: px(L.height) },
    rail: { width: px(L.nav), height: px(L.height) },
    content: { width: px(L.contentW), height: px(L.height) },
    contentInner: { width: px(L.grid.availW) },
    card: { width: px(L.grid.cardW) },
    thumb: { width: px(L.grid.cardW), height: px(L.grid.thumbH) },
    mineCard: { width: px(L.mine.cardW) },
    mineThumb: { width: px(L.mine.cardW), height: px(L.mine.thumbH) },
    msgList: { width: px(L.msg.listW), height: px(L.height) },
    msgChat: { width: px(L.msg.chatW), height: px(L.height) },
    searchLeft: { width: px(L.search.leftW) },
    searchRight: { width: px(L.search.rightW) },
    // Douyin Theater styles:
    // Left info (266px) & Right action stack (266px) stay fixed at full height (zero jump/ghosting).
    // Center video column holds <video> (266px or 224px) + translucent floating .dy-bar (42px) strictly over video!
    theaterMainWide: { width: px(D.wideMainW), height: px(L.height) },
    theaterMainDrawer: { width: px(D.drawerMainW), height: px(L.height) },
    stageLeftWide: { width: px(D.wideLeftW), height: px(L.height) },
    stageLeftDrawer: { width: px(D.drawerLeftW), height: px(L.height) },
    stageCenterWide: { width: px(D.wideVideoW), height: px(L.height) },
    stageCenterDrawer: { width: px(D.drawerVideoW), height: px(L.height) },
    stageVideoWideFull: { width: px(D.wideVideoW), height: px(D.stageH) },
    stageVideoWideBar: { width: px(D.wideVideoW), height: px(D.stageHBar) },
    stageVideoDrawerFull: { width: px(D.drawerVideoW), height: px(D.stageH) },
    stageVideoDrawerBar: { width: px(D.drawerVideoW), height: px(D.stageHBar) },
    stageRightWide: { width: px(D.wideRightW), height: px(L.height) },
    stageRightDrawer: { width: px(D.drawerRightW), height: px(L.height) },
    stageBarWide: { width: px(D.wideVideoW), height: px(D.barH) },
    stageBarDrawer: { width: px(D.drawerVideoW), height: px(D.barH) },
    stageBarFull: { width: px(L.width), height: px(D.barH) },
    seekWide: { width: px(Math.max(120, D.wideVideoW - 20)) },
    seekDrawer: { width: px(Math.max(120, D.drawerVideoW - 16)) },
    seekFull: { width: px(Math.max(120, L.width - 24)) },
    drawer: { width: px(D.drawerW), height: px(L.height) },
    playFull: { width: px(L.width), height: px(L.height) },
    immersiveVideoFull: { width: px(L.width), height: px(D.stageH) },
    immersiveVideoBar: { width: px(L.width), height: px(D.stageHBar) }
  };
}
