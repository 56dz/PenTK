import { BasePage } from './base-page.js';
import player2 from 'player2';
import { buildProfile, ensureProfile, isKnownModelText, readFalconEnv } from './services/device_profile.js';
import {
  applyAppViewPort,
  dispatchAppHide,
  dispatchAppShow,
  registerViewPortSetter
} from './services/app_lifecycle.js';

let bootEnv = readFalconEnv();
try {
  const hw = player2 && typeof player2.info === 'function' ? player2.info() : null;
  const hwModel = [hw && hw.hardwareModel, hw && hw.boardModel, hw && hw.osBuild]
    .filter((x) => typeof x === 'string' && x.trim())
    .join(' ');
  if (hwModel && !isKnownModelText(bootEnv && bootEnv.model)) {
    bootEnv = Object.assign({}, bootEnv || { width: 0, height: 0, platform: '' }, { model: hwModel });
  }
} catch (e) { /* ignore native probe error at boot */ }

const bootProfile = buildProfile({ env: bootEnv });
const DESIGN_WIDTH = bootProfile.cfg.width;

class App extends $falcon.App {
  constructor() {
    super();
  }

  onLaunch(options) {
    super.onLaunch(options);
    this.setViewPort(DESIGN_WIDTH);
    registerViewPortSetter((w) => {
      this.setViewPort(w);
    }, DESIGN_WIDTH);
    // For devices whose $falcon.env reports generic 800x480 "HaaS UI" (e.g. X3s CHERRY),
    // ensureProfile() resolves native hardware info and updates viewport width if needed.
    ensureProfile().then((p) => {
      if (p && p.cfg && p.cfg.width) {
        applyAppViewPort(p.cfg.width);
      }
    }).catch(() => {});
    $falcon.useDefaultBasePageClass(BasePage);
  }

  onShow() {
    super.onShow();
    dispatchAppShow();
  }

  onHide() {
    super.onHide();
    // Guaranteed cleanup on X6 Pro where page-level onHide/onUnload may not fire
    dispatchAppHide();
  }

  onDestroy() {
    super.onDestroy();
    dispatchAppHide();
  }
}

export default App;
