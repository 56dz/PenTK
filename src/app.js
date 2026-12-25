import { BasePage } from './base-page.js';
import { buildProfile, readFalconEnv } from './services/device_profile.js';
import { dispatchAppHide, dispatchAppShow } from './services/app_lifecycle.js';

const bootProfile = buildProfile({ env: readFalconEnv() });
const DESIGN_WIDTH = bootProfile.cfg.width;

class App extends $falcon.App {
  constructor() {
    super();
  }

  onLaunch(options) {
    super.onLaunch(options);
    this.setViewPort(DESIGN_WIDTH);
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
