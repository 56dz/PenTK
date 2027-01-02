<template>
  <div :class="appRootClass" :style="appRootStyle">
  <div :class="appInnerClass" :style="appInnerStyle">
  <!-- Top-level Portrait QR Login & SMS MFA page (90° vertical grip) -->
  <div v-if="loginModal.visible && isPortraitMode" key="login-pt" class="dy-pt-root">
    <div class="dy-pt-canvas" :style="L.pt.ptFullCanvas">
      <div :class="isNativePortrait ? 'dy-pt-page dy-pt-page-in dy-sx-pt-subpage' : 'dy-pt-page dy-pt-page-in'">
        <div :class="isNativePortrait ? 'dy-pt-topbar dy-sx-pt-topbar' : 'dy-pt-topbar'" :style="ptTopBarStyle">
          <div :class="isNativePortrait ? 'dy-pt-back-btn dy-sx-pt-back-btn' : 'dy-pt-back-btn'" @click="onCloseLogin">
            <image :class="isNativePortrait ? 'dy-pt-back-icon dy-sx-pt-back-icon' : 'dy-pt-back-icon'" :src="icons.back" resize="contain"></image>
            <text :class="isNativePortrait ? 'dy-pt-back-text dy-sx-pt-back-text' : 'dy-pt-back-text'">返回</text>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-toptitle-box dy-sx-pt-toptitle-box' : 'dy-pt-toptitle-box'">
            <text :class="isNativePortrait ? 'dy-pt-toptitle dy-sx-pt-toptitle' : 'dy-pt-toptitle'">{{ loginModal.step === 'mfa' ? (loginModal.mfaTitle || '短信验证') : '扫码登录' }}</text>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-back-spacer dy-sx-pt-back-spacer' : 'dy-pt-back-spacer'"></div>
        </div>
        <scroller class="dy-pt-scroll">
          <div v-if="loginModal.step === 'qr'" class="dy-pt-login-body">
            <div class="dy-pt-login-brand">
              <image :class="isNativePortrait ? 'dy-pt-login-logo dy-sx-pt-login-logo' : 'dy-pt-login-logo'" :src="icons.logo" resize="contain"></image>
              <text :class="isNativePortrait ? 'dy-pt-login-title dy-sx-pt-login-title' : 'dy-pt-login-title'">扫码登录抖音</text>
            </div>
            <div :class="isNativePortrait ? 'dy-pt-qr-box dy-sx-pt-qr-box' : 'dy-pt-qr-box'">
              <image v-if="loginModal.qrPath" :class="isNativePortrait ? 'dy-pt-qr-img dy-sx-pt-qr-img' : 'dy-pt-qr-img'" :src="loginModal.qrPath" resize="contain"></image>
              <text v-if="!loginModal.qrPath" class="dy-pt-qr-wait">{{ loginModal.statusText }}</text>
            </div>
            <text :class="isNativePortrait ? 'dy-pt-login-status dy-sx-pt-login-status' : 'dy-pt-login-status'">{{ loginModal.statusText }}</text>
            <text :class="isNativePortrait ? 'dy-pt-login-hint dy-sx-pt-login-hint' : 'dy-pt-login-hint'">{{ loginModal.hintText }}</text>
            <div class="dy-pt-login-actions">
              <div :class="isNativePortrait ? 'dy-pt-btn dy-pt-btn-block dy-sx-pt-btn' : 'dy-pt-btn dy-pt-btn-block'" @click="onRefreshQr">
                <text :class="isNativePortrait ? 'dy-pt-btn-txt dy-sx-pt-btn-txt' : 'dy-pt-btn-txt'">刷新二维码</text>
              </div>
              <div :class="isNativePortrait ? 'dy-pt-btn dy-pt-btn-dim dy-pt-btn-block dy-sx-pt-btn' : 'dy-pt-btn dy-pt-btn-dim dy-pt-btn-block'" @click="onImportCookie">
                <text :class="isNativePortrait ? 'dy-pt-btn-txt dy-sx-pt-btn-txt' : 'dy-pt-btn-txt'">导入 Cookie</text>
              </div>
            </div>
          </div>
          <div v-if="loginModal.step === 'mfa'" class="dy-pt-login-body">
            <div class="dy-pt-login-brand">
              <image :class="isNativePortrait ? 'dy-pt-login-logo dy-sx-pt-login-logo' : 'dy-pt-login-logo'" :src="icons.logo" resize="contain"></image>
              <text :class="isNativePortrait ? 'dy-pt-login-title dy-sx-pt-login-title' : 'dy-pt-login-title'">{{ loginModal.mfaTitle || '短信二次验证' }}</text>
            </div>
            <text :class="isNativePortrait ? 'dy-pt-login-status dy-sx-pt-login-status' : 'dy-pt-login-status'">{{ loginModal.statusText }}</text>
            <div class="dy-pt-code-box">
              <text class="dy-pt-code-text">{{ loginModal.smsDisplay }}</text>
            </div>
            <div :class="isNativePortrait ? 'dy-pt-btn dy-pt-btn-block dy-sx-pt-btn' : 'dy-pt-btn dy-pt-btn-block'" @click="onSendMfaSms">
              <text :class="isNativePortrait ? 'dy-pt-btn-txt dy-sx-pt-btn-txt' : 'dy-pt-btn-txt'">发送验证码</text>
            </div>
            <div class="dy-pt-keypad-grid">
              <div v-for="k in mfaKeys" :key="'pt-' + k.id" :class="k.ptCls" @click="onMfaKey(k.val)">
                <text class="dy-pt-key-text">{{ k.label }}</text>
              </div>
            </div>
          </div>
        </scroller>
      </div>
    </div>
  </div>

  <!-- Top-level Douyin Web QR Login & SMS MFA page (v-if replacement, no absolute overlays on Falcon) -->
  <div v-else-if="loginModal.visible" key="login-land" :class="isRotatedLandscape ? 'dy-login-page dy-sx-login-page' : 'dy-login-page'">
    <div :class="isRotatedLandscape ? 'dy-login-card dy-sx-login-card' : 'dy-login-card'">
      <div v-if="loginModal.step === 'qr'" :class="isRotatedLandscape ? 'dy-qr-box dy-sx-qr-box' : 'dy-qr-box'">
        <image v-if="loginModal.qrPath" :class="isRotatedLandscape ? 'dy-qr-img dy-sx-qr-img' : 'dy-qr-img'" :src="loginModal.qrPath" resize="contain"></image>
        <text v-if="!loginModal.qrPath" :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">{{ loginModal.statusText }}</text>
      </div>

      <div v-if="loginModal.step === 'qr'" :class="isRotatedLandscape ? 'dy-login-side dy-sx-login-side' : 'dy-login-side'">
        <div class="dy-login-brand">
          <image :class="isRotatedLandscape ? 'dy-login-logo dy-sx-login-logo' : 'dy-login-logo'" :src="icons.logo" resize="contain"></image>
          <text :class="isRotatedLandscape ? 'dy-login-title dy-sx-login-title' : 'dy-login-title'">扫码登录抖音</text>
        </div>
        <text :class="isRotatedLandscape ? 'dy-login-status dy-sx-login-status' : 'dy-login-status'">{{ loginModal.statusText }}</text>
        <text :class="isRotatedLandscape ? 'dy-login-hint dy-sx-login-hint' : 'dy-login-hint'">{{ loginModal.hintText }}</text>
        <div :class="isRotatedLandscape ? 'dy-login-btns dy-sx-login-btns' : 'dy-login-btns'">
          <div :class="isRotatedLandscape ? 'dy-btn dy-btn-first dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-first dy-btn-rose'" @click="onRefreshQr"><text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text'">刷新二维码</text></div>
          <div :class="isRotatedLandscape ? 'dy-btn dy-sx-btn' : 'dy-btn'" @click="onImportCookie"><text :class="isRotatedLandscape ? 'dy-btn-text dy-btn-text-dim dy-sx-btn-text' : 'dy-btn-text dy-btn-text-dim'">导入Cookie</text></div>
          <div :class="isRotatedLandscape ? 'dy-btn dy-sx-btn' : 'dy-btn'" @click="onCloseLogin"><text :class="isRotatedLandscape ? 'dy-btn-text dy-btn-text-dim dy-sx-btn-text' : 'dy-btn-text dy-btn-text-dim'">返回</text></div>
        </div>
      </div>

      <!-- SMS MFA step -->
      <div v-if="loginModal.step === 'mfa'" :class="isRotatedLandscape ? 'dy-login-side dy-sx-login-side' : 'dy-login-side'">
        <div class="dy-login-brand">
          <image :class="isRotatedLandscape ? 'dy-login-logo dy-sx-login-logo' : 'dy-login-logo'" :src="icons.logo" resize="contain"></image>
          <text :class="isRotatedLandscape ? 'dy-login-title dy-sx-login-title' : 'dy-login-title'">{{ loginModal.mfaTitle || '短信二次验证' }}</text>
        </div>
        <text :class="isRotatedLandscape ? 'dy-login-status dy-sx-login-status' : 'dy-login-status'">{{ loginModal.statusText }}</text>
        <div :class="isRotatedLandscape ? 'dy-code-box dy-sx-code-box' : 'dy-code-box'">
          <text :class="isRotatedLandscape ? 'dy-code-text dy-sx-code-text' : 'dy-code-text'">{{ loginModal.smsDisplay }}</text>
        </div>
        <div :class="isRotatedLandscape ? 'dy-login-btns dy-sx-login-btns' : 'dy-login-btns'">
          <div :class="isRotatedLandscape ? 'dy-btn dy-btn-first dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-first dy-btn-rose'" @click="onSendMfaSms"><text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text'">发送验证码</text></div>
          <div :class="isRotatedLandscape ? 'dy-btn dy-sx-btn' : 'dy-btn'" @click="onCloseLogin"><text :class="isRotatedLandscape ? 'dy-btn-text dy-btn-text-dim dy-sx-btn-text' : 'dy-btn-text dy-btn-text-dim'">取消</text></div>
        </div>
      </div>

      <div v-if="loginModal.step === 'mfa'" :class="isRotatedLandscape ? 'dy-keypad-grid dy-sx-keypad-grid' : 'dy-keypad-grid'">
        <div v-for="k in mfaKeys" :key="k.id" :class="isRotatedLandscape ? (k.cls + ' dy-sx-key-btn') : k.cls" @click="onMfaKey(k.val)">
          <text :class="isRotatedLandscape ? 'dy-key-text dy-sx-key-text' : 'dy-key-text'">{{ k.label }}</text>
        </div>
      </div>
    </div>
  </div>

  <!-- Top-level Portrait Sponsor QR Modal -->
  <div v-else-if="sponsorModalVisible && isPortraitMode" key="sponsor-pt" class="dy-pt-root">
    <div class="dy-pt-canvas" :style="L.pt.ptFullCanvas">
      <div :class="isNativePortrait ? 'dy-pt-page dy-pt-page-in dy-sx-pt-subpage' : 'dy-pt-page dy-pt-page-in'">
        <div :class="isNativePortrait ? 'dy-pt-topbar dy-sx-pt-topbar' : 'dy-pt-topbar'" :style="ptTopBarStyle">
          <div :class="isNativePortrait ? 'dy-pt-back-btn dy-sx-pt-back-btn' : 'dy-pt-back-btn'" @click="onCloseSponsorModal">
            <image :class="isNativePortrait ? 'dy-pt-back-icon dy-sx-pt-back-icon' : 'dy-pt-back-icon'" :src="icons.back" resize="contain"></image>
            <text :class="isNativePortrait ? 'dy-pt-back-text dy-sx-pt-back-text' : 'dy-pt-back-text'">返回</text>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-toptitle-box dy-sx-pt-toptitle-box' : 'dy-pt-toptitle-box'">
            <text :class="isNativePortrait ? 'dy-pt-toptitle dy-sx-pt-toptitle' : 'dy-pt-toptitle'">赞赏支持</text>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-back-spacer dy-sx-pt-back-spacer' : 'dy-pt-back-spacer'"></div>
        </div>
        <div class="dy-pt-sponsor-body">
          <div :class="isNativePortrait ? 'dy-pt-sponsor-qr-box dy-sx-pt-sponsor-qr-box' : 'dy-pt-sponsor-qr-box'">
            <image :class="isNativePortrait ? 'dy-pt-sponsor-qr-img dy-sx-pt-sponsor-qr-img' : 'dy-pt-sponsor-qr-img'" :src="icons.sponsorQr" resize="contain"></image>
          </div>
          <text :class="isNativePortrait ? 'dy-pt-sponsor-title dy-sx-pt-sponsor-title' : 'dy-pt-sponsor-title'">微信扫一扫赞赏</text>
          <text :class="isNativePortrait ? 'dy-pt-sponsor-slogan dy-sx-pt-sponsor-slogan' : 'dy-pt-sponsor-slogan'">你的每一份赞赏，都是持续打磨与免费更新的动力</text>
          <div :class="isNativePortrait ? 'dy-pt-sponsor-close dy-sx-pt-sponsor-close' : 'dy-pt-sponsor-close'" @click="onCloseSponsorModal">
            <text :class="isNativePortrait ? 'dy-pt-sponsor-close-txt dy-sx-pt-sponsor-close-txt' : 'dy-pt-sponsor-close-txt'">关闭</text>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Top-level Landscape Sponsor QR Modal -->
  <div v-else-if="sponsorModalVisible" key="sponsor-land" :class="isRotatedLandscape ? 'dy-sponsor-page dy-sx-sponsor-page' : 'dy-sponsor-page'">
    <div :class="isRotatedLandscape ? 'dy-sponsor-card dy-sx-sponsor-card' : 'dy-sponsor-card'">
      <div :class="isRotatedLandscape ? 'dy-sponsor-qr-box dy-sx-sponsor-qr-box' : 'dy-sponsor-qr-box'">
        <image :class="isRotatedLandscape ? 'dy-sponsor-qr-img dy-sx-sponsor-qr-img' : 'dy-sponsor-qr-img'" :src="icons.sponsorQr" resize="contain"></image>
      </div>
      <div :class="isRotatedLandscape ? 'dy-sponsor-side dy-sx-sponsor-side' : 'dy-sponsor-side'">
        <text :class="isRotatedLandscape ? 'dy-sponsor-title dy-sx-sponsor-title' : 'dy-sponsor-title'">微信扫一扫赞赏</text>
        <text :class="isRotatedLandscape ? 'dy-sponsor-slogan dy-sx-sponsor-slogan' : 'dy-sponsor-slogan'">你的每一份赞赏，都是持续打磨与免费更新的动力</text>
        <text :class="isRotatedLandscape ? 'dy-sponsor-hint dy-sx-sponsor-hint' : 'dy-sponsor-hint'">打开手机微信扫描左侧二维码，心意随意，感谢支持</text>
        <div :class="isRotatedLandscape ? 'dy-sponsor-btns dy-sx-sponsor-btns' : 'dy-sponsor-btns'">
          <div :class="isRotatedLandscape ? 'dy-btn dy-btn-first dy-btn-gold dy-sx-btn' : 'dy-btn dy-btn-first dy-btn-gold'" @click="onCloseSponsorModal">
            <text :class="isRotatedLandscape ? 'dy-btn-text dy-btn-text-dark dy-sx-btn-text' : 'dy-btn-text dy-btn-text-dark'">关闭</text>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Top-level Portrait Comment Image / Sticker Viewer -->
  <div v-else-if="cmtImgViewer.visible && isPortraitMode" key="cmtimg-pt" class="dy-pt-root">
    <div class="dy-pt-canvas dy-pt-canvas-dark" :style="L.pt.ptFullCanvas">
      <div class="dy-pt-page dy-pt-page-in">
        <div :class="isNativePortrait ? 'dy-pt-topbar dy-sx-pt-topbar' : 'dy-pt-topbar'" :style="ptTopBarStyle">
          <div :class="isNativePortrait ? 'dy-pt-back-btn dy-sx-pt-back-btn' : 'dy-pt-back-btn'" @click="onCloseCommentImage">
            <image :class="isNativePortrait ? 'dy-pt-back-icon dy-sx-pt-back-icon' : 'dy-pt-back-icon'" :src="icons.back" resize="contain"></image>
            <text :class="isNativePortrait ? 'dy-pt-back-text dy-sx-pt-back-text' : 'dy-pt-back-text'">返回</text>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-toptitle-box dy-sx-pt-toptitle-box' : 'dy-pt-toptitle-box'">
            <text :class="isNativePortrait ? 'dy-pt-toptitle dy-sx-pt-toptitle' : 'dy-pt-toptitle'">{{ cmtImgViewerTitle }}</text>
          </div>
          <div v-if="cmtImgViewerMulti" class="dy-pt-civ-badge">
            <text :class="isNativePortrait ? 'dy-pt-civ-badge-txt dy-sx-pt-civ-badge-txt' : 'dy-pt-civ-badge-txt'">{{ cmtImgViewerBadge }}</text>
          </div>
          <div v-else :class="isNativePortrait ? 'dy-pt-back-spacer dy-sx-pt-back-spacer' : 'dy-pt-back-spacer'"></div>
        </div>
        <div class="dy-pt-civ-stage" @touchstart="onCmtImgTS" @touchend="onCmtImgTE">
          <div class="dy-pt-civ-frame">
            <image v-if="cmtImgViewerSrc" class="dy-pt-civ-img" :src="cmtImgViewerSrc" resize="contain"></image>
          </div>
          <text v-if="cmtImgViewer.statusText" :class="isNativePortrait ? 'dy-pt-civ-status dy-sx-pt-civ-status' : 'dy-pt-civ-status'">{{ cmtImgViewer.statusText }}</text>
        </div>
        <div v-if="cmtImgViewerMulti" :class="isNativePortrait ? 'dy-pt-civ-foot dy-sx-pt-civ-foot' : 'dy-pt-civ-foot'">
          <div :class="isNativePortrait ? 'dy-pt-civ-nav-btn dy-sx-pt-civ-nav-btn' : 'dy-pt-civ-nav-btn'" @click="onCmtImgPrev">
            <image :class="isNativePortrait ? 'dy-pt-civ-nav-icon dy-sx-pt-civ-nav-icon' : 'dy-pt-civ-nav-icon'" :src="icons.prev" resize="contain"></image>
          </div>
          <text :class="isNativePortrait ? 'dy-pt-civ-counter dy-sx-pt-civ-counter' : 'dy-pt-civ-counter'">{{ cmtImgViewerBadge }}</text>
          <div :class="isNativePortrait ? 'dy-pt-civ-nav-btn dy-sx-pt-civ-nav-btn' : 'dy-pt-civ-nav-btn'" @click="onCmtImgNext">
            <image :class="isNativePortrait ? 'dy-pt-civ-nav-icon dy-sx-pt-civ-nav-icon' : 'dy-pt-civ-nav-icon'" :src="icons.next" resize="contain"></image>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Top-level Landscape Comment Image / Sticker Viewer -->
  <div v-else-if="cmtImgViewer.visible" key="cmtimg-land" :class="isRotatedLandscape ? 'dy-civ-page dy-sx-civ-page' : 'dy-civ-page'">
    <div :class="isRotatedLandscape ? 'dy-civ-bar dy-sx-civ-bar' : 'dy-civ-bar'">
      <div class="dy-civ-bar-left">
        <text :class="isRotatedLandscape ? 'dy-civ-title dy-sx-civ-title' : 'dy-civ-title'">{{ cmtImgViewerTitle }}</text>
        <text v-if="cmtImgViewer.statusText" :class="isRotatedLandscape ? 'dy-civ-status dy-sx-civ-status' : 'dy-civ-status'">{{ cmtImgViewer.statusText }}</text>
      </div>
      <div class="dy-civ-bar-right">
        <div v-if="cmtImgViewerMulti" :class="isRotatedLandscape ? 'dy-civ-badge dy-sx-civ-badge' : 'dy-civ-badge'">
          <text :class="isRotatedLandscape ? 'dy-civ-badge-text dy-sx-civ-badge-text' : 'dy-civ-badge-text'">{{ cmtImgViewerBadge }}</text>
        </div>
        <div :class="isRotatedLandscape ? 'dy-civ-close dy-sx-civ-close' : 'dy-civ-close'" @click="onCloseCommentImage">
          <image :class="isRotatedLandscape ? 'dy-civ-close-icon dy-sx-civ-close-icon' : 'dy-civ-close-icon'" :src="icons.close" resize="contain"></image>
        </div>
      </div>
    </div>
    <div :class="isRotatedLandscape ? 'dy-civ-stage dy-sx-civ-stage' : 'dy-civ-stage'">
      <div v-if="cmtImgViewerMulti" :class="isRotatedLandscape ? 'dy-civ-nav-col dy-sx-civ-nav-col' : 'dy-civ-nav-col'">
        <div :class="isRotatedLandscape ? 'dy-civ-nav-btn dy-sx-civ-nav-btn' : 'dy-civ-nav-btn'" @click="onCmtImgPrev">
          <image :class="isRotatedLandscape ? 'dy-civ-nav-icon dy-sx-civ-nav-icon' : 'dy-civ-nav-icon'" :src="icons.prev" resize="contain"></image>
        </div>
      </div>
      <div class="dy-civ-img-wrap" @touchstart="onCmtImgTS" @touchend="onCmtImgTE">
        <image v-if="cmtImgViewerSrc" class="dy-civ-img" :src="cmtImgViewerSrc" resize="contain"></image>
      </div>
      <div v-if="cmtImgViewerMulti" :class="isRotatedLandscape ? 'dy-civ-nav-col dy-sx-civ-nav-col' : 'dy-civ-nav-col'">
        <div :class="isRotatedLandscape ? 'dy-civ-nav-btn dy-sx-civ-nav-btn' : 'dy-civ-nav-btn'" @click="onCmtImgNext">
          <image :class="isRotatedLandscape ? 'dy-civ-nav-icon dy-sx-civ-nav-icon' : 'dy-civ-nav-icon'" :src="icons.next" resize="contain"></image>
        </div>
      </div>
    </div>
  </div>

  <!-- Top-level First-Run / Version-Update Orientation Preference Picker -->
  <div v-else-if="showModePicker" key="mode-picker" :class="isRotatedLandscape ? 'dy-picker-page dy-sx-picker-page' : 'dy-picker-page'">
    <div :class="isRotatedLandscape ? 'dy-picker-head dy-sx-picker-head' : 'dy-picker-head'">
      <image :class="isRotatedLandscape ? 'dy-picker-logo dy-sx-picker-logo' : 'dy-picker-logo'" :src="icons.logo" resize="contain"></image>
      <text :class="isRotatedLandscape ? 'dy-picker-title dy-sx-picker-title' : 'dy-picker-title'">选择播放偏好</text>
      <text :class="isRotatedLandscape ? 'dy-picker-sub dy-sx-picker-sub' : 'dy-picker-sub'">新版本首次提示 · 后续可随时在「设置」或顶部按钮一键切换横竖屏</text>
    </div>
    <div class="dy-picker-cards">
      <div :class="isRotatedLandscape ? 'dy-picker-card dy-picker-card-hot dy-sx-picker-card' : 'dy-picker-card dy-picker-card-hot'" @click="onPickUiMode('landscape')">
        <div :class="isRotatedLandscape ? 'dy-picker-card-top dy-sx-picker-card-top' : 'dy-picker-card-top'">
          <div class="dy-picker-title-row">
            <div class="dy-picker-icon-ld"></div>
            <text :class="isRotatedLandscape ? 'dy-picker-card-title dy-sx-picker-card-title' : 'dy-picker-card-title'">横屏模式</text>
          </div>
          <div :class="isRotatedLandscape ? 'dy-picker-badge dy-sx-picker-badge' : 'dy-picker-badge'">
            <text :class="isRotatedLandscape ? 'dy-picker-badge-text dy-sx-picker-badge-text' : 'dy-picker-badge-text'">推荐</text>
          </div>
        </div>
        <div :class="isRotatedLandscape ? 'dy-picker-desc-box dy-sx-picker-desc-box' : 'dy-picker-desc-box'">
          <text :class="isRotatedLandscape ? 'dy-picker-card-desc dy-sx-picker-card-desc' : 'dy-picker-card-desc'">横握大屏浏览，仿抖音网页版经典剧场布局</text>
          <text :class="isRotatedLandscape ? 'dy-picker-card-rec dy-sx-picker-card-rec' : 'dy-picker-card-rec'">支持完整个性化推荐，体验最佳</text>
        </div>
        <div :class="isRotatedLandscape ? 'dy-picker-card-cta dy-picker-card-cta-rose dy-sx-picker-card-cta' : 'dy-picker-card-cta dy-picker-card-cta-rose'">
          <text :class="isRotatedLandscape ? 'dy-picker-cta-text dy-sx-picker-cta-text' : 'dy-picker-cta-text'">选择横屏</text>
        </div>
      </div>
      <div :class="isRotatedLandscape ? 'dy-picker-card dy-sx-picker-card' : 'dy-picker-card'" @click="onPickUiMode('portrait')">
        <div :class="isRotatedLandscape ? 'dy-picker-card-top dy-sx-picker-card-top' : 'dy-picker-card-top'">
          <div class="dy-picker-title-row">
            <div class="dy-picker-icon-pt"></div>
            <text :class="isRotatedLandscape ? 'dy-picker-card-title dy-sx-picker-card-title' : 'dy-picker-card-title'">竖屏模式</text>
          </div>
        </div>
        <div :class="isRotatedLandscape ? 'dy-picker-desc-box dy-sx-picker-desc-box' : 'dy-picker-desc-box'">
          <text :class="isRotatedLandscape ? 'dy-picker-card-desc dy-sx-picker-card-desc' : 'dy-picker-card-desc'">竖握词典笔刷短视频与图文，仿手机体验</text>
          <text :class="isRotatedLandscape ? 'dy-picker-card-warn dy-sx-picker-card-warn' : 'dy-picker-card-warn'">竖屏无个性化推荐，是无法解决的底层问题</text>
        </div>
        <div :class="isRotatedLandscape ? 'dy-picker-card-cta dy-picker-card-cta-dim dy-sx-picker-card-cta' : 'dy-picker-card-cta dy-picker-card-cta-dim'">
          <text :class="isRotatedLandscape ? 'dy-picker-cta-text dy-sx-picker-cta-text' : 'dy-picker-cta-text'">选择竖屏</text>
        </div>
      </div>
    </div>
  </div>

  <!-- Top-level First-Run / Version-Update Network Notice Modal (Portrait) -->
  <div v-else-if="showNetworkNotice && isPortraitMode" key="notice-pt" class="dy-pt-root">
    <div class="dy-pt-canvas dy-pt-canvas-dark" :style="L.pt.ptFullCanvas">
      <div class="dy-pt-notice-page">
        <image class="dy-pt-notice-logo" :src="icons.logo" resize="contain"></image>
        <div class="dy-pt-notice-badge">
          <text class="dy-pt-notice-badge-text">重要提示</text>
        </div>
        <text class="dy-pt-notice-title">网络环境提示</text>
        <div class="dy-pt-notice-card">
          <text class="dy-pt-notice-desc">部分学校网络环境可能存在封禁或限速抖音的情况，会导致视频加载缓慢、失败或无法刷新。</text>
          <div class="dy-pt-notice-tip-box">
            <text class="dy-pt-notice-tip-label">使用建议</text>
            <text class="dy-pt-notice-tip">推荐配合 PenXray 一起使用，以获得更稳定的连接与播放体验。</text>
          </div>
        </div>
        <div class="dy-pt-notice-btn" @click="onDismissNetworkNotice">
          <text class="dy-pt-notice-btn-txt">我知道了，进入抖音</text>
        </div>
      </div>
    </div>
  </div>

  <!-- Top-level First-Run / Version-Update Network Notice Modal (Landscape) -->
  <!-- Top-level First-Run / Version-Update Network Notice Modal (Landscape) -->
  <div v-else-if="showNetworkNotice" key="notice-land" :class="isRotatedLandscape ? 'dy-notice-page dy-sx-notice-page' : 'dy-notice-page'">
    <div :class="isRotatedLandscape ? 'dy-notice-card dy-sx-notice-card' : 'dy-notice-card'">
      <div class="dy-notice-head">
        <image :class="isRotatedLandscape ? 'dy-notice-logo dy-sx-notice-logo' : 'dy-notice-logo'" :src="icons.logo" resize="contain"></image>
        <text :class="isRotatedLandscape ? 'dy-notice-title dy-sx-notice-title' : 'dy-notice-title'">网络环境提示</text>
        <div :class="isRotatedLandscape ? 'dy-notice-badge dy-sx-notice-badge' : 'dy-notice-badge'">
          <text :class="isRotatedLandscape ? 'dy-notice-badge-text dy-sx-notice-badge-text' : 'dy-notice-badge-text'">重要提示</text>
        </div>
      </div>
      <div class="dy-notice-body">
        <text :class="isRotatedLandscape ? 'dy-notice-desc dy-sx-notice-desc' : 'dy-notice-desc'">部分学校网络环境可能存在封禁或限速抖音的情况，导致视频加载缓慢、失败或无法刷新。</text>
        <div :class="isRotatedLandscape ? 'dy-notice-tip-box dy-sx-notice-tip-box' : 'dy-notice-tip-box'">
          <text :class="isRotatedLandscape ? 'dy-notice-tip-text dy-sx-notice-tip-text' : 'dy-notice-tip-text'">推荐配合 PenXray 一起使用，以获得更稳定的连接与播放体验。</text>
        </div>
      </div>
      <div class="dy-notice-btns">
        <div :class="isRotatedLandscape ? 'dy-btn dy-btn-first dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-first dy-btn-rose'" @click="onDismissNetworkNotice">
          <text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text'">我知道了，进入抖音</text>
        </div>
      </div>
    </div>
  </div>

  <!-- Top-level Fullscreen Launch Splash (100vw x 100vh) -->
  <div v-else-if="bootSplash && isPortraitMode" key="splash-pt" class="dy-pt-root">
    <div class="dy-pt-canvas dy-pt-canvas-dark" :style="L.pt.ptFullCanvas">
      <div class="dy-pt-splash">
        <image class="dy-pt-splash-logo" :src="icons.logo" resize="contain"></image>
        <text class="dy-pt-splash-slogan">抖音记录美好生活</text>
        <text class="dy-pt-splash-status">{{ bootSplashText }}</text>
        <div v-if="bootSplashError" class="dy-pt-splash-actions">
          <div class="dy-pt-btn" @click="onRetryBoot">
            <text class="dy-pt-btn-txt">重试</text>
          </div>
          <div class="dy-pt-btn dy-pt-btn-dim" @click="onSkipBootSplash">
            <text class="dy-pt-btn-txt">进入应用</text>
          </div>
        </div>
      </div>
    </div>
  </div>

  <div v-else-if="bootSplash" key="splash-land" :class="isRotatedLandscape ? 'dy-splash-page dy-sx-splash' : 'dy-splash-page'">
    <image :class="isRotatedLandscape ? 'dy-splash-logo dy-sx-splash-logo' : 'dy-splash-logo'" :src="icons.logo" resize="contain"></image>
    <text :class="isRotatedLandscape ? 'dy-splash-slogan dy-sx-splash-slogan' : 'dy-splash-slogan'">抖音记录美好生活</text>
    <text :class="isRotatedLandscape ? 'dy-splash-status dy-sx-splash-status' : 'dy-splash-status'">{{ bootSplashText }}</text>
    <div v-if="bootSplashError" :class="isRotatedLandscape ? 'dy-splash-actions dy-sx-splash-actions' : 'dy-splash-actions'">
      <div :class="isRotatedLandscape ? 'dy-btn dy-btn-first dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-first dy-btn-rose'" @click="onRetryBoot">
        <text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text'">重试</text>
      </div>
      <div :class="isRotatedLandscape ? 'dy-btn dy-sx-btn' : 'dy-btn'" @click="onSkipBootSplash">
        <text :class="isRotatedLandscape ? 'dy-btn-text dy-btn-text-dim dy-sx-btn-text' : 'dy-btn-text dy-btn-text-dim'">进入应用</text>
      </div>
    </div>
  </div>

  <!-- ==================== PORTRAIT MODE (90° VERTICAL GRIP / NATIVE PORTRAIT) ==================== -->
  <div v-else-if="isPortraitMode && mode === 'play' && !ptSubPage" key="pt-play" :class="ptPlayRootClass">
    <!-- Native Portrait Top Bar (SpaceX 568x1210: y=0..topH) -->
    <div v-if="isNativePortrait" class="dy-pt-slot-cinema" :style="L.pt.ptTopSlot">
      <div v-if="showDrawer" class="dy-pt-topbar dy-pt-topbar-clear dy-sx-pt-topbar" :style="L.pt.ptTopInner" @click="onCloseDrawer"></div>
      <div v-else class="dy-pt-topbar dy-pt-topbar-clear dy-sx-pt-topbar" :style="L.pt.ptTopInner">
        <div v-if="playFromSub" class="dy-pt-back-btn dy-sx-pt-back-btn" @click="onExitPlay">
          <image class="dy-pt-back-icon dy-sx-pt-back-icon" :src="icons.back" resize="contain"></image>
          <text class="dy-pt-back-text dy-sx-pt-back-text">返回</text>
        </div>
        <div v-if="!playFromSub" class="dy-pt-topbtn dy-pt-topbtn-clear dy-sx-pt-topbtn" @click="onOpenPtSetting">
          <image class="dy-pt-topicon dy-sx-pt-topicon" :src="icons.tabSet" resize="contain"></image>
        </div>
        <div class="dy-pt-topcenter">
          <div v-if="!playFromSub" class="dy-pt-title-hit dy-sx-pt-title-hit" @click="onRefreshFeedStream">
            <text class="dy-pt-toptitle dy-sx-pt-toptitle">{{ ptTopTitle }}</text>
            <div class="dy-pt-title-bar dy-sx-pt-title-bar"></div>
          </div>
          <div class="dy-pt-orient-btn dy-sx-pt-orient-btn" @click="onQuickSwitchOrientation">
            <image class="dy-pt-orient-icon dy-sx-pt-orient-icon" :src="icons.rotate" resize="contain"></image>
            <text class="dy-pt-orient-text dy-sx-pt-orient-text">横屏</text>
          </div>
        </div>
        <div class="dy-pt-topbtn dy-pt-topbtn-clear dy-sx-pt-topbtn" @click="onOpenPtSearch">
          <image class="dy-pt-topicon dy-sx-pt-topicon" :src="icons.searchSm" resize="contain"></image>
        </div>
      </div>
    </div>

    <!-- Slot 1 (Normal Feed): Bottom Info Strip + Nav Bar -->
    <div v-if="!showDrawer && !isNativePortrait" class="dy-pt-slot-cinema" :style="L.pt.ptBottomSlot">
      <div class="dy-pt-inner" :style="L.pt.ptBottomInner">
        <div
          class="dy-pt-info"
          :style="L.pt.ptInfoStrip"
          @touchstart="onSpeedOnlyTS"
          @touchmove="onSpeedOnlyTM"
          @touchend="onSpeedOnlyTE"
          @touchcancel="onSpeedOnlyTC"
        >
          <div v-if="speed2xPressing" :class="ptSpeedBoxClass">
            <div class="dy-pt-speed-top">
              <div :class="ptSpeedBadgeClass">
                <text :class="ptSpeedBadgeTextClass">{{ speed2xBadgeText }}</text>
              </div>
            </div>
            <text :class="ptSpeedMainClass">{{ speed2xPromptText }}</text>
            <text class="dy-pt-speed-sub">{{ speed2xSubText }}</text>
          </div>
          <div v-if="!speed2xPressing" :key="'pt-in-' + stageAnimKey" :class="ptInfoAnimClass">
            <div v-if="toastText" class="dy-pt-toast">
              <text class="dy-pt-toast-text">{{ toastText }}</text>
            </div>
            <div class="dy-pt-info-head">
              <div
                class="dy-pt-author-btn"
                @touchstart="onSpeedOnlyTS"
                @touchmove="onSpeedOnlyTM"
                @touchend="onSpeedOnlyTE"
                @touchcancel="onSpeedOnlyTC"
                @click="onOpenCurrentAuthor"
              >
                <text class="dy-pt-author">{{ ptAuthorText }}</text>
              </div>
              <div v-if="curItem.isImages" class="dy-pt-kind-tag">
                <text class="dy-pt-kind-text">图文 {{ photoIndexText }}</text>
              </div>
              <div v-if="speed2xLocked && !curItem.isImages" class="dy-pt-speed-lock-pill">
                <text class="dy-pt-speed-lock-text">2.0x</text>
              </div>
            </div>
            <div class="dy-pt-desc-box">
              <text class="dy-pt-desc">{{ ptDescText }}</text>
            </div>
            <div v-if="curItem.isImages" class="dy-pt-seg-wrap">
              <div class="dy-pt-seg-row">
                <div v-for="seg in photoSegments" :key="seg.idx" :class="seg.active ? 'dy-pt-seg dy-pt-seg-on' : 'dy-pt-seg'"></div>
              </div>
              <div class="dy-pt-bgm-row">
                <text class="dy-pt-bgm-text">{{ photoStatusText }}</text>
              </div>
            </div>
          </div>
        </div>
        <div class="dy-pt-nav dy-pt-nav-cinema" :style="L.pt.ptNavBar">
          <div v-for="t in ptNavTabs" :key="t.id" class="dy-pt-nav-item" @click="selectPtTab(t.id)">
            <text :class="tab === t.id ? 'dy-pt-nav-text dy-pt-nav-text-on' : 'dy-pt-nav-text'">{{ t.label }}</text>
            <div :class="tab === t.id ? 'dy-pt-nav-dot' : 'dy-pt-nav-dot-off'"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Native Portrait Sheet Video Slot (SpaceX 568x1210: rendered ABOVE sheet at y=72..458) -->
    <div v-if="showDrawer && isNativePortrait" :class="holeVisible ? 'dy-pt-slot-video' : 'dy-pt-slot-solid'" :style="L.pt.ptSheetVideoSlot">
      <video
        v-if="!curItem.isImages && holeVisible"
        key="pt-sh-hole-np"
        class="dy-pt-hole-v"
        :style="L.pt.ptSheetVideoSlot"
        @touchstart="onSpeedOnlyTS"
        @touchmove="onSpeedOnlyTM"
        @touchend="onSpeedOnlyTE"
        @touchcancel="onSpeedOnlyTC"
        @click="onSheetVideoTap"
      ></video>
      <div v-if="curItem.isImages || !holeVisible" key="pt-sh-solid-np" class="dy-pt-inner dy-pt-stage-solid" :style="L.pt.ptSheetVideoOverlayInner" @click="onCloseDrawer">
        <image v-if="curItem.isImages && curPhotoUrl" class="dy-pt-stage-img" :src="curPhotoUrl" resize="contain"></image>
        <image v-if="!curItem.isImages && !holeVisible && curItem.cover" class="dy-pt-stage-img" :src="curItem.cover" resize="contain"></image>
      </div>
    </div>

    <!-- Slot 1 (Sheet Mode): Bottom Sheet Comments / Share -->
    <div v-if="showDrawer" class="dy-pt-slot-sheet" :style="L.pt.ptSheetSlot">
      <div class="dy-pt-sheet" :style="L.pt.ptSheetInner">
        <div :key="'pt-sh-' + drawerAnimKey" :class="ptSheetAnimClass">
          <div :class="isNativePortrait ? 'dy-pt-sheet-grab-row dy-sx-pt-sheet-grab-row' : 'dy-pt-sheet-grab-row'" @click="onCloseDrawer">
            <div :class="isNativePortrait ? 'dy-pt-sheet-grab dy-sx-pt-sheet-grab' : 'dy-pt-sheet-grab'"></div>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-sheet-head dy-sx-pt-sheet-head' : 'dy-pt-sheet-head'">
            <div v-if="speed2xPressing" :class="ptSpeedHeadClass">
              <div :class="ptSpeedChipClass">
                <text :class="ptSpeedChipTextClass">2.0x</text>
              </div>
              <text :class="ptSpeedHeadTextClass">{{ speed2xPromptText }}</text>
            </div>
            <div v-if="!speed2xPressing && !speed2xLocked" :class="isNativePortrait ? 'dy-pt-sheet-spacer dy-sx-pt-sheet-spacer' : 'dy-pt-sheet-spacer'"></div>
            <div v-if="!speed2xPressing && speed2xLocked" :class="isNativePortrait ? 'dy-pt-speed-lock-pill dy-sx-pt-speed-lock-pill' : 'dy-pt-speed-lock-pill'">
              <text :class="isNativePortrait ? 'dy-pt-speed-lock-text dy-sx-pt-speed-lock-text' : 'dy-pt-speed-lock-text'">2.0x</text>
            </div>
            <text v-if="!speed2xPressing" :class="isNativePortrait ? 'dy-pt-sheet-title dy-sx-pt-sheet-title' : 'dy-pt-sheet-title'">{{ ptSheetTitle }}</text>
            <div v-if="!speed2xPressing" :class="isNativePortrait ? 'dy-pt-sheet-close dy-sx-pt-sheet-close' : 'dy-pt-sheet-close'" @click="onCloseDrawer">
              <image :class="isNativePortrait ? 'dy-pt-sheet-close-icon dy-sx-pt-sheet-close-icon' : 'dy-pt-sheet-close-icon'" :src="icons.close" resize="contain"></image>
            </div>
          </div>

          <scroller v-if="drawerMode === 'cmt'" class="dy-pt-sheet-body">
            <div v-for="c in comments" :key="c.cid" :class="isNativePortrait ? 'dy-pt-cmt-item dy-sx-pt-cmt-item' : 'dy-pt-cmt-item'">
              <image v-if="c.avatar" :class="isNativePortrait ? 'dy-pt-cmt-avatar dy-sx-pt-cmt-avatar' : 'dy-pt-cmt-avatar'" :src="c.avatar" resize="cover"></image>
              <image v-if="!c.avatar" :class="isNativePortrait ? 'dy-pt-cmt-avatar dy-sx-pt-cmt-avatar' : 'dy-pt-cmt-avatar'" :src="icons.logo" resize="contain"></image>
              <div class="dy-pt-cmt-main">
                <div class="dy-pt-cmt-head">
                  <text :class="isNativePortrait ? 'dy-pt-cmt-nick dy-sx-pt-cmt-nick' : 'dy-pt-cmt-nick'">{{ c.nick }}</text>
                  <div class="dy-pt-cmt-digg-row">
                    <image :class="isNativePortrait ? 'dy-pt-cmt-heart dy-sx-pt-cmt-heart' : 'dy-pt-cmt-heart'" :src="icons.heart" resize="contain"></image>
                    <text v-if="c.diggCount > 0" :class="isNativePortrait ? 'dy-pt-cmt-digg dy-sx-pt-cmt-digg' : 'dy-pt-cmt-digg'">{{ c.diggText }}</text>
                  </div>
                </div>
                <text v-if="!c.hasEmoji && c.text" :class="isNativePortrait ? 'dy-pt-cmt-text dy-sx-pt-cmt-text' : 'dy-pt-cmt-text'">{{ c.text }}</text>
                <div v-if="c.hasEmoji" class="dy-pt-cmt-rich">
                  <div v-for="tk in c.tokens" :key="tk.tid">
                    <text v-if="tk.type === 'text'" :class="isNativePortrait ? 'dy-pt-cmt-rich-txt dy-sx-pt-cmt-rich-txt' : 'dy-pt-cmt-rich-txt'">{{ tk.text }}</text>
                    <image v-if="tk.type === 'emoji' && tk.src" :class="isNativePortrait ? 'dy-pt-cmt-emoji dy-sx-pt-cmt-emoji' : 'dy-pt-cmt-emoji'" :src="tk.src" resize="contain"></image>
                    <text v-if="tk.type === 'emoji' && !tk.src" :class="isNativePortrait ? 'dy-pt-cmt-rich-txt dy-sx-pt-cmt-rich-txt' : 'dy-pt-cmt-rich-txt'">{{ tk.name }}</text>
                  </div>
                </div>
                <image v-if="c.stickerSrc" :class="isNativePortrait ? 'dy-pt-cmt-sticker dy-sx-pt-cmt-sticker' : 'dy-pt-cmt-sticker'" :src="c.stickerSrc" resize="contain" @click="onOpenCommentSticker(c)"></image>
                <div v-if="c.images && c.images.length > 0" class="dy-pt-cmt-imgs">
                  <div v-for="(im, imIdx) in c.images" :key="im.id">
                    <image v-if="im.src" :class="isNativePortrait ? 'dy-pt-cmt-photo dy-sx-pt-cmt-photo' : 'dy-pt-cmt-photo'" :src="im.src" resize="cover" @click="onOpenCommentImage(c.images, imIdx)"></image>
                  </div>
                </div>
                <text v-if="c.metaText" :class="isNativePortrait ? 'dy-pt-cmt-meta dy-sx-pt-cmt-meta' : 'dy-pt-cmt-meta'">{{ c.metaText }}</text>
                <div v-if="c.replyTotal > 0" class="dy-pt-cmt-reply-btn" @click="onToggleCommentReplies(c)">
                  <text :class="isNativePortrait ? 'dy-pt-cmt-reply-text dy-sx-pt-cmt-reply-text' : 'dy-pt-cmt-reply-text'">{{ c.repliesOpen ? '— 收起回复' : (c.repliesLoading ? '— 加载中…' : ('— ' + c.replyBtnText)) }}</text>
                </div>
                <div v-if="c.repliesOpen && c.replies.length > 0" class="dy-pt-reply-box">
                  <div v-for="rp in c.replies" :key="rp.cid" class="dy-pt-reply-item">
                    <text :class="isNativePortrait ? 'dy-pt-cmt-nick dy-sx-pt-cmt-nick' : 'dy-pt-cmt-nick'">{{ rp.nick }}</text>
                    <text v-if="!rp.hasEmoji && rp.text" :class="isNativePortrait ? 'dy-pt-cmt-text dy-sx-pt-cmt-text' : 'dy-pt-cmt-text'">{{ rp.text }}</text>
                    <div v-if="rp.hasEmoji" class="dy-pt-cmt-rich">
                      <div v-for="rtk in rp.tokens" :key="rtk.tid">
                        <text v-if="rtk.type === 'text'" :class="isNativePortrait ? 'dy-pt-cmt-rich-txt dy-sx-pt-cmt-rich-txt' : 'dy-pt-cmt-rich-txt'">{{ rtk.text }}</text>
                        <image v-if="rtk.type === 'emoji' && rtk.src" :class="isNativePortrait ? 'dy-pt-cmt-emoji dy-sx-pt-cmt-emoji' : 'dy-pt-cmt-emoji'" :src="rtk.src" resize="contain"></image>
                        <text v-if="rtk.type === 'emoji' && !rtk.src" :class="isNativePortrait ? 'dy-pt-cmt-rich-txt dy-sx-pt-cmt-rich-txt' : 'dy-pt-cmt-rich-txt'">{{ rtk.name }}</text>
                      </div>
                    </div>
                    <image v-if="rp.stickerSrc" :class="isNativePortrait ? 'dy-pt-cmt-sticker dy-sx-pt-cmt-sticker' : 'dy-pt-cmt-sticker'" :src="rp.stickerSrc" resize="contain" @click="onOpenCommentSticker(rp)"></image>
                    <div v-if="rp.images && rp.images.length > 0" class="dy-pt-cmt-imgs">
                      <div v-for="(rim, rimIdx) in rp.images" :key="rim.id">
                        <image v-if="rim.src" :class="isNativePortrait ? 'dy-pt-cmt-photo dy-sx-pt-cmt-photo' : 'dy-pt-cmt-photo'" :src="rim.src" resize="cover" @click="onOpenCommentImage(rp.images, rimIdx)"></image>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div v-if="comments.length === 0" :class="isNativePortrait ? 'dy-pt-empty dy-sx-pt-empty' : 'dy-pt-empty'">
              <text :class="isNativePortrait ? 'dy-pt-empty-text dy-sx-pt-empty-text' : 'dy-pt-empty-text'">{{ cmtLoading ? '正在加载评论…' : (cmtError || '暂无评论') }}</text>
            </div>
            <div v-if="cmtHasMore" :class="isNativePortrait ? 'dy-pt-more-row dy-sx-pt-more-row' : 'dy-pt-more-row'">
              <div :class="isNativePortrait ? 'dy-pt-more-btn dy-sx-pt-more-btn' : 'dy-pt-more-btn'" @click="loadMoreComments">
                <text :class="isNativePortrait ? 'dy-pt-more-text dy-sx-pt-more-text' : 'dy-pt-more-text'">{{ cmtLoading ? '加载中…' : '展开更多评论' }}</text>
              </div>
            </div>
          </scroller>

          <div v-if="drawerMode === 'cmt'" :class="isNativePortrait ? 'dy-pt-sheet-foot dy-sx-pt-sheet-foot' : 'dy-pt-sheet-foot'">
            <div :class="isNativePortrait ? 'dy-pt-input-hit dy-sx-pt-input-hit' : 'dy-pt-input-hit'" @click="onOpenCommentInput">
              <text :class="cmtDraft ? (isNativePortrait ? 'dy-pt-input-text dy-pt-input-text-val dy-sx-pt-input-text' : 'dy-pt-input-text dy-pt-input-text-val') : (isNativePortrait ? 'dy-pt-input-text dy-sx-pt-input-text' : 'dy-pt-input-text')">{{ cmtDraftDisplay }}</text>
            </div>
            <div :class="cmtDraft ? (isNativePortrait ? 'dy-pt-send-btn dy-sx-pt-send-btn' : 'dy-pt-send-btn') : (isNativePortrait ? 'dy-pt-send-btn dy-pt-send-btn-dim dy-sx-pt-send-btn' : 'dy-pt-send-btn dy-pt-send-btn-dim')" @click="onSendComment">
              <text :class="cmtDraft ? (isNativePortrait ? 'dy-pt-send-text dy-sx-pt-send-text' : 'dy-pt-send-text') : (isNativePortrait ? 'dy-pt-send-text dy-pt-send-text-dim dy-sx-pt-send-text' : 'dy-pt-send-text dy-pt-send-text-dim')">发送</text>
            </div>
          </div>

          <div v-if="drawerMode === 'share' && shareNotice" class="dy-pt-share-notice">
            <text class="dy-pt-share-notice-text">{{ shareNotice }}</text>
          </div>

          <div v-if="drawerMode === 'share' && loggedIn" class="dy-pt-share-search">
            <div :class="isNativePortrait ? 'dy-pt-input-hit dy-sx-pt-input-hit' : 'dy-pt-input-hit'" @click="onOpenShareSearch">
              <text :class="shareQuery ? (isNativePortrait ? 'dy-pt-input-text dy-pt-input-text-val dy-sx-pt-input-text' : 'dy-pt-input-text dy-pt-input-text-val') : (isNativePortrait ? 'dy-pt-input-text dy-sx-pt-input-text' : 'dy-pt-input-text')">{{ ptShareSearchText }}</text>
            </div>
            <div v-if="shareQuery" :class="isNativePortrait ? 'dy-pt-sheet-close dy-sx-pt-sheet-close' : 'dy-pt-sheet-close'" @click="onClearShareSearch">
              <image :class="isNativePortrait ? 'dy-pt-sheet-close-icon dy-sx-pt-sheet-close-icon' : 'dy-pt-sheet-close-icon'" :src="icons.close" resize="contain"></image>
            </div>
          </div>

          <div v-if="drawerMode === 'share' && !loggedIn" :class="isNativePortrait ? 'dy-pt-empty dy-pt-empty-fill dy-sx-pt-empty' : 'dy-pt-empty dy-pt-empty-fill'">
            <text :class="isNativePortrait ? 'dy-pt-empty-text dy-sx-pt-empty-text' : 'dy-pt-empty-text'">登录后可将作品转发给好友</text>
            <div :class="isNativePortrait ? 'dy-pt-btn dy-sx-pt-btn' : 'dy-pt-btn'" @click="onOpenLogin">
              <text :class="isNativePortrait ? 'dy-pt-btn-txt dy-sx-pt-btn-txt' : 'dy-pt-btn-txt'">扫码登录</text>
            </div>
          </div>

          <scroller v-if="drawerMode === 'share' && loggedIn" :class="isNativePortrait ? 'dy-pt-sheet-body dy-sx-pt-sheet-body' : 'dy-pt-sheet-body'">
            <div v-for="f in filteredShareFriends" :key="f.key" :class="isNativePortrait ? 'dy-pt-share-row dy-sx-pt-share-row' : 'dy-pt-share-row'" @click="onSendShareVideo(f)">
              <image v-if="f.avatar" :class="isNativePortrait ? 'dy-pt-share-avatar dy-sx-pt-share-avatar' : 'dy-pt-share-avatar'" :src="f.avatar" resize="cover"></image>
              <image v-if="!f.avatar" :class="isNativePortrait ? 'dy-pt-share-avatar dy-sx-pt-share-avatar' : 'dy-pt-share-avatar'" :src="icons.logo" resize="contain"></image>
              <div class="dy-pt-share-info">
                <text :class="isNativePortrait ? 'dy-pt-share-name dy-sx-pt-share-name' : 'dy-pt-share-name'">{{ f.displayName }}</text>
                <text :class="isNativePortrait ? 'dy-pt-share-sub dy-sx-pt-share-sub' : 'dy-pt-share-sub'">{{ f.subText }}</text>
              </div>
              <div :class="f.isSent ? (isNativePortrait ? 'dy-pt-share-btn dy-pt-share-btn-sent dy-sx-pt-share-btn' : 'dy-pt-share-btn dy-pt-share-btn-sent') : (isNativePortrait ? 'dy-pt-share-btn dy-sx-pt-share-btn' : 'dy-pt-share-btn')">
                <text :class="isNativePortrait ? 'dy-pt-share-btn-text dy-sx-pt-share-btn-text' : 'dy-pt-share-btn-text'">{{ f.isBusy ? '发送中' : (f.isSent ? '已分享' : '发送') }}</text>
              </div>
            </div>
            <div v-if="filteredShareFriends.length === 0" :class="isNativePortrait ? 'dy-pt-empty dy-sx-pt-empty' : 'dy-pt-empty'">
              <text :class="isNativePortrait ? 'dy-pt-empty-text dy-sx-pt-empty-text' : 'dy-pt-empty-text'">{{ shareEmptyText }}</text>
            </div>
          </scroller>
        </div>
      </div>
    </div>

    <!-- Slot 2 (Normal Feed): Full-Bleed Photo Stage / Full-Width Idle Cover / Video Hole + Overlay -->
    <div v-if="!showDrawer" :class="holeVisible ? 'dy-pt-slot-video' : 'dy-pt-slot-solid'" :style="L.pt.ptVideoSlot">
      <!-- Photo-Post: 100% full-width centered image + sleek horizontal action bar (zero 52px dead right gutter) -->
      <div v-if="curItem.isImages" key="pt-stage-photo" class="dy-pt-inner dy-pt-stage-col dy-pt-stage-solid" :style="L.pt.ptVideoOverlayInner">
        <div class="dy-pt-photo-col">
          <div class="dy-pt-photo-stage" @touchstart="onPtStageTS" @touchend="onPtStageTE" @click="onPtStageTap">
            <div :class="ptPhotoAnimClass">
              <image class="dy-pt-photo-img" :src="curPhotoUrl" resize="contain"></image>
            </div>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-photo-act dy-sx-pt-photo-act' : 'dy-pt-photo-act'">
            <div :class="isNativePortrait ? 'dy-pt-ph-author dy-sx-pt-ph-author' : 'dy-pt-ph-author'" @click="onOpenCurrentAuthor">
              <image v-if="curItem.authorAvatar" :class="isNativePortrait ? 'dy-pt-ph-av dy-sx-pt-ph-av' : 'dy-pt-ph-av'" :src="curItem.authorAvatar" resize="cover"></image>
              <image v-if="!curItem.authorAvatar" :class="isNativePortrait ? 'dy-pt-ph-av dy-sx-pt-ph-av' : 'dy-pt-ph-av'" :src="icons.logo" resize="contain"></image>
            </div>
            <div v-if="curItem.authorSecUid" :class="curItem.followed ? (isNativePortrait ? 'dy-pt-ph-fol dy-pt-ph-fol-on dy-sx-pt-ph-fol' : 'dy-pt-ph-fol dy-pt-ph-fol-on') : (isNativePortrait ? 'dy-pt-ph-fol dy-sx-pt-ph-fol' : 'dy-pt-ph-fol')" @click="onFollowCurrent">
              <text :class="isNativePortrait ? 'dy-pt-ph-fol-txt dy-sx-pt-ph-fol-txt' : 'dy-pt-ph-fol-txt'">{{ curItem.followed ? '已关' : '+ 关注' }}</text>
            </div>
            <div class="dy-pt-ph-btn" @click="onToggleDigg">
              <image :class="isNativePortrait ? 'dy-pt-ph-icon dy-sx-pt-ph-icon' : 'dy-pt-ph-icon'" :src="curItem.liked ? icons.heartOn : icons.actionHeart" resize="contain"></image>
              <text :class="curItem.liked ? (isNativePortrait ? 'dy-pt-ph-txt dy-pt-act-text-rose dy-sx-pt-ph-txt' : 'dy-pt-ph-txt dy-pt-act-text-rose') : (isNativePortrait ? 'dy-pt-ph-txt dy-sx-pt-ph-txt' : 'dy-pt-ph-txt')">{{ curItem.diggText }}</text>
            </div>
            <div class="dy-pt-ph-btn" @click="onToggleDrawer">
              <image :class="isNativePortrait ? 'dy-pt-ph-icon dy-sx-pt-ph-icon' : 'dy-pt-ph-icon'" :src="showDrawer && drawerMode === 'cmt' ? icons.commentOn : icons.comment" resize="contain"></image>
              <text :class="isNativePortrait ? 'dy-pt-ph-txt dy-sx-pt-ph-txt' : 'dy-pt-ph-txt'">{{ curItem.commentText }}</text>
            </div>
            <div class="dy-pt-ph-btn" @click="onToggleCollect">
              <image :class="isNativePortrait ? 'dy-pt-ph-icon dy-sx-pt-ph-icon' : 'dy-pt-ph-icon'" :src="curItem.collected ? icons.starOn : icons.actionStar" resize="contain"></image>
              <text :class="curItem.collected ? (isNativePortrait ? 'dy-pt-ph-txt dy-pt-act-text-gold dy-sx-pt-ph-txt' : 'dy-pt-ph-txt dy-pt-act-text-gold') : (isNativePortrait ? 'dy-pt-ph-txt dy-sx-pt-ph-txt' : 'dy-pt-ph-txt')">{{ curItem.collectText }}</text>
            </div>
            <div class="dy-pt-ph-btn" @click="onToggleShareDrawer">
              <image :class="isNativePortrait ? 'dy-pt-ph-icon dy-sx-pt-ph-icon' : 'dy-pt-ph-icon'" :src="showDrawer && drawerMode === 'share' ? icons.shareOn : icons.share" resize="contain"></image>
              <text :class="isNativePortrait ? 'dy-pt-ph-txt dy-sx-pt-ph-txt' : 'dy-pt-ph-txt'">{{ curItem.shareText || '分享' }}</text>
            </div>
          </div>
        </div>
      </div>

      <!-- Video Loading / Error: full width opaque cover until first decoded frame arrives -->
      <div v-if="!curItem.isImages && !holeVisible" key="pt-stage-idle" class="dy-pt-inner dy-pt-stage-col dy-pt-stage-solid" :style="L.pt.ptVideoOverlayInner">
        <div class="dy-pt-idle-full" @touchstart="onPtStageTS" @touchend="onPtStageTE" @click="onPtStageTap">
          <div :key="'pt-id-' + stageAnimKey" :class="ptStageIdleClass">
            <image v-if="curItem.cover && play.state !== 'error'" class="dy-pt-idle-cover" :src="curItem.cover" resize="contain"></image>
            <image v-if="(!curItem.cover || play.state === 'error') && !isNativePortrait" class="dy-pt-idle-logo" :src="icons.logo" resize="contain"></image>
            <text v-if="(!curItem.cover || play.state === 'error') && !isNativePortrait" class="dy-pt-idle-title">{{ playIdleText }}</text>
            <text v-if="(!curItem.cover || play.state === 'error') && play.note && !isNativePortrait" class="dy-pt-idle-sub">{{ play.note }}</text>
            <div v-if="play.state === 'error' && !isNativePortrait" class="dy-pt-btn" @click="onRetryPlay">
              <text class="dy-pt-btn-txt">重试</text>
            </div>
          </div>
        </div>
      </div>

      <!-- Native Portrait Action Rail Overlay on Cover/Idle (SpaceX 568x1210) -->
      <div v-if="!curItem.isImages && !holeVisible && isNativePortrait" key="pt-idle-ov" class="dy-pt-inner-trans dy-pt-stage-col dy-pt-ov-over-hole" :style="L.pt.ptVideoOverlayOverHole">
        <div class="dy-pt-stage-row">
          <div class="dy-pt-stage-main dy-sx-pt-idle-main" @touchstart="onPtStageTS" @touchend="onPtStageTE" @click="onPtStageTap">
            <image v-if="!curItem.cover || play.state === 'error'" class="dy-pt-idle-logo dy-sx-pt-idle-logo" :src="icons.logo" resize="contain"></image>
            <text v-if="!curItem.cover || play.state === 'error'" class="dy-pt-idle-title dy-sx-pt-idle-title">{{ playIdleText }}</text>
            <text v-if="(!curItem.cover || play.state === 'error') && play.note" class="dy-pt-idle-sub dy-sx-pt-idle-sub">{{ play.note }}</text>
            <div v-if="play.state === 'error'" class="dy-pt-btn dy-sx-pt-retry-btn" @click="onRetryPlay">
              <text class="dy-pt-btn-txt dy-sx-pt-retry-txt">重试</text>
            </div>
          </div>
          <div class="dy-pt-act-col dy-sx-pt-act-col">
            <div class="dy-pt-act-anim">
              <div class="dy-pt-avatar-wrap dy-sx-pt-avatar-wrap">
                <div class="dy-pt-avatar-btn dy-sx-pt-avatar-btn" @click="onOpenCurrentAuthor">
                  <image v-if="curItem.authorAvatar" class="dy-pt-avatar-img dy-sx-pt-avatar-img" :src="curItem.authorAvatar" resize="cover"></image>
                  <image v-if="!curItem.authorAvatar" class="dy-pt-avatar-img dy-sx-pt-avatar-img" :src="icons.logo" resize="contain"></image>
                </div>
                <div v-if="curItem.authorSecUid" :class="curItem.followed ? 'dy-pt-follow-badge dy-pt-follow-badge-on dy-sx-pt-follow-badge dy-sx-pt-follow-badge-on' : 'dy-pt-follow-badge dy-sx-pt-follow-badge'" @click="onFollowCurrent">
                  <text :class="curItem.followed ? 'dy-pt-follow-badge-text dy-sx-pt-follow-badge-text-on' : 'dy-pt-follow-badge-text dy-sx-pt-follow-badge-text'">{{ curItem.followed ? '已关' : '+' }}</text>
                </div>
              </div>
              <div class="dy-pt-act-capsule dy-sx-pt-act-capsule">
                <div class="dy-pt-act-btn dy-sx-pt-act-btn" @click="onToggleDigg">
                  <image class="dy-pt-act-icon dy-sx-pt-act-icon" :src="curItem.liked ? icons.heartOn : icons.actionHeart" resize="contain"></image>
                  <text :class="curItem.liked ? 'dy-pt-act-text dy-pt-act-text-rose dy-sx-pt-act-text' : 'dy-pt-act-text dy-sx-pt-act-text'">{{ curItem.diggText }}</text>
                </div>
                <div class="dy-pt-act-btn dy-sx-pt-act-btn" @click="onToggleDrawer">
                  <image class="dy-pt-act-icon dy-sx-pt-act-icon" :src="showDrawer && drawerMode === 'cmt' ? icons.commentOn : icons.comment" resize="contain"></image>
                  <text class="dy-pt-act-text dy-sx-pt-act-text">{{ curItem.commentText }}</text>
                </div>
                <div class="dy-pt-act-btn dy-sx-pt-act-btn" @click="onToggleCollect">
                  <image class="dy-pt-act-icon dy-sx-pt-act-icon" :src="curItem.collected ? icons.starOn : icons.actionStar" resize="contain"></image>
                  <text :class="curItem.collected ? 'dy-pt-act-text dy-pt-act-text-gold dy-sx-pt-act-text' : 'dy-pt-act-text dy-sx-pt-act-text'">{{ curItem.collectText }}</text>
                </div>
                <div class="dy-pt-act-btn dy-pt-act-btn-last dy-sx-pt-act-btn" @click="onToggleShareDrawer">
                  <image class="dy-pt-act-icon dy-sx-pt-act-icon" :src="showDrawer && drawerMode === 'share' ? icons.shareOn : icons.share" resize="contain"></image>
                  <text class="dy-pt-act-text dy-sx-pt-act-text">{{ curItem.shareText || '分享' }}</text>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Live Hardware Video: unrotated <video> hole sibling + rotated transparent action rail & floating bar -->
      <video
        v-if="!curItem.isImages && holeVisible"
        key="pt-live-hole"
        class="dy-pt-hole-v"
        :style="L.pt.ptVideoSlot"
        @touchstart="onPtStageTS"
        @touchmove="onPtStageTM"
        @touchend="onPtStageTE"
        @touchcancel="onPtStageTC"
        @click="onPtStageTap"
      ></video>
      <div v-if="!curItem.isImages && holeVisible" key="pt-live-ov" class="dy-pt-inner-trans dy-pt-stage-col dy-pt-ov-over-hole" :style="L.pt.ptVideoOverlayOverHole">
        <div class="dy-pt-stage-row">
          <div
            class="dy-pt-stage-main"
            @touchstart="onPtStageTS"
            @touchmove="onPtStageTM"
            @touchend="onPtStageTE"
            @touchcancel="onPtStageTC"
            @click="onPtStageTap"
          ></div>

          <div
            :class="showFloatingBar ? (isNativePortrait ? 'dy-pt-act-col dy-pt-act-col-bar dy-sx-pt-act-col' : 'dy-pt-act-col dy-pt-act-col-bar') : (isNativePortrait ? 'dy-pt-act-col dy-sx-pt-act-col' : 'dy-pt-act-col')"
            @touchstart="onSpeedOnlyTS"
            @touchmove="onSpeedOnlyTM"
            @touchend="onSpeedOnlyTE"
            @touchcancel="onSpeedOnlyTC"
          >
            <div class="dy-pt-act-anim">
              <div :class="isNativePortrait ? 'dy-pt-avatar-wrap dy-sx-pt-avatar-wrap' : 'dy-pt-avatar-wrap'">
                <div
                  :class="isNativePortrait ? 'dy-pt-avatar-btn dy-sx-pt-avatar-btn' : 'dy-pt-avatar-btn'"
                  @touchstart="onSpeedOnlyTS"
                  @touchmove="onSpeedOnlyTM"
                  @touchend="onSpeedOnlyTE"
                  @touchcancel="onSpeedOnlyTC"
                  @click="onOpenCurrentAuthor"
                >
                  <image v-if="curItem.authorAvatar" :class="isNativePortrait ? 'dy-pt-avatar-img dy-sx-pt-avatar-img' : 'dy-pt-avatar-img'" :src="curItem.authorAvatar" resize="cover"></image>
                  <image v-if="!curItem.authorAvatar" :class="isNativePortrait ? 'dy-pt-avatar-img dy-sx-pt-avatar-img' : 'dy-pt-avatar-img'" :src="icons.logo" resize="contain"></image>
                </div>
                <div
                  v-if="curItem.authorSecUid"
                  :class="curItem.followed ? (isNativePortrait ? 'dy-pt-follow-badge dy-pt-follow-badge-on dy-sx-pt-follow-badge dy-sx-pt-follow-badge-on' : 'dy-pt-follow-badge dy-pt-follow-badge-on') : (isNativePortrait ? 'dy-pt-follow-badge dy-sx-pt-follow-badge' : 'dy-pt-follow-badge')"
                  @touchstart="onSpeedOnlyTS"
                  @touchmove="onSpeedOnlyTM"
                  @touchend="onSpeedOnlyTE"
                  @touchcancel="onSpeedOnlyTC"
                  @click="onFollowCurrent"
                >
                  <text :class="isNativePortrait ? (curItem.followed ? 'dy-pt-follow-badge-text dy-sx-pt-follow-badge-text-on' : 'dy-pt-follow-badge-text dy-sx-pt-follow-badge-text') : 'dy-pt-follow-badge-text'">{{ curItem.followed ? '已关' : '+' }}</text>
                </div>
              </div>

              <div :class="isNativePortrait ? 'dy-pt-act-capsule dy-sx-pt-act-capsule' : 'dy-pt-act-capsule'">
                <div
                  :class="isNativePortrait ? 'dy-pt-act-btn dy-sx-pt-act-btn' : 'dy-pt-act-btn'"
                  @touchstart="onSpeedOnlyTS"
                  @touchmove="onSpeedOnlyTM"
                  @touchend="onSpeedOnlyTE"
                  @touchcancel="onSpeedOnlyTC"
                  @click="onToggleDigg"
                >
                  <image :class="isNativePortrait ? 'dy-pt-act-icon dy-sx-pt-act-icon' : 'dy-pt-act-icon'" :src="curItem.liked ? icons.heartOn : icons.actionHeart" resize="contain"></image>
                  <text :class="curItem.liked ? (isNativePortrait ? 'dy-pt-act-text dy-pt-act-text-rose dy-sx-pt-act-text' : 'dy-pt-act-text dy-pt-act-text-rose') : (isNativePortrait ? 'dy-pt-act-text dy-sx-pt-act-text' : 'dy-pt-act-text')">{{ curItem.diggText }}</text>
                </div>
                <div
                  :class="isNativePortrait ? 'dy-pt-act-btn dy-sx-pt-act-btn' : 'dy-pt-act-btn'"
                  @touchstart="onSpeedOnlyTS"
                  @touchmove="onSpeedOnlyTM"
                  @touchend="onSpeedOnlyTE"
                  @touchcancel="onSpeedOnlyTC"
                  @click="onToggleDrawer"
                >
                  <image :class="isNativePortrait ? 'dy-pt-act-icon dy-sx-pt-act-icon' : 'dy-pt-act-icon'" :src="showDrawer && drawerMode === 'cmt' ? icons.commentOn : icons.comment" resize="contain"></image>
                  <text :class="isNativePortrait ? 'dy-pt-act-text dy-sx-pt-act-text' : 'dy-pt-act-text'">{{ curItem.commentText }}</text>
                </div>
                <div
                  :class="isNativePortrait ? 'dy-pt-act-btn dy-sx-pt-act-btn' : 'dy-pt-act-btn'"
                  @touchstart="onSpeedOnlyTS"
                  @touchmove="onSpeedOnlyTM"
                  @touchend="onSpeedOnlyTE"
                  @touchcancel="onSpeedOnlyTC"
                  @click="onToggleCollect"
                >
                  <image :class="isNativePortrait ? 'dy-pt-act-icon dy-sx-pt-act-icon' : 'dy-pt-act-icon'" :src="curItem.collected ? icons.starOn : icons.actionStar" resize="contain"></image>
                  <text :class="curItem.collected ? (isNativePortrait ? 'dy-pt-act-text dy-pt-act-text-gold dy-sx-pt-act-text' : 'dy-pt-act-text dy-pt-act-text-gold') : (isNativePortrait ? 'dy-pt-act-text dy-sx-pt-act-text' : 'dy-pt-act-text')">{{ curItem.collectText }}</text>
                </div>
                <div
                  :class="isNativePortrait ? 'dy-pt-act-btn dy-pt-act-btn-last dy-sx-pt-act-btn' : 'dy-pt-act-btn dy-pt-act-btn-last'"
                  @touchstart="onSpeedOnlyTS"
                  @touchmove="onSpeedOnlyTM"
                  @touchend="onSpeedOnlyTE"
                  @touchcancel="onSpeedOnlyTC"
                  @click="onToggleShareDrawer"
                >
                  <image :class="isNativePortrait ? 'dy-pt-act-icon dy-sx-pt-act-icon' : 'dy-pt-act-icon'" :src="showDrawer && drawerMode === 'share' ? icons.shareOn : icons.share" resize="contain"></image>
                  <text :class="isNativePortrait ? 'dy-pt-act-text dy-sx-pt-act-text' : 'dy-pt-act-text'">{{ curItem.shareText || '分享' }}</text>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div v-if="showFloatingBar" :class="isNativePortrait ? 'dy-pt-float-bar dy-sx-pt-float-bar' : 'dy-pt-float-bar'" :style="L.pt.ptFloatBar">
          <div :class="isNativePortrait ? 'dy-pt-float-seek dy-sx-pt-float-seek' : 'dy-pt-float-seek'">
            <seekbar :class="isNativePortrait ? 'dy-pt-seek-bar dy-sx-pt-seek-bar' : 'dy-pt-seek-bar'" :style="L.pt.ptSeekTrack" :max="seekMax" :value="seekVal" :active-color="'#FFFFFF'" :track-color="'rgba(255,255,255,0.24)'" :handle-color="'#FFFFFF'" @changing="onSeekChanging" @change="onSeekChange"></seekbar>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-float-ctrl dy-sx-pt-float-ctrl' : 'dy-pt-float-ctrl'">
            <div class="dy-pt-float-left">
              <div :class="isNativePortrait ? 'dy-pt-mini-btn dy-sx-pt-mini-btn' : 'dy-pt-mini-btn'" @click="onTogglePlayPause">
                <image :class="isNativePortrait ? 'dy-pt-mini-icon dy-sx-pt-mini-icon' : 'dy-pt-mini-icon'" :src="play.state === 'playing' ? icons.pause : icons.play" resize="contain"></image>
              </div>
              <text :class="isNativePortrait ? 'dy-pt-float-time dy-sx-pt-float-time' : 'dy-pt-float-time'">{{ posText }}</text>
              <text :class="isNativePortrait ? 'dy-pt-float-time-dim dy-sx-pt-float-time' : 'dy-pt-float-time-dim'">{{ durSlashText }}</text>
              <text v-if="play.state === 'paused'" :class="isNativePortrait ? 'dy-pt-float-paused dy-sx-pt-float-paused' : 'dy-pt-float-paused'">已暂停</text>
              <div v-if="speed2xLocked" :class="isNativePortrait ? 'dy-pt-speed-lock-pill dy-sx-pt-speed-lock-pill' : 'dy-pt-speed-lock-pill'">
                <text :class="isNativePortrait ? 'dy-pt-speed-lock-text dy-sx-pt-speed-lock-text' : 'dy-pt-speed-lock-text'">2.0x</text>
              </div>
            </div>
            <div class="dy-pt-float-right">
              <div :class="isNativePortrait ? 'dy-pt-float-sw dy-sx-pt-float-sw' : 'dy-pt-float-sw'" @click="onPlayPrev">
                <image :class="isNativePortrait ? 'dy-pt-sw-icon dy-sx-pt-sw-icon' : 'dy-pt-sw-icon'" :src="icons.prev" resize="contain"></image>
              </div>
              <div :class="isNativePortrait ? 'dy-pt-float-sw dy-sx-pt-float-sw' : 'dy-pt-float-sw'" @click="onPlayNext">
                <image :class="isNativePortrait ? 'dy-pt-sw-icon dy-sx-pt-sw-icon' : 'dy-pt-sw-icon'" :src="icons.next" resize="contain"></image>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Slot 2 (Sheet Mode): Shrunken Video Hole / Photo / Cover (rotated devices only) -->
    <div v-if="showDrawer && !isNativePortrait" :class="holeVisible ? 'dy-pt-slot-video' : 'dy-pt-slot-solid'" :style="L.pt.ptSheetVideoSlot">
      <video
        v-if="!curItem.isImages && holeVisible"
        key="pt-sh-hole"
        class="dy-pt-hole-v"
        :style="L.pt.ptSheetVideoSlot"
        @touchstart="onSpeedOnlyTS"
        @touchmove="onSpeedOnlyTM"
        @touchend="onSpeedOnlyTE"
        @touchcancel="onSpeedOnlyTC"
        @click="onSheetVideoTap"
      ></video>
      <div
        v-if="!curItem.isImages && holeVisible"
        key="pt-sh-ov"
        class="dy-pt-inner-trans dy-pt-ov-over-hole"
        :style="ptSheetOverlayOverHoleStyle"
        @touchstart="onSpeedOnlyTS"
        @touchmove="onSpeedOnlyTM"
        @touchend="onSpeedOnlyTE"
        @touchcancel="onSpeedOnlyTC"
        @click="onSheetVideoTap"
      ></div>
      <div v-if="curItem.isImages || !holeVisible" key="pt-sh-solid" class="dy-pt-inner dy-pt-stage-solid" :style="L.pt.ptSheetVideoOverlayInner" @click="onCloseDrawer">
        <image v-if="curItem.isImages && curPhotoUrl" class="dy-pt-stage-img" :src="curPhotoUrl" resize="contain"></image>
        <image v-if="!curItem.isImages && !holeVisible && curItem.cover" class="dy-pt-stage-img" :src="curItem.cover" resize="contain"></image>
      </div>
    </div>

    <!-- Slot 3 (Permanently Mounted): Portrait Top Bar (blank tap-to-close strip while sheet is open) -->
    <div v-if="!isNativePortrait" class="dy-pt-slot-cinema" :style="L.pt.ptTopSlot">
      <div v-if="showDrawer" class="dy-pt-topbar dy-pt-topbar-clear" :style="L.pt.ptTopInner" @click="onCloseDrawer"></div>
      <div v-else class="dy-pt-topbar dy-pt-topbar-clear" :style="L.pt.ptTopInner">
        <div v-if="playFromSub" class="dy-pt-back-btn" @click="onExitPlay">
          <image class="dy-pt-back-icon" :src="icons.back" resize="contain"></image>
          <text class="dy-pt-back-text">返回</text>
        </div>
        <div v-if="!playFromSub" class="dy-pt-topbtn dy-pt-topbtn-clear" @click="onOpenPtSetting">
          <image class="dy-pt-topicon" :src="icons.tabSet" resize="contain"></image>
        </div>
        <div class="dy-pt-topcenter">
          <div v-if="!playFromSub" class="dy-pt-title-hit" @click="onRefreshFeedStream">
            <text class="dy-pt-toptitle">{{ ptTopTitle }}</text>
            <div class="dy-pt-title-bar"></div>
          </div>
          <div class="dy-pt-orient-btn" @click="onQuickSwitchOrientation">
            <image class="dy-pt-orient-icon" :src="icons.rotate" resize="contain"></image>
            <text class="dy-pt-orient-text">横屏</text>
          </div>
        </div>
        <div class="dy-pt-topbtn dy-pt-topbtn-clear" @click="onOpenPtSearch">
          <image class="dy-pt-topicon" :src="icons.searchSm" resize="contain"></image>
        </div>
      </div>
    </div>

    <!-- Native Portrait Bottom Info Strip + Nav Bar (SpaceX 568x1210: y=bottom) -->
    <div v-if="isNativePortrait && !showDrawer" class="dy-pt-slot-cinema" :style="L.pt.ptBottomSlot">
      <div class="dy-pt-inner" :style="L.pt.ptBottomInner">
        <div
          class="dy-pt-info dy-sx-pt-info"
          :style="L.pt.ptInfoStrip"
          @touchstart="onSpeedOnlyTS"
          @touchmove="onSpeedOnlyTM"
          @touchend="onSpeedOnlyTE"
          @touchcancel="onSpeedOnlyTC"
        >
          <div v-if="speed2xPressing" :class="ptSpeedBoxClass">
            <div class="dy-pt-speed-top dy-sx-pt-speed-top">
              <div :class="ptSpeedBadgeClass">
                <text :class="ptSpeedBadgeTextClass">{{ speed2xBadgeText }}</text>
              </div>
            </div>
            <text :class="ptSpeedMainClass">{{ speed2xPromptText }}</text>
            <text class="dy-pt-speed-sub dy-sx-pt-speed-sub">{{ speed2xSubText }}</text>
          </div>
          <div v-if="!speed2xPressing" :key="'pt-in-np-' + stageAnimKey" :class="ptInfoAnimClass">
            <div v-if="toastText" class="dy-pt-toast dy-sx-pt-toast">
              <text class="dy-pt-toast-text dy-sx-pt-toast-text">{{ toastText }}</text>
            </div>
            <div class="dy-pt-info-head dy-sx-pt-info-head">
              <div
                class="dy-pt-author-btn dy-sx-pt-author-btn"
                @touchstart="onSpeedOnlyTS"
                @touchmove="onSpeedOnlyTM"
                @touchend="onSpeedOnlyTE"
                @touchcancel="onSpeedOnlyTC"
                @click="onOpenCurrentAuthor"
              >
                <text class="dy-pt-author dy-sx-pt-author">{{ ptAuthorText }}</text>
              </div>
              <div v-if="curItem.isImages" class="dy-pt-kind-tag">
                <text class="dy-pt-kind-text">图文 {{ photoIndexText }}</text>
              </div>
              <div v-if="speed2xLocked && !curItem.isImages" class="dy-pt-speed-lock-pill dy-sx-pt-speed-lock-pill">
                <text class="dy-pt-speed-lock-text dy-sx-pt-speed-lock-text">2.0x</text>
              </div>
            </div>
            <div class="dy-pt-desc-box dy-sx-pt-desc-box">
              <text class="dy-pt-desc dy-sx-pt-desc">{{ ptDescText }}</text>
            </div>
            <div v-if="curItem.isImages" class="dy-pt-seg-wrap">
              <div class="dy-pt-seg-row">
                <div v-for="seg in photoSegments" :key="seg.idx" :class="seg.active ? 'dy-pt-seg dy-pt-seg-on' : 'dy-pt-seg'"></div>
              </div>
              <div class="dy-pt-bgm-row">
                <text class="dy-pt-bgm-text">{{ photoStatusText }}</text>
              </div>
            </div>
          </div>
        </div>
        <div class="dy-pt-nav dy-pt-nav-cinema dy-sx-pt-nav" :style="L.pt.ptNavBar">
          <div v-for="t in ptNavTabs" :key="t.id" class="dy-pt-nav-item dy-sx-pt-nav-item" @click="selectPtTab(t.id)">
            <text :class="tab === t.id ? 'dy-pt-nav-text dy-pt-nav-text-on dy-sx-pt-nav-text' : 'dy-pt-nav-text dy-sx-pt-nav-text'">{{ t.label }}</text>
            <div :class="tab === t.id ? 'dy-pt-nav-dot dy-sx-pt-nav-dot' : 'dy-pt-nav-dot-off dy-sx-pt-nav-dot-off'"></div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- ==================== PORTRAIT NON-VIDEO PAGES ==================== -->
  <div v-else-if="isPortraitMode" key="pt-sub" :class="isNativePortrait ? 'dy-pt-root dy-pt-root-native' : 'dy-pt-root'">
    <div class="dy-pt-canvas" :style="L.pt.ptFullCanvas">
      <!-- Sub-page: Private Chat Detail -->
      <div v-if="ptSubPage === 'chat'" :key="'pt-sub-chat'" class="dy-pt-page dy-pt-page-in">
        <div :class="isNativePortrait ? 'dy-pt-topbar dy-sx-pt-topbar' : 'dy-pt-topbar'" :style="ptTopBarStyle">
          <div :class="isNativePortrait ? 'dy-pt-back-btn dy-sx-pt-back-btn' : 'dy-pt-back-btn'" @click="onClosePtChat">
            <image :class="isNativePortrait ? 'dy-pt-back-icon dy-sx-pt-back-icon' : 'dy-pt-back-icon'" :src="icons.back" resize="contain"></image>
            <text :class="isNativePortrait ? 'dy-pt-back-text dy-sx-pt-back-text' : 'dy-pt-back-text'">返回</text>
          </div>
          <div class="dy-pt-chat-head-mid" @click="onOpenChatPeerSpace">
            <image v-if="activeConv && activeConv.avatar" :class="isNativePortrait ? 'dy-pt-chat-avatar dy-sx-pt-chat-avatar' : 'dy-pt-chat-avatar'" :src="activeConv.avatar" resize="cover"></image>
            <image v-if="!activeConv || !activeConv.avatar" :class="isNativePortrait ? 'dy-pt-chat-avatar dy-sx-pt-chat-avatar' : 'dy-pt-chat-avatar'" :src="icons.logo" resize="contain"></image>
            <text :class="isNativePortrait ? 'dy-pt-toptitle dy-sx-pt-toptitle' : 'dy-pt-toptitle'">{{ ptChatTitleText }}</text>
            <div v-if="activeConv && activeConv.sparkText" class="dy-pt-spark">
              <image class="dy-pt-spark-icon" :src="activeConv.sparkIcon" resize="contain"></image>
              <text :class="activeConv.sparkPtCls">{{ activeConv.sparkText }}</text>
            </div>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-topbtn dy-sx-pt-topbtn' : 'dy-pt-topbtn'" @click="onRefreshPtChat">
            <image :class="isNativePortrait ? 'dy-pt-topicon dy-sx-pt-topicon' : 'dy-pt-topicon'" :src="icons.refresh" resize="contain"></image>
          </div>
        </div>
        <div v-if="toastText" :class="isNativePortrait ? 'dy-pt-toast dy-pt-toast-sub dy-sx-pt-toast' : 'dy-pt-toast dy-pt-toast-sub'">
          <text :class="isNativePortrait ? 'dy-pt-toast-text dy-sx-pt-toast-text' : 'dy-pt-toast-text'">{{ toastText }}</text>
        </div>
        <scroller class="dy-pt-chat-list">
          <div v-if="activeConvId && msgHasMore" :class="isNativePortrait ? 'dy-pt-more-row dy-sx-pt-more-row' : 'dy-pt-more-row'" @click="onLoadOlderMessages(true)">
            <div class="dy-pt-older-pill">
              <text class="dy-pt-older-text">{{ msgLoadingOlder ? '正在加载更早消息…' : '加载更早消息' }}</text>
            </div>
          </div>
          <div v-for="m in msgItems" :key="m.key" ref="msgNodes" class="dy-pt-chat-row">
            <div v-if="m.kind === 'system'" class="dy-pt-chat-sys">
              <text :class="isNativePortrait ? 'dy-pt-chat-sys-text dy-sx-pt-chat-sys-text' : 'dy-pt-chat-sys-text'">{{ m.bodyText }}</text>
            </div>
            <div v-if="m.kind !== 'system'" class="dy-pt-chat-block">
              <text v-if="m.timeText" :class="isNativePortrait ? 'dy-pt-chat-time dy-sx-pt-chat-time' : 'dy-pt-chat-time'">{{ m.timeText }}</text>
              <div :class="m.isMe ? 'dy-pt-chat-line dy-pt-chat-line-self' : 'dy-pt-chat-line'">
                <image v-if="!m.isMe" :class="isNativePortrait ? 'dy-pt-chat-msg-av dy-sx-pt-chat-msg-av' : 'dy-pt-chat-msg-av'" :src="(activeConv && activeConv.avatar) || icons.logo" resize="cover"></image>
                <div v-if="m.kind === 'text'" :class="m.isMe ? 'dy-pt-chat-bub dy-pt-chat-bub-self' : 'dy-pt-chat-bub'">
                  <text v-if="!m.hasEmoji" :class="isNativePortrait ? 'dy-pt-chat-bub-text dy-sx-pt-chat-bub-text' : 'dy-pt-chat-bub-text'">{{ m.bodyText }}</text>
                  <div v-if="m.hasEmoji" class="dy-pt-msg-rich">
                    <div v-for="tk in m.tokens" :key="tk.tid">
                      <text v-if="tk.type === 'text'" :class="isNativePortrait ? 'dy-pt-msg-rich-txt dy-sx-pt-msg-rich-txt' : 'dy-pt-msg-rich-txt'">{{ tk.text }}</text>
                      <image v-if="tk.type === 'emoji' && tk.src" :class="isNativePortrait ? 'dy-pt-msg-emoji dy-sx-pt-msg-emoji' : 'dy-pt-msg-emoji'" :src="tk.src" resize="contain"></image>
                      <text v-if="tk.type === 'emoji' && !tk.src" :class="isNativePortrait ? 'dy-pt-msg-rich-txt dy-sx-pt-msg-rich-txt' : 'dy-pt-msg-rich-txt'">{{ tk.name }}</text>
                    </div>
                  </div>
                </div>
                <div v-if="m.kind === 'sticker' && m.stickerSrc" class="dy-pt-chat-sticker-wrap">
                  <image :class="m.stickerCompact ? 'dy-pt-chat-sticker-sm' : 'dy-pt-chat-sticker'" :src="m.stickerSrc" resize="contain"></image>
                </div>
                <div v-if="m.kind === 'sticker' && !m.stickerSrc" :class="m.isMe ? 'dy-pt-chat-bub dy-pt-chat-bub-self' : 'dy-pt-chat-bub'">
                  <text :class="isNativePortrait ? 'dy-pt-chat-bub-text dy-sx-pt-chat-bub-text' : 'dy-pt-chat-bub-text'">{{ m.bodyText }}</text>
                </div>
                <div v-if="m.kind === 'video'" class="dy-pt-chat-card" @click="onOpenChatVideo(m)">
                  <image v-if="m.cover" class="dy-pt-chat-card-img" :src="m.cover" resize="cover"></image>
                  <div class="dy-pt-chat-card-info">
                    <div class="dy-pt-chat-card-row">
                      <image class="dy-pt-chat-card-play" :src="icons.play" resize="contain"></image>
                      <div class="dy-pt-chat-card-tbox">
                        <text class="dy-pt-chat-card-title">{{ m.title }}</text>
                      </div>
                    </div>
                    <text class="dy-pt-chat-card-sub">{{ m.unavailable ? '作品不可查看' : (m.authorName || m.mediaBadge || '点击查看') }}</text>
                  </div>
                </div>
                <image v-if="m.isMe" :class="isNativePortrait ? 'dy-pt-chat-msg-av dy-sx-pt-chat-msg-av' : 'dy-pt-chat-msg-av'" :src="selfUser.avatar || icons.logo" resize="cover"></image>
              </div>
              <div v-if="m.readReceiptText" class="dy-pt-read-row">
                <image v-if="m.readReceiptShowAvatar" class="dy-pt-read-av" :src="(activeConv && activeConv.avatar) || icons.logo" resize="cover"></image>
                <text :class="m.readReceiptUnread ? 'dy-pt-read-txt dy-pt-read-txt-dim' : 'dy-pt-read-txt'">{{ m.readReceiptText }}</text>
              </div>
            </div>
          </div>
          <div v-if="msgItems.length === 0" :class="isNativePortrait ? 'dy-pt-empty dy-sx-pt-empty' : 'dy-pt-empty'">
            <text :class="isNativePortrait ? 'dy-pt-empty-text dy-sx-pt-empty-text' : 'dy-pt-empty-text'">{{ msgChatLoading ? '消息加载中…' : '暂无历史消息' }}</text>
          </div>
          <div ref="msgTail" class="dy-pt-chat-tail"></div>
        </scroller>
        <div :class="isNativePortrait ? (msgEmojiOpen ? 'dy-pt-sheet-foot dy-sx-pt-sheet-foot-open' : 'dy-pt-sheet-foot dy-sx-pt-sheet-foot') : 'dy-pt-sheet-foot'">
          <div :class="isNativePortrait ? 'dy-pt-input-hit dy-sx-pt-input-hit' : 'dy-pt-input-hit'" @click="onOpenMsgInput">
            <text :class="msgDraft ? (isNativePortrait ? 'dy-pt-input-text dy-pt-input-text-val dy-sx-pt-input-text' : 'dy-pt-input-text dy-pt-input-text-val') : (isNativePortrait ? 'dy-pt-input-text dy-sx-pt-input-text' : 'dy-pt-input-text')">{{ msgDraftDisplayPt }}</text>
          </div>
          <div :class="msgEmojiOpen ? (isNativePortrait ? 'dy-pt-emo-btn dy-pt-emo-btn-on dy-sx-pt-emo-btn' : 'dy-pt-emo-btn dy-pt-emo-btn-on') : (isNativePortrait ? 'dy-pt-emo-btn dy-sx-pt-emo-btn' : 'dy-pt-emo-btn')" @click="onToggleMsgEmoji">
            <image :class="isNativePortrait ? 'dy-pt-emo-btn-icon dy-sx-pt-emo-btn-icon' : 'dy-pt-emo-btn-icon'" :src="msgEmojiOpen ? icons.emojiOn : icons.emoji" resize="contain"></image>
          </div>
          <div :class="(msgDraft && !msgSending) ? (isNativePortrait ? 'dy-pt-send-btn dy-sx-pt-send-btn' : 'dy-pt-send-btn') : (isNativePortrait ? 'dy-pt-send-btn dy-pt-send-btn-dim dy-sx-pt-send-btn' : 'dy-pt-send-btn dy-pt-send-btn-dim')" @click="onSendMsg">
            <text :class="(msgDraft && !msgSending) ? (isNativePortrait ? 'dy-pt-send-text dy-sx-pt-send-text' : 'dy-pt-send-text') : (isNativePortrait ? 'dy-pt-send-text dy-pt-send-text-dim dy-sx-pt-send-text' : 'dy-pt-send-text dy-pt-send-text-dim')">{{ msgSending ? '发送中' : '发送' }}</text>
          </div>
        </div>
        <div v-if="activeConvId && msgEmojiOpen" :class="isNativePortrait ? 'dy-pt-emo-panel dy-sx-pt-emo-panel' : 'dy-pt-emo-panel'">
          <div class="dy-pt-emo-bar">
            <div class="dy-pt-emo-tabs">
              <div :class="msgEmojiTab === 'emoji' ? 'dy-pt-emo-tab dy-pt-emo-tab-on' : 'dy-pt-emo-tab'" @click="onSwitchMsgEmojiTab('emoji')">
                <text :class="msgEmojiTab === 'emoji' ? 'dy-pt-emo-tab-txt dy-pt-emo-tab-txt-on' : 'dy-pt-emo-tab-txt'">表情</text>
              </div>
              <div :class="msgEmojiTab === 'fav' ? 'dy-pt-emo-tab dy-pt-emo-tab-on' : 'dy-pt-emo-tab'" @click="onSwitchMsgEmojiTab('fav')">
                <text :class="msgEmojiTab === 'fav' ? 'dy-pt-emo-tab-txt dy-pt-emo-tab-txt-on' : 'dy-pt-emo-tab-txt'">{{ msgFavTabLabel }}</text>
              </div>
            </div>
            <div class="dy-pt-emo-pg" @click="onCloseMsgEmoji">
              <text class="dy-pt-emo-pg-txt">收起</text>
            </div>
          </div>
          <scroller :key="'pt-emo-sc-' + msgEmojiTab" class="dy-pt-emo-scroll" @scroll="onEmoPanelScroll" @scrollend="onEmoPanelScroll">
            <div v-if="msgEmojiTab === 'emoji'" class="dy-pt-emo-grid">
              <div v-for="em in msgEmojiItems" :key="em.key" class="dy-pt-emo-cell" @click="onPickMsgEmoji(em)">
                <image v-if="em.src" class="dy-pt-emo-img" :src="em.src" resize="contain"></image>
                <text v-if="!em.src" class="dy-pt-emo-fb">{{ em.name }}</text>
              </div>
            </div>
            <div v-if="msgEmojiTab === 'emoji' && msgEmojiLoading" class="dy-pt-emo-empty">
              <text class="dy-pt-emo-fb">表情加载中…</text>
            </div>
            <div v-if="msgEmojiTab === 'emoji' && !msgEmojiLoading && msgEmojiItems.length === 0" class="dy-pt-emo-empty">
              <text class="dy-pt-emo-fb">暂无可用表情</text>
            </div>
            <div v-if="msgEmojiTab === 'fav'" class="dy-pt-fav-grid">
              <div v-for="st in msgFavStickers" :key="st.key" class="dy-pt-fav-cell" @click="onSendFavSticker(st)">
                <image v-if="st.src" class="dy-pt-fav-img" :src="st.src" resize="contain"></image>
                <text v-if="!st.src" class="dy-pt-fav-fb">{{ st.displayName || 'GIF' }}</text>
              </div>
            </div>
            <div v-if="msgEmojiTab === 'fav' && msgFavLoading" class="dy-pt-emo-empty">
              <text class="dy-pt-emo-fb">加载中…</text>
            </div>
            <div v-if="msgEmojiTab === 'fav' && !msgFavLoading && msgFavError" class="dy-pt-emo-empty" @click="onRetryFavStickers">
              <text class="dy-pt-emo-fb">加载失败，点击重试</text>
            </div>
            <div v-if="msgEmojiTab === 'fav' && !msgFavLoading && !msgFavError && msgFavStickers.length === 0" class="dy-pt-emo-empty">
              <text class="dy-pt-emo-fb">暂无收藏表情</text>
            </div>
            <div v-if="msgEmojiTab === 'fav' && !msgFavLoading && !msgFavError && msgFavStickers.length > 0 && !msgFavCompleted" class="dy-pt-fav-more" @click="onLoadMoreFavStickers">
              <text class="dy-pt-fav-more-txt">{{ msgFavLoadingMore ? '加载中…' : '加载更多收藏' }}</text>
            </div>
          </scroller>
        </div>
      </div>

      <!-- Sub-page: Portrait Search -->
      <div v-else-if="ptSubPage === 'search'" :key="'pt-sub-search'" :class="isNativePortrait ? 'dy-pt-page dy-pt-page-in dy-sx-pt-subpage' : 'dy-pt-page dy-pt-page-in'">
        <div :class="isNativePortrait ? 'dy-pt-topbar dy-sx-pt-topbar' : 'dy-pt-topbar'" :style="ptTopBarStyle">
          <div :class="isNativePortrait ? 'dy-pt-back-btn dy-sx-pt-back-btn' : 'dy-pt-back-btn'" @click="onBackPtSearch">
            <image :class="isNativePortrait ? 'dy-pt-back-icon dy-sx-pt-back-icon' : 'dy-pt-back-icon'" :src="icons.back" resize="contain"></image>
            <text :class="isNativePortrait ? 'dy-pt-back-text dy-sx-pt-back-text' : 'dy-pt-back-text'">返回</text>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-input-hit dy-sx-pt-input-hit' : 'dy-pt-input-hit'" @click="onOpenSearchInput">
            <text :class="searchQuery ? (isNativePortrait ? 'dy-pt-input-text dy-pt-input-text-val dy-sx-pt-input-text' : 'dy-pt-input-text dy-pt-input-text-val') : (isNativePortrait ? 'dy-pt-input-text dy-sx-pt-input-text' : 'dy-pt-input-text')">{{ ptSearchInputText }}</text>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-search-go dy-sx-pt-search-go' : 'dy-pt-search-go'" @click="onSubmitSearch">
            <text :class="isNativePortrait ? 'dy-pt-search-go-text dy-sx-pt-search-go-text' : 'dy-pt-search-go-text'">搜索</text>
          </div>
        </div>
        <div v-if="toastText" :class="isNativePortrait ? 'dy-pt-toast dy-pt-toast-sub dy-sx-pt-toast' : 'dy-pt-toast dy-pt-toast-sub'">
          <text :class="isNativePortrait ? 'dy-pt-toast-text dy-sx-pt-toast-text' : 'dy-pt-toast-text'">{{ toastText }}</text>
        </div>

        <scroller v-if="searchView !== 'result'" class="dy-pt-scroll">
          <div v-if="searchHistory.length > 0" :class="isNativePortrait ? 'dy-pt-sec dy-sx-pt-sec' : 'dy-pt-sec'">
            <div :class="isNativePortrait ? 'dy-pt-sec-head dy-sx-pt-sec-head' : 'dy-pt-sec-head'">
              <text :class="isNativePortrait ? 'dy-pt-sec-title dy-sx-pt-sec-title' : 'dy-pt-sec-title'">搜索历史</text>
              <text :class="isNativePortrait ? 'dy-pt-sec-act dy-sx-pt-sec-act' : 'dy-pt-sec-act'" @click="onClearSearchHistory">清空</text>
            </div>
            <div :class="isNativePortrait ? 'dy-pt-chips dy-sx-pt-chips' : 'dy-pt-chips'">
              <div v-for="hw in ptSearchHistoryItems" :key="hw.raw" :class="isNativePortrait ? 'dy-pt-chip dy-sx-pt-chip' : 'dy-pt-chip'" @click="onQuickSearch(hw.raw)">
                <text :class="isNativePortrait ? 'dy-pt-chip-text dy-sx-pt-chip-text' : 'dy-pt-chip-text'">{{ hw.label }}</text>
              </div>
            </div>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-sec dy-sx-pt-sec' : 'dy-pt-sec'">
            <div :class="isNativePortrait ? 'dy-pt-sec-head dy-sx-pt-sec-head' : 'dy-pt-sec-head'">
              <text :class="isNativePortrait ? 'dy-pt-sec-title dy-sx-pt-sec-title' : 'dy-pt-sec-title'">抖音热榜</text>
              <text :class="isNativePortrait ? 'dy-pt-sec-act dy-sx-pt-sec-act' : 'dy-pt-sec-act'" @click="loadHotWords(true)">刷新</text>
            </div>
            <div v-for="h in searchHotWords" :key="h.rank" :class="isNativePortrait ? 'dy-pt-hot-row dy-sx-pt-hot-row' : 'dy-pt-hot-row'" @click="onQuickSearch(h.word)">
              <text :class="isNativePortrait ? ((h.ptRankCls || 'dy-pt-hot-rank') + ' dy-sx-pt-hot-rank') : (h.ptRankCls || 'dy-pt-hot-rank')">{{ h.rankText }}</text>
              <div :class="isNativePortrait ? 'dy-pt-hot-wbox dy-sx-pt-hot-wbox' : 'dy-pt-hot-wbox'">
                <text :class="isNativePortrait ? 'dy-pt-hot-word dy-sx-pt-hot-word' : 'dy-pt-hot-word'">{{ isNativePortrait ? h.word : (h.ptWord || h.sWord) }}</text>
              </div>
              <div v-if="h.badge" :class="isNativePortrait ? (h.ptBadgeCls + ' dy-sx-pt-hot-badge') : h.ptBadgeCls">
                <text :class="isNativePortrait ? 'dy-pt-hot-badge-txt dy-sx-pt-hot-badge-txt' : 'dy-pt-hot-badge-txt'">{{ h.badge }}</text>
              </div>
            </div>
          </div>
        </scroller>

        <div v-if="searchView === 'result'" class="dy-pt-page-body">
          <div :class="isNativePortrait ? 'dy-pt-subtabs dy-sx-pt-subtabs' : 'dy-pt-subtabs'">
            <div v-for="st in searchSubTabs" :key="st.id" :class="searchSub === st.id ? 'dy-pt-subtab dy-pt-subtab-on' : 'dy-pt-subtab'" @click="selectSearchSub(st.id)">
              <text :class="searchSub === st.id ? (isNativePortrait ? 'dy-pt-subtab-text dy-pt-subtab-text-on dy-sx-pt-subtab-text' : 'dy-pt-subtab-text dy-pt-subtab-text-on') : (isNativePortrait ? 'dy-pt-subtab-text dy-sx-pt-subtab-text' : 'dy-pt-subtab-text')">{{ st.label }}</text>
            </div>
          </div>
          <div v-if="searchNeedLogin" :class="isNativePortrait ? 'dy-pt-empty dy-pt-empty-fill dy-sx-pt-empty' : 'dy-pt-empty dy-pt-empty-fill'">
            <text :class="isNativePortrait ? 'dy-pt-empty-text dy-sx-pt-empty-text' : 'dy-pt-empty-text'">请先登录后继续搜索</text>
            <div :class="isNativePortrait ? 'dy-pt-btn dy-sx-pt-btn' : 'dy-pt-btn'" @click="onOpenLogin">
              <text :class="isNativePortrait ? 'dy-pt-btn-txt dy-sx-pt-btn-txt' : 'dy-pt-btn-txt'">扫码登录</text>
            </div>
          </div>
          <scroller v-if="!searchNeedLogin && searchSub !== 'user'" class="dy-pt-scroll">
            <div class="dy-pt-grid">
              <div v-for="(item, idx) in searchVideoItems" :key="item.id" class="dy-pt-gcard" :style="L.pt.ptGridCard" @click="onPlaySearchVideo(idx)">
                <image class="dy-pt-gthumb" :style="L.pt.ptGridThumb" :src="item.cover" resize="cover"></image>
                <div :class="isNativePortrait ? 'dy-pt-gtitle-box dy-sx-pt-gtitle-box' : 'dy-pt-gtitle-box'">
                  <text :class="isNativePortrait ? 'dy-pt-gtitle dy-sx-pt-gtitle' : 'dy-pt-gtitle'">{{ isNativePortrait ? item.sTitle : (item.ptTitle || item.sTitle) }}</text>
                </div>
                <div class="dy-pt-gmeta-row">
                  <image :class="isNativePortrait ? 'dy-pt-gmeta-heart dy-sx-pt-gmeta-heart' : 'dy-pt-gmeta-heart'" :src="icons.heart" resize="contain"></image>
                  <text :class="isNativePortrait ? 'dy-pt-gmeta dy-sx-pt-gmeta' : 'dy-pt-gmeta'">{{ item.diggText }}</text>
                </div>
              </div>
            </div>
            <div v-if="searchVideoItems.length === 0" :class="isNativePortrait ? 'dy-pt-empty dy-sx-pt-empty' : 'dy-pt-empty'">
              <text :class="isNativePortrait ? 'dy-pt-empty-text dy-sx-pt-empty-text' : 'dy-pt-empty-text'">{{ searchLoading ? searchLoadingText : (searchError || '未找到相关结果') }}</text>
            </div>
            <div v-if="searchHasMore" :class="isNativePortrait ? 'dy-pt-more-row dy-sx-pt-more-row' : 'dy-pt-more-row'">
              <div :class="isNativePortrait ? 'dy-pt-more-btn dy-sx-pt-more-btn' : 'dy-pt-more-btn'" @click="executeSearch(false)">
                <text :class="isNativePortrait ? 'dy-pt-more-text dy-sx-pt-more-text' : 'dy-pt-more-text'">{{ searchLoading ? '加载中…' : '加载更多' }}</text>
              </div>
            </div>
          </scroller>
          <scroller v-if="!searchNeedLogin && searchSub === 'user'" class="dy-pt-scroll">
            <div v-for="u in searchUserItems" :key="u.secUid || u.uid" :class="isNativePortrait ? 'dy-pt-conv-item dy-sx-pt-conv-item' : 'dy-pt-conv-item'" @click="onOpenSearchUserSpace(u)">
              <image :class="isNativePortrait ? 'dy-pt-conv-avatar dy-sx-pt-conv-avatar' : 'dy-pt-conv-avatar'" :src="u.avatar || icons.logo" resize="cover"></image>
              <div class="dy-pt-conv-body">
                <div :class="isNativePortrait ? 'dy-pt-conv-tbox dy-sx-pt-conv-tbox' : 'dy-pt-conv-tbox'">
                  <text :class="isNativePortrait ? 'dy-pt-conv-title dy-sx-pt-conv-title' : 'dy-pt-conv-title'">{{ isNativePortrait ? u.sNick : (u.ptNick || u.sNick) }}</text>
                </div>
                <div :class="isNativePortrait ? 'dy-pt-conv-lbox dy-sx-pt-conv-lbox' : 'dy-pt-conv-lbox'">
                  <text :class="isNativePortrait ? 'dy-pt-conv-last dy-sx-pt-conv-last' : 'dy-pt-conv-last'">{{ isNativePortrait ? u.statsText : (u.ptStatsText || u.statsText) }}</text>
                </div>
              </div>
              <div :class="u.followed ? (isNativePortrait ? 'dy-pt-share-btn dy-pt-share-btn-sent dy-sx-pt-share-btn' : 'dy-pt-share-btn dy-pt-share-btn-sent') : (isNativePortrait ? 'dy-pt-share-btn dy-sx-pt-share-btn' : 'dy-pt-share-btn')" @click="onToggleFollowSearchUser(u)">
                <text :class="isNativePortrait ? 'dy-pt-share-btn-text dy-sx-pt-share-btn-text' : 'dy-pt-share-btn-text'">{{ u.followed ? '已关注' : '+ 关注' }}</text>
              </div>
            </div>
            <div v-if="searchUserItems.length === 0" :class="isNativePortrait ? 'dy-pt-empty dy-sx-pt-empty' : 'dy-pt-empty'">
              <text :class="isNativePortrait ? 'dy-pt-empty-text dy-sx-pt-empty-text' : 'dy-pt-empty-text'">{{ searchLoading ? searchLoadingText : (searchError || '未找到相关用户') }}</text>
            </div>
          </scroller>
        </div>
      </div>

      <!-- Sub-page: Portrait Settings -->
      <div v-else-if="ptSubPage === 'setting'" :key="'pt-sub-setting'" :class="isNativePortrait ? 'dy-pt-page dy-pt-page-in dy-sx-pt-subpage' : 'dy-pt-page dy-pt-page-in'">
        <div :class="isNativePortrait ? 'dy-pt-topbar dy-sx-pt-topbar' : 'dy-pt-topbar'" :style="ptTopBarStyle">
          <div :class="isNativePortrait ? 'dy-pt-back-btn dy-sx-pt-back-btn' : 'dy-pt-back-btn'" @click="onClosePtSubPage">
            <image :class="isNativePortrait ? 'dy-pt-back-icon dy-sx-pt-back-icon' : 'dy-pt-back-icon'" :src="icons.back" resize="contain"></image>
            <text :class="isNativePortrait ? 'dy-pt-back-text dy-sx-pt-back-text' : 'dy-pt-back-text'">返回</text>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-toptitle-box dy-sx-pt-toptitle-box' : 'dy-pt-toptitle-box'">
            <text :class="isNativePortrait ? 'dy-pt-toptitle dy-sx-pt-toptitle' : 'dy-pt-toptitle'">设置</text>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-back-spacer dy-sx-pt-back-spacer' : 'dy-pt-back-spacer'"></div>
        </div>
        <div v-if="toastText" :class="isNativePortrait ? 'dy-pt-toast dy-pt-toast-sub dy-sx-pt-toast' : 'dy-pt-toast dy-pt-toast-sub'">
          <text :class="isNativePortrait ? 'dy-pt-toast-text dy-sx-pt-toast-text' : 'dy-pt-toast-text'">{{ toastText }}</text>
        </div>
        <scroller class="dy-pt-scroll">
          <text :class="isNativePortrait ? 'dy-pt-set-sec dy-sx-pt-set-sec' : 'dy-pt-set-sec'">支持作者</text>
          <div :class="isNativePortrait ? 'dy-pt-set-card dy-pt-set-card-sponsor dy-sx-pt-set-card' : 'dy-pt-set-card dy-pt-set-card-sponsor'" @click="onOpenSponsorModal">
            <div class="dy-pt-set-left">
              <text :class="isNativePortrait ? 'dy-pt-set-title dy-pt-set-title-gold dy-sx-pt-set-title' : 'dy-pt-set-title dy-pt-set-title-gold'">请作者喝杯咖啡</text>
              <text :class="isNativePortrait ? 'dy-pt-set-desc dy-pt-set-desc-gold dy-sx-pt-set-desc' : 'dy-pt-set-desc dy-pt-set-desc-gold'">你的每一份赞赏，都是持续打磨与免费更新的动力</text>
            </div>
            <div :class="isNativePortrait ? 'dy-pt-set-pill dy-pt-set-pill-gold dy-sx-pt-set-pill' : 'dy-pt-set-pill dy-pt-set-pill-gold'">
              <text :class="isNativePortrait ? 'dy-pt-set-pill-txt dy-pt-set-pill-txt-gold dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt dy-pt-set-pill-txt-gold'">赞赏码</text>
            </div>
          </div>

          <text :class="isNativePortrait ? 'dy-pt-set-sec dy-sx-pt-set-sec' : 'dy-pt-set-sec'">界面与内容</text>
          <div :class="isNativePortrait ? 'dy-pt-set-card dy-sx-pt-set-card' : 'dy-pt-set-card'" @click="onToggleUiMode">
            <div class="dy-pt-set-left">
              <text :class="isNativePortrait ? 'dy-pt-set-title dy-sx-pt-set-title' : 'dy-pt-set-title'">界面模式</text>
              <text :class="isNativePortrait ? 'dy-pt-set-desc dy-sx-pt-set-desc' : 'dy-pt-set-desc'">{{ uiModeLabel }}</text>
            </div>
            <div :class="isNativePortrait ? 'dy-pt-set-pill dy-sx-pt-set-pill' : 'dy-pt-set-pill'">
              <text :class="isNativePortrait ? 'dy-pt-set-pill-txt dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt'">{{ isPortraitMode ? '竖屏' : '横屏' }}</text>
            </div>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-set-card dy-sx-pt-set-card' : 'dy-pt-set-card'" @click="onTogglePortraitFilter">
            <div class="dy-pt-set-left">
              <text :class="isNativePortrait ? 'dy-pt-set-title dy-sx-pt-set-title' : 'dy-pt-set-title'">竖屏推荐流过滤</text>
              <text :class="isNativePortrait ? 'dy-pt-set-desc dy-sx-pt-set-desc' : 'dy-pt-set-desc'">{{ portraitFilterLabel }}</text>
            </div>
            <div :class="isNativePortrait ? 'dy-pt-set-pill dy-sx-pt-set-pill' : 'dy-pt-set-pill'">
              <text :class="isNativePortrait ? 'dy-pt-set-pill-txt dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt'">{{ settings.portraitFilter === 'all' ? '全部' : '仅竖屏' }}</text>
            </div>
          </div>

          <text :class="isNativePortrait ? 'dy-pt-set-sec dy-sx-pt-set-sec' : 'dy-pt-set-sec'">播放与性能</text>
          <div :class="isNativePortrait ? 'dy-pt-set-card dy-sx-pt-set-card' : 'dy-pt-set-card'" @click="onCycleQuality">
            <div class="dy-pt-set-left">
              <text :class="isNativePortrait ? 'dy-pt-set-title dy-sx-pt-set-title' : 'dy-pt-set-title'">视频清晰度偏好</text>
              <text :class="isNativePortrait ? 'dy-pt-set-desc dy-sx-pt-set-desc' : 'dy-pt-set-desc'">优先匹配硬解档位</text>
            </div>
            <div :class="isNativePortrait ? 'dy-pt-set-pill dy-sx-pt-set-pill' : 'dy-pt-set-pill'">
              <text :class="isNativePortrait ? 'dy-pt-set-pill-txt dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt'">{{ settings.quality }}</text>
            </div>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-set-card dy-sx-pt-set-card' : 'dy-pt-set-card'" @click="onToggleAutoNext">
            <div class="dy-pt-set-left">
              <text :class="isNativePortrait ? 'dy-pt-set-title dy-sx-pt-set-title' : 'dy-pt-set-title'">自动连播下一条</text>
              <text :class="isNativePortrait ? 'dy-pt-set-desc dy-sx-pt-set-desc' : 'dy-pt-set-desc'">播完自动切换下一条</text>
            </div>
            <div :class="settings.autoPlayNext ? (isNativePortrait ? 'dy-pt-set-pill dy-pt-set-pill-active dy-sx-pt-set-pill' : 'dy-pt-set-pill dy-pt-set-pill-active') : (isNativePortrait ? 'dy-pt-set-pill dy-sx-pt-set-pill' : 'dy-pt-set-pill')">
              <text :class="settings.autoPlayNext ? (isNativePortrait ? 'dy-pt-set-pill-txt dy-pt-set-pill-txt-active dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt dy-pt-set-pill-txt-active') : (isNativePortrait ? 'dy-pt-set-pill-txt dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt')">{{ settings.autoPlayNext ? '开启' : '关闭' }}</text>
            </div>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-set-card dy-sx-pt-set-card' : 'dy-pt-set-card'" @click="onCycleFpsCap">
            <div class="dy-pt-set-left">
              <text :class="isNativePortrait ? 'dy-pt-set-title dy-sx-pt-set-title' : 'dy-pt-set-title'">渲染帧率上限</text>
              <text :class="isNativePortrait ? 'dy-pt-set-desc dy-sx-pt-set-desc' : 'dy-pt-set-desc'">限制帧率可降低功耗</text>
            </div>
            <div :class="isNativePortrait ? 'dy-pt-set-pill dy-sx-pt-set-pill' : 'dy-pt-set-pill'">
              <text :class="isNativePortrait ? 'dy-pt-set-pill-txt dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt'">{{ fpsCapLabel }}</text>
            </div>
          </div>

          <text :class="isNativePortrait ? 'dy-pt-set-sec dy-sx-pt-set-sec' : 'dy-pt-set-sec'">私信通知（QuickShade）</text>
          <text :class="isNativePortrait ? 'dy-pt-set-note dy-sx-pt-set-note' : 'dy-pt-set-note'">需配合 QuickShade 控制中心显示消息，后台仅保留私信接收与通讯模块</text>
          <div :class="isNativePortrait ? 'dy-pt-set-card dy-sx-pt-set-card' : 'dy-pt-set-card'" @click="refreshQuickShadeStatus">
            <div class="dy-pt-set-left">
              <text :class="isNativePortrait ? 'dy-pt-set-title dy-sx-pt-set-title' : 'dy-pt-set-title'">QuickShade 状态</text>
              <text :class="isNativePortrait ? 'dy-pt-set-desc dy-sx-pt-set-desc' : 'dy-pt-set-desc'">{{ quickShadeOk ? '点击可重新检测连接' : '安装并启动 QuickShade 后可用' }}</text>
            </div>
            <div :class="quickShadeOk ? (isNativePortrait ? 'dy-pt-set-pill dy-pt-set-pill-active dy-sx-pt-set-pill' : 'dy-pt-set-pill dy-pt-set-pill-active') : (isNativePortrait ? 'dy-pt-set-pill dy-sx-pt-set-pill' : 'dy-pt-set-pill')">
              <text :class="quickShadeOk ? (isNativePortrait ? 'dy-pt-set-pill-txt dy-pt-set-status-ok dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt dy-pt-set-status-ok') : (isNativePortrait ? 'dy-pt-set-pill-txt dy-pt-set-status-off dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt dy-pt-set-status-off')">{{ quickShadeStatusText }}</text>
            </div>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-set-card dy-sx-pt-set-card' : 'dy-pt-set-card'" @click="onToggleDmBgReceive">
            <div class="dy-pt-set-left">
              <text :class="isNativePortrait ? 'dy-pt-set-title dy-sx-pt-set-title' : 'dy-pt-set-title'">后台接收私信</text>
              <text :class="isNativePortrait ? 'dy-pt-set-desc dy-sx-pt-set-desc' : 'dy-pt-set-desc'">退出界面后仅保留私信与通讯模块轮询</text>
            </div>
            <div :class="dmBgEnabled ? (isNativePortrait ? 'dy-pt-set-pill dy-pt-set-pill-active dy-sx-pt-set-pill' : 'dy-pt-set-pill dy-pt-set-pill-active') : (isNativePortrait ? 'dy-pt-set-pill dy-sx-pt-set-pill' : 'dy-pt-set-pill')">
              <text :class="dmBgEnabled ? (isNativePortrait ? 'dy-pt-set-pill-txt dy-pt-set-pill-txt-active dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt dy-pt-set-pill-txt-active') : (isNativePortrait ? 'dy-pt-set-pill-txt dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt')">{{ dmBgEnabled ? '开启' : '关闭' }}</text>
            </div>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-set-card dy-sx-pt-set-card' : 'dy-pt-set-card'" @click="onToggleDmAutoStart">
            <div class="dy-pt-set-left">
              <text :class="isNativePortrait ? 'dy-pt-set-title dy-sx-pt-set-title' : 'dy-pt-set-title'">开机自启私信模块</text>
              <text :class="isNativePortrait ? 'dy-pt-set-desc dy-sx-pt-set-desc' : 'dy-pt-set-desc'">开机后静默启动私信服务（同时开启后台接收）</text>
            </div>
            <div :class="dmAutoStart ? (isNativePortrait ? 'dy-pt-set-pill dy-pt-set-pill-active dy-sx-pt-set-pill' : 'dy-pt-set-pill dy-pt-set-pill-active') : (isNativePortrait ? 'dy-pt-set-pill dy-sx-pt-set-pill' : 'dy-pt-set-pill')">
              <text :class="dmAutoStart ? (isNativePortrait ? 'dy-pt-set-pill-txt dy-pt-set-pill-txt-active dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt dy-pt-set-pill-txt-active') : (isNativePortrait ? 'dy-pt-set-pill-txt dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt')">{{ dmAutoStart ? '开启' : '关闭' }}</text>
            </div>
          </div>

          <text :class="isNativePortrait ? 'dy-pt-set-sec dy-sx-pt-set-sec' : 'dy-pt-set-sec'">账号与缓存</text>
          <div v-if="!loggedIn" :class="isNativePortrait ? 'dy-pt-set-card dy-sx-pt-set-card' : 'dy-pt-set-card'" @click="onOpenLogin">
            <div class="dy-pt-set-left">
              <text :class="isNativePortrait ? 'dy-pt-set-title dy-sx-pt-set-title' : 'dy-pt-set-title'">账号状态</text>
              <text :class="isNativePortrait ? 'dy-pt-set-desc dy-sx-pt-set-desc' : 'dy-pt-set-desc'">未登录</text>
            </div>
            <div :class="isNativePortrait ? 'dy-pt-set-pill dy-pt-set-pill-on dy-sx-pt-set-pill' : 'dy-pt-set-pill dy-pt-set-pill-on'">
              <text :class="isNativePortrait ? 'dy-pt-set-pill-txt dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt'">去登录</text>
            </div>
          </div>
          <div v-if="loggedIn" :class="isNativePortrait ? 'dy-pt-set-card dy-sx-pt-set-card' : 'dy-pt-set-card'" @click="onLogout">
            <div class="dy-pt-set-left">
              <text :class="isNativePortrait ? 'dy-pt-set-title dy-sx-pt-set-title' : 'dy-pt-set-title'">账号状态</text>
              <text :class="isNativePortrait ? 'dy-pt-set-desc dy-sx-pt-set-desc' : 'dy-pt-set-desc'">{{ selfUser.sNick || '已登录' }}</text>
            </div>
            <div :class="isNativePortrait ? 'dy-pt-set-pill dy-pt-set-pill-danger dy-sx-pt-set-pill' : 'dy-pt-set-pill dy-pt-set-pill-danger'">
              <text :class="isNativePortrait ? 'dy-pt-set-pill-txt dy-pt-set-pill-txt-danger dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt dy-pt-set-pill-txt-danger'">退出登录</text>
            </div>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-set-card dy-sx-pt-set-card' : 'dy-pt-set-card'" @click="onResetGuestSession">
            <div class="dy-pt-set-left">
              <text :class="isNativePortrait ? 'dy-pt-set-title dy-sx-pt-set-title' : 'dy-pt-set-title'">重置游客会话</text>
              <text :class="isNativePortrait ? 'dy-pt-set-desc dy-sx-pt-set-desc' : 'dy-pt-set-desc'">刷新设备凭证与缓存</text>
            </div>
            <div :class="isNativePortrait ? 'dy-pt-set-pill dy-pt-set-pill-danger dy-sx-pt-set-pill' : 'dy-pt-set-pill dy-pt-set-pill-danger'">
              <text :class="isNativePortrait ? 'dy-pt-set-pill-txt dy-pt-set-pill-txt-danger dy-sx-pt-set-pill-txt' : 'dy-pt-set-pill-txt dy-pt-set-pill-txt-danger'">重置</text>
            </div>
          </div>
          <text :class="isNativePortrait ? 'dy-pt-set-foot dy-sx-pt-set-foot' : 'dy-pt-set-foot'">{{ settingSubtitle }}</text>
        </scroller>
      </div>

      <!-- Sub-page: Portrait Author Profile -->
      <div v-else-if="ptSubPage === 'space'" :key="'pt-sub-space'" :class="isNativePortrait ? 'dy-pt-page dy-pt-page-in dy-sx-pt-subpage' : 'dy-pt-page dy-pt-page-in'">
        <div :class="isNativePortrait ? 'dy-pt-topbar dy-sx-pt-topbar' : 'dy-pt-topbar'" :style="ptTopBarStyle">
          <div :class="isNativePortrait ? 'dy-pt-back-btn dy-sx-pt-back-btn' : 'dy-pt-back-btn'" @click="onBackFromSpace">
            <image :class="isNativePortrait ? 'dy-pt-back-icon dy-sx-pt-back-icon' : 'dy-pt-back-icon'" :src="icons.back" resize="contain"></image>
            <text :class="isNativePortrait ? 'dy-pt-back-text dy-sx-pt-back-text' : 'dy-pt-back-text'">返回</text>
          </div>
          <div :class="isNativePortrait ? 'dy-pt-toptitle-box dy-sx-pt-toptitle-box' : 'dy-pt-toptitle-box'">
            <text :class="isNativePortrait ? 'dy-pt-toptitle dy-sx-pt-toptitle' : 'dy-pt-toptitle'">{{ ptSpaceTitleText }}</text>
          </div>
          <div :class="space.user.followed ? (isNativePortrait ? 'dy-pt-topfollow dy-pt-topfollow-on dy-sx-pt-topfollow' : 'dy-pt-topfollow dy-pt-topfollow-on') : (isNativePortrait ? 'dy-pt-topfollow dy-sx-pt-topfollow' : 'dy-pt-topfollow')" @click="onFollowSpaceUser">
            <text :class="isNativePortrait ? 'dy-pt-topfollow-text dy-sx-pt-topfollow-text' : 'dy-pt-topfollow-text'">{{ space.user.followed ? '已关注' : '+ 关注' }}</text>
          </div>
        </div>
        <div v-if="toastText" :class="isNativePortrait ? 'dy-pt-toast dy-pt-toast-sub dy-sx-pt-toast' : 'dy-pt-toast dy-pt-toast-sub'">
          <text :class="isNativePortrait ? 'dy-pt-toast-text dy-sx-pt-toast-text' : 'dy-pt-toast-text'">{{ toastText }}</text>
        </div>
        <scroller class="dy-pt-scroll">
          <div class="dy-pt-prof-head">
            <div class="dy-pt-prof-row">
              <image v-if="space.user.avatar" :class="isNativePortrait ? 'dy-pt-prof-avatar dy-sx-pt-prof-avatar' : 'dy-pt-prof-avatar'" :src="space.user.avatar" resize="cover"></image>
              <image v-if="!space.user.avatar" :class="isNativePortrait ? 'dy-pt-prof-avatar dy-sx-pt-prof-avatar' : 'dy-pt-prof-avatar'" :src="icons.logo" resize="contain"></image>
              <div class="dy-pt-prof-meta">
                <text :class="isNativePortrait ? 'dy-pt-prof-nick dy-sx-pt-prof-nick' : 'dy-pt-prof-nick'">{{ space.user.sNick }}</text>
                <text v-if="space.user.uniqueId" :class="isNativePortrait ? 'dy-pt-prof-uid dy-sx-pt-prof-uid' : 'dy-pt-prof-uid'">抖音号 {{ space.user.uniqueId }}</text>
              </div>
            </div>
            <div class="dy-pt-stats-row">
              <div class="dy-pt-stat-col">
                <text :class="isNativePortrait ? 'dy-pt-stat-num dy-sx-pt-stat-num' : 'dy-pt-stat-num'">{{ space.user.favoritedText }}</text>
                <text :class="isNativePortrait ? 'dy-pt-stat-lbl dy-sx-pt-stat-lbl' : 'dy-pt-stat-lbl'">获赞</text>
              </div>
              <div class="dy-pt-stat-col">
                <text :class="isNativePortrait ? 'dy-pt-stat-num dy-sx-pt-stat-num' : 'dy-pt-stat-num'">{{ space.user.followingText }}</text>
                <text :class="isNativePortrait ? 'dy-pt-stat-lbl dy-sx-pt-stat-lbl' : 'dy-pt-stat-lbl'">关注</text>
              </div>
              <div class="dy-pt-stat-col">
                <text :class="isNativePortrait ? 'dy-pt-stat-num dy-sx-pt-stat-num' : 'dy-pt-stat-num'">{{ space.user.followerText }}</text>
                <text :class="isNativePortrait ? 'dy-pt-stat-lbl dy-sx-pt-stat-lbl' : 'dy-pt-stat-lbl'">粉丝</text>
              </div>
            </div>
            <text v-if="space.user.signature && space.user.signature !== '暂无简介'" :class="isNativePortrait ? 'dy-pt-prof-sig dy-sx-pt-prof-sig' : 'dy-pt-prof-sig'">{{ space.user.signature }}</text>
          </div>
          <div class="dy-pt-grid">
            <div v-for="(item, idx) in space.posts" :key="item.id" class="dy-pt-gcard" :style="L.pt.ptGridCard" @click="onPlaySpaceVideo(idx)">
              <image class="dy-pt-gthumb" :style="L.pt.ptGridThumb" :src="item.cover" resize="cover"></image>
              <div :class="isNativePortrait ? 'dy-pt-gtitle-box dy-sx-pt-gtitle-box' : 'dy-pt-gtitle-box'">
                <text :class="isNativePortrait ? 'dy-pt-gtitle dy-sx-pt-gtitle' : 'dy-pt-gtitle'">{{ isNativePortrait ? item.sTitle : (item.ptTitle || item.sTitle) }}</text>
              </div>
              <div class="dy-pt-gmeta-row">
                <image :class="isNativePortrait ? 'dy-pt-gmeta-heart dy-sx-pt-gmeta-heart' : 'dy-pt-gmeta-heart'" :src="icons.heart" resize="contain"></image>
                <text :class="isNativePortrait ? 'dy-pt-gmeta dy-sx-pt-gmeta' : 'dy-pt-gmeta'">{{ item.diggText }}</text>
              </div>
            </div>
          </div>
          <div v-if="space.posts.length === 0" :class="isNativePortrait ? 'dy-pt-empty dy-sx-pt-empty' : 'dy-pt-empty'">
            <text :class="isNativePortrait ? 'dy-pt-empty-text dy-sx-pt-empty-text' : 'dy-pt-empty-text'">{{ space.loading ? '正在加载作品…' : (space.statusText || '暂无作品') }}</text>
          </div>
          <div v-if="space.hasMore" :class="isNativePortrait ? 'dy-pt-more-row dy-sx-pt-more-row' : 'dy-pt-more-row'">
            <div :class="isNativePortrait ? 'dy-pt-more-btn dy-sx-pt-more-btn' : 'dy-pt-more-btn'" @click="loadMoreAuthorPosts">
              <text :class="isNativePortrait ? 'dy-pt-more-text dy-sx-pt-more-text' : 'dy-pt-more-text'">{{ space.loading ? '加载中…' : '加载更多作品' }}</text>
            </div>
          </div>
          <text v-if="space.posts.length > 0 && !space.hasMore" class="dy-pt-end-foot">暂时没有更多了</text>
        </scroller>
      </div>

      <!-- Main Tab: Follow fallback (when logged out or empty) -->
      <div v-else-if="tab === 'follow'" :key="'pt-tab-follow'" class="dy-pt-page dy-pt-tab-in">
        <div :class="isNativePortrait ? 'dy-pt-topbar dy-sx-pt-topbar' : 'dy-pt-topbar'" :style="ptTopBarStyle">
          <div :class="isNativePortrait ? 'dy-pt-topbtn dy-sx-pt-topbtn' : 'dy-pt-topbtn'" @click="onOpenPtSetting">
            <image :class="isNativePortrait ? 'dy-pt-topicon dy-sx-pt-topicon' : 'dy-pt-topicon'" :src="icons.tabSet" resize="contain"></image>
          </div>
          <text :class="isNativePortrait ? 'dy-pt-toptitle dy-sx-pt-toptitle' : 'dy-pt-toptitle'">关注</text>
          <div :class="isNativePortrait ? 'dy-pt-topbtn dy-sx-pt-topbtn' : 'dy-pt-topbtn'" @click="onOpenPtSearch">
            <image :class="isNativePortrait ? 'dy-pt-topicon dy-sx-pt-topicon' : 'dy-pt-topicon'" :src="icons.searchSm" resize="contain"></image>
          </div>
        </div>
        <div :class="isNativePortrait ? 'dy-pt-empty dy-pt-empty-fill dy-sx-pt-empty' : 'dy-pt-empty dy-pt-empty-fill'">
          <text :class="isNativePortrait ? 'dy-pt-empty-text dy-sx-pt-empty-text' : 'dy-pt-empty-text'">{{ !loggedIn ? '登录后查看关注作者动态' : (followLoading ? '正在加载关注动态…' : (followError || '暂无关注动态')) }}</text>
          <div v-if="!loggedIn" :class="isNativePortrait ? 'dy-pt-btn dy-sx-pt-btn' : 'dy-pt-btn'" @click="onOpenLogin">
            <text :class="isNativePortrait ? 'dy-pt-btn-txt dy-sx-pt-btn-txt' : 'dy-pt-btn-txt'">去登录</text>
          </div>
          <div v-if="loggedIn && !followLoading" :class="isNativePortrait ? 'dy-pt-btn dy-sx-pt-btn' : 'dy-pt-btn'" @click="onRetryFollowFeed">
            <text :class="isNativePortrait ? 'dy-pt-btn-txt dy-sx-pt-btn-txt' : 'dy-pt-btn-txt'">重试</text>
          </div>
        </div>
        <div :class="isNativePortrait ? 'dy-pt-nav dy-sx-pt-nav' : 'dy-pt-nav'" :style="L.pt.ptNavBar">
          <div v-for="t in ptNavTabs" :key="t.id" :class="isNativePortrait ? 'dy-pt-nav-item dy-sx-pt-nav-item' : 'dy-pt-nav-item'" @click="selectPtTab(t.id)">
            <text :class="tab === t.id ? (isNativePortrait ? 'dy-pt-nav-text dy-pt-nav-text-on dy-sx-pt-nav-text' : 'dy-pt-nav-text dy-pt-nav-text-on') : (isNativePortrait ? 'dy-pt-nav-text dy-sx-pt-nav-text' : 'dy-pt-nav-text')">{{ t.label }}</text>
            <div :class="tab === t.id ? (isNativePortrait ? 'dy-pt-nav-dot dy-sx-pt-nav-dot' : 'dy-pt-nav-dot') : (isNativePortrait ? 'dy-pt-nav-dot-off dy-sx-pt-nav-dot-off' : 'dy-pt-nav-dot-off')"></div>
          </div>
        </div>
      </div>

      <!-- Main Tab: Messages List -->
      <div v-else-if="tab === 'msg'" :key="'pt-tab-msg'" class="dy-pt-page dy-pt-tab-in">
        <div :class="isNativePortrait ? 'dy-pt-topbar dy-sx-pt-topbar' : 'dy-pt-topbar'" :style="ptTopBarStyle">
          <div :class="isNativePortrait ? 'dy-pt-topbtn dy-sx-pt-topbtn' : 'dy-pt-topbtn'" @click="onOpenPtSetting">
            <image :class="isNativePortrait ? 'dy-pt-topicon dy-sx-pt-topicon' : 'dy-pt-topicon'" :src="icons.tabSet" resize="contain"></image>
          </div>
          <text :class="isNativePortrait ? 'dy-pt-toptitle dy-sx-pt-toptitle' : 'dy-pt-toptitle'">消息</text>
          <div :class="isNativePortrait ? 'dy-pt-topbtn dy-sx-pt-topbtn' : 'dy-pt-topbtn'" @click="loadMessages(true)">
            <image :class="isNativePortrait ? 'dy-pt-topicon dy-sx-pt-topicon' : 'dy-pt-topicon'" :src="icons.refresh" resize="contain"></image>
          </div>
        </div>
        <div v-if="toastText" :class="isNativePortrait ? 'dy-pt-toast dy-pt-toast-sub dy-sx-pt-toast' : 'dy-pt-toast dy-pt-toast-sub'">
          <text :class="isNativePortrait ? 'dy-pt-toast-text dy-sx-pt-toast-text' : 'dy-pt-toast-text'">{{ toastText }}</text>
        </div>
        <scroller class="dy-pt-scroll">
          <div v-if="!loggedIn" :class="isNativePortrait ? 'dy-pt-empty dy-sx-pt-empty' : 'dy-pt-empty'">
            <text :class="isNativePortrait ? 'dy-pt-empty-text dy-sx-pt-empty-text' : 'dy-pt-empty-text'">登录后查看抖音私信</text>
            <div :class="isNativePortrait ? 'dy-pt-btn dy-sx-pt-btn' : 'dy-pt-btn'" @click="onOpenLogin">
              <text :class="isNativePortrait ? 'dy-pt-btn-txt dy-sx-pt-btn-txt' : 'dy-pt-btn-txt'">去登录</text>
            </div>
          </div>
          <div v-if="loggedIn">
            <div v-for="c in msgConvs" :key="c.conversationId" :class="isNativePortrait ? 'dy-pt-conv-item dy-sx-pt-conv-item' : 'dy-pt-conv-item'" @click="onSelectPtConv(c)">
              <image :class="isNativePortrait ? 'dy-pt-conv-avatar dy-sx-pt-conv-avatar' : 'dy-pt-conv-avatar'" :src="c.avatar || icons.logo" resize="cover"></image>
              <div class="dy-pt-conv-body">
                <div class="dy-pt-conv-top">
                  <div class="dy-pt-conv-trow">
                    <div :class="isNativePortrait ? 'dy-pt-conv-tbox dy-sx-pt-conv-tbox' : 'dy-pt-conv-tbox'">
                      <text :class="isNativePortrait ? 'dy-pt-conv-title dy-sx-pt-conv-title' : 'dy-pt-conv-title'">{{ isNativePortrait ? c.titleText : (c.ptTitleText || c.titleText) }}</text>
                    </div>
                    <div v-if="c.sparkText" class="dy-pt-spark">
                      <image class="dy-pt-spark-icon" :src="c.sparkIcon" resize="contain"></image>
                      <text :class="c.sparkPtCls">{{ c.sparkText }}</text>
                    </div>
                  </div>
                  <text v-if="c.timeText" :class="isNativePortrait ? 'dy-pt-conv-time dy-sx-pt-conv-time' : 'dy-pt-conv-time'">{{ c.timeText }}</text>
                </div>
                <div :class="isNativePortrait ? 'dy-pt-conv-lbox dy-sx-pt-conv-lbox' : 'dy-pt-conv-lbox'">
                  <text v-if="c.lastMsgRead" :class="isNativePortrait ? 'dy-pt-conv-read dy-sx-pt-conv-read' : 'dy-pt-conv-read'">已读 · </text>
                  <text :class="isNativePortrait ? 'dy-pt-conv-last dy-sx-pt-conv-last' : 'dy-pt-conv-last'">{{ isNativePortrait ? c.lastText : (c.ptLastText || c.lastText) }}</text>
                  <div v-if="c.hasUnread" class="dy-pt-conv-unread-dot"></div>
                </div>
              </div>
            </div>
            <div v-if="msgConvs.length === 0" :class="isNativePortrait ? 'dy-pt-empty dy-sx-pt-empty' : 'dy-pt-empty'">
              <text :class="isNativePortrait ? 'dy-pt-empty-text dy-sx-pt-empty-text' : 'dy-pt-empty-text'">{{ msgLoading ? '加载中…' : (msgError || '暂无私信会话') }}</text>
            </div>
          </div>
        </scroller>
        <div :class="isNativePortrait ? 'dy-pt-nav dy-sx-pt-nav' : 'dy-pt-nav'" :style="L.pt.ptNavBar">
          <div v-for="t in ptNavTabs" :key="t.id" :class="isNativePortrait ? 'dy-pt-nav-item dy-sx-pt-nav-item' : 'dy-pt-nav-item'" @click="selectPtTab(t.id)">
            <text :class="tab === t.id ? (isNativePortrait ? 'dy-pt-nav-text dy-pt-nav-text-on dy-sx-pt-nav-text' : 'dy-pt-nav-text dy-pt-nav-text-on') : (isNativePortrait ? 'dy-pt-nav-text dy-sx-pt-nav-text' : 'dy-pt-nav-text')">{{ t.label }}</text>
            <div :class="tab === t.id ? (isNativePortrait ? 'dy-pt-nav-dot dy-sx-pt-nav-dot' : 'dy-pt-nav-dot') : (isNativePortrait ? 'dy-pt-nav-dot-off dy-sx-pt-nav-dot-off' : 'dy-pt-nav-dot-off')"></div>
          </div>
        </div>
      </div>

      <!-- Main Tab: Mine (我) -->
      <div v-else :key="'pt-tab-mine'" class="dy-pt-page dy-pt-tab-in">
        <div :class="isNativePortrait ? 'dy-pt-topbar dy-sx-pt-topbar' : 'dy-pt-topbar'" :style="ptTopBarStyle">
          <div :class="isNativePortrait ? 'dy-pt-topbtn dy-sx-pt-topbtn' : 'dy-pt-topbtn'" @click="onOpenPtSetting">
            <image :class="isNativePortrait ? 'dy-pt-topicon dy-sx-pt-topicon' : 'dy-pt-topicon'" :src="icons.tabSet" resize="contain"></image>
          </div>
          <text :class="isNativePortrait ? 'dy-pt-toptitle dy-sx-pt-toptitle' : 'dy-pt-toptitle'">我</text>
          <div :class="isNativePortrait ? 'dy-pt-topbtn dy-sx-pt-topbtn' : 'dy-pt-topbtn'" @click="onOpenPtSearch">
            <image :class="isNativePortrait ? 'dy-pt-topicon dy-sx-pt-topicon' : 'dy-pt-topicon'" :src="icons.searchSm" resize="contain"></image>
          </div>
        </div>
        <div v-if="toastText" :class="isNativePortrait ? 'dy-pt-toast dy-pt-toast-sub dy-sx-pt-toast' : 'dy-pt-toast dy-pt-toast-sub'">
          <text :class="isNativePortrait ? 'dy-pt-toast-text dy-sx-pt-toast-text' : 'dy-pt-toast-text'">{{ toastText }}</text>
        </div>
        <scroller class="dy-pt-scroll">
          <div v-if="!loggedIn" :class="isNativePortrait ? 'dy-pt-empty dy-sx-pt-empty' : 'dy-pt-empty'">
            <text :class="isNativePortrait ? 'dy-pt-empty-text dy-sx-pt-empty-text' : 'dy-pt-empty-text'">登录同步作品、收藏、喜欢与私信</text>
            <div :class="isNativePortrait ? 'dy-pt-btn dy-sx-pt-btn' : 'dy-pt-btn'" @click="onOpenLogin">
              <text :class="isNativePortrait ? 'dy-pt-btn-txt dy-sx-pt-btn-txt' : 'dy-pt-btn-txt'">扫码登录抖音</text>
            </div>
          </div>
          <div v-if="loggedIn">
            <div class="dy-pt-prof-head">
              <div class="dy-pt-prof-row">
                <image v-if="selfUser.avatar" :class="isNativePortrait ? 'dy-pt-prof-avatar dy-sx-pt-prof-avatar' : 'dy-pt-prof-avatar'" :src="selfUser.avatar" resize="cover"></image>
                <image v-if="!selfUser.avatar" :class="isNativePortrait ? 'dy-pt-prof-avatar dy-sx-pt-prof-avatar' : 'dy-pt-prof-avatar'" :src="icons.logo" resize="contain"></image>
                <div class="dy-pt-prof-meta">
                  <text :class="isNativePortrait ? 'dy-pt-prof-nick dy-sx-pt-prof-nick' : 'dy-pt-prof-nick'">{{ selfUser.sNick }}</text>
                  <text v-if="selfUser.uniqueId || selfUser.uid" :class="isNativePortrait ? 'dy-pt-prof-uid dy-sx-pt-prof-uid' : 'dy-pt-prof-uid'">抖音号 {{ selfUser.uniqueId || selfUser.uid }}</text>
                </div>
              </div>
              <div class="dy-pt-stats-row">
                <div class="dy-pt-stat-col">
                  <text :class="isNativePortrait ? 'dy-pt-stat-num dy-sx-pt-stat-num' : 'dy-pt-stat-num'">{{ selfUser.favoritedText }}</text>
                  <text :class="isNativePortrait ? 'dy-pt-stat-lbl dy-sx-pt-stat-lbl' : 'dy-pt-stat-lbl'">获赞</text>
                </div>
                <div class="dy-pt-stat-col">
                  <text :class="isNativePortrait ? 'dy-pt-stat-num dy-sx-pt-stat-num' : 'dy-pt-stat-num'">{{ selfUser.followingText }}</text>
                  <text :class="isNativePortrait ? 'dy-pt-stat-lbl dy-sx-pt-stat-lbl' : 'dy-pt-stat-lbl'">关注</text>
                </div>
                <div class="dy-pt-stat-col">
                  <text :class="isNativePortrait ? 'dy-pt-stat-num dy-sx-pt-stat-num' : 'dy-pt-stat-num'">{{ selfUser.followerText }}</text>
                  <text :class="isNativePortrait ? 'dy-pt-stat-lbl dy-sx-pt-stat-lbl' : 'dy-pt-stat-lbl'">粉丝</text>
                </div>
              </div>
              <text v-if="selfUser.signature && selfUser.signature !== '暂无简介'" :class="isNativePortrait ? 'dy-pt-prof-sig dy-sx-pt-prof-sig' : 'dy-pt-prof-sig'">{{ selfUser.signature }}</text>
            </div>
            <div :class="isNativePortrait ? 'dy-pt-subtabs dy-sx-pt-subtabs' : 'dy-pt-subtabs'">
              <div v-for="st in ptMineSubTabs" :key="st.id" :class="mineSub === st.id ? 'dy-pt-subtab dy-pt-subtab-on' : 'dy-pt-subtab'" @click="selectMineSub(st.id)">
                <text :class="mineSub === st.id ? (isNativePortrait ? 'dy-pt-subtab-text dy-pt-subtab-text-on dy-sx-pt-subtab-text' : 'dy-pt-subtab-text dy-pt-subtab-text-on') : (isNativePortrait ? 'dy-pt-subtab-text dy-sx-pt-subtab-text' : 'dy-pt-subtab-text')">{{ st.label }}</text>
              </div>
            </div>
            <div class="dy-pt-grid">
              <div v-for="(item, idx) in mineVideoItems" :key="item.id" class="dy-pt-gcard" :style="L.pt.ptGridCard" @click="onPlayMineVideo(idx)">
                <image class="dy-pt-gthumb" :style="L.pt.ptGridThumb" :src="item.cover" resize="cover"></image>
                <div :class="isNativePortrait ? 'dy-pt-gtitle-box dy-sx-pt-gtitle-box' : 'dy-pt-gtitle-box'">
                  <text :class="isNativePortrait ? 'dy-pt-gtitle dy-sx-pt-gtitle' : 'dy-pt-gtitle'">{{ isNativePortrait ? item.sTitle : (item.ptTitle || item.sTitle) }}</text>
                </div>
                <div class="dy-pt-gmeta-row">
                  <image :class="isNativePortrait ? 'dy-pt-gmeta-heart dy-sx-pt-gmeta-heart' : 'dy-pt-gmeta-heart'" :src="icons.heart" resize="contain"></image>
                  <text :class="isNativePortrait ? 'dy-pt-gmeta dy-sx-pt-gmeta' : 'dy-pt-gmeta'">{{ item.diggText }}</text>
                </div>
              </div>
            </div>
            <div v-if="mineEmptyText" :class="isNativePortrait ? 'dy-pt-empty dy-sx-pt-empty' : 'dy-pt-empty'">
              <text :class="isNativePortrait ? 'dy-pt-empty-text dy-sx-pt-empty-text' : 'dy-pt-empty-text'">{{ mineEmptyText }}</text>
            </div>
            <text v-if="mineVideoItems.length > 0 && !mineEmptyText" class="dy-pt-end-foot">暂时没有更多了</text>
          </div>
        </scroller>
        <div :class="isNativePortrait ? 'dy-pt-nav dy-sx-pt-nav' : 'dy-pt-nav'" :style="L.pt.ptNavBar">
          <div v-for="t in ptNavTabs" :key="t.id" :class="isNativePortrait ? 'dy-pt-nav-item dy-sx-pt-nav-item' : 'dy-pt-nav-item'" @click="selectPtTab(t.id)">
            <text :class="tab === t.id ? (isNativePortrait ? 'dy-pt-nav-text dy-pt-nav-text-on dy-sx-pt-nav-text' : 'dy-pt-nav-text dy-pt-nav-text-on') : (isNativePortrait ? 'dy-pt-nav-text dy-sx-pt-nav-text' : 'dy-pt-nav-text')">{{ t.label }}</text>
            <div :class="tab === t.id ? (isNativePortrait ? 'dy-pt-nav-dot dy-sx-pt-nav-dot' : 'dy-pt-nav-dot') : (isNativePortrait ? 'dy-pt-nav-dot-off dy-sx-pt-nav-dot-off' : 'dy-pt-nav-dot-off')"></div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Main Douyin Web Application Shell -->
  <div v-else key="land-root" :class="isRotatedLandscape ? (rootPageClass + ' dy-sx-page') : rootPageClass" :style="L.page">

    <!-- ==================== PERSISTENT DOUYIN WEB LEFT SIDEBAR ==================== -->
    <div v-if="!immersive" :class="isRotatedLandscape ? 'dy-rail dy-sx-rail' : 'dy-rail'" :style="L.rail">
      <div :class="isRotatedLandscape ? 'dy-brand dy-sx-brand' : 'dy-brand'" @click="selectTab('feed')">
        <image :class="isRotatedLandscape ? 'dy-brand-logo dy-sx-brand-logo' : 'dy-brand-logo'" :src="icons.logo" resize="contain"></image>
        <text :class="isRotatedLandscape ? 'dy-brand-name dy-sx-brand-name' : 'dy-brand-name'">抖音</text>
      </div>
      <div
        v-for="t in navTabs"
        :key="t.id"
        :class="tab === t.id ? (t.last ? (isRotatedLandscape ? 'dy-nav-item dy-nav-item-on dy-nav-item-last dy-sx-nav-item' : 'dy-nav-item dy-nav-item-on dy-nav-item-last') : (isRotatedLandscape ? 'dy-nav-item dy-nav-item-on dy-sx-nav-item' : 'dy-nav-item dy-nav-item-on')) : (t.last ? (isRotatedLandscape ? 'dy-nav-item dy-nav-item-last dy-sx-nav-item' : 'dy-nav-item dy-nav-item-last') : (isRotatedLandscape ? 'dy-nav-item dy-sx-nav-item' : 'dy-nav-item'))"
        @click="selectTab(t.id)"
      >
        <image :class="isRotatedLandscape ? 'dy-nav-icon dy-sx-nav-icon' : 'dy-nav-icon'" :src="tab === t.id ? t.iconOn : t.icon" resize="contain"></image>
        <text :class="tab === t.id ? (isRotatedLandscape ? 'dy-nav-label dy-nav-label-on dy-sx-nav-label' : 'dy-nav-label dy-nav-label-on') : (isRotatedLandscape ? 'dy-nav-label dy-sx-nav-label' : 'dy-nav-label')">{{ t.label }}</text>
      </div>
    </div>

    <!-- ==================== DOUYIN WEB VIDEO THEATER (DEFAULT LAUNCH VIEW!) ==================== -->
    <!-- Immersive Full-Screen Mode (清屏: full 960x266 video + floating 5s progress bar on single-tap, double-tap pause) -->
    <div v-if="mode === 'play' && immersive" class="dy-immersive-wrap" :style="L.playFull">
      <div
        class="dy-stage-video"
        :style="(showFloatingBar || speed2xPressing) ? L.immersiveVideoBar : L.immersiveVideoFull"
        @touchstart="onStageTS"
        @touchmove="onStageTM"
        @touchend="onStageTE"
        @touchcancel="onStageTC"
        @click="onStageTap"
      >
        <video
          v-if="holeVisible"
          class="dy-video-hole"
          @touchstart="onStageTS"
          @touchmove="onStageTM"
          @touchend="onStageTE"
          @touchcancel="onStageTC"
          @click="onStageTap"
        ></video>
        <div v-if="curItem.isImages" :class="ptPhotoAnimClass">
          <image class="dy-pt-photo-img" :src="curPhotoUrl" resize="contain"></image>
        </div>
        <div v-if="!holeVisible && !curItem.isImages" :key="'imm-idle-' + stageAnimKey" :class="stageIdleClass">
          <image v-if="curItem.cover && play.state !== 'error'" class="dy-idle-cover" :src="curItem.cover" resize="contain"></image>
          <image v-if="!curItem.cover || play.state === 'error'" class="dy-idle-logo" :src="icons.logo" resize="contain"></image>
          <text v-if="!curItem.cover || play.state === 'error'" class="dy-idle-title">{{ playIdleText }}</text>
        </div>
      </div>

      <div v-if="speed2xPressing" :class="speedImmBarClass" :style="L.stageBarFull">
        <div :class="speedChipClass">
          <text :class="speedChipTextClass">{{ speed2xBadgeText }}</text>
        </div>
        <text :class="speedInlineTextClass">{{ speed2xPromptText }}</text>
        <text :class="isRotatedLandscape ? 'dy-speed-imm-sub dy-sx-speed-imm-sub' : 'dy-speed-imm-sub'">{{ speed2xSubText }}</text>
      </div>

      <div v-if="showFloatingBar && !speed2xPressing" :class="isRotatedLandscape ? 'dy-bar dy-sx-bar dy-sx-bar-full' : 'dy-bar'" :style="L.stageBarFull">
        <div :class="isRotatedLandscape ? 'dy-bar-seek-row dy-sx-bar-seek-row' : 'dy-bar-seek-row'">
          <seekbar
            :class="isRotatedLandscape ? 'dy-seek-bar dy-sx-seek-bar' : 'dy-seek-bar'"
            :style="L.seekFull"
            :max="seekMax"
            :value="seekVal"
            :active-color="'#FE2C55'"
            :track-color="'rgba(255,255,255,0.22)'"
            :handle-color="'#FFFFFF'"
            @changing="onSeekChanging"
            @change="onSeekChange"
          ></seekbar>
        </div>
        <div :class="isRotatedLandscape ? 'dy-bar-ctrl-row dy-sx-bar-ctrl-row' : 'dy-bar-ctrl-row'">
          <div class="dy-bar-left">
            <div :class="isRotatedLandscape ? 'dy-bar-playbtn dy-sx-bar-playbtn' : 'dy-bar-playbtn'" @click="onTogglePlayPause">
              <image :class="isRotatedLandscape ? 'dy-bar-playicon dy-sx-bar-playicon' : 'dy-bar-playicon'" :src="play.state === 'playing' ? icons.pause : icons.play" resize="contain"></image>
            </div>
            <text :class="isRotatedLandscape ? 'dy-bar-time dy-sx-bar-time' : 'dy-bar-time'">{{ posText }}</text>
            <text :class="isRotatedLandscape ? 'dy-bar-time-dim dy-sx-bar-time' : 'dy-bar-time-dim'">{{ durSlashText }}</text>
            <text v-if="play.state === 'paused'" :class="isRotatedLandscape ? 'dy-bar-paused-tag dy-sx-bar-paused-tag' : 'dy-bar-paused-tag'">已暂停</text>
            <div v-if="speed2xLocked" :class="isRotatedLandscape ? 'dy-speed-lock-pill dy-sx-speed-lock-pill' : 'dy-speed-lock-pill'">
              <text :class="isRotatedLandscape ? 'dy-speed-lock-text dy-sx-speed-lock-text' : 'dy-speed-lock-text'">2.0x</text>
            </div>
            <text v-if="toastText" :class="isRotatedLandscape ? 'dy-bar-toast dy-sx-bar-toast' : 'dy-bar-toast'">{{ toastText }}</text>
          </div>
          <div class="dy-bar-right">
            <div :class="isRotatedLandscape ? 'dy-bar-pill dy-sx-bar-pill' : 'dy-bar-pill'" @click="onCyclePlayQuality">
              <text :class="isRotatedLandscape ? 'dy-bar-pill-text dy-sx-bar-pill-text' : 'dy-bar-pill-text'">{{ playBadgeText }}</text>
            </div>
            <div :class="isRotatedLandscape ? 'dy-bar-pill dy-sx-bar-pill' : 'dy-bar-pill'" @click="onQuickSwitchOrientation">
              <text :class="isRotatedLandscape ? 'dy-bar-pill-text dy-sx-bar-pill-text' : 'dy-bar-pill-text'">竖屏</text>
            </div>
            <div :class="isRotatedLandscape ? 'dy-bar-pill dy-bar-pill-on dy-sx-bar-pill' : 'dy-bar-pill dy-bar-pill-on'" @click="onToggleImmersive">
              <text :class="isRotatedLandscape ? 'dy-bar-pill-text dy-bar-pill-text-on dy-sx-bar-pill-text' : 'dy-bar-pill-text dy-bar-pill-text-on'">退出清屏</text>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="mode === 'play' && !immersive" :class="holeVisible ? 'dy-theater' : 'dy-theater dy-theater-solid'" :style="L.content">
      <!-- Main Theater Row: Fixed Full-Height Left Info (hidden while drawer open) + Center Video/Floating-Bar Column + Fixed Full-Height Right Actions -->
      <div :class="theaterMainClass" :style="showDrawer ? L.theaterMainDrawer : L.theaterMainWide">

        <!-- Left Seamless Black Info Column (hidden when drawer is open so video shifts left without shrinking) -->
        <div
          v-if="!showDrawer"
          :class="isRotatedLandscape ? (stageLeftClass + ' dy-sx-stage-left') : stageLeftClass"
          :style="L.stageLeftWide"
          @touchstart="onStageTS"
          @touchmove="onStageTM"
          @touchend="onStageTE"
          @touchcancel="onStageTC"
        >
          <div class="dy-stage-toprow">
            <div
              v-if="playFromSub"
              :class="isRotatedLandscape ? 'dy-back-pill dy-sx-back-pill' : 'dy-back-pill'"
              @touchstart="onStageTS"
              @touchmove="onStageTM"
              @touchend="onStageTE"
              @touchcancel="onStageTC"
              @click="onExitPlay"
            >
              <image :class="isRotatedLandscape ? 'dy-back-icon dy-sx-back-icon' : 'dy-back-icon'" :src="icons.back" resize="contain"></image>
              <text :class="isRotatedLandscape ? 'dy-back-text dy-sx-back-text' : 'dy-back-text'">返回</text>
            </div>
            <div
              v-if="!playFromSub"
              :class="isRotatedLandscape ? 'dy-stage-tag dy-sx-stage-tag' : 'dy-stage-tag'"
              @touchstart="onStageTS"
              @touchmove="onStageTM"
              @touchend="onStageTE"
              @touchcancel="onStageTC"
              @click="onRefreshFeedStream"
            >
              <text :class="isRotatedLandscape ? 'dy-stage-tag-text dy-sx-stage-tag-text' : 'dy-stage-tag-text'">{{ feedIndexLabel }}</text>
            </div>
            <div v-if="speed2xLocked && !speed2xPressing" :class="isRotatedLandscape ? 'dy-speed-lock-pill dy-sx-speed-lock-pill' : 'dy-speed-lock-pill'">
              <text :class="isRotatedLandscape ? 'dy-speed-lock-text dy-sx-speed-lock-text' : 'dy-speed-lock-text'">2.0x</text>
            </div>
          </div>

          <div v-if="speed2xPressing" :class="speedCardClass">
            <div :class="speedBadgeClass">
              <text :class="speedBadgeTextClass">{{ speed2xBadgeText }}</text>
            </div>
            <text :class="speedMainClass">{{ speed2xPromptText }}</text>
            <text :class="isRotatedLandscape ? 'dy-speed-sub dy-sx-speed-sub' : 'dy-speed-sub'">{{ speed2xSubText }}</text>
          </div>

          <div v-if="!speed2xPressing" :key="'info-' + stageAnimKey" :class="stageInfoClass">
            <div :class="isRotatedLandscape ? 'dy-stage-author-row dy-sx-stage-author-row' : 'dy-stage-author-row'">
              <div
                :class="isRotatedLandscape ? 'dy-stage-author-btn dy-sx-stage-author-btn' : 'dy-stage-author-btn'"
                @touchstart="onStageTS"
                @touchmove="onStageTM"
                @touchend="onStageTE"
                @touchcancel="onStageTC"
                @click="onOpenCurrentAuthor"
              >
                <text :class="isRotatedLandscape ? 'dy-stage-author dy-sx-stage-author' : 'dy-stage-author'">{{ stageAuthorText }}</text>
              </div>
              <div
                v-if="curItem.authorSecUid"
                :class="curItem.followed ? (isRotatedLandscape ? 'dy-stage-follow dy-stage-follow-on dy-sx-stage-follow' : 'dy-stage-follow dy-stage-follow-on') : (isRotatedLandscape ? 'dy-stage-follow dy-sx-stage-follow' : 'dy-stage-follow')"
                @touchstart="onStageTS"
                @touchmove="onStageTM"
                @touchend="onStageTE"
                @touchcancel="onStageTC"
                @click="onFollowCurrent"
              >
                <text :class="curItem.followed ? (isRotatedLandscape ? 'dy-stage-follow-text dy-stage-follow-text-on dy-sx-stage-follow-text' : 'dy-stage-follow-text dy-stage-follow-text-on') : (isRotatedLandscape ? 'dy-stage-follow-text dy-sx-stage-follow-text' : 'dy-stage-follow-text')">{{ curItem.followed ? '已关注' : '+ 关注' }}</text>
              </div>
            </div>
            <div :class="isRotatedLandscape ? 'dy-stage-desc-box dy-sx-stage-desc-box' : 'dy-stage-desc-box'">
              <text :class="isRotatedLandscape ? 'dy-stage-desc dy-sx-stage-desc' : 'dy-stage-desc'">{{ stageDescText }}</text>
            </div>
            <text :class="isRotatedLandscape ? 'dy-stage-meta dy-sx-stage-meta' : 'dy-stage-meta'">{{ stageMetaText }}</text>
          </div>
        </div>

        <!-- Center Video Column (Full top-to-bottom 266px video + translucent floating bottom control bar strictly over video) -->
        <div class="dy-stage-center" :style="showDrawer ? L.stageCenterDrawer : L.stageCenterWide">
          <div
            class="dy-stage-video"
            :style="stageVideoStyle"
            @touchstart="onStageTS"
            @touchmove="onStageTM"
            @touchend="onStageTE"
            @touchcancel="onStageTC"
            @click="onStageTap"
          >
            <video
              v-if="holeVisible"
              class="dy-video-hole"
              @touchstart="onStageTS"
              @touchmove="onStageTM"
              @touchend="onStageTE"
              @touchcancel="onStageTC"
              @click="onStageTap"
            ></video>
            <div v-if="curItem.isImages" :class="ptPhotoAnimClass">
              <image class="dy-pt-photo-img" :src="curPhotoUrl" resize="contain"></image>
            </div>
            <div v-if="!holeVisible && !curItem.isImages" :key="'idle-' + stageAnimKey" :class="stageIdleClass">
              <image v-if="curItem.cover && play.state !== 'error'" class="dy-idle-cover" :src="curItem.cover" resize="contain"></image>
              <image v-if="!curItem.cover || play.state === 'error'" :class="isRotatedLandscape ? 'dy-idle-logo dy-sx-idle-logo' : 'dy-idle-logo'" :src="icons.logo" resize="contain"></image>
              <text v-if="!curItem.cover || play.state === 'error'" :class="isRotatedLandscape ? 'dy-idle-title dy-sx-idle-title' : 'dy-idle-title'">{{ playIdleText }}</text>
              <text v-if="(!curItem.cover || play.state === 'error') && play.note" :class="isRotatedLandscape ? 'dy-idle-sub dy-sx-idle-sub' : 'dy-idle-sub'">{{ play.note }}</text>
              <div v-if="play.state === 'error'" :class="isRotatedLandscape ? 'dy-btn dy-btn-first dy-btn-rose dy-sx-retry-btn' : 'dy-btn dy-btn-first dy-btn-rose'" :style="isRotatedLandscape ? '' : 'margin-top: 3.0075vh;'" @click="onRetryPlay">
                <text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-retry-text' : 'dy-btn-text'">重试</text>
              </div>
            </div>
          </div>

          <!-- Floating Translucent Bottom Control Bar (auto-hides after 5s, single-tap shows/hides) -->
          <div v-if="showFloatingBar" :class="isRotatedLandscape ? 'dy-bar dy-sx-bar' : 'dy-bar'" :style="showDrawer ? L.stageBarDrawer : L.stageBarWide">
            <div :class="isRotatedLandscape ? 'dy-bar-seek-row dy-sx-bar-seek-row' : 'dy-bar-seek-row'">
              <seekbar
                :class="isRotatedLandscape ? 'dy-seek-bar dy-sx-seek-bar' : 'dy-seek-bar'"
                :style="showDrawer ? L.seekDrawer : L.seekWide"
                :max="seekMax"
                :value="seekVal"
                :active-color="'#FE2C55'"
                :track-color="'rgba(255,255,255,0.22)'"
                :handle-color="'#FFFFFF'"
                @changing="onSeekChanging"
                @change="onSeekChange"
              ></seekbar>
            </div>

            <div :class="isRotatedLandscape ? 'dy-bar-ctrl-row dy-sx-bar-ctrl-row' : 'dy-bar-ctrl-row'">
              <div class="dy-bar-left">
                <div :class="isRotatedLandscape ? 'dy-bar-playbtn dy-sx-bar-playbtn' : 'dy-bar-playbtn'" @click="onTogglePlayPause">
                  <image :class="isRotatedLandscape ? 'dy-bar-playicon dy-sx-bar-playicon' : 'dy-bar-playicon'" :src="play.state === 'playing' ? icons.pause : icons.play" resize="contain"></image>
                </div>
                <text :class="isRotatedLandscape ? 'dy-bar-time dy-sx-bar-time' : 'dy-bar-time'">{{ posText }}</text>
                <text :class="isRotatedLandscape ? 'dy-bar-time-dim dy-sx-bar-time' : 'dy-bar-time-dim'">{{ durSlashText }}</text>
                <text v-if="play.state === 'paused'" :class="isRotatedLandscape ? 'dy-bar-paused-tag dy-sx-bar-paused-tag' : 'dy-bar-paused-tag'">已暂停</text>
                <div v-if="speed2xLocked" :class="isRotatedLandscape ? 'dy-speed-lock-pill dy-sx-speed-lock-pill' : 'dy-speed-lock-pill'">
                  <text :class="isRotatedLandscape ? 'dy-speed-lock-text dy-sx-speed-lock-text' : 'dy-speed-lock-text'">2.0x</text>
                </div>
                <text v-if="toastText" :class="isRotatedLandscape ? 'dy-bar-toast dy-sx-bar-toast' : 'dy-bar-toast'">{{ toastText }}</text>
              </div>

              <div class="dy-bar-right">
                <div :class="settings.autoPlayNext ? (isRotatedLandscape ? 'dy-bar-pill dy-bar-pill-on dy-sx-bar-pill' : 'dy-bar-pill dy-bar-pill-on') : (isRotatedLandscape ? 'dy-bar-pill dy-sx-bar-pill' : 'dy-bar-pill')" @click="onToggleAutoNext">
                  <text :class="settings.autoPlayNext ? (isRotatedLandscape ? 'dy-bar-pill-text dy-bar-pill-text-on dy-sx-bar-pill-text' : 'dy-bar-pill-text dy-bar-pill-text-on') : (isRotatedLandscape ? 'dy-bar-pill-text dy-sx-bar-pill-text' : 'dy-bar-pill-text')">连播</text>
                </div>
                <div :class="isRotatedLandscape ? 'dy-bar-pill dy-sx-bar-pill' : 'dy-bar-pill'" @click="onCyclePlayQuality">
                  <text :class="isRotatedLandscape ? 'dy-bar-pill-text dy-sx-bar-pill-text' : 'dy-bar-pill-text'">{{ playBadgeText }}</text>
                </div>
                <div :class="isRotatedLandscape ? 'dy-bar-pill dy-sx-bar-pill' : 'dy-bar-pill'" @click="onToggleImmersive">
                  <text :class="isRotatedLandscape ? 'dy-bar-pill-text dy-sx-bar-pill-text' : 'dy-bar-pill-text'">清屏</text>
                </div>
                <div :class="showDrawer && drawerMode === 'cmt' ? (isRotatedLandscape ? 'dy-bar-pill dy-bar-pill-on dy-sx-bar-pill' : 'dy-bar-pill dy-bar-pill-on') : (isRotatedLandscape ? 'dy-bar-pill dy-sx-bar-pill' : 'dy-bar-pill')" @click="onToggleDrawer">
                  <text :class="showDrawer && drawerMode === 'cmt' ? (isRotatedLandscape ? 'dy-bar-pill-text dy-bar-pill-text-on dy-sx-bar-pill-text' : 'dy-bar-pill-text dy-bar-pill-text-on') : (isRotatedLandscape ? 'dy-bar-pill-text dy-sx-bar-pill-text' : 'dy-bar-pill-text')">{{ showDrawer && drawerMode === 'cmt' ? '收起' : '评论' }}</text>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Seamless Black Douyin Action Stack + Vertical Switcher Capsule (fixed 266px height) -->
        <div
          :class="showDrawer ? (isRotatedLandscape ? 'dy-stage-right dy-stage-right-compact dy-sx-stage-right dy-sx-stage-right-compact' : 'dy-stage-right dy-stage-right-compact') : (isRotatedLandscape ? 'dy-stage-right dy-sx-stage-right' : 'dy-stage-right')"
          :style="showDrawer ? L.stageRightDrawer : L.stageRightWide"
          @touchstart="onSpeedOnlyTS"
          @touchmove="onSpeedOnlyTM"
          @touchend="onSpeedOnlyTE"
          @touchcancel="onSpeedOnlyTC"
        >
          <div :class="stageActClass">
            <div
              :class="isRotatedLandscape ? 'dy-act-avatar-btn dy-sx-act-avatar' : 'dy-act-avatar-btn'"
              @touchstart="onSpeedOnlyTS"
              @touchmove="onSpeedOnlyTM"
              @touchend="onSpeedOnlyTE"
              @touchcancel="onSpeedOnlyTC"
              @click="onOpenCurrentAuthor"
            >
              <image v-if="curItem.authorAvatar" :class="isRotatedLandscape ? 'dy-act-avatar-img dy-sx-act-avatar-img' : 'dy-act-avatar-img'" :src="curItem.authorAvatar" resize="cover"></image>
              <image v-if="!curItem.authorAvatar" :class="isRotatedLandscape ? 'dy-act-avatar-img dy-sx-act-avatar-img' : 'dy-act-avatar-img'" :src="icons.logo" resize="contain"></image>
            </div>
            <div
              :class="isRotatedLandscape ? 'dy-act-btn dy-sx-act-btn' : 'dy-act-btn'"
              @touchstart="onSpeedOnlyTS"
              @touchmove="onSpeedOnlyTM"
              @touchend="onSpeedOnlyTE"
              @touchcancel="onSpeedOnlyTC"
              @click="onToggleDigg"
            >
              <image :class="isRotatedLandscape ? 'dy-act-icon dy-sx-act-icon' : 'dy-act-icon'" :src="curItem.liked ? icons.heartOn : icons.actionHeart" resize="contain"></image>
              <text :class="curItem.liked ? (isRotatedLandscape ? 'dy-act-count dy-act-count-rose dy-sx-act-count' : 'dy-act-count dy-act-count-rose') : (isRotatedLandscape ? 'dy-act-count dy-sx-act-count' : 'dy-act-count')">{{ curItem.diggText }}</text>
            </div>
            <div
              :class="isRotatedLandscape ? 'dy-act-btn dy-sx-act-btn' : 'dy-act-btn'"
              @touchstart="onSpeedOnlyTS"
              @touchmove="onSpeedOnlyTM"
              @touchend="onSpeedOnlyTE"
              @touchcancel="onSpeedOnlyTC"
              @click="onToggleDrawer"
            >
              <image :class="isRotatedLandscape ? 'dy-act-icon dy-sx-act-icon' : 'dy-act-icon'" :src="showDrawer && drawerMode === 'cmt' ? icons.commentOn : icons.comment" resize="contain"></image>
              <text :class="showDrawer && drawerMode === 'cmt' ? (isRotatedLandscape ? 'dy-act-count dy-act-count-rose dy-sx-act-count' : 'dy-act-count dy-act-count-rose') : (isRotatedLandscape ? 'dy-act-count dy-sx-act-count' : 'dy-act-count')">{{ curItem.commentText }}</text>
            </div>
            <div
              :class="isRotatedLandscape ? 'dy-act-btn dy-sx-act-btn' : 'dy-act-btn'"
              @touchstart="onSpeedOnlyTS"
              @touchmove="onSpeedOnlyTM"
              @touchend="onSpeedOnlyTE"
              @touchcancel="onSpeedOnlyTC"
              @click="onToggleCollect"
            >
              <image :class="isRotatedLandscape ? 'dy-act-icon dy-sx-act-icon' : 'dy-act-icon'" :src="curItem.collected ? icons.starOn : icons.actionStar" resize="contain"></image>
              <text :class="curItem.collected ? (isRotatedLandscape ? 'dy-act-count dy-act-count-gold dy-sx-act-count' : 'dy-act-count dy-act-count-gold') : (isRotatedLandscape ? 'dy-act-count dy-sx-act-count' : 'dy-act-count')">{{ curItem.collectText }}</text>
            </div>
            <div
              :class="isRotatedLandscape ? 'dy-act-btn dy-act-btn-last dy-sx-act-btn' : 'dy-act-btn dy-act-btn-last'"
              @touchstart="onSpeedOnlyTS"
              @touchmove="onSpeedOnlyTM"
              @touchend="onSpeedOnlyTE"
              @touchcancel="onSpeedOnlyTC"
              @click="onToggleShareDrawer"
            >
              <image :class="isRotatedLandscape ? 'dy-act-icon dy-sx-act-icon' : 'dy-act-icon'" :src="showDrawer && drawerMode === 'share' ? icons.shareOn : icons.share" resize="contain"></image>
              <text :class="showDrawer && drawerMode === 'share' ? (isRotatedLandscape ? 'dy-act-count dy-act-count-rose dy-sx-act-count' : 'dy-act-count dy-act-count-rose') : (isRotatedLandscape ? 'dy-act-count dy-sx-act-count' : 'dy-act-count')">{{ curItem.shareText || '分享' }}</text>
            </div>
          </div>

          <!-- Right Utility Column: Switch to Portrait + Vertical Up/Down Switcher Capsule -->
          <div v-if="!showDrawer" :class="rightToolsClass">
            <div
              :class="isRotatedLandscape ? 'dy-orient-btn dy-sx-orient-btn' : 'dy-orient-btn'"
              @touchstart="onSpeedOnlyTS"
              @touchmove="onSpeedOnlyTM"
              @touchend="onSpeedOnlyTE"
              @touchcancel="onSpeedOnlyTC"
              @click="onQuickSwitchOrientation"
            >
              <image :class="isRotatedLandscape ? 'dy-orient-icon dy-sx-orient-icon' : 'dy-orient-icon'" :src="icons.rotate" resize="contain"></image>
              <text :class="isRotatedLandscape ? 'dy-orient-text dy-sx-orient-text' : 'dy-orient-text'">竖屏</text>
            </div>
            <div :class="isRotatedLandscape ? 'dy-switcher dy-sx-switcher' : 'dy-switcher'">
              <div
                :class="isRotatedLandscape ? 'dy-sw-btn dy-sx-sw-btn' : 'dy-sw-btn'"
                @touchstart="onSpeedOnlyTS"
                @touchmove="onSpeedOnlyTM"
                @touchend="onSpeedOnlyTE"
                @touchcancel="onSpeedOnlyTC"
                @click="onClickPlayPrev"
              >
                <image :class="isRotatedLandscape ? 'dy-sw-icon dy-sx-sw-icon' : 'dy-sw-icon'" :src="icons.prev" resize="contain"></image>
              </div>
              <div :class="isRotatedLandscape ? 'dy-sw-div dy-sx-sw-div' : 'dy-sw-div'"></div>
              <div
                :class="isRotatedLandscape ? 'dy-sw-btn dy-sx-sw-btn' : 'dy-sw-btn'"
                @touchstart="onSpeedOnlyTS"
                @touchmove="onSpeedOnlyTM"
                @touchend="onSpeedOnlyTE"
                @touchcancel="onSpeedOnlyTC"
                @click="onClickPlayNext"
              >
                <image :class="isRotatedLandscape ? 'dy-sw-icon dy-sx-sw-icon' : 'dy-sw-icon'" :src="icons.next" resize="contain"></image>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Collapsible Right Comment / Related / Share Drawer (slide-in / slide-out animation) -->
      <div v-if="showDrawer" :key="'drw-' + drawerAnimKey" :class="drawerClass" :style="L.drawer">
        <div :class="isRotatedLandscape ? 'dy-drawer-head dy-sx-drawer-head' : 'dy-drawer-head'">
          <div v-if="speed2xPressing" :class="speedInlineClass">
            <div :class="speedChipClass">
              <text :class="speedChipTextClass">2.0x</text>
            </div>
            <text :class="speedInlineTextClass">{{ speed2xPromptText }}</text>
          </div>
          <div v-if="!speed2xPressing && drawerMode === 'cmt'" class="dy-drawer-tabs">
            <div :class="rightTab === 'cmt' ? (isRotatedLandscape ? 'dy-dtab dy-dtab-on dy-sx-dtab' : 'dy-dtab dy-dtab-on') : (isRotatedLandscape ? 'dy-dtab dy-sx-dtab' : 'dy-dtab')" @click="rightTab = 'cmt'">
              <text :class="rightTab === 'cmt' ? (isRotatedLandscape ? 'dy-dtab-text dy-dtab-text-on dy-sx-dtab-text' : 'dy-dtab-text dy-dtab-text-on') : (isRotatedLandscape ? 'dy-dtab-text dy-sx-dtab-text' : 'dy-dtab-text')">{{ cmtTabLabel }}</text>
            </div>
            <div :class="rightTab === 'rel' ? (isRotatedLandscape ? 'dy-dtab dy-dtab-on dy-sx-dtab' : 'dy-dtab dy-dtab-on') : (isRotatedLandscape ? 'dy-dtab dy-sx-dtab' : 'dy-dtab')" @click="onSwitchRelatedTab">
              <text :class="rightTab === 'rel' ? (isRotatedLandscape ? 'dy-dtab-text dy-dtab-text-on dy-sx-dtab-text' : 'dy-dtab-text dy-dtab-text-on') : (isRotatedLandscape ? 'dy-dtab-text dy-sx-dtab-text' : 'dy-dtab-text')">相关推荐</text>
            </div>
            <div v-if="speed2xLocked" :class="isRotatedLandscape ? 'dy-speed-lock-pill dy-sx-speed-lock-pill' : 'dy-speed-lock-pill'">
              <text :class="isRotatedLandscape ? 'dy-speed-lock-text dy-sx-speed-lock-text' : 'dy-speed-lock-text'">2.0x</text>
            </div>
          </div>
          <div v-if="!speed2xPressing && drawerMode === 'share'" class="dy-drawer-tabs">
            <div :class="isRotatedLandscape ? 'dy-dtab dy-dtab-on dy-sx-dtab' : 'dy-dtab dy-dtab-on'">
              <text :class="isRotatedLandscape ? 'dy-dtab-text dy-dtab-text-on dy-sx-dtab-text' : 'dy-dtab-text dy-dtab-text-on'">分享给朋友</text>
            </div>
            <div v-if="speed2xLocked" :class="isRotatedLandscape ? 'dy-speed-lock-pill dy-sx-speed-lock-pill' : 'dy-speed-lock-pill'">
              <text :class="isRotatedLandscape ? 'dy-speed-lock-text dy-sx-speed-lock-text' : 'dy-speed-lock-text'">2.0x</text>
            </div>
          </div>
          <div v-if="!speed2xPressing" :class="isRotatedLandscape ? 'dy-drawer-close dy-sx-drawer-close' : 'dy-drawer-close'" @click="onCloseDrawer">
            <image :class="isRotatedLandscape ? 'dy-drawer-close-icon dy-sx-drawer-close-icon' : 'dy-drawer-close-icon'" :src="icons.close" resize="contain"></image>
          </div>
        </div>

        <!-- Comments -->
        <scroller v-if="drawerMode === 'cmt' && rightTab === 'cmt'" class="dy-dscroll">
          <div v-for="c in comments" :key="c.cid" :class="isRotatedLandscape ? 'dy-cmt-item dy-sx-cmt-item' : 'dy-cmt-item'">
            <image v-if="c.avatar" :class="isRotatedLandscape ? 'dy-cmt-avatar dy-sx-cmt-avatar' : 'dy-cmt-avatar'" :src="c.avatar" resize="cover"></image>
            <image v-if="!c.avatar" :class="isRotatedLandscape ? 'dy-cmt-avatar dy-sx-cmt-avatar' : 'dy-cmt-avatar'" :src="icons.logo" resize="contain"></image>
            <div class="dy-cmt-main">
              <div class="dy-cmt-head">
                <text :class="isRotatedLandscape ? 'dy-cmt-nick dy-sx-cmt-nick' : 'dy-cmt-nick'">{{ c.nick }}</text>
                <div class="dy-cmt-digg-row">
                  <image :class="isRotatedLandscape ? 'dy-cmt-heart dy-sx-cmt-heart' : 'dy-cmt-heart'" :src="icons.heart" resize="contain"></image>
                  <text :class="isRotatedLandscape ? 'dy-cmt-digg dy-sx-cmt-digg' : 'dy-cmt-digg'">{{ c.diggText }}</text>
                </div>
              </div>
              <text v-if="!c.hasEmoji && c.text" :class="isRotatedLandscape ? 'dy-cmt-body dy-sx-cmt-body' : 'dy-cmt-body'">{{ c.text }}</text>
              <div v-if="c.hasEmoji" class="dy-cmt-rich">
                <div v-for="tk in c.tokens" :key="tk.tid">
                  <text v-if="tk.type === 'text'" :class="isRotatedLandscape ? 'dy-cmt-rich-txt dy-sx-cmt-rich-txt' : 'dy-cmt-rich-txt'">{{ tk.text }}</text>
                  <image v-if="tk.type === 'emoji' && tk.src" :class="isRotatedLandscape ? 'dy-cmt-emoji dy-sx-cmt-emoji' : 'dy-cmt-emoji'" :src="tk.src" resize="contain"></image>
                  <text v-if="tk.type === 'emoji' && !tk.src" :class="isRotatedLandscape ? 'dy-cmt-rich-txt dy-sx-cmt-rich-txt' : 'dy-cmt-rich-txt'">{{ tk.name }}</text>
                </div>
              </div>
              <image v-if="c.stickerSrc" :class="isRotatedLandscape ? 'dy-cmt-sticker dy-sx-cmt-sticker' : 'dy-cmt-sticker'" :src="c.stickerSrc" resize="contain" @click="onOpenCommentSticker(c)"></image>
              <div v-if="c.images && c.images.length > 0" class="dy-cmt-imgs">
                <div v-for="(im, imIdx) in c.images" :key="im.id">
                  <image v-if="im.src" :class="isRotatedLandscape ? 'dy-cmt-photo dy-sx-cmt-photo' : 'dy-cmt-photo'" :src="im.src" resize="cover" @click="onOpenCommentImage(c.images, imIdx)"></image>
                </div>
              </div>
              <text v-if="c.metaText" :class="isRotatedLandscape ? 'dy-cmt-meta dy-sx-cmt-meta' : 'dy-cmt-meta'">{{ c.metaText }}</text>
              <div v-if="c.replyTotal > 0" class="dy-cmt-reply-btn" @click="onToggleCommentReplies(c)">
                <text :class="isRotatedLandscape ? 'dy-cmt-reply-text dy-sx-cmt-reply-text' : 'dy-cmt-reply-text'">{{ c.repliesOpen ? '收起回复' : (c.repliesLoading ? '加载中…' : c.replyBtnText) }}</text>
              </div>
              <div v-if="c.repliesOpen && c.replies.length > 0" :class="isRotatedLandscape ? 'dy-reply-box dy-sx-reply-box' : 'dy-reply-box'">
                <div v-for="rp in c.replies" :key="rp.cid" :class="isRotatedLandscape ? 'dy-reply-item dy-sx-reply-item' : 'dy-reply-item'">
                  <text :class="isRotatedLandscape ? 'dy-cmt-nick dy-sx-cmt-nick' : 'dy-cmt-nick'">{{ rp.nick }}</text>
                  <text v-if="!rp.hasEmoji && rp.text" :class="isRotatedLandscape ? 'dy-cmt-body dy-sx-cmt-body' : 'dy-cmt-body'">{{ rp.text }}</text>
                  <div v-if="rp.hasEmoji" class="dy-cmt-rich">
                    <div v-for="rtk in rp.tokens" :key="rtk.tid">
                      <text v-if="rtk.type === 'text'" :class="isRotatedLandscape ? 'dy-cmt-rich-txt dy-sx-cmt-rich-txt' : 'dy-cmt-rich-txt'">{{ rtk.text }}</text>
                      <image v-if="rtk.type === 'emoji' && rtk.src" :class="isRotatedLandscape ? 'dy-cmt-emoji dy-sx-cmt-emoji' : 'dy-cmt-emoji'" :src="rtk.src" resize="contain"></image>
                      <text v-if="rtk.type === 'emoji' && !rtk.src" :class="isRotatedLandscape ? 'dy-cmt-rich-txt dy-sx-cmt-rich-txt' : 'dy-cmt-rich-txt'">{{ rtk.name }}</text>
                    </div>
                  </div>
                  <image v-if="rp.stickerSrc" :class="isRotatedLandscape ? 'dy-cmt-sticker dy-sx-cmt-sticker' : 'dy-cmt-sticker'" :src="rp.stickerSrc" resize="contain" @click="onOpenCommentSticker(rp)"></image>
                  <div v-if="rp.images && rp.images.length > 0" class="dy-cmt-imgs">
                    <div v-for="(rim, rimIdx) in rp.images" :key="rim.id">
                      <image v-if="rim.src" :class="isRotatedLandscape ? 'dy-cmt-photo dy-sx-cmt-photo' : 'dy-cmt-photo'" :src="rim.src" resize="cover" @click="onOpenCommentImage(rp.images, rimIdx)"></image>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div v-if="comments.length === 0" :style="isRotatedLandscape ? 'padding-top: 40px; align-items: center;' : 'padding-top: 8vh; align-items: center;'">
            <text :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">{{ cmtLoading ? '正在加载评论…' : (cmtError || '暂无评论') }}</text>
          </div>
          <div v-if="cmtHasMore" :class="isRotatedLandscape ? 'dy-more-row dy-sx-more-row' : 'dy-more-row'">
            <div :class="isRotatedLandscape ? 'dy-more-btn dy-sx-more-btn' : 'dy-more-btn'" @click="loadMoreComments">
              <text :class="isRotatedLandscape ? 'dy-more-text dy-sx-more-text' : 'dy-more-text'">{{ cmtLoading ? '加载中…' : '展开更多评论' }}</text>
            </div>
          </div>
        </scroller>

        <!-- Related Videos -->
        <scroller v-if="drawerMode === 'cmt' && rightTab === 'rel'" class="dy-dscroll">
          <div v-for="(item, idx) in relatedItems" :key="item.id" :class="isRotatedLandscape ? 'dy-rel-card dy-sx-rel-card' : 'dy-rel-card'" @click="onPlayRelatedItem(idx)">
            <image :class="isRotatedLandscape ? 'dy-rel-thumb dy-sx-rel-thumb' : 'dy-rel-thumb'" :src="item.cover" resize="cover"></image>
            <div class="dy-rel-info">
              <text :class="isRotatedLandscape ? 'dy-rel-title dy-sx-rel-title' : 'dy-rel-title'">{{ item.sTitle }}</text>
              <text :class="isRotatedLandscape ? 'dy-rel-author dy-sx-rel-author' : 'dy-rel-author'">{{ item.sAuthor }}</text>
            </div>
          </div>
          <div v-if="relatedItems.length === 0" :style="isRotatedLandscape ? 'padding-top: 40px; align-items: center;' : 'padding-top: 8vh; align-items: center;'">
            <text :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">{{ relLoading ? '正在加载相关…' : '暂无相关视频' }}</text>
          </div>
        </scroller>

        <!-- Share to Friends (Douyin Web Style) -->
        <div v-if="drawerMode === 'share' && shareNotice" :class="isRotatedLandscape ? 'dy-share-notice dy-sx-share-notice' : 'dy-share-notice'">
          <text :class="isRotatedLandscape ? 'dy-share-notice-text dy-sx-share-notice-text' : 'dy-share-notice-text'">{{ shareNotice }}</text>
        </div>

        <div v-if="drawerMode === 'share' && loggedIn" :class="isRotatedLandscape ? 'dy-share-search-row dy-sx-share-search-row' : 'dy-share-search-row'">
          <div :class="isRotatedLandscape ? 'dy-share-search-box dy-sx-share-search-box' : 'dy-share-search-box'">
            <div :class="isRotatedLandscape ? 'dy-share-search-hit dy-sx-share-search-hit' : 'dy-share-search-hit'" @click="onOpenShareSearch">
              <image :class="isRotatedLandscape ? 'dy-share-search-icon dy-sx-share-search-icon' : 'dy-share-search-icon'" :src="icons.searchSm" resize="contain"></image>
              <text :class="shareQuery ? (isRotatedLandscape ? 'dy-share-search-text dy-sx-share-search-text' : 'dy-share-search-text') : (isRotatedLandscape ? 'dy-share-search-ph dy-sx-share-search-text' : 'dy-share-search-ph')">{{ shareQuery || '搜索好友' }}</text>
            </div>
            <div v-if="shareQuery" :class="isRotatedLandscape ? 'dy-share-search-clear dy-sx-share-clear' : 'dy-share-search-clear'" @click="onClearShareSearch">
              <image :class="isRotatedLandscape ? 'dy-share-clear-icon dy-sx-share-clear-icon' : 'dy-share-clear-icon'" :src="icons.close" resize="contain"></image>
            </div>
          </div>
        </div>

        <div v-if="drawerMode === 'share' && !loggedIn" class="dy-share-empty">
          <text :class="isRotatedLandscape ? 'dy-state-title dy-sx-state-text' : 'dy-state-title'">登录后分享给好友</text>
          <text :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">扫码登录后可将当前视频直接私信转发给抖音好友</text>
          <div :class="isRotatedLandscape ? 'dy-btn dy-btn-first dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-first dy-btn-rose'" :style="isRotatedLandscape ? 'margin-top: 20px;' : 'margin-top: 3.7594vh;'" @click="onOpenLogin">
            <text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text'">扫码登录</text>
          </div>
        </div>

        <scroller v-if="drawerMode === 'share' && loggedIn" class="dy-dscroll">
          <div v-for="f in filteredShareFriends" :key="f.key" :class="isRotatedLandscape ? 'dy-share-row dy-sx-share-row' : 'dy-share-row'" @click="onShareToFriend(f)">
            <image v-if="f.avatar" :class="isRotatedLandscape ? 'dy-share-avatar dy-sx-share-avatar' : 'dy-share-avatar'" :src="f.avatar" resize="cover"></image>
            <image v-if="!f.avatar" :class="isRotatedLandscape ? 'dy-share-avatar dy-sx-share-avatar' : 'dy-share-avatar'" :src="icons.logo" resize="contain"></image>
            <div class="dy-share-info">
              <text :class="isRotatedLandscape ? 'dy-share-name dy-sx-share-name' : 'dy-share-name'">{{ f.displayName }}</text>
              <text :class="isRotatedLandscape ? 'dy-share-sub dy-sx-share-sub' : 'dy-share-sub'">{{ f.subText }}</text>
            </div>
            <div :class="f.btnClass">
              <text :class="f.btnTextClass">{{ f.btnLabel }}</text>
            </div>
          </div>

          <div v-if="filteredShareFriends.length === 0" class="dy-share-empty-list">
            <text :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">{{ shareEmptyText }}</text>
            <div v-if="!shareLoading && !shareQuery" :class="isRotatedLandscape ? 'dy-more-btn dy-sx-more-btn' : 'dy-more-btn'" :style="isRotatedLandscape ? 'margin-top: 14px;' : 'margin-top: 2.2556vh;'" @click="loadShareFriends(true)">
              <text :class="isRotatedLandscape ? 'dy-more-text dy-sx-more-text' : 'dy-more-text'">刷新好友列表</text>
            </div>
          </div>

          <div v-if="filteredShareFriends.length > 0" :class="isRotatedLandscape ? 'dy-share-foot dy-sx-share-foot' : 'dy-share-foot'">
            <text :class="isRotatedLandscape ? 'dy-share-foot-text dy-sx-share-foot-text' : 'dy-share-foot-text'">暂时没有更多了</text>
          </div>
        </scroller>
      </div>
    </div>

    <!-- ==================== BROWSE SHELL (搜索 / 关注 / 私信 / 我的 / 设置) ==================== -->
    <div v-if="mode === 'browse'" :key="'browse-' + tab" :class="isRotatedLandscape ? 'dy-content dy-tab-in dy-sx-content' : 'dy-content dy-tab-in'" :style="L.content">
      <div v-if="toastText" :class="isRotatedLandscape ? 'dy-toast-bar dy-sx-toast-bar' : 'dy-toast-bar'">
        <text :class="isRotatedLandscape ? 'dy-toast-text dy-sx-toast-text' : 'dy-toast-text'">{{ toastText }}</text>
      </div>

      <!-- TAB: SEARCH (搜索子菜单 + 抖音网页版搜索结果页) -->
      <div v-if="tab === 'search'" class="dy-grow dy-col">
        <!-- Top Douyin Web Search Header -->
        <div :class="isRotatedLandscape ? 'dy-search-header dy-sx-search-header' : 'dy-search-header'">
          <div v-if="searchView === 'result'" :class="isRotatedLandscape ? 'dy-search-back dy-sx-search-back' : 'dy-search-back'" @click="onBackSearchHome">
            <image :class="isRotatedLandscape ? 'dy-back-icon dy-sx-back-icon' : 'dy-back-icon'" :src="icons.back" resize="contain"></image>
            <text :class="isRotatedLandscape ? 'dy-back-text dy-sx-back-text' : 'dy-back-text'">返回</text>
          </div>
          <div :class="isRotatedLandscape ? 'dy-search-box dy-sx-search-box' : 'dy-search-box'">
            <div :class="isRotatedLandscape ? 'dy-search-input-hit dy-sx-search-input-hit' : 'dy-search-input-hit'" @click="onOpenSearchInput">
              <image :class="isRotatedLandscape ? 'dy-search-icon dy-sx-search-icon' : 'dy-search-icon'" :src="icons.searchSm" resize="contain"></image>
              <text :class="searchQuery ? (isRotatedLandscape ? 'dy-search-text dy-sx-search-ph' : 'dy-search-text') : (isRotatedLandscape ? 'dy-search-placeholder dy-sx-search-ph' : 'dy-search-placeholder')">{{ searchInputText }}</text>
            </div>
            <div v-if="searchQuery" :class="isRotatedLandscape ? 'dy-search-clear dy-sx-search-clear' : 'dy-search-clear'" @click="onClearSearchInput">
              <image :class="isRotatedLandscape ? 'dy-search-clear-icon dy-sx-search-clear-icon' : 'dy-search-clear-icon'" :src="icons.close" resize="contain"></image>
            </div>
          </div>
          <div :class="isRotatedLandscape ? 'dy-btn dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-rose'" @click="onSubmitSearch">
            <text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text'">搜索</text>
          </div>
        </div>

        <!-- SUB-MENU LANDING: History + Suggest Words (left) | Douyin Hot Board (right) -->
        <div v-if="searchView === 'home'" class="dy-search-home-body">
          <div :class="isRotatedLandscape ? 'dy-search-home-left dy-sx-search-left' : 'dy-search-home-left'" :style="L.searchLeft">
            <scroller class="dy-grow">
              <div v-if="searchHistory.length > 0">
                <div :class="isRotatedLandscape ? 'dy-sec-head dy-sx-sec-head' : 'dy-sec-head'">
                  <div class="dy-sec-title-row">
                    <div :class="isRotatedLandscape ? 'dy-sec-dot dy-sx-sec-dot' : 'dy-sec-dot'"></div>
                    <text :class="isRotatedLandscape ? 'dy-sec-title dy-sx-sec-title' : 'dy-sec-title'">搜索历史</text>
                  </div>
                  <div :class="isRotatedLandscape ? 'dy-sec-act dy-sx-sec-act' : 'dy-sec-act'" @click="onClearSearchHistory">
                    <text :class="isRotatedLandscape ? 'dy-sec-act-text dy-sx-sec-act-text' : 'dy-sec-act-text'">清空</text>
                  </div>
                </div>
                <div class="dy-chip-wrap">
                  <div v-for="hw in searchHistory" :key="hw" :class="isRotatedLandscape ? 'dy-chip dy-sx-chip' : 'dy-chip'" @click="onQuickSearch(hw)">
                    <text :class="isRotatedLandscape ? 'dy-chip-text dy-sx-chip-text' : 'dy-chip-text'">{{ hw }}</text>
                  </div>
                </div>
              </div>

              <div :class="searchHistory.length > 0 ? (isRotatedLandscape ? 'dy-sec-head dy-sec-head-gap dy-sx-sec-head dy-sx-sec-head-gap' : 'dy-sec-head dy-sec-head-gap') : (isRotatedLandscape ? 'dy-sec-head dy-sx-sec-head' : 'dy-sec-head')">
                <div class="dy-sec-title-row">
                  <div :class="isRotatedLandscape ? 'dy-sec-dot dy-sx-sec-dot' : 'dy-sec-dot'"></div>
                  <text :class="isRotatedLandscape ? 'dy-sec-title dy-sx-sec-title' : 'dy-sec-title'">猜你想搜</text>
                </div>
                <div :class="isRotatedLandscape ? 'dy-sec-act dy-sx-sec-act' : 'dy-sec-act'" @click="loadSuggestWords">
                  <text :class="isRotatedLandscape ? 'dy-sec-act-text dy-sx-sec-act-text' : 'dy-sec-act-text'">换一换</text>
                </div>
              </div>
              <div v-if="searchSuggestWords.length > 0" class="dy-chip-wrap">
                <div v-for="sw in searchSuggestWords" :key="sw.id" :class="isRotatedLandscape ? 'dy-chip dy-sx-chip' : 'dy-chip'" @click="onQuickSearch(sw.word)">
                  <text :class="isRotatedLandscape ? 'dy-chip-text dy-sx-chip-text' : 'dy-chip-text'">{{ sw.sWord }}</text>
                </div>
              </div>
              <div v-if="searchSuggestWords.length === 0" :style="isRotatedLandscape ? 'padding-top: 14px;' : 'padding-top: 2.2556vh;'">
                <text :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">{{ searchHomeLoading ? '正在加载推荐词…' : '点击上方搜索框输入关键词' }}</text>
              </div>
            </scroller>
          </div>

          <div :class="isRotatedLandscape ? 'dy-search-home-right dy-sx-search-right' : 'dy-search-home-right'" :style="L.searchRight">
            <div :class="isRotatedLandscape ? 'dy-sec-head dy-sx-sec-head' : 'dy-sec-head'">
              <div class="dy-sec-title-row">
                <div :class="isRotatedLandscape ? 'dy-sec-dot dy-sx-sec-dot' : 'dy-sec-dot'"></div>
                <text :class="isRotatedLandscape ? 'dy-sec-title dy-sx-sec-title' : 'dy-sec-title'">抖音热榜</text>
              </div>
              <div :class="isRotatedLandscape ? 'dy-sec-act dy-sx-sec-act' : 'dy-sec-act'" @click="loadHotWords(true)">
                <text :class="isRotatedLandscape ? 'dy-sec-act-text dy-sx-sec-act-text' : 'dy-sec-act-text'">刷新</text>
              </div>
            </div>
            <scroller class="dy-grow">
              <div v-for="h in searchHotWords" :key="h.rank" :class="isRotatedLandscape ? 'dy-hot-row dy-sx-hot-row' : 'dy-hot-row'" @click="onQuickSearch(h.word)">
                <div class="dy-hot-left">
                  <text :class="isRotatedLandscape ? (h.rankCls + ' dy-sx-hot-rank') : h.rankCls">{{ h.rankText }}</text>
                  <text :class="isRotatedLandscape ? 'dy-hot-word dy-sx-hot-word' : 'dy-hot-word'">{{ h.sWord }}</text>
                  <div v-if="h.badge" :class="h.badgeCls">
                    <text :class="isRotatedLandscape ? 'dy-hot-tag-text dy-sx-hot-tag-text' : 'dy-hot-tag-text'">{{ h.badge }}</text>
                  </div>
                </div>
                <text v-if="h.hotText" :class="isRotatedLandscape ? 'dy-hot-val dy-sx-hot-val' : 'dy-hot-val'">{{ h.hotText }}</text>
              </div>
              <div v-if="searchHotWords.length === 0" :style="isRotatedLandscape ? 'padding-top: 34px; align-items: center;' : 'padding-top: 6vh; align-items: center;'">
                <text :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">{{ searchHomeLoading ? '正在加载抖音热榜…' : '暂无热榜数据' }}</text>
              </div>
            </scroller>
          </div>
        </div>

        <!-- DOUYIN WEB SEARCH RESULTS VIEW -->
        <div v-if="searchView === 'result'" class="dy-grow dy-col">
          <div :class="isRotatedLandscape ? 'dy-search-subbar dy-sx-search-subbar' : 'dy-search-subbar'">
            <div :class="isRotatedLandscape ? 'dy-search-tabs dy-sx-search-tabs' : 'dy-search-tabs'">
              <div
                v-for="st in searchSubTabs"
                :key="st.id"
                :class="searchSub === st.id ? (isRotatedLandscape ? 'dy-subtab dy-subtab-on dy-sx-subtab' : 'dy-subtab dy-subtab-on') : (isRotatedLandscape ? 'dy-subtab dy-sx-subtab' : 'dy-subtab')"
                @click="selectSearchSub(st.id)"
              >
                <text :class="searchSub === st.id ? (isRotatedLandscape ? 'dy-subtab-text dy-subtab-text-on dy-sx-subtab-text' : 'dy-subtab-text dy-subtab-text-on') : (isRotatedLandscape ? 'dy-subtab-text dy-sx-subtab-text' : 'dy-subtab-text')">{{ st.label }}</text>
              </div>
            </div>
            <div class="dy-search-subright">
              <text v-if="searchStatusText" :class="isRotatedLandscape ? 'dy-search-count dy-sx-search-count' : 'dy-search-count'">{{ searchStatusText }}</text>
              <div
                v-if="searchSub !== 'user'"
                :class="(searchFilterOpen || searchFilterActive) ? (isRotatedLandscape ? 'dy-filter-btn dy-filter-btn-on dy-sx-filter-btn' : 'dy-filter-btn dy-filter-btn-on') : (isRotatedLandscape ? 'dy-filter-btn dy-sx-filter-btn' : 'dy-filter-btn')"
                @click="searchFilterOpen = !searchFilterOpen"
              >
                <text :class="(searchFilterOpen || searchFilterActive) ? (isRotatedLandscape ? 'dy-filter-btn-text dy-filter-btn-text-on dy-sx-filter-btn-text' : 'dy-filter-btn-text dy-filter-btn-text-on') : (isRotatedLandscape ? 'dy-filter-btn-text dy-sx-filter-btn-text' : 'dy-filter-btn-text')">{{ searchFilterBtnLabel }}</text>
              </div>
            </div>
          </div>

          <!-- Douyin Web Filter Bar (Sort + Publish Time) -->
          <div v-if="searchFilterOpen && searchSub !== 'user'" :class="isRotatedLandscape ? 'dy-filter-panel dy-sx-filter-panel' : 'dy-filter-panel'">
            <div :class="isRotatedLandscape ? 'dy-filter-row dy-sx-filter-row' : 'dy-filter-row'">
              <text :class="isRotatedLandscape ? 'dy-filter-lbl dy-sx-filter-lbl' : 'dy-filter-lbl'">排序</text>
              <div
                v-for="opt in searchSortOpts"
                :key="opt.id"
                :class="searchSortType === opt.id ? (isRotatedLandscape ? 'dy-filter-pill dy-filter-pill-on dy-sx-filter-pill' : 'dy-filter-pill dy-filter-pill-on') : (isRotatedLandscape ? 'dy-filter-pill dy-sx-filter-pill' : 'dy-filter-pill')"
                @click="onSelectSearchSort(opt.id)"
              >
                <text :class="searchSortType === opt.id ? (isRotatedLandscape ? 'dy-filter-pill-text dy-filter-pill-text-on dy-sx-filter-pill-text' : 'dy-filter-pill-text dy-filter-pill-text-on') : (isRotatedLandscape ? 'dy-filter-pill-text dy-sx-filter-pill-text' : 'dy-filter-pill-text')">{{ opt.label }}</text>
              </div>
            </div>
            <div :class="isRotatedLandscape ? 'dy-filter-row dy-filter-row-last dy-sx-filter-row' : 'dy-filter-row dy-filter-row-last'">
              <text :class="isRotatedLandscape ? 'dy-filter-lbl dy-sx-filter-lbl' : 'dy-filter-lbl'">时间</text>
              <div
                v-for="opt in searchTimeOpts"
                :key="opt.id"
                :class="searchPublishTime === opt.id ? (isRotatedLandscape ? 'dy-filter-pill dy-filter-pill-on dy-sx-filter-pill' : 'dy-filter-pill dy-filter-pill-on') : (isRotatedLandscape ? 'dy-filter-pill dy-sx-filter-pill' : 'dy-filter-pill')"
                @click="onSelectSearchTime(opt.id)"
              >
                <text :class="searchPublishTime === opt.id ? (isRotatedLandscape ? 'dy-filter-pill-text dy-filter-pill-text-on dy-sx-filter-pill-text' : 'dy-filter-pill-text dy-filter-pill-text-on') : (isRotatedLandscape ? 'dy-filter-pill-text dy-sx-filter-pill-text' : 'dy-filter-pill-text')">{{ opt.label }}</text>
              </div>
            </div>
          </div>

          <!-- Login Required Prompt -->
          <div v-if="searchNeedLogin" class="dy-state-box">
            <text :class="isRotatedLandscape ? 'dy-state-text dy-sx-state-text' : 'dy-state-text'">请先登录后继续搜索</text>
            <text :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">抖音网页版搜索接口需要账号登录态</text>
            <div :class="isRotatedLandscape ? 'dy-btn dy-btn-first dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-first dy-btn-rose'" :style="isRotatedLandscape ? 'margin-top: 18px;' : 'margin-top: 3.0075vh;'" @click="onOpenLogin">
              <text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text'">扫码登录</text>
            </div>
          </div>

          <!-- Loading / Error / Empty States -->
          <div v-if="!searchNeedLogin && searchLoading && searchResultEmpty" class="dy-state-box">
            <text :class="isRotatedLandscape ? 'dy-state-text dy-sx-state-text' : 'dy-state-text'">{{ searchLoadingText }}</text>
          </div>
          <div v-if="!searchNeedLogin && !searchLoading && searchError && searchResultEmpty" class="dy-state-box">
            <text :class="isRotatedLandscape ? 'dy-state-text dy-sx-state-text' : 'dy-state-text'">{{ searchError }}</text>
            <div :class="isRotatedLandscape ? 'dy-btn dy-btn-first dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-first dy-btn-rose'" :style="isRotatedLandscape ? 'margin-top: 14px;' : 'margin-top: 2.2556vh;'" @click="executeSearch(true)">
              <text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text'">重试</text>
            </div>
          </div>
          <div v-if="!searchNeedLogin && !searchLoading && !searchError && searchResultEmpty" class="dy-state-box">
            <text :class="isRotatedLandscape ? 'dy-state-text dy-sx-state-text' : 'dy-state-text'">未找到相关结果</text>
            <text :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">可尝试更换关键词或切换筛选条件</text>
          </div>

          <!-- General / Video Multi-Column Grid (Douyin Web Style) -->
          <scroller v-if="!searchNeedLogin && searchSub !== 'user' && searchVideoItems.length > 0" :class="isRotatedLandscape ? 'dy-scroll dy-sx-scroll' : 'dy-scroll'">
            <div class="dy-grid" :style="L.contentInner">
              <div v-for="(item, idx) in searchVideoItems" :key="item.id" :class="isRotatedLandscape ? 'dy-card dy-sx-card' : 'dy-card'" :style="L.card" @click="onPlaySearchVideo(idx)">
                <div class="dy-thumb-box" :style="L.thumb">
                  <image class="dy-thumb" :style="L.thumb" :src="item.cover" resize="cover"></image>
                </div>
                <div :class="isRotatedLandscape ? 'dy-card-body dy-sx-card-body' : 'dy-card-body'">
                  <div :class="isRotatedLandscape ? 'dy-card-title-box dy-sx-card-title-box' : 'dy-card-title-box'"><text :class="isRotatedLandscape ? 'dy-card-title dy-sx-card-title' : 'dy-card-title'">{{ item.sTitle }}</text></div>
                  <div :class="isRotatedLandscape ? 'dy-card-meta dy-sx-card-meta' : 'dy-card-meta'">
                    <div :class="isRotatedLandscape ? 'dy-card-author-box dy-sx-card-author-box' : 'dy-card-author-box'"><text :class="isRotatedLandscape ? 'dy-card-author dy-sx-card-author' : 'dy-card-author'">{{ item.sAuthor }}</text></div>
                    <div class="dy-card-stat-row">
                      <image :class="isRotatedLandscape ? 'dy-stat-icon dy-sx-stat-icon' : 'dy-stat-icon'" :src="icons.heart" resize="contain"></image>
                      <text :class="isRotatedLandscape ? 'dy-card-stat dy-sx-card-stat' : 'dy-card-stat'">{{ item.diggText }}</text>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div v-if="searchHasMore" :class="isRotatedLandscape ? 'dy-more-row dy-sx-more-row' : 'dy-more-row'">
              <div :class="isRotatedLandscape ? 'dy-more-btn dy-sx-more-btn' : 'dy-more-btn'" @click="executeSearch(false)">
                <text :class="isRotatedLandscape ? 'dy-more-text dy-sx-more-text' : 'dy-more-text'">{{ searchLoading ? '加载中…' : '加载更多' }}</text>
              </div>
            </div>
          </scroller>

          <!-- User Search Single-Column List (Douyin Web Style) -->
          <scroller v-if="!searchNeedLogin && searchSub === 'user' && searchUserItems.length > 0" :class="isRotatedLandscape ? 'dy-scroll dy-sx-scroll' : 'dy-scroll'">
            <div v-for="u in searchUserItems" :key="u.secUid || u.uid" :class="isRotatedLandscape ? 'dy-su-row dy-sx-su-row' : 'dy-su-row'">
              <div class="dy-su-left" @click="onOpenSearchUserSpace(u)">
                <image :class="isRotatedLandscape ? 'dy-su-avatar dy-sx-su-avatar' : 'dy-su-avatar'" :src="u.avatar || icons.logo" resize="cover"></image>
                <div class="dy-su-info">
                  <div class="dy-su-top">
                    <text :class="isRotatedLandscape ? 'dy-su-nick dy-sx-su-nick' : 'dy-su-nick'">{{ u.sNick }}</text>
                    <div v-if="u.verifyText" :class="isRotatedLandscape ? 'dy-su-verify dy-sx-su-verify' : 'dy-su-verify'">
                      <text :class="isRotatedLandscape ? 'dy-su-verify-text dy-sx-su-verify-text' : 'dy-su-verify-text'">{{ u.verifyText }}</text>
                    </div>
                  </div>
                  <text :class="isRotatedLandscape ? 'dy-su-stats dy-sx-su-stats' : 'dy-su-stats'">{{ u.statsText }}</text>
                  <text :class="isRotatedLandscape ? 'dy-su-sig dy-sx-su-sig' : 'dy-su-sig'">{{ u.signature }}</text>
                </div>
              </div>
              <div :class="u.followed ? (isRotatedLandscape ? 'dy-btn dy-sx-btn' : 'dy-btn') : (isRotatedLandscape ? 'dy-btn dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-rose')" @click="onToggleFollowSearchUser(u)">
                <text :class="u.followed ? (isRotatedLandscape ? 'dy-btn-text dy-btn-text-dim dy-sx-btn-text' : 'dy-btn-text dy-btn-text-dim') : (isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text')">{{ u.followed ? '已关注' : '+ 关注' }}</text>
              </div>
            </div>
            <div v-if="searchHasMore" :class="isRotatedLandscape ? 'dy-more-row dy-sx-more-row' : 'dy-more-row'">
              <div :class="isRotatedLandscape ? 'dy-more-btn dy-sx-more-btn' : 'dy-more-btn'" @click="executeSearch(false)">
                <text :class="isRotatedLandscape ? 'dy-more-text dy-sx-more-text' : 'dy-more-text'">{{ searchLoading ? '加载中…' : '加载更多' }}</text>
              </div>
            </div>
          </scroller>
        </div>
      </div>

      <!-- TAB: FOLLOW (关注: unauthenticated prompt or empty state fallback) -->
      <div v-if="tab === 'follow'" class="dy-grow dy-col">
        <div v-if="!loggedIn" class="dy-state-box">
          <text :class="isRotatedLandscape ? 'dy-state-text dy-sx-state-text' : 'dy-state-text'">登录后查看关注作者的视频动态</text>
          <text :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">使用抖音 App 扫码即可同步关注视频流</text>
          <div :class="isRotatedLandscape ? 'dy-btn dy-btn-first dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-first dy-btn-rose'" :style="isRotatedLandscape ? 'margin-top: 18px;' : 'margin-top: 3.0075vh;'" @click="onOpenLogin"><text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text'">立即登录</text></div>
        </div>

        <div v-if="loggedIn" class="dy-grow dy-col">
          <div :class="isRotatedLandscape ? 'dy-topbar dy-sx-topbar' : 'dy-topbar'">
            <div class="dy-topbar-left">
              <text :class="isRotatedLandscape ? 'dy-topbar-title dy-sx-topbar-title' : 'dy-topbar-title'">关注</text>
              <text v-if="followStatusText" :class="isRotatedLandscape ? 'dy-topbar-sub dy-sx-topbar-sub' : 'dy-topbar-sub'">{{ followStatusText }}</text>
            </div>
            <div class="dy-topbar-actions">
              <div :class="isRotatedLandscape ? 'dy-btn dy-sx-btn' : 'dy-btn'" @click="onRetryFollowFeed">
                <image :class="isRotatedLandscape ? 'dy-btn-icon dy-sx-btn-icon' : 'dy-btn-icon'" :src="icons.refresh" resize="contain"></image>
                <text :class="isRotatedLandscape ? 'dy-btn-text dy-btn-text-dim dy-sx-btn-text' : 'dy-btn-text dy-btn-text-dim'">刷新</text>
              </div>
            </div>
          </div>
          <div class="dy-state-box">
            <text :class="isRotatedLandscape ? 'dy-state-text dy-sx-state-text' : 'dy-state-text'">{{ followLoading ? '正在加载关注动态…' : (followError || '暂无关注视频动态') }}</text>
            <text v-if="!followLoading && !followError" :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">你关注的作者发布新视频后将在这里展示</text>
            <div v-if="!followLoading" :class="isRotatedLandscape ? 'dy-btn dy-btn-first dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-first dy-btn-rose'" :style="isRotatedLandscape ? 'margin-top: 14px;' : 'margin-top: 2.2556vh;'" @click="onRetryFollowFeed"><text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text'">重试</text></div>
          </div>
        </div>
      </div>

      <!-- TAB: PRIVATE MESSAGES (私信) -->
      <div v-if="tab === 'msg'" class="dy-grow dy-col">
        <div v-if="!loggedIn" class="dy-state-box">
          <text :class="isRotatedLandscape ? 'dy-state-text dy-sx-state-text' : 'dy-state-text'">登录后查看抖音私信</text>
          <text :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">使用抖音 App 扫码即可同步会话与消息</text>
          <div :class="isRotatedLandscape ? 'dy-btn dy-btn-first dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-first dy-btn-rose'" :style="isRotatedLandscape ? 'margin-top: 18px;' : 'margin-top: 3.0075vh;'" @click="onOpenLogin"><text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text'">立即登录</text></div>
        </div>

        <div v-if="loggedIn" class="dy-msg-wrap">
          <div :class="isRotatedLandscape ? 'dy-msg-list dy-sx-msg-list' : 'dy-msg-list'" :style="L.msgList">
            <div :class="isRotatedLandscape ? 'dy-topbar dy-sx-topbar' : 'dy-topbar'">
              <text :class="isRotatedLandscape ? 'dy-topbar-title dy-sx-topbar-title' : 'dy-topbar-title'">私信</text>
              <div :class="isRotatedLandscape ? 'dy-btn dy-sx-btn' : 'dy-btn'" @click="loadMessages(true)">
                <text :class="isRotatedLandscape ? 'dy-btn-text dy-btn-text-dim dy-sx-btn-text' : 'dy-btn-text dy-btn-text-dim'">刷新</text>
              </div>
            </div>
            <scroller class="dy-grow">
              <div v-for="conv in msgConvs" :key="conv.conversationId" :class="activeConvId === conv.conversationId ? (isRotatedLandscape ? 'dy-conv-item dy-conv-item-on dy-sx-conv-item' : 'dy-conv-item dy-conv-item-on') : (isRotatedLandscape ? 'dy-conv-item dy-sx-conv-item' : 'dy-conv-item')" @click="selectConversation(conv)">
                <image :class="isRotatedLandscape ? 'dy-conv-avatar dy-sx-conv-avatar' : 'dy-conv-avatar'" :src="conv.avatar || icons.logo" resize="cover"></image>
                <div class="dy-conv-body">
                  <div class="dy-conv-top">
                    <div class="dy-conv-trow">
                      <text :class="isRotatedLandscape ? 'dy-conv-title dy-sx-conv-title' : 'dy-conv-title'">{{ conv.titleText }}</text>
                      <div v-if="conv.sparkText" class="dy-spark">
                        <image :class="isRotatedLandscape ? 'dy-spark-icon dy-sx-spark-icon' : 'dy-spark-icon'" :src="conv.sparkIcon" resize="contain"></image>
                        <text :class="conv.sparkCls">{{ conv.sparkText }}</text>
                      </div>
                    </div>
                    <text v-if="conv.timeText" :class="isRotatedLandscape ? 'dy-conv-time dy-sx-conv-time' : 'dy-conv-time'">{{ conv.timeText }}</text>
                  </div>
                  <div class="dy-conv-lrow">
                    <text v-if="conv.lastMsgRead" :class="isRotatedLandscape ? 'dy-conv-read dy-sx-conv-read' : 'dy-conv-read'">已读 · </text>
                    <text :class="isRotatedLandscape ? 'dy-conv-last dy-sx-conv-last' : 'dy-conv-last'">{{ conv.lastText }}</text>
                    <div v-if="conv.hasUnread" :class="isRotatedLandscape ? 'dy-conv-unread-dot dy-sx-conv-unread-dot' : 'dy-conv-unread-dot'"></div>
                  </div>
                </div>
              </div>
              <div v-if="msgConvs.length === 0" :style="isRotatedLandscape ? 'padding-top: 26px; align-items: center;' : 'padding-top: 4.5113vh; align-items: center;'">
                <text :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">{{ msgLoading ? '加载中…' : (msgError || '暂无私信会话') }}</text>
              </div>
            </scroller>
          </div>

          <div :class="isRotatedLandscape ? 'dy-msg-chat dy-sx-msg-chat' : 'dy-msg-chat'" :style="L.msgChat">
            <div v-if="activeConv" :class="isRotatedLandscape ? 'dy-chat-head dy-sx-chat-head' : 'dy-chat-head'">
              <div class="dy-chat-peer" @click="onOpenChatPeerSpace">
                <image :class="isRotatedLandscape ? 'dy-chat-peer-avatar dy-sx-chat-peer-avatar' : 'dy-chat-peer-avatar'" :src="activeConv.avatar || icons.logo" resize="cover"></image>
                <text :class="isRotatedLandscape ? 'dy-chat-peer-name dy-sx-chat-peer-name' : 'dy-chat-peer-name'">{{ activeConv.titleText }}</text>
                <div v-if="activeConv.sparkText" class="dy-spark">
                  <image :class="isRotatedLandscape ? 'dy-spark-icon dy-sx-spark-icon' : 'dy-spark-icon'" :src="activeConv.sparkIcon" resize="contain"></image>
                  <text :class="activeConv.sparkCls">{{ activeConv.sparkText }}</text>
                </div>
              </div>
              <div v-if="!activeConv.isGroup && activeConv.peerSecUid" :class="isRotatedLandscape ? 'dy-chat-peer-btn dy-sx-chat-peer-btn' : 'dy-chat-peer-btn'" @click="onOpenChatPeerSpace">
                <text :class="isRotatedLandscape ? 'dy-chat-peer-btn-text dy-sx-chat-peer-btn-text' : 'dy-chat-peer-btn-text'">主页</text>
              </div>
            </div>
            <scroller
              class="dy-msg-scroll"
              upperThreshold="40"
              @scroll="onMsgScroll"
              @scrollstart="onMsgScrollStart"
              @scrollend="onMsgScrollEnd"
              @scrolltoupper="onMsgScrollToUpper"
              @touchstart="onMsgTS"
              @touchend="onMsgTE"
            >
              <div v-if="activeConvId && msgItems.length > 0 && (msgHasMore || msgLoadingOlder)" :class="isRotatedLandscape ? 'dy-msg-more-bar dy-sx-msg-more-bar' : 'dy-msg-more-bar'" @click="onLoadOlderMessages(true)">
                <text :class="isRotatedLandscape ? 'dy-msg-more-text dy-sx-msg-more-text' : 'dy-msg-more-text'">{{ msgLoadingOlder ? '正在加载更早消息…' : '下拉或点击加载更早消息' }}</text>
              </div>
              <div v-if="activeConvId && msgItems.length > 0 && !msgHasMore && !msgLoadingOlder" :class="isRotatedLandscape ? 'dy-msg-more-bar dy-sx-msg-more-bar' : 'dy-msg-more-bar'">
                <text :class="isRotatedLandscape ? 'dy-msg-more-text dy-sx-msg-more-text' : 'dy-msg-more-text'">已显示全部历史消息</text>
              </div>
              <div v-for="m in msgItems" :key="m.key" ref="msgNodes">
                <div v-if="m.kind === 'system'" class="dy-msg-sys-row">
                  <text :class="isRotatedLandscape ? 'dy-msg-sys-text dy-sx-msg-sys-text' : 'dy-msg-sys-text'">{{ m.bodyText }}</text>
                </div>

                <div v-if="m.kind !== 'system'" :class="m.isMe ? 'dy-msg-row-me' : 'dy-msg-row'">
                  <div class="dy-msg-meta">
                    <text :class="isRotatedLandscape ? 'dy-msg-sender dy-sx-msg-sender' : 'dy-msg-sender'">{{ m.senderLabel }}</text>
                    <text v-if="m.timeText" :class="isRotatedLandscape ? 'dy-msg-time dy-sx-msg-time' : 'dy-msg-time'">{{ m.timeText }}</text>
                  </div>

                  <div v-if="m.kind === 'text'" :class="m.isMe ? (isRotatedLandscape ? 'dy-msg-bubble dy-msg-bubble-me dy-sx-msg-bubble' : 'dy-msg-bubble dy-msg-bubble-me') : (isRotatedLandscape ? 'dy-msg-bubble dy-sx-msg-bubble' : 'dy-msg-bubble')">
                    <text v-if="!m.hasEmoji" :class="isRotatedLandscape ? 'dy-msg-bubble-text dy-sx-msg-bubble-text' : 'dy-msg-bubble-text'">{{ m.bodyText }}</text>
                    <div v-if="m.hasEmoji" class="dy-msg-rich">
                      <div v-for="tk in m.tokens" :key="tk.tid">
                        <text v-if="tk.type === 'text'" :class="isRotatedLandscape ? 'dy-msg-rich-txt dy-sx-msg-rich-txt' : 'dy-msg-rich-txt'">{{ tk.text }}</text>
                        <image v-if="tk.type === 'emoji' && tk.src" :class="isRotatedLandscape ? 'dy-msg-emoji dy-sx-msg-emoji' : 'dy-msg-emoji'" :src="tk.src" resize="contain"></image>
                        <text v-if="tk.type === 'emoji' && !tk.src" :class="isRotatedLandscape ? 'dy-msg-rich-txt dy-sx-msg-rich-txt' : 'dy-msg-rich-txt'">{{ tk.name }}</text>
                      </div>
                    </div>
                  </div>

                  <div v-if="m.kind === 'sticker' && m.stickerSrc" class="dy-msg-sticker-box">
                    <image :class="m.stickerCompact ? 'dy-msg-sticker-sm' : 'dy-msg-sticker-lg'" :src="m.stickerSrc" resize="contain"></image>
                  </div>
                  <div v-if="m.kind === 'sticker' && !m.stickerSrc" :class="m.isMe ? (isRotatedLandscape ? 'dy-msg-bubble dy-msg-bubble-me dy-sx-msg-bubble' : 'dy-msg-bubble dy-msg-bubble-me') : (isRotatedLandscape ? 'dy-msg-bubble dy-sx-msg-bubble' : 'dy-msg-bubble')">
                    <text :class="isRotatedLandscape ? 'dy-msg-bubble-text dy-sx-msg-bubble-text' : 'dy-msg-bubble-text'">{{ m.bodyText }}</text>
                  </div>

                  <div v-if="m.kind === 'video'" :class="m.isMe ? 'dy-msg-vcard dy-msg-vcard-me' : 'dy-msg-vcard'" @click="onPlayImVideo(m)">
                    <div class="dy-msg-vthumb-box">
                      <image v-if="m.cover" class="dy-msg-vthumb" :src="m.cover" resize="cover"></image>
                      <image v-if="!m.cover" class="dy-msg-vthumb-empty" :src="icons.play" resize="contain"></image>
                    </div>
                    <div class="dy-msg-vinfo">
                      <div class="dy-msg-vmeta-row">
                        <text class="dy-msg-vtag">{{ m.mediaBadge }}</text>
                        <text class="dy-msg-vdur">{{ m.unavailable ? '视频不可查看' : (m.durationText || '点击播放') }}</text>
                      </div>
                      <text class="dy-msg-vtitle">{{ m.title }}</text>
                      <text v-if="m.commentText || m.authorName" class="dy-msg-vsub">{{ m.commentText || m.authorName }}</text>
                    </div>
                  </div>

                  <div v-if="m.readReceiptText" class="dy-msg-read-row">
                    <image v-if="m.readReceiptShowAvatar" class="dy-msg-read-av" :src="(activeConv && activeConv.avatar) || icons.logo" resize="cover"></image>
                    <text :class="m.readReceiptUnread ? (isRotatedLandscape ? 'dy-msg-read-txt dy-msg-read-txt-dim dy-sx-msg-read-txt' : 'dy-msg-read-txt dy-msg-read-txt-dim') : (isRotatedLandscape ? 'dy-msg-read-txt dy-sx-msg-read-txt' : 'dy-msg-read-txt')">{{ m.readReceiptText }}</text>
                  </div>
                </div>
              </div>
              <div v-if="msgItems.length === 0" class="dy-state-box" :style="isRotatedLandscape ? 'padding-top: 44px;' : 'padding-top: 10vh;'">
                <text :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">{{ msgChatLoading ? '消息加载中…' : (activeConvId ? '暂无历史消息' : '请选择左侧会话') }}</text>
              </div>
              <div ref="msgTail" :style="isRotatedLandscape ? 'height: 8px;' : 'height: 0.7519vh;'"></div>
            </scroller>
            <div v-if="activeConvId" :class="isRotatedLandscape ? 'dy-msg-input-row dy-sx-msg-input-row' : 'dy-msg-input-row'">
              <div :class="isRotatedLandscape ? 'dy-msg-input-box dy-sx-msg-input-box' : 'dy-msg-input-box'" @click="onComposeMessage">
                <text :class="isRotatedLandscape ? 'dy-msg-input-text dy-sx-msg-input-text' : 'dy-msg-input-text'">{{ msgDraftDisplay }}</text>
              </div>
              <div :class="msgEmojiOpen ? (isRotatedLandscape ? 'dy-msg-emo-btn dy-msg-emo-btn-on dy-sx-msg-emo-btn' : 'dy-msg-emo-btn dy-msg-emo-btn-on') : (isRotatedLandscape ? 'dy-msg-emo-btn dy-sx-msg-emo-btn' : 'dy-msg-emo-btn')" @click="onToggleMsgEmoji">
                <image :class="isRotatedLandscape ? 'dy-msg-emo-btn-icon dy-sx-msg-emo-btn-icon' : 'dy-msg-emo-btn-icon'" :src="msgEmojiOpen ? icons.emojiOn : icons.emoji" resize="contain"></image>
              </div>
              <div :class="isRotatedLandscape ? 'dy-btn dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-rose'" @click="onSendMessage">
                <image :class="isRotatedLandscape ? 'dy-btn-icon dy-sx-btn-icon' : 'dy-btn-icon'" :src="icons.send" resize="contain"></image>
                <text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text'">{{ msgSending ? '发送中' : '发送' }}</text>
              </div>
            </div>
            <div v-if="activeConvId && msgEmojiOpen" :class="isRotatedLandscape ? 'dy-msg-emo-panel dy-sx-msg-emo-panel' : 'dy-msg-emo-panel'">
              <div :class="isRotatedLandscape ? 'dy-msg-emo-bar dy-sx-msg-emo-bar' : 'dy-msg-emo-bar'">
                <div class="dy-msg-emo-tabs">
                  <div :class="msgEmojiTab === 'emoji' ? (isRotatedLandscape ? 'dy-msg-emo-tab dy-msg-emo-tab-on dy-sx-msg-emo-tab' : 'dy-msg-emo-tab dy-msg-emo-tab-on') : (isRotatedLandscape ? 'dy-msg-emo-tab dy-sx-msg-emo-tab' : 'dy-msg-emo-tab')" @click="onSwitchMsgEmojiTab('emoji')">
                    <text :class="msgEmojiTab === 'emoji' ? (isRotatedLandscape ? 'dy-msg-emo-tab-txt dy-msg-emo-tab-txt-on dy-sx-msg-emo-tab-txt' : 'dy-msg-emo-tab-txt dy-msg-emo-tab-txt-on') : (isRotatedLandscape ? 'dy-msg-emo-tab-txt dy-sx-msg-emo-tab-txt' : 'dy-msg-emo-tab-txt')">表情</text>
                  </div>
                  <div :class="msgEmojiTab === 'fav' ? (isRotatedLandscape ? 'dy-msg-emo-tab dy-msg-emo-tab-on dy-sx-msg-emo-tab' : 'dy-msg-emo-tab dy-msg-emo-tab-on') : (isRotatedLandscape ? 'dy-msg-emo-tab dy-sx-msg-emo-tab' : 'dy-msg-emo-tab')" @click="onSwitchMsgEmojiTab('fav')">
                    <text :class="msgEmojiTab === 'fav' ? (isRotatedLandscape ? 'dy-msg-emo-tab-txt dy-msg-emo-tab-txt-on dy-sx-msg-emo-tab-txt' : 'dy-msg-emo-tab-txt dy-msg-emo-tab-txt-on') : (isRotatedLandscape ? 'dy-msg-emo-tab-txt dy-sx-msg-emo-tab-txt' : 'dy-msg-emo-tab-txt')">{{ msgFavTabLabel }}</text>
                  </div>
                </div>
                <div :class="isRotatedLandscape ? 'dy-msg-emo-pg dy-sx-msg-emo-pg' : 'dy-msg-emo-pg'" @click="onCloseMsgEmoji">
                  <text :class="isRotatedLandscape ? 'dy-msg-emo-pg-txt dy-sx-msg-emo-pg-txt' : 'dy-msg-emo-pg-txt'">收起</text>
                </div>
              </div>
              <scroller :key="'emo-sc-' + msgEmojiTab" class="dy-msg-emo-scroll" @scroll="onEmoPanelScroll" @scrollend="onEmoPanelScroll">
                <div v-if="msgEmojiTab === 'emoji'" class="dy-msg-emo-grid">
                  <div v-for="em in msgEmojiItems" :key="em.key" class="dy-msg-emo-cell" @click="onPickMsgEmoji(em)">
                    <image v-if="em.src" class="dy-msg-emo-img" :src="em.src" resize="contain"></image>
                    <text v-if="!em.src" class="dy-msg-emo-fb">{{ em.name }}</text>
                  </div>
                </div>
                <div v-if="msgEmojiTab === 'emoji' && msgEmojiLoading" class="dy-msg-emo-empty">
                  <text class="dy-msg-emo-fb">表情加载中…</text>
                </div>
                <div v-if="msgEmojiTab === 'emoji' && !msgEmojiLoading && msgEmojiItems.length === 0" class="dy-msg-emo-empty">
                  <text class="dy-msg-emo-fb">暂无可用表情</text>
                </div>
                <div v-if="msgEmojiTab === 'fav'" class="dy-msg-fav-grid">
                  <div v-for="st in msgFavStickers" :key="st.key" class="dy-msg-fav-cell" @click="onSendFavSticker(st)">
                    <image v-if="st.src" class="dy-msg-fav-img" :src="st.src" resize="contain"></image>
                    <text v-if="!st.src" class="dy-msg-fav-fb">{{ st.displayName || 'GIF' }}</text>
                  </div>
                </div>
                <div v-if="msgEmojiTab === 'fav' && msgFavLoading" class="dy-msg-emo-empty">
                  <text class="dy-msg-emo-fb">加载中…</text>
                </div>
                <div v-if="msgEmojiTab === 'fav' && !msgFavLoading && msgFavError" class="dy-msg-emo-empty" @click="onRetryFavStickers">
                  <text class="dy-msg-emo-fb">加载失败，点击重试</text>
                </div>
                <div v-if="msgEmojiTab === 'fav' && !msgFavLoading && !msgFavError && msgFavStickers.length === 0" class="dy-msg-emo-empty">
                  <text class="dy-msg-emo-fb">暂无收藏表情</text>
                </div>
                <div v-if="msgEmojiTab === 'fav' && !msgFavLoading && !msgFavError && msgFavStickers.length > 0 && !msgFavCompleted" class="dy-msg-fav-more" @click="onLoadMoreFavStickers">
                  <text class="dy-msg-fav-more-txt">{{ msgFavLoadingMore ? '加载中…' : '加载更多收藏' }}</text>
                </div>
              </scroller>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB: MINE (Douyin Web Horizontal Profile) -->
      <div v-if="tab === 'mine'" class="dy-grow dy-col">
        <div :class="isRotatedLandscape ? 'dy-profile-banner dy-sx-profile-banner' : 'dy-profile-banner'">
          <div class="dy-profile-left">
            <image v-if="loggedIn && selfUser.avatar" :class="isRotatedLandscape ? 'dy-profile-avatar dy-sx-profile-avatar' : 'dy-profile-avatar'" :src="selfUser.avatar" resize="cover"></image>
            <image v-if="!loggedIn || !selfUser.avatar" :class="isRotatedLandscape ? 'dy-profile-avatar dy-sx-profile-avatar' : 'dy-profile-avatar'" :src="icons.logo" resize="contain"></image>
            <div class="dy-profile-info">
              <text :class="isRotatedLandscape ? 'dy-profile-nick dy-sx-profile-nick' : 'dy-profile-nick'">{{ loggedIn ? selfUser.sNick : '未登录抖音账号' }}</text>
              <div v-if="loggedIn" :class="isRotatedLandscape ? 'dy-profile-stats dy-sx-profile-stats' : 'dy-profile-stats'">
                <div class="dy-profile-stat" @click="selectMineSub('following')">
                  <text :class="isRotatedLandscape ? 'dy-profile-stat-lbl dy-sx-profile-stat-lbl' : 'dy-profile-stat-lbl'">关注</text>
                  <text :class="isRotatedLandscape ? 'dy-profile-stat-num dy-sx-profile-stat-num' : 'dy-profile-stat-num'">{{ selfUser.followingText }}</text>
                </div>
                <div class="dy-profile-stat" @click="selectMineSub('follower')">
                  <text :class="isRotatedLandscape ? 'dy-profile-stat-lbl dy-sx-profile-stat-lbl' : 'dy-profile-stat-lbl'">粉丝</text>
                  <text :class="isRotatedLandscape ? 'dy-profile-stat-num dy-sx-profile-stat-num' : 'dy-profile-stat-num'">{{ selfUser.followerText }}</text>
                </div>
                <div class="dy-profile-stat">
                  <text :class="isRotatedLandscape ? 'dy-profile-stat-lbl dy-sx-profile-stat-lbl' : 'dy-profile-stat-lbl'">获赞</text>
                  <text :class="isRotatedLandscape ? 'dy-profile-stat-num dy-sx-profile-stat-num' : 'dy-profile-stat-num'">{{ selfUser.favoritedText }}</text>
                </div>
              </div>
              <text :class="isRotatedLandscape ? 'dy-profile-sig dy-sx-profile-sig' : 'dy-profile-sig'">{{ loggedIn ? selfUser.signature : '扫码登录后可同步作品、喜欢、收藏、关注与私信' }}</text>
            </div>
          </div>

          <div class="dy-profile-actions">
            <div v-if="!loggedIn" :class="isRotatedLandscape ? 'dy-btn dy-btn-first dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-first dy-btn-rose'" @click="onOpenLogin"><text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text'">扫码登录</text></div>
            <div v-if="!loggedIn" :class="isRotatedLandscape ? 'dy-btn dy-sx-btn' : 'dy-btn'" @click="onImportCookie"><text :class="isRotatedLandscape ? 'dy-btn-text dy-btn-text-dim dy-sx-btn-text' : 'dy-btn-text dy-btn-text-dim'">导入Cookie</text></div>
            <div v-if="loggedIn" :class="isRotatedLandscape ? 'dy-btn dy-btn-first dy-sx-btn' : 'dy-btn dy-btn-first'" @click="onLogout"><text :class="isRotatedLandscape ? 'dy-btn-text dy-btn-text-dim dy-sx-btn-text' : 'dy-btn-text dy-btn-text-dim'">退出登录</text></div>
          </div>
        </div>

        <div :class="isRotatedLandscape ? 'dy-subtabs dy-sx-subtabs' : 'dy-subtabs'">
          <div v-for="st in mineSubTabs" :key="st.id" :class="mineSub === st.id ? (isRotatedLandscape ? 'dy-subtab dy-subtab-on dy-sx-subtab' : 'dy-subtab dy-subtab-on') : (isRotatedLandscape ? 'dy-subtab dy-sx-subtab' : 'dy-subtab')" @click="selectMineSub(st.id)">
            <text :class="mineSub === st.id ? (isRotatedLandscape ? 'dy-subtab-text dy-subtab-text-on dy-sx-subtab-text' : 'dy-subtab-text dy-subtab-text-on') : (isRotatedLandscape ? 'dy-subtab-text dy-sx-subtab-text' : 'dy-subtab-text')">{{ st.label }}</text>
          </div>
        </div>

        <scroller :class="isRotatedLandscape ? 'dy-scroll dy-sx-scroll' : 'dy-scroll'">
          <div v-if="mineSub === 'posts' || mineSub === 'favorite' || mineSub === 'collect'" class="dy-grid" :style="L.contentInner">
            <div v-for="(item, idx) in mineVideoItems" :key="item.id" :class="isRotatedLandscape ? 'dy-card dy-sx-card' : 'dy-card'" :style="L.mineCard" @click="onPlayMineVideo(idx)">
              <div class="dy-thumb-box" :style="L.mineThumb">
                <image class="dy-thumb" :style="L.mineThumb" :src="item.cover" resize="cover"></image>
              </div>
              <div :class="isRotatedLandscape ? 'dy-card-body dy-sx-card-body' : 'dy-card-body'">
                <div :class="isRotatedLandscape ? 'dy-card-title-box dy-sx-card-title-box' : 'dy-card-title-box'"><text :class="isRotatedLandscape ? 'dy-card-title dy-sx-card-title' : 'dy-card-title'">{{ item.sTitle }}</text></div>
                <div :class="isRotatedLandscape ? 'dy-card-meta dy-sx-card-meta' : 'dy-card-meta'">
                  <div :class="isRotatedLandscape ? 'dy-card-author-box dy-sx-card-author-box' : 'dy-card-author-box'"><text :class="isRotatedLandscape ? 'dy-card-author dy-sx-card-author' : 'dy-card-author'">{{ item.sAuthor }}</text></div>
                </div>
              </div>
            </div>
          </div>

          <div v-if="mineSub === 'following' || mineSub === 'follower'">
            <div v-for="u in mineUserItems" :key="u.secUid || u.uid" :class="isRotatedLandscape ? 'dy-user-row dy-sx-user-row' : 'dy-user-row'" @click="openAuthorSpace(u.secUid, u.uid)">
              <div class="dy-user-left">
                <image :class="isRotatedLandscape ? 'dy-user-avatar dy-sx-user-avatar' : 'dy-user-avatar'" :src="u.avatar" resize="cover"></image>
                <div class="dy-user-info">
                  <text :class="isRotatedLandscape ? 'dy-user-nick dy-sx-user-nick' : 'dy-user-nick'">{{ u.sNick }}</text>
                  <text :class="isRotatedLandscape ? 'dy-user-sig dy-sx-user-sig' : 'dy-user-sig'">{{ u.signature }}</text>
                </div>
              </div>
              <div :class="isRotatedLandscape ? 'dy-user-cta dy-sx-user-cta' : 'dy-user-cta'"><text :class="isRotatedLandscape ? 'dy-user-cta-text dy-sx-user-cta-text' : 'dy-user-cta-text'">主页 →</text></div>
            </div>
          </div>

          <div v-if="mineEmptyText" :style="isRotatedLandscape ? 'padding-top: 34px; align-items: center;' : 'padding-top: 6vh; align-items: center;'">
            <text :class="isRotatedLandscape ? 'dy-state-sub dy-sx-state-sub' : 'dy-state-sub'">{{ mineEmptyText }}</text>
          </div>
        </scroller>
      </div>

      <!-- TAB: SETTINGS (设置) -->
      <div v-if="tab === 'setting'" class="dy-grow dy-col">
        <div :class="isRotatedLandscape ? 'dy-topbar dy-sx-topbar' : 'dy-topbar'">
          <div class="dy-topbar-left">
            <text :class="isRotatedLandscape ? 'dy-topbar-title dy-sx-topbar-title' : 'dy-topbar-title'">设置</text>
            <text :class="isRotatedLandscape ? 'dy-topbar-sub dy-sx-topbar-sub' : 'dy-topbar-sub'">{{ settingSubtitle }}</text>
          </div>
        </div>
        <scroller :class="isRotatedLandscape ? 'dy-scroll dy-sx-scroll' : 'dy-scroll'">
          <div :class="isRotatedLandscape ? 'dy-set-item dy-set-item-sponsor dy-sx-set-item' : 'dy-set-item dy-set-item-sponsor'" @click="onOpenSponsorModal">
            <div class="dy-set-left">
              <text :class="isRotatedLandscape ? 'dy-set-title dy-set-title-gold dy-sx-set-title' : 'dy-set-title dy-set-title-gold'">请作者喝杯咖啡 · 赞赏支持</text>
              <text :class="isRotatedLandscape ? 'dy-set-desc dy-set-desc-gold dy-sx-set-desc' : 'dy-set-desc dy-set-desc-gold'">用爱发电不易，你的每一份赞赏都是持续打磨与免费更新的最大动力</text>
            </div>
            <div :class="isRotatedLandscape ? 'dy-set-val dy-set-val-gold dy-sx-set-val' : 'dy-set-val dy-set-val-gold'"><text :class="isRotatedLandscape ? 'dy-set-val-text dy-set-val-text-gold dy-sx-set-val-text' : 'dy-set-val-text dy-set-val-text-gold'">赞赏码</text></div>
          </div>

          <div :class="isRotatedLandscape ? 'dy-set-item dy-sx-set-item' : 'dy-set-item'" @click="onToggleUiMode">
            <div class="dy-set-left">
              <text :class="isRotatedLandscape ? 'dy-set-title dy-sx-set-title' : 'dy-set-title'">界面模式</text>
              <text :class="isRotatedLandscape ? 'dy-set-desc dy-sx-set-desc' : 'dy-set-desc'">横握网页版经典布局或竖握手机版单手刷视频与图文</text>
            </div>
            <div :class="isRotatedLandscape ? 'dy-set-val dy-set-val-on dy-sx-set-val' : 'dy-set-val dy-set-val-on'"><text :class="isRotatedLandscape ? 'dy-set-val-text dy-set-val-text-on dy-sx-set-val-text' : 'dy-set-val-text dy-set-val-text-on'">{{ uiModeLabel }}</text></div>
          </div>

          <div :class="isRotatedLandscape ? 'dy-set-item dy-sx-set-item' : 'dy-set-item'" @click="onTogglePortraitFilter">
            <div class="dy-set-left">
              <text :class="isRotatedLandscape ? 'dy-set-title dy-sx-set-title' : 'dy-set-title'">竖屏推荐过滤</text>
              <text :class="isRotatedLandscape ? 'dy-set-desc dy-sx-set-desc' : 'dy-set-desc'">竖屏模式下优先展示竖屏视频与图文作品</text>
            </div>
            <div :class="isRotatedLandscape ? 'dy-set-val dy-sx-set-val' : 'dy-set-val'"><text :class="isRotatedLandscape ? 'dy-set-val-text dy-sx-set-val-text' : 'dy-set-val-text'">{{ portraitFilterLabel }}</text></div>
          </div>

          <div :class="isRotatedLandscape ? 'dy-set-item dy-sx-set-item' : 'dy-set-item'" @click="onCycleQuality">
            <div class="dy-set-left">
              <text :class="isRotatedLandscape ? 'dy-set-title dy-sx-set-title' : 'dy-set-title'">视频清晰度偏好</text>
              <text :class="isRotatedLandscape ? 'dy-set-desc dy-sx-set-desc' : 'dy-set-desc'">优先匹配 H.264 硬解档位（推荐、搜索与关注同步生效）</text>
            </div>
            <div :class="isRotatedLandscape ? 'dy-set-val dy-sx-set-val' : 'dy-set-val'"><text :class="isRotatedLandscape ? 'dy-set-val-text dy-sx-set-val-text' : 'dy-set-val-text'">{{ settings.quality }}</text></div>
          </div>

          <div :class="isRotatedLandscape ? 'dy-set-item dy-sx-set-item' : 'dy-set-item'" @click="onToggleAutoNext">
            <div class="dy-set-left">
              <text :class="isRotatedLandscape ? 'dy-set-title dy-sx-set-title' : 'dy-set-title'">自动连播下一条</text>
              <text :class="isRotatedLandscape ? 'dy-set-desc dy-sx-set-desc' : 'dy-set-desc'">当前视频播放完毕后自动滑向下一条推荐视频</text>
            </div>
            <div :class="settings.autoPlayNext ? (isRotatedLandscape ? 'dy-set-val dy-set-val-on dy-sx-set-val' : 'dy-set-val dy-set-val-on') : (isRotatedLandscape ? 'dy-set-val dy-sx-set-val' : 'dy-set-val')">
              <text :class="settings.autoPlayNext ? (isRotatedLandscape ? 'dy-set-val-text dy-set-val-text-on dy-sx-set-val-text' : 'dy-set-val-text dy-set-val-text-on') : (isRotatedLandscape ? 'dy-set-val-text dy-sx-set-val-text' : 'dy-set-val-text')">{{ settings.autoPlayNext ? '开启' : '关闭' }}</text>
            </div>
          </div>

          <div :class="isRotatedLandscape ? 'dy-set-item dy-sx-set-item' : 'dy-set-item'" @click="onCycleFpsCap">
            <div class="dy-set-left">
              <text :class="isRotatedLandscape ? 'dy-set-title dy-sx-set-title' : 'dy-set-title'">渲染帧率上限</text>
              <text :class="isRotatedLandscape ? 'dy-set-desc dy-sx-set-desc' : 'dy-set-desc'">限制 30fps 可降低机身发热与功耗</text>
            </div>
            <div :class="isRotatedLandscape ? 'dy-set-val dy-sx-set-val' : 'dy-set-val'"><text :class="isRotatedLandscape ? 'dy-set-val-text dy-sx-set-val-text' : 'dy-set-val-text'">{{ fpsCapLabel }}</text></div>
          </div>

          <text :class="isRotatedLandscape ? 'dy-set-sec dy-sx-set-sec' : 'dy-set-sec'">私信通知（QuickShade）</text>
          <text :class="isRotatedLandscape ? 'dy-set-note dy-sx-set-note' : 'dy-set-note'">需配合 QuickShade 控制中心显示消息，后台仅保留私信接收与通讯模块</text>

          <div :class="isRotatedLandscape ? 'dy-set-item dy-sx-set-item' : 'dy-set-item'" @click="refreshQuickShadeStatus">
            <div class="dy-set-left">
              <text :class="isRotatedLandscape ? 'dy-set-title dy-sx-set-title' : 'dy-set-title'">QuickShade 连接状态</text>
              <text :class="isRotatedLandscape ? 'dy-set-desc dy-sx-set-desc' : 'dy-set-desc'">{{ quickShadeOk ? '已检测到本地控制中心，点击重新检测' : '未启动时默认零网络与后台开销，点击重新检测' }}</text>
            </div>
            <div :class="isRotatedLandscape ? 'dy-set-val dy-sx-set-val' : 'dy-set-val'">
              <text :class="quickShadeOk ? (isRotatedLandscape ? 'dy-set-val-text dy-set-status-ok dy-sx-set-val-text' : 'dy-set-val-text dy-set-status-ok') : (isRotatedLandscape ? 'dy-set-val-text dy-set-status-off dy-sx-set-val-text' : 'dy-set-val-text dy-set-status-off')">{{ quickShadeStatusText }}</text>
            </div>
          </div>

          <div :class="isRotatedLandscape ? 'dy-set-item dy-sx-set-item' : 'dy-set-item'" @click="onToggleDmBgReceive">
            <div class="dy-set-left">
              <text :class="isRotatedLandscape ? 'dy-set-title dy-sx-set-title' : 'dy-set-title'">后台接收私信</text>
              <text :class="isRotatedLandscape ? 'dy-set-desc dy-sx-set-desc' : 'dy-set-desc'">退出界面后仅保留私信接收与通讯模块低功耗轮询</text>
            </div>
            <div :class="dmBgEnabled ? (isRotatedLandscape ? 'dy-set-val dy-set-val-on dy-sx-set-val' : 'dy-set-val dy-set-val-on') : (isRotatedLandscape ? 'dy-set-val dy-sx-set-val' : 'dy-set-val')">
              <text :class="dmBgEnabled ? (isRotatedLandscape ? 'dy-set-val-text dy-set-val-text-on dy-sx-set-val-text' : 'dy-set-val-text dy-set-val-text-on') : (isRotatedLandscape ? 'dy-set-val-text dy-sx-set-val-text' : 'dy-set-val-text')">{{ dmBgEnabled ? '开启' : '关闭' }}</text>
            </div>
          </div>

          <div :class="isRotatedLandscape ? 'dy-set-item dy-sx-set-item' : 'dy-set-item'" @click="onToggleDmAutoStart">
            <div class="dy-set-left">
              <text :class="isRotatedLandscape ? 'dy-set-title dy-sx-set-title' : 'dy-set-title'">开机自启私信模块</text>
              <text :class="isRotatedLandscape ? 'dy-set-desc dy-sx-set-desc' : 'dy-set-desc'">开机自动启动无界面私信模块（联动开启后台接收）</text>
            </div>
            <div :class="dmAutoStart ? (isRotatedLandscape ? 'dy-set-val dy-set-val-on dy-sx-set-val' : 'dy-set-val dy-set-val-on') : (isRotatedLandscape ? 'dy-set-val dy-sx-set-val' : 'dy-set-val')">
              <text :class="dmAutoStart ? (isRotatedLandscape ? 'dy-set-val-text dy-set-val-text-on dy-sx-set-val-text' : 'dy-set-val-text dy-set-val-text-on') : (isRotatedLandscape ? 'dy-set-val-text dy-sx-set-val-text' : 'dy-set-val-text')">{{ dmAutoStart ? '开启' : '关闭' }}</text>
            </div>
          </div>

          <div :class="isRotatedLandscape ? 'dy-set-item dy-sx-set-item' : 'dy-set-item'" @click="onResetGuestSession">
            <div class="dy-set-left">
              <text :class="isRotatedLandscape ? 'dy-set-title dy-sx-set-title' : 'dy-set-title'">重置游客会话与缓存</text>
              <text :class="isRotatedLandscape ? 'dy-set-desc dy-sx-set-desc' : 'dy-set-desc'">如遇推荐流异常或接口限频，可刷新设备凭证</text>
            </div>
            <div :class="isRotatedLandscape ? 'dy-set-val dy-sx-set-val' : 'dy-set-val'"><text :class="isRotatedLandscape ? 'dy-set-val-text dy-sx-set-val-text' : 'dy-set-val-text'">重置</text></div>
          </div>
        </scroller>
      </div>
    </div>

    <!-- ==================== AUTHOR SPACE (Horizontal Douyin Web Profile with slide transition) ==================== -->
    <div v-if="mode === 'space'" :key="'space-' + spaceAnimKey" :class="spaceClass" :style="L.content">
      <div v-if="toastText" :class="isRotatedLandscape ? 'dy-toast-bar dy-sx-toast-bar' : 'dy-toast-bar'">
        <text :class="isRotatedLandscape ? 'dy-toast-text dy-sx-toast-text' : 'dy-toast-text'">{{ toastText }}</text>
      </div>
      <div :class="isRotatedLandscape ? 'dy-profile-banner dy-sx-profile-banner' : 'dy-profile-banner'">
        <div class="dy-profile-left">
          <div :class="isRotatedLandscape ? 'dy-back-pill dy-sx-back-pill' : 'dy-back-pill'" style="margin-right: 1.0417vw;" @click="onBackFromSpace">
            <image :class="isRotatedLandscape ? 'dy-back-icon dy-sx-back-icon' : 'dy-back-icon'" :src="icons.back" resize="contain"></image>
            <text :class="isRotatedLandscape ? 'dy-back-text dy-sx-back-text' : 'dy-back-text'">返回</text>
          </div>
          <image v-if="space.user.avatar" :class="isRotatedLandscape ? 'dy-profile-avatar dy-sx-profile-avatar' : 'dy-profile-avatar'" :src="space.user.avatar" resize="cover"></image>
          <image v-if="!space.user.avatar" :class="isRotatedLandscape ? 'dy-profile-avatar dy-sx-profile-avatar' : 'dy-profile-avatar'" :src="icons.logo" resize="contain"></image>
          <div class="dy-profile-info">
            <text :class="isRotatedLandscape ? 'dy-profile-nick dy-sx-profile-nick' : 'dy-profile-nick'">{{ space.user.sNick }}</text>
            <div :class="isRotatedLandscape ? 'dy-profile-stats dy-sx-profile-stats' : 'dy-profile-stats'">
              <div class="dy-profile-stat">
                <text :class="isRotatedLandscape ? 'dy-profile-stat-lbl dy-sx-profile-stat-lbl' : 'dy-profile-stat-lbl'">关注</text>
                <text :class="isRotatedLandscape ? 'dy-profile-stat-num dy-sx-profile-stat-num' : 'dy-profile-stat-num'">{{ space.user.followingText }}</text>
              </div>
              <div class="dy-profile-stat">
                <text :class="isRotatedLandscape ? 'dy-profile-stat-lbl dy-sx-profile-stat-lbl' : 'dy-profile-stat-lbl'">粉丝</text>
                <text :class="isRotatedLandscape ? 'dy-profile-stat-num dy-sx-profile-stat-num' : 'dy-profile-stat-num'">{{ space.user.followerText }}</text>
              </div>
              <div class="dy-profile-stat">
                <text :class="isRotatedLandscape ? 'dy-profile-stat-lbl dy-sx-profile-stat-lbl' : 'dy-profile-stat-lbl'">获赞</text>
                <text :class="isRotatedLandscape ? 'dy-profile-stat-num dy-sx-profile-stat-num' : 'dy-profile-stat-num'">{{ space.user.favoritedText }}</text>
              </div>
            </div>
            <text :class="isRotatedLandscape ? 'dy-profile-sig dy-sx-profile-sig' : 'dy-profile-sig'">{{ space.user.signature }}</text>
          </div>
        </div>
        <div class="dy-profile-actions">
          <div :class="space.user.followed ? (isRotatedLandscape ? 'dy-btn dy-btn-first dy-sx-btn' : 'dy-btn dy-btn-first') : (isRotatedLandscape ? 'dy-btn dy-btn-first dy-btn-rose dy-sx-btn' : 'dy-btn dy-btn-first dy-btn-rose')" @click="onToggleFollowAuthor">
            <text :class="isRotatedLandscape ? 'dy-btn-text dy-sx-btn-text' : 'dy-btn-text'">{{ space.user.followed ? '已关注' : '+ 关注' }}</text>
          </div>
        </div>
      </div>

      <div :class="isRotatedLandscape ? 'dy-subtabs dy-sx-subtabs' : 'dy-subtabs'">
        <div :class="isRotatedLandscape ? 'dy-subtab dy-subtab-on dy-sx-subtab' : 'dy-subtab dy-subtab-on'">
          <text :class="isRotatedLandscape ? 'dy-subtab-text dy-subtab-text-on dy-sx-subtab-text' : 'dy-subtab-text dy-subtab-text-on'">{{ spaceSubLabel }}</text>
        </div>
      </div>

      <scroller :class="isRotatedLandscape ? 'dy-scroll dy-sx-scroll' : 'dy-scroll'">
        <div class="dy-grid" :style="L.contentInner">
          <div v-for="(item, idx) in space.posts" :key="item.id" :class="isRotatedLandscape ? 'dy-card dy-sx-card' : 'dy-card'" :style="L.mineCard" @click="onPlaySpaceVideo(idx)">
            <div class="dy-thumb-box" :style="L.mineThumb">
              <image class="dy-thumb" :style="L.mineThumb" :src="item.cover" resize="cover"></image>
            </div>
            <div :class="isRotatedLandscape ? 'dy-card-body dy-sx-card-body' : 'dy-card-body'">
              <div :class="isRotatedLandscape ? 'dy-card-title-box dy-sx-card-title-box' : 'dy-card-title-box'"><text :class="isRotatedLandscape ? 'dy-card-title dy-sx-card-title' : 'dy-card-title'">{{ item.sTitle }}</text></div>
              <div :class="isRotatedLandscape ? 'dy-card-meta dy-sx-card-meta' : 'dy-card-meta'">
                <div :class="isRotatedLandscape ? 'dy-card-author-box dy-sx-card-author-box' : 'dy-card-author-box'"><text :class="isRotatedLandscape ? 'dy-card-author dy-sx-card-author' : 'dy-card-author'">{{ item.diggText }}赞</text></div>
              </div>
            </div>
          </div>
        </div>
        <div v-if="space.hasMore" :class="isRotatedLandscape ? 'dy-more-row dy-sx-more-row' : 'dy-more-row'">
          <div :class="isRotatedLandscape ? 'dy-more-btn dy-sx-more-btn' : 'dy-more-btn'" @click="loadMoreAuthorPosts">
            <text :class="isRotatedLandscape ? 'dy-more-text dy-sx-more-text' : 'dy-more-text'">{{ space.loading ? '加载中…' : '加载更多作品' }}</text>
          </div>
        </div>
      </scroller>
    </div>

  </div>
  </div>
  </div>
</template>

<script>
import { DouyinClient, pickMfaWays } from '../../services/douyin/client.js';
import {
  normalizeAweme,
  normalizeFollowFeedItems,
  normalizeComment,
  buildEmojiMap,
  buildEmojiPickerItems,
  parseCommentTokens,
  normalizeFavoriteStickers,
  normalizeUser,
  formatCount,
  formatDuration,
  formatTimeAgo,
  formatImMessageText,
  normalizeImUser,
  resolveImPeer,
  normalizeImMessage,
  applyImAwemeDetail,
  normalizeShareFriends,
  normalizeHotWords,
  normalizeSuggestWords,
  normalizeSearchVideos,
  normalizeSearchUsers,
  parseImStreak,
  isConvUnread,
  isConvLastMsgRead,
  applyImReadReceipts,
  matchSentImMessageIndex,
  clipText
} from '../../services/douyin/normalize.js';
import { compareDecStr } from '../../services/douyin/protobuf.js';
import { writeQrPngFile, cleanupQrFiles, cancelAllDyHttp, cancelAllImageJobs, cacheRemoteImage, getCachedImagePath } from '../../services/douyin/http.js';
import { buildProfile, readFalconEnv, ensureProfile, currentProfile } from '../../services/device_profile.js';
import { layoutStyles } from '../../services/layout.js';
import * as player from '../../services/player.js';
import {
  openVideo,
  openAudioBgm,
  closeSession,
  updateVideoRect,
  lerpRectBox,
  togglePlay,
  seekTo,
  readStatus,
  isStreamEnded
} from '../../services/play_session.js';
import {
  loadCookies,
  saveCookies,
  saveCookiesDebounced,
  flushPendingCookies,
  loadSearchHistory,
  saveSearchHistory,
  loadMobileDevice,
  saveMobileDevice,
  loadPortraitSeen,
  savePortraitSeen,
  logWarn
} from '../../services/storage.js';
import {
  DEFAULT_VIDEO_SETTINGS,
  MODE_PICKER_VERSION,
  NETWORK_NOTICE_VERSION,
  loadVideoSettings,
  saveVideoSettings,
  isPortraitUi,
  shouldShowModePicker,
  shouldShowNetworkNotice,
  nextUiMode,
  nextPortraitFilter,
  nextQuality,
  nextFpsCap
} from '../../services/video_settings.js';
import { input } from '../../services/input.js';
import { applyAppViewPort, registerAppLifecycle, unregisterAppLifecycle } from '../../services/app_lifecycle.js';
import {
  loadDmSettings,
  saveDmSettings,
  loadDmMeta,
  saveDmMeta,
  normalizePeerNames,
  isPlaceholderPeerName,
  MAX_PEER_NAMES
} from '../../services/dm_settings.js';
import {
  checkQuickShadeHealth,
  registerDouyinBgWorker,
  unregisterDouyinBgWorker,
  syncDouyinDmsToQuickShade,
  consumeQuickShadeLaunch,
  resetQuickShadeSyncState
} from '../../services/quickshade_notify.js';
import {
  canUseSpeed2x,
  speedPromptTexts,
  createSpeedGesture
} from '../../services/speed_gesture.js';

import iconLogo from '../../assets/icons/logo.png';
import iconFeed from '../../assets/icons/tab_feed.png';
import iconFeedOn from '../../assets/icons/tab_feed_on.png';
import iconSearch from '../../assets/icons/tab_search.png';
import iconSearchOn from '../../assets/icons/tab_search_on.png';
import iconSearchSm from '../../assets/icons/search_sm.png';
import iconFollowTab from '../../assets/icons/tab_follow.png';
import iconFollowTabOn from '../../assets/icons/tab_follow_on.png';
import iconMsg from '../../assets/icons/tab_msg.png';
import iconMsgOn from '../../assets/icons/tab_msg_on.png';
import iconMine from '../../assets/icons/tab_mine.png';
import iconMineOn from '../../assets/icons/tab_mine_on.png';
import iconSet from '../../assets/icons/tab_set.png';
import iconSetOn from '../../assets/icons/tab_set_on.png';
import iconBack from '../../assets/icons/back.png';
import iconClose from '../../assets/icons/close.png';
import iconPlay from '../../assets/icons/play.png';
import iconPause from '../../assets/icons/pause.png';
import iconPrev from '../../assets/icons/prev.png';
import iconNext from '../../assets/icons/next.png';
import iconRefresh from '../../assets/icons/refresh.png';
import iconRotate from '../../assets/icons/rotate.png';
import iconHeart from '../../assets/icons/heart.png';
import iconHeartOn from '../../assets/icons/heart_on.png';
import iconActionHeart from '../../assets/icons/action_heart.png';
import iconStarOn from '../../assets/icons/star_on.png';
import iconActionStar from '../../assets/icons/action_star.png';
import iconComment from '../../assets/icons/comment.png';
import iconCommentOn from '../../assets/icons/comment_on.png';
import iconSend from '../../assets/icons/send.png';
import iconShare from '../../assets/icons/share.png';
import iconShareOn from '../../assets/icons/share_on.png';
import iconEmoji from '../../assets/icons/emoji.png';
import iconEmojiOn from '../../assets/icons/emoji_on.png';
import iconSparkNormal from '../../assets/icons/spark_normal.png';
import iconSparkPurple from '../../assets/icons/spark_purple.png';
import iconSparkBlue from '../../assets/icons/spark_blue.png';
import iconSparkGreen from '../../assets/icons/spark_green.png';
import iconSparkGray from '../../assets/icons/spark_gray.png';
import iconSponsorQr from '../../assets/icons/sponsor_qr.png';

const SPARK_ICONS = {
  normal: iconSparkNormal,
  purple: iconSparkPurple,
  blue: iconSparkBlue,
  green: iconSparkGreen,
  gray: iconSparkGray
};
const CHAT_LIVE_POLL_MS = 2500;
const MSG_LIST_POLL_MS = 6000;
const QS_BG_DM_POLL_MS = 45000;

const NO_FRAME_FAIL_MS = 15000;
const STALL_SILENT_MS = 8000;
const HARD_STALL_MS = 25000;
const SEEK_DEBOUNCE_MS = 250;
const AUTO_HIDE_BAR_MS = 5000;
const DOUBLE_TAP_MS = 280;
const DUP_TAP_MS = 65;
const DRAWER_IN_MS = 220;
const DRAWER_OUT_MS = 200;
const VIDEO_RECT_ANIM_STEP_MS = 40;
const SPACE_OUT_MS = 170;
const MAX_FEED_ITEMS = 80;
const MAX_COMMENTS = 120;

function emptyPlay() {
  return { state: 'idle', session: null, positionMs: 0, durationMs: 0, frames: 0, note: '' };
}

function emptyItem() {
  return {
    kind: 'video',
    isImages: false,
    images: [],
    imageCount: 0,
    bgmUrl: '',
    bgmTitle: '',
    isPortrait: false,
    id: '',
    awemeType: 0,
    desc: '',
    sTitle: '',
    lTitle: '',
    authorName: '',
    sAuthor: '',
    authorUid: '',
    authorSecUid: '',
    authorAvatar: '',
    authorAvatarUri: '',
    authorAvatarUrlList: [],
    cover: '',
    coverUri: '',
    coverUrlList: [],
    width: 720,
    height: 1280,
    durationMs: 0,
    durationText: '00:00',
    createTimeText: '',
    diggText: '0',
    commentText: '0',
    collectText: '0',
    shareCount: 0,
    shareText: '分享',
    liked: false,
    collected: false,
    followed: false,
    playUrls: []
  };
}

function emptyUser() {
  return {
    uid: '',
    uniqueId: '',
    secUid: '',
    nickname: '',
    sNick: '',
    signature: '',
    avatar: '',
    followingText: '0',
    followerText: '0',
    favoritedText: '0',
    followed: false
  };
}

function emptyCmtImgViewer() {
  return {
    visible: false,
    kind: 'image',
    items: [],
    index: 0,
    statusText: ''
  };
}

function buildMfaKeys() {
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const keys = digits.map(function (d) {
    return { id: 'k' + d, label: d, val: d, cls: 'dy-key-btn', ptCls: 'dy-pt-key-btn' };
  });
  keys.push({ id: 'kdel', label: '删', val: 'DEL', cls: 'dy-key-btn', ptCls: 'dy-pt-key-btn' });
  keys.push({ id: 'k0', label: '0', val: '0', cls: 'dy-key-btn', ptCls: 'dy-pt-key-btn' });
  keys.push({ id: 'kok', label: '确认', val: 'OK', cls: 'dy-key-btn dy-key-btn-ok', ptCls: 'dy-pt-key-btn dy-pt-key-btn-ok' });
  return keys;
}

export default {
  data() {
    const profile = buildProfile({ env: readFalconEnv() });
    return {
      L: layoutStyles(profile.layout),
      nativePortrait: !!(profile && profile.nativePortrait),
      deviceModelLabel: profile.hwModel || 'X6 Pro',
      bootSplash: true,
      bootSplashText: '正在加载视频',
      bootSplashError: false,
      showModePicker: false,
      showNetworkNotice: false,
      sponsorModalVisible: false,
      cmtImgViewer: emptyCmtImgViewer(),
      ptSubPage: '',
      icons: {
        logo: iconLogo,
        searchSm: iconSearchSm,
        tabSet: iconSet,
        back: iconBack,
        close: iconClose,
        play: iconPlay,
        pause: iconPause,
        prev: iconPrev,
        next: iconNext,
        refresh: iconRefresh,
        rotate: iconRotate,
        heart: iconHeart,
        heartOn: iconHeartOn,
        actionHeart: iconActionHeart,
        starOn: iconStarOn,
        actionStar: iconActionStar,
        comment: iconComment,
        commentOn: iconCommentOn,
        send: iconSend,
        share: iconShare,
        shareOn: iconShareOn,
        emoji: iconEmoji,
        emojiOn: iconEmojiOn,
        sponsorQr: iconSponsorQr
      },
      ptNavTabs: [
        { id: 'feed', label: '首页' },
        { id: 'follow', label: '关注' },
        { id: 'msg', label: '消息' },
        { id: 'mine', label: '我' }
      ],
      ptMineSubTabs: [
        { id: 'posts', label: '作品' },
        { id: 'collect', label: '收藏' },
        { id: 'favorite', label: '喜欢' }
      ],
      navTabs: [
        { id: 'feed', label: '推荐', icon: iconFeed, iconOn: iconFeedOn },
        { id: 'search', label: '搜索', icon: iconSearch, iconOn: iconSearchOn },
        { id: 'follow', label: '关注', icon: iconFollowTab, iconOn: iconFollowTabOn },
        { id: 'msg', label: '私信', icon: iconMsg, iconOn: iconMsgOn },
        { id: 'mine', label: '我的', icon: iconMine, iconOn: iconMineOn, last: false },
        { id: 'setting', label: '设置', icon: iconSet, iconOn: iconSetOn, last: true }
      ],
      mineSubTabs: [
        { id: 'posts', label: '作品' },
        { id: 'favorite', label: '喜欢' },
        { id: 'collect', label: '收藏' },
        { id: 'following', label: '关注' },
        { id: 'follower', label: '粉丝' }
      ],
      mfaKeys: buildMfaKeys(),

      // Default landing directly into Douyin Web 推荐 刷视频!
      mode: 'play',
      tab: 'feed',
      playFromSub: false,
      toastText: '',

      // Auth
      loggedIn: false,
      selfUser: emptyUser(),
      loginModal: {
        visible: false,
        step: 'qr',
        mfaMode: 'login',
        mfaTitle: '短信二次验证',
        mfaWay: '',
        mfaType: '',
        qrPath: '',
        statusText: '正在获取二维码…',
        hintText: '请打开手机抖音 App 扫码登录',
        smsCode: '',
        smsDisplay: '______',
        verifyCtx: null,
        pendingAction: null
      },

      // Feed (推荐: /aweme/v1/web/tab/feed/ or mobile /aweme/v1/feed/)
      feedItems: [],
      feedLoading: false,
      feedError: '',
      feedRefreshIdx: 1,
      mobileFeedCursor: 0,
      feedStatusText: '',
      feedPlayIdx: 0,

      // Search (搜索子菜单 + 抖音网页版搜索结果)
      searchView: 'home',
      searchQuery: '',
      searchActiveQuery: '',
      searchSub: 'general',
      searchSubTabs: [
        { id: 'general', label: '综合' },
        { id: 'video', label: '视频' },
        { id: 'user', label: '用户' }
      ],
      searchSortOpts: [
        { id: '0', label: '综合排序' },
        { id: '1', label: '最多点赞' },
        { id: '2', label: '最新发布' }
      ],
      searchTimeOpts: [
        { id: '0', label: '不限' },
        { id: '1', label: '一天内' },
        { id: '7', label: '一周内' },
        { id: '180', label: '半年内' }
      ],
      searchSortType: '0',
      searchPublishTime: '0',
      searchFilterOpen: false,
      searchHistory: [],
      searchHotWords: [],
      searchSuggestWords: [],
      searchHomeLoading: false,
      searchVideoItems: [],
      searchUserItems: [],
      searchLoading: false,
      searchError: '',
      searchNeedLogin: false,
      searchCursor: 0,
      searchHasMore: false,
      searchId: '',
      searchStatusText: '',

      // Follow (关注: /aweme/v1/web/follow/feed/)
      followItems: [],
      followLoading: false,
      followError: '',
      followCursor: 0,
      followLevel: 1,
      followHasMore: true,
      followStatusText: '',
      followPlayIdx: 0,

      // Messages
      msgConvs: [],
      msgItems: [],
      activeConvId: '',
      activeConv: null,
      msgDraft: '',
      msgSending: false,
      msgEmojiOpen: false,
      msgEmojiTab: 'emoji',
      msgEmojiItems: [],
      msgEmojiLoading: false,
      msgFavStickers: [],
      msgFavLoading: false,
      msgFavLoadingMore: false,
      msgFavError: '',
      msgFavCursor: 0,
      msgFavCompleted: false,
      msgFavTotal: 0,
      msgLoading: false,
      msgChatLoading: false,
      msgHasMore: false,
      msgLoadingOlder: false,
      msgNextIndex: '',
      msgError: '',

      // Mine
      mineSub: 'posts',
      mineVideoItems: [],
      mineUserItems: [],
      mineEmptyText: '',

      // Author Space
      space: {
        secUid: '',
        uid: '',
        user: emptyUser(),
        posts: [],
        cursor: 0,
        hasMore: false,
        loading: false,
        statusText: ''
      },

      // Settings
      settings: Object.assign({}, DEFAULT_VIDEO_SETTINGS),

      // Playback & Transition Animations
      playlist: [],
      playlistIdx: -1,
      curItem: emptyItem(),
      play: emptyPlay(),
      photoIdx: 0,
      photoDir: '',
      photoAnimKey: 0,
      photoPaused: false,
      bgmPlaying: false,
      cmtDraft: '',
      immersive: false,
      barVisible: false,
      switchDir: '',
      stageAnimKey: 0,
      drawerOpen: false,
      drawerClosing: false,
      drawerLeftFade: false,
      drawerAnimKey: 0,
      drawerMode: 'cmt',
      spaceClosing: false,
      spaceAnimKey: 0,
      rightTab: 'cmt',
      comments: [],
      cmtCursor: 0,
      cmtHasMore: false,
      cmtLoading: false,
      cmtError: '',
      cmtTotal: 0,
      relatedItems: [],
      relLoading: false,
      shareFriends: [],
      shareLoading: false,
      shareError: '',
      shareQuery: '',
      shareNotice: '',
      shareSentMap: {},
      shareSendingMap: {},
      dmBgEnabled: false,
      dmAutoStart: false,
      quickShadeOk: false,
      quickShadeChecked: false,
      speed2xActive: false,
      speed2xPressing: false,
      speed2xLocked: false,
      speed2xSlideReady: false,
      speed2xPressMode: ''
    };
  },

  computed: {
    isNativePortrait() {
      return !!this.nativePortrait;
    },
    isPortraitMode() {
      return isPortraitUi(this.settings);
    },
    isRotatedLandscape() {
      return this.isNativePortrait && !this.isPortraitMode;
    },
    appRootClass() {
      if (!this.isRotatedLandscape) return 'dy-app-root';
      return this.holeVisible ? 'dy-app-root-rot dy-app-root-live' : 'dy-app-root-rot';
    },
    appRootStyle() {
      if (!this.isRotatedLandscape) return {};
      return (this.L && this.L.lsRotShell) ? this.L.lsRotShell : { width: '568px', height: '1210px' };
    },
    appInnerClass() {
      return this.isRotatedLandscape ? 'dy-app-inner-rot' : 'dy-app-inner';
    },
    appInnerStyle() {
      if (!this.isRotatedLandscape) return {};
      return (this.L && this.L.lsRotInner)
        ? this.L.lsRotInner
        : { width: '1210px', height: '568px', transform: 'translate(-321px, 321px) rotate(-90deg)' };
    },
    ptPlayRootClass() {
      let c = 'dy-pt-root';
      if (this.holeVisible) c += ' dy-pt-root-live';
      if (this.isNativePortrait) c += ' dy-pt-root-native';
      return c;
    },
    ptTopBarStyle() {
      const top = (this.L && this.L.pt && this.L.pt.ptTopInner) ? this.L.pt.ptTopInner : { width: '266px', height: '52px' };
      return { width: top.width, height: top.height };
    },
    ptTopTitle() {
      return this.tab === 'follow' ? '关注' : '推荐';
    },
    ptSheetTitle() {
      if (this.drawerMode === 'share') return '分享给好友';
      return '评论 ' + (this.cmtTotal || this.comments.length);
    },
    ptAuthorText() {
      const raw = this.curItem.authorName ? ('@' + this.curItem.authorName) : '@抖音';
      return clipText(raw, this.isNativePortrait ? 20 : 12);
    },
    ptDescText() {
      const isImg = !!(this.curItem && this.curItem.isImages);
      const lim = this.isNativePortrait ? (isImg ? 44 : 58) : (isImg ? 26 : 34);
      return clipText(this.curItem.desc || this.curItem.lTitle || '', lim);
    },
    ptChatTitleText() {
      const raw = (this.activeConv && this.activeConv.titleText) ? this.activeConv.titleText : '私信';
      const hasSpark = !!(this.activeConv && this.activeConv.sparkText);
      const lim = this.isNativePortrait ? (hasSpark ? 11 : 14) : (hasSpark ? 5 : 7);
      return clipText(raw, lim);
    },
    ptSpaceTitleText() {
      const raw = (this.space && this.space.user && (this.space.user.nickname || this.space.user.sNick)) || '主页';
      return clipText(raw, this.isNativePortrait ? 14 : 7);
    },
    ptSearchInputText() {
      return this.searchQuery ? clipText(this.searchQuery, this.isNativePortrait ? 18 : 9) : '搜索视频或用户';
    },
    ptShareSearchText() {
      return this.shareQuery ? clipText(this.shareQuery, this.isNativePortrait ? 20 : 11) : '搜索好友';
    },
    ptSearchHistoryItems() {
      const list = Array.isArray(this.searchHistory) ? this.searchHistory : [];
      const out = [];
      for (let i = 0; i < list.length; i++) {
        const w = String(list[i] || '').trim();
        if (!w) continue;
        out.push({ raw: w, label: clipText(w, 12) });
      }
      return out;
    },
    uiModeLabel() {
      return this.isPortraitMode ? '竖屏（手机版）' : '横屏（网页版）';
    },
    portraitFilterLabel() {
      return this.settings.portraitFilter === 'all' ? '全部（含横屏）' : '仅竖屏与图文';
    },
    quickShadeStatusText() {
      return this.quickShadeOk ? 'QuickShade 已连接' : '未检测到 QuickShade';
    },
    curPhotoUrl() {
      const imgs = this.curItem && Array.isArray(this.curItem.images) ? this.curItem.images : [];
      if (imgs.length > 0) {
        const idx = Math.max(0, Math.min(this.photoIdx, imgs.length - 1));
        if (imgs[idx] && imgs[idx].url) return imgs[idx].url;
      }
      return (this.curItem && this.curItem.cover) || '';
    },
    photoSegments() {
      const imgs = this.curItem && Array.isArray(this.curItem.images) ? this.curItem.images : [];
      const count = Math.max(1, Number(this.curItem && this.curItem.imageCount) || imgs.length || 1);
      const out = [];
      for (let i = 0; i < count; i++) {
        out.push({ idx: i, active: i === this.photoIdx });
      }
      return out;
    },
    photoIndexText() {
      const imgs = this.curItem && Array.isArray(this.curItem.images) ? this.curItem.images : [];
      const count = Math.max(1, Number(this.curItem && this.curItem.imageCount) || imgs.length || 1);
      return (Math.min(this.photoIdx, count - 1) + 1) + '/' + count;
    },
    photoStatusText() {
      if (this.photoPaused) return '已暂停 · 图文 ' + this.photoIndexText;
      if (this.curItem && this.curItem.bgmTitle) return '原声 · ' + this.curItem.bgmTitle;
      return '左右滑动切换 · ' + this.photoIndexText;
    },
    cmtDraftDisplay() {
      return this.cmtDraft ? clipText(this.cmtDraft, this.isNativePortrait ? 22 : 12) : '说点什么…';
    },
    msgDraftDisplayPt() {
      if (!this.msgDraft) return '发消息…';
      const lim = this.isNativePortrait ? 20 : 12;
      return this.msgDraft.length > lim ? ('…' + this.msgDraft.slice(-(lim - 1))) : this.msgDraft;
    },
    msgFavTabLabel() {
      const cnt = this.msgFavTotal || this.msgFavStickers.length || 0;
      return cnt > 0 ? ('收藏 ' + cnt) : '收藏';
    },
    rootPageClass() {
      return this.holeVisible ? 'dy-page dy-page-live' : 'dy-page';
    },
    showDrawer() {
      return this.drawerOpen && !this.immersive;
    },
    cmtImgViewerCur() {
      const v = this.cmtImgViewer;
      if (!v || !Array.isArray(v.items) || v.items.length === 0) return null;
      const idx = Math.max(0, Math.min(v.index || 0, v.items.length - 1));
      return v.items[idx] || null;
    },
    cmtImgViewerSrc() {
      const cur = this.cmtImgViewerCur;
      return (cur && cur.src) ? cur.src : '';
    },
    cmtImgViewerMulti() {
      const v = this.cmtImgViewer;
      return !!(v && Array.isArray(v.items) && v.items.length > 1);
    },
    cmtImgViewerTitle() {
      const v = this.cmtImgViewer;
      return (v && v.kind === 'sticker') ? '表情包' : '评论图片';
    },
    cmtImgViewerBadge() {
      const v = this.cmtImgViewer;
      if (!v || !Array.isArray(v.items) || v.items.length <= 1) return '';
      const idx = Math.max(0, Math.min(v.index || 0, v.items.length - 1));
      return (idx + 1) + '/' + v.items.length;
    },
    holeVisible() {
      if (this.loginModal.visible || this.cmtImgViewer.visible) return false;
      if (this.sponsorModalVisible || this.showModePicker || this.showNetworkNotice) return false;
      if (this.curItem && this.curItem.isImages) return false;
      if (this.isPortraitMode && this.ptSubPage) return false;
      return !this.bootSplash && this.mode === 'play' && (this.play.state === 'playing' || this.play.state === 'paused' || this.play.state === 'ended');
    },
    showFloatingBar() {
      return this.barVisible && (this.play.state === 'playing' || this.play.state === 'paused' || this.play.state === 'ended');
    },
    stageVideoStyle() {
      if (this.showDrawer) return this.showFloatingBar ? this.L.stageVideoDrawerBar : this.L.stageVideoDrawerFull;
      return this.showFloatingBar ? this.L.stageVideoWideBar : this.L.stageVideoWideFull;
    },
    stageInfoClass() {
      if (this.switchDir === 'next') return 'dy-stage-info dy-anim-next';
      if (this.switchDir === 'prev') return 'dy-stage-info dy-anim-prev';
      return 'dy-stage-info';
    },
    stageActClass() {
      const sx = this.isRotatedLandscape ? ' dy-sx-act-col' : '';
      if (this.switchDir === 'next') return 'dy-act-col dy-anim-next' + sx;
      if (this.switchDir === 'prev') return 'dy-act-col dy-anim-prev' + sx;
      return 'dy-act-col' + sx;
    },
    stageIdleClass() {
      if (this.switchDir === 'next') return 'dy-stage-idle dy-cover-next';
      if (this.switchDir === 'prev') return 'dy-stage-idle dy-cover-prev';
      return 'dy-stage-idle';
    },
    ptStageIdleClass() {
      if (this.switchDir === 'next') return 'dy-pt-idle dy-pt-feed-next';
      if (this.switchDir === 'prev') return 'dy-pt-idle dy-pt-feed-prev';
      return 'dy-pt-idle';
    },
    ptInfoAnimClass() {
      if (this.switchDir === 'next') return 'dy-pt-info-anim dy-pt-info-next';
      if (this.switchDir === 'prev') return 'dy-pt-info-anim dy-pt-info-prev';
      return 'dy-pt-info-anim';
    },
    ptActAnimClass() {
      if (this.switchDir === 'next') return 'dy-pt-act-anim dy-pt-info-next';
      if (this.switchDir === 'prev') return 'dy-pt-act-anim dy-pt-info-prev';
      return 'dy-pt-act-anim';
    },
    ptPhotoAnimClass() {
      if (this.photoDir === 'next') return 'dy-pt-photo-frame dy-pt-photo-next';
      if (this.photoDir === 'prev') return 'dy-pt-photo-frame dy-pt-photo-prev';
      if (this.switchDir === 'next') return 'dy-pt-photo-frame dy-pt-feed-next';
      if (this.switchDir === 'prev') return 'dy-pt-photo-frame dy-pt-feed-prev';
      return 'dy-pt-photo-frame';
    },
    ptSheetAnimClass() {
      return this.drawerClosing ? 'dy-pt-sheet-anim dy-pt-sheet-out' : 'dy-pt-sheet-anim dy-pt-sheet-in';
    },
    drawerClass() {
      return this.drawerClosing ? 'dy-drawer dy-drawer-out' : 'dy-drawer dy-drawer-in';
    },
    theaterMainClass() {
      if (!this.showDrawer) return 'dy-theater-main';
      return this.drawerClosing ? 'dy-theater-main dy-theater-close' : 'dy-theater-main dy-theater-open';
    },
    stageLeftClass() {
      return this.drawerLeftFade ? 'dy-stage-left dy-stage-left-in' : 'dy-stage-left';
    },
    rightToolsClass() {
      return this.drawerLeftFade ? 'dy-right-tools dy-tools-in' : 'dy-right-tools';
    },
    spaceClass() {
      return this.spaceClosing ? 'dy-content dy-space-out' : 'dy-content dy-space-in';
    },
    playIdleText() {
      if (this.tab === 'follow') {
        if (this.followLoading && this.followItems.length === 0) return '正在加载关注动态…';
        if (this.play.state === 'loading') return '正在缓冲视频…';
        if (this.play.state === 'error') return '加载失败';
        return '关注 · 最新视频动态';
      }
      if (this.feedLoading && this.feedItems.length === 0) return '正在加载抖音推荐…';
      if (this.play.state === 'loading') return '正在缓冲视频…';
      if (this.play.state === 'error') return '加载失败';
      return '抖音 · 记录美好生活';
    },
    feedIndexLabel() {
      const prefix = this.tab === 'follow' ? '关注' : '推荐';
      if (this.playlist.length > 0 && this.playlistIdx >= 0) {
        return prefix + ' · ' + (this.playlistIdx + 1) + '/' + this.playlist.length;
      }
      return prefix;
    },
    stageAuthorText() {
      const raw = this.curItem.authorName ? ('@' + this.curItem.authorName) : '@抖音';
      return clipText(raw, 10);
    },
    stageDescText() {
      return clipText(this.curItem.desc || this.curItem.lTitle || '', 42);
    },
    stageMetaText() {
      const parts = [];
      if (this.curItem.createTimeText) parts.push(this.curItem.createTimeText);
      if (this.curItem.durationText && this.curItem.durationText !== '00:00') parts.push(this.curItem.durationText);
      return parts.join(' · ') || (this.tab === 'follow' ? '关注动态' : '抖音推荐');
    },
    speed2xPrompts() {
      return speedPromptTexts({
        pressing: this.speed2xPressing,
        pressMode: this.speed2xPressMode,
        slideReady: this.speed2xSlideReady
      });
    },
    speed2xBadgeText() {
      return this.speed2xPrompts.badgeText;
    },
    speed2xPromptText() {
      return this.speed2xPrompts.promptText;
    },
    speed2xSubText() {
      return this.speed2xPrompts.subText;
    },
    speedCardClass() {
      let cls = 'dy-speed-card';
      if (this.speed2xSlideReady) {
        cls += this.speed2xPressMode === 'unlock' ? ' dy-speed-card-unlock' : ' dy-speed-card-ready';
      }
      if (this.isRotatedLandscape) cls += ' dy-sx-speed-card';
      return cls;
    },
    speedBadgeClass() {
      let cls = 'dy-speed-badge';
      if (this.speed2xSlideReady) {
        cls += this.speed2xPressMode === 'unlock' ? ' dy-speed-badge-unlock' : ' dy-speed-badge-ready';
      }
      if (this.isRotatedLandscape) cls += ' dy-sx-speed-badge';
      return cls;
    },
    speedBadgeTextClass() {
      let cls = 'dy-speed-badge-text';
      if (this.speed2xSlideReady) {
        cls += this.speed2xPressMode === 'unlock' ? ' dy-speed-badge-text-unlock' : ' dy-speed-badge-text-ready';
      }
      if (this.isRotatedLandscape) cls += ' dy-sx-speed-badge-text';
      return cls;
    },
    speedMainClass() {
      let cls = 'dy-speed-main';
      if (this.speed2xSlideReady) {
        cls += this.speed2xPressMode === 'unlock' ? ' dy-speed-main-unlock' : ' dy-speed-main-ready';
      }
      if (this.isRotatedLandscape) cls += ' dy-sx-speed-main';
      return cls;
    },
    speedInlineClass() {
      let cls = 'dy-speed-inline';
      if (this.speed2xSlideReady) {
        cls += this.speed2xPressMode === 'unlock' ? ' dy-speed-inline-unlock' : ' dy-speed-inline-ready';
      }
      if (this.isRotatedLandscape) cls += ' dy-sx-speed-inline';
      return cls;
    },
    speedChipClass() {
      let cls = 'dy-speed-chip';
      if (this.speed2xSlideReady && this.speed2xPressMode !== 'unlock') {
        cls += ' dy-speed-chip-ready';
      }
      if (this.isRotatedLandscape) cls += ' dy-sx-speed-chip';
      return cls;
    },
    speedChipTextClass() {
      let cls = 'dy-speed-chip-text';
      if (this.speed2xSlideReady && this.speed2xPressMode !== 'unlock') {
        cls += ' dy-speed-chip-text-ready';
      }
      if (this.isRotatedLandscape) cls += ' dy-sx-speed-chip-text';
      return cls;
    },
    speedInlineTextClass() {
      let cls = 'dy-speed-inline-text';
      if (this.speed2xSlideReady) {
        cls += this.speed2xPressMode === 'unlock' ? ' dy-speed-inline-text-unlock' : ' dy-speed-inline-text-ready';
      }
      if (this.isRotatedLandscape) cls += ' dy-sx-speed-inline-text';
      return cls;
    },
    speedImmBarClass() {
      let cls = 'dy-speed-imm-bar';
      if (this.speed2xSlideReady) {
        cls += this.speed2xPressMode === 'unlock' ? ' dy-speed-imm-bar-unlock' : ' dy-speed-imm-bar-ready';
      }
      if (this.isRotatedLandscape) cls += ' dy-sx-speed-imm-bar';
      return cls;
    },
    ptSpeedBoxClass() {
      let cls = 'dy-pt-speed-box';
      if (this.speed2xSlideReady) {
        cls += this.speed2xPressMode === 'unlock' ? ' dy-pt-speed-box-unlock' : ' dy-pt-speed-box-ready';
      }
      if (this.isNativePortrait) cls += ' dy-sx-pt-speed-box';
      return cls;
    },
    ptSpeedBadgeClass() {
      let cls = 'dy-pt-speed-badge';
      if (this.speed2xSlideReady) {
        cls += this.speed2xPressMode === 'unlock' ? ' dy-pt-speed-badge-unlock' : ' dy-pt-speed-badge-ready';
      }
      if (this.isNativePortrait) cls += ' dy-sx-pt-speed-badge';
      return cls;
    },
    ptSpeedBadgeTextClass() {
      let cls = 'dy-pt-speed-badge-text';
      if (this.speed2xSlideReady) {
        cls += this.speed2xPressMode === 'unlock' ? ' dy-pt-speed-badge-text-unlock' : ' dy-pt-speed-badge-text-ready';
      }
      if (this.isNativePortrait) cls += ' dy-sx-pt-speed-badge-text';
      return cls;
    },
    ptSpeedMainClass() {
      let cls = 'dy-pt-speed-main';
      if (this.speed2xSlideReady) {
        cls += this.speed2xPressMode === 'unlock' ? ' dy-pt-speed-main-unlock' : ' dy-pt-speed-main-ready';
      }
      if (this.isNativePortrait) cls += ' dy-sx-pt-speed-main';
      return cls;
    },
    ptSpeedHeadClass() {
      let cls = 'dy-pt-speed-head';
      if (this.speed2xSlideReady) {
        cls += this.speed2xPressMode === 'unlock' ? ' dy-pt-speed-head-unlock' : ' dy-pt-speed-head-ready';
      }
      if (this.isNativePortrait) cls += ' dy-sx-pt-speed-head';
      return cls;
    },
    ptSpeedChipClass() {
      let cls = 'dy-pt-speed-chip';
      if (this.speed2xSlideReady && this.speed2xPressMode !== 'unlock') {
        cls += ' dy-pt-speed-chip-ready';
      }
      if (this.isNativePortrait) cls += ' dy-sx-pt-speed-chip';
      return cls;
    },
    ptSpeedChipTextClass() {
      let cls = 'dy-pt-speed-chip-text';
      if (this.speed2xSlideReady && this.speed2xPressMode !== 'unlock') {
        cls += ' dy-pt-speed-chip-text-ready';
      }
      if (this.isNativePortrait) cls += ' dy-sx-pt-speed-chip-text';
      return cls;
    },
    ptSpeedHeadTextClass() {
      let cls = 'dy-pt-speed-head-text';
      if (this.speed2xSlideReady) {
        cls += this.speed2xPressMode === 'unlock' ? ' dy-pt-speed-head-text-unlock' : ' dy-pt-speed-head-text-ready';
      }
      if (this.isNativePortrait) cls += ' dy-sx-pt-speed-head-text';
      return cls;
    },
    ptSheetOverlayOverHoleStyle() {
      const inner = (this.L && this.L.pt && this.L.pt.ptSheetVideoOverlayInner) || {};
      const h = (this.L && this.L.num && this.L.num.height) || 266;
      return Object.assign({}, inner, { marginTop: '-' + h + 'px' });
    },
    playBadgeText() {
      const raw = String((this.play.session && this.play.session.gear) || this.settings.quality || '720p');
      if (raw.indexOf('1080') >= 0) return '1080P';
      if (raw.indexOf('720') >= 0) return '720P';
      if (raw.indexOf('540') >= 0) return '540P';
      if (raw.indexOf('480') >= 0) return '480P';
      return String(this.settings.quality || '720p').toUpperCase();
    },
    seekMax() {
      return Math.max(1000, Number(this.play.durationMs) || Number(this.curItem.durationMs) || 1000);
    },
    seekVal() {
      const v = Math.max(0, Number(this.play.positionMs) || 0);
      return v > this.seekMax ? this.seekMax : v;
    },
    posText() {
      return formatDuration(this.play.positionMs);
    },
    durSlashText() {
      return ' / ' + formatDuration(this.play.durationMs || this.curItem.durationMs);
    },
    cmtTabLabel() {
      return this.cmtTotal > 0 ? ('评论 ' + this.cmtTotal) : '评论';
    },
    spaceSubLabel() {
      return this.space.statusText ? ('作品 · ' + this.space.statusText) : '作品';
    },
    fpsCapLabel() {
      return Number(this.settings.fpsCap) > 0 ? (this.settings.fpsCap + ' fps') : '不限';
    },
    msgDraftDisplay() {
      if (!this.msgDraft) return '点击输入私信内容…';
      return this.msgDraft.length > 22 ? ('…' + this.msgDraft.slice(-21)) : this.msgDraft;
    },
    settingSubtitle() {
      return '抖音 · 有道 ' + (this.deviceModelLabel || 'X6 Pro') + ' v2.3.0';
    },
    searchInputText() {
      return this.searchQuery ? clipText(this.searchQuery, 28) : '搜索视频、用户或感兴趣的内容';
    },
    searchFilterActive() {
      return this.searchSortType !== '0' || this.searchPublishTime !== '0';
    },
    searchFilterBtnLabel() {
      const parts = [];
      if (this.searchSortType === '1') parts.push('最多点赞');
      else if (this.searchSortType === '2') parts.push('最新发布');
      if (this.searchPublishTime === '1') parts.push('一天内');
      else if (this.searchPublishTime === '7') parts.push('一周内');
      else if (this.searchPublishTime === '180') parts.push('半年内');
      return parts.length > 0 ? ('筛选 · ' + parts.join('/')) : '筛选';
    },
    searchResultEmpty() {
      return this.searchSub === 'user'
        ? this.searchUserItems.length === 0
        : this.searchVideoItems.length === 0;
    },
    searchLoadingText() {
      return this.searchActiveQuery ? ('正在搜索「' + clipText(this.searchActiveQuery, 12) + '」…') : '正在搜索…';
    },
    filteredShareFriends() {
      const q = String(this.shareQuery || '').trim().toLowerCase();
      const awemeId = (this.curItem && this.curItem.id) ? String(this.curItem.id) : '';
      const sentMap = this.shareSentMap || {};
      const sendingMap = this.shareSendingMap || {};
      const list = Array.isArray(this.shareFriends) ? this.shareFriends : [];
      const out = [];
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        if (!f) continue;
        if (q && String(f.searchText || f.displayName || '').toLowerCase().indexOf(q) < 0) continue;
        const sk = awemeId + ':' + f.key;
        const busy = !!sendingMap[sk];
        const sent = !!sentMap[sk];
        out.push(Object.assign({}, f, {
          isBusy: busy,
          isSent: sent,
          btnLabel: busy ? '发送中' : (sent ? '已分享' : '分享'),
          btnClass: busy
            ? 'dy-share-btn dy-share-btn-busy'
            : (sent ? 'dy-share-btn dy-share-btn-sent' : 'dy-share-btn'),
          btnTextClass: busy
            ? 'dy-share-btn-text dy-share-btn-text-dim'
            : (sent ? 'dy-share-btn-text dy-share-btn-text-sent' : 'dy-share-btn-text')
        }));
      }
      return out;
    },
    shareEmptyText() {
      if (this.shareLoading) return '正在加载好友列表…';
      if (this.shareError) return this.shareError;
      if (this.shareQuery) return '没有搜索到相关好友';
      return '暂无可分享的好友';
    }
  },

  created() {
    this.client = new DouyinClient();
    this.gen = 0;
    this._poll = 0;
    this._qrTimer = 0;
    this._toastTimer = 0;
    this._seekDebounce = 0;
    this._noFrameAt = 0;
    this._stallAt = 0;
    this._lastFrames = -1;
    this._lastPosMs = 0;
    this._lastSeekUiAt = 0;
    this._pendingSeekMs = 0;
    this._everPlayed = false;
    this._recoverCount = 0;
    this._stageStartX = 0;
    this._stageStartY = 0;
    this._stageSwiped = false;
    this._lastSwipeAt = 0;
    this._lastTapAt = 0;
    this._tapTimer = 0;
    this._barHideTimer = 0;
    this._seeking = false;
    this._drawerCloseTimer = 0;
    this._spaceCloseTimer = 0;
    this._imBusy = false;
    this._prevMode = 'browse';
    this._prevTab = 'search';
    this._spaceReturnMode = 'browse';
    this._searchGen = 0;
    this._qrPollGen = 0;
    this._authorReqGen = 0;
    this._mineReqGen = 0;
    this._shareReqGen = 0;
    this._shareNoticeTimer = 0;
    this._imRelationRes = null;
    this._imPeerNames = {};
    this._lastSavedPeerNamesSig = '';
    this._isBackground = false;
    this._unloaded = false;
    this._bootDeferred = false;
    this._bootStarted = false;
    this._openingPlay = false;
    this._photoTimer = 0;
    this._ptStartX = 0;
    this._ptStartY = 0;
    this._ptSwiped = false;
    this._ptLastSwipeAt = 0;
    this._ptLastTapAt = 0;
    this._ptTapTimer = 0;
    this._emojiMap = null;
    this._emojiLoadPromise = null;
    this._emojiPickerList = [];
    this._emojiPickerGen = 0;
    this._emoHydratingKeys = {};
    this._emoFailedKeys = {};
    this._emoScrollLastAt = 0;
    this._favStickersLoaded = false;
    this._favStickersGen = 0;
    this._switchingOrientation = false;
    this._mobileFeedPullCount = 0;
    this._portraitSeenIds = [];
    this._portraitSeenMap = {};
    this._qsBgPollTimer = 0;
    this._qsBgSyncBusy = false;
    this._pendingLaunchConvId = '';
    this._pendingLaunchUid = '';
    this._lastQsHealthRetryAt = 0;
    this._speedGesture = createSpeedGesture({
      canTrigger: () => this._canTriggerSpeed2x(),
      onRateChange: (r) => this.applyPlaybackRate(r),
      onStateChange: (st) => this._syncSpeed2xState(st)
    });

    registerAppLifecycle({
      onHide: () => this.onAppHide(),
      onShow: () => this.onAppShow()
    });

    this.initApp();
  },

  methods: {
    clearBarTimer() {
      if (this._barHideTimer) {
        clearTimeout(this._barHideTimer);
        this._barHideTimer = 0;
      }
      if (this._barRefreshTimer) {
        clearTimeout(this._barRefreshTimer);
        this._barRefreshTimer = 0;
      }
    },

    scheduleBarAutoHide() {
      this.clearBarTimer();
      if (!this.barVisible || this.mode !== 'play' || this.play.state !== 'playing' || this._seeking) return;
      this._barHideTimer = setTimeout(() => {
        this._barHideTimer = 0;
        if (this.mode === 'play' && this.play.state === 'playing' && !this._seeking) {
          this.barVisible = false;
        }
      }, AUTO_HIDE_BAR_MS);
    },

    currentPlayPosMs() {
      const p = Number(this._lastPosMs);
      if (isFinite(p) && p > 0) return p;
      const q = Number(this.play && this.play.positionMs);
      return (isFinite(q) && q > 0) ? q : 0;
    },

    toggleBarVisible() {
      if (this.barVisible) {
        this.clearBarTimer();
        this.barVisible = false;
      } else {
        const curPos = this.currentPlayPosMs();
        if (this.play && curPos !== (Number(this.play.positionMs) || 0)) {
          this.play = Object.assign({}, this.play, { positionMs: curPos });
        }
        this.barVisible = true;
        this.scheduleBarAutoHide();
      }
    },

    clearTapTimer() {
      if (this._tapTimer) {
        clearTimeout(this._tapTimer);
        this._tapTimer = 0;
      }
      this.clearPtTapTimer();
    },

    clearPtTapTimer() {
      if (this._ptTapTimer) {
        clearTimeout(this._ptTapTimer);
        this._ptTapTimer = 0;
      }
    },

    clearPhotoTimer() {
      if (this._photoTimer) {
        clearInterval(this._photoTimer);
        this._photoTimer = 0;
      }
    },

    startPhotoTimer() {
      this.clearPhotoTimer();
      if (this._isBackground || this._unloaded) return;
      this._photoTimer = setInterval(() => {
        if (this._isBackground || this._unloaded || this.photoPaused || this.mode !== 'play' || !this.curItem || !this.curItem.isImages) return;
        const count = Math.max(1, Number(this.curItem.imageCount) || (Array.isArray(this.curItem.images) ? this.curItem.images.length : 1));
        if (count <= 1) return;
        this.photoDir = 'next';
        this.photoAnimKey++;
        this.photoIdx = (this.photoIdx + 1) % count;
      }, 3500);
    },

    onPhotoPrev() {
      if (!this.curItem || !this.curItem.isImages) return;
      const count = Math.max(1, Number(this.curItem.imageCount) || (Array.isArray(this.curItem.images) ? this.curItem.images.length : 1));
      if (count <= 1) return;
      this.photoDir = 'prev';
      this.photoAnimKey++;
      this.photoIdx = (this.photoIdx - 1 + count) % count;
      if (!this.photoPaused) this.startPhotoTimer();
    },

    onPhotoNext() {
      if (!this.curItem || !this.curItem.isImages) return;
      const count = Math.max(1, Number(this.curItem.imageCount) || (Array.isArray(this.curItem.images) ? this.curItem.images.length : 1));
      if (count <= 1) return;
      this.photoDir = 'next';
      this.photoAnimKey++;
      this.photoIdx = (this.photoIdx + 1) % count;
      if (!this.photoPaused) this.startPhotoTimer();
    },

    async onTogglePhotoPause() {
      if (!this.curItem || !this.curItem.isImages) return;
      const wantPause = !this.photoPaused;
      if (!wantPause && (this._isBackground || this._unloaded)) return;
      this.photoPaused = wantPause;
      this.play = Object.assign({}, this.play, { state: wantPause ? 'paused' : 'playing' });
      if (this.bgmPlaying && this.play && this.play.session) {
        try {
          await togglePlay(this.makeCtx(this.gen), wantPause);
        } catch (e) { /* best-effort */ }
      }
      if (wantPause) {
        this.clearPhotoTimer();
      } else {
        this.startPhotoTimer();
      }
    },

    clearAnimTimers() {
      this._cancelVideoRectAnim();
      this.clearPhotoTimer();
      this.clearPtTapTimer();
      if (this._drawerCloseTimer) {
        clearTimeout(this._drawerCloseTimer);
        this._drawerCloseTimer = 0;
      }
      if (this._spaceCloseTimer) {
        clearTimeout(this._spaceCloseTimer);
        this._spaceCloseTimer = 0;
      }
      if (this._msgScrollTimer) {
        clearTimeout(this._msgScrollTimer);
        this._msgScrollTimer = 0;
      }
      if (this._msgReadyTimer) {
        clearTimeout(this._msgReadyTimer);
        this._msgReadyTimer = 0;
      }
      this._stopChatLivePoll();
      this._stopMsgListPoll();
      if (this._msgSentSyncTimer) {
        clearTimeout(this._msgSentSyncTimer);
        this._msgSentSyncTimer = 0;
      }
    },

    clearAllTimers() {
      this.stopQrPoll();
      this.stopPoll();
      this.clearPhotoTimer();
      this.clearBarTimer();
      this.clearTapTimer();
      this.clearAnimTimers();
      this._stopQuickShadeBgSync();
      this._stopChatLivePoll();
      this._stopMsgListPoll();
      this.clearPtTapTimer();
      if (this._speedGesture) {
        this._speedGesture.clearTimerOnly();
      }
      if (this._barRefreshTimer) {
        clearTimeout(this._barRefreshTimer);
        this._barRefreshTimer = 0;
      }
      if (this._msgScrollTimer) {
        clearTimeout(this._msgScrollTimer);
        this._msgScrollTimer = 0;
      }
      if (this._msgReadyTimer) {
        clearTimeout(this._msgReadyTimer);
        this._msgReadyTimer = 0;
      }
      if (this._msgSentSyncTimer) {
        clearTimeout(this._msgSentSyncTimer);
        this._msgSentSyncTimer = 0;
      }
    },

    currentVideoAreaBox() {
      const effDrawer = this.showDrawer && !this.drawerClosing;
      if (this.isPortraitMode) {
        if (this.immersive) return this.L.boxes.ptFull;
        if (effDrawer) return this.L.boxes.ptSheet;
        return this.L.boxes.ptMain;
      }
      if (this.immersive) return this.L.boxes.full;
      if (effDrawer) return this.L.boxes.drawer;
      return this.L.boxes.wide;
    },

    showToast(msg, ms) {
      this.toastText = clipText(String(msg || ''), 20);
      if (this._toastTimer) clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        this.toastText = '';
        this._toastTimer = 0;
      }, ms || 2400);
    },

    makeCtx(myGen) {
      return {
        client: this.client,
        player: player,
        videoSettings: this.settings,
        log: logWarn,
        cancelled: () => this.gen !== myGen || !!this._isBackground || !!this._unloaded
      };
    },

    async initApp() {
      logWarn('[douyin] initApp start (direct feed + fullscreen splash)');
      this.bootSplash = true;
      this.bootSplashError = false;
      this.bootSplashText = '正在加载视频';
      let profile = currentProfile();
      try {
        profile = await ensureProfile();
        if (profile && profile.cfg && profile.cfg.width) {
          applyAppViewPort(profile.cfg.width);
        }
        this.L = layoutStyles(profile.layout);
        this.nativePortrait = !!(profile && profile.nativePortrait);
        if (profile && profile.hwModel) {
          this.deviceModelLabel = profile.hwModel;
        } else if (profile && profile.name) {
          const nm = { spacex: 'SpaceX', x7p: 'X7 Pro', x7: 'X7', p5: 'P5', x3s: 'X3s', x6p: 'X6 Pro' };
          this.deviceModelLabel = nm[profile.name] || 'X6 Pro';
        }
      } catch (e) { /* keep boot layout */ }

      const initStored = await Promise.all([
        loadVideoSettings(),
        loadDmSettings(),
        loadDmMeta(),
        loadSearchHistory(),
        loadMobileDevice(),
        loadPortraitSeen(),
        loadCookies()
      ]);
      this.settings = initStored[0];
      const dmSettings = initStored[1];
      this.dmBgEnabled = !!dmSettings.bgReceive;
      this.dmAutoStart = !!dmSettings.bootAutoStart;
      const dmMeta = initStored[2];
      this._imPeerNames = (dmMeta && dmMeta.peerNames && typeof dmMeta.peerNames === 'object')
        ? Object.assign({}, dmMeta.peerNames)
        : {};
      this._lastSavedPeerNamesSig = JSON.stringify(this._imPeerNames);
      if (dmMeta && dmMeta.localReadIdxMap && typeof dmMeta.localReadIdxMap === 'object' &&
          (!this._imLocalReadIdxMap || Object.keys(this._imLocalReadIdxMap).length === 0)) {
        this._imLocalReadIdxMap = Object.assign({}, dmMeta.localReadIdxMap);
      }
      this.searchHistory = initStored[3];
      const savedMobDev = initStored[4];
      if (savedMobDev) {
        this.client.setMobileDevice(savedMobDev);
      } else {
        const freshMobDev = this.client.ensureMobileDevice();
        saveMobileDevice(freshMobDev);
      }
      const savedSeen = initStored[5];
      this._portraitSeenIds = savedSeen.slice();
      this._portraitSeenMap = {};
      for (let si = 0; si < this._portraitSeenIds.length; si++) {
        this._portraitSeenMap[this._portraitSeenIds[si]] = true;
      }
      const savedCookies = initStored[6];
      if (savedCookies && Object.keys(savedCookies).length > 0) {
        this.client.loadCookies(savedCookies);
        this.loggedIn = this.client.isLoggedIn();
      }
      logWarn('[douyin] session restored loggedIn=' + (this.loggedIn ? 1 : 0));

      try {
        await this.client.bootstrap();
        await saveCookies(this.client.exportCookies());
        logWarn('[douyin] bootstrap ok webid=' + (this.client.webid || 'none'));
      } catch (e) {
        logWarn('[douyin] bootstrap err: ' + ((e && e.message) || e));
      }

      // Warm emoji map non-blocking so comment rich emojis resolve early
      this.ensureEmojiMap();

      if (this.loggedIn) {
        await this.refreshSelfProfile();
      }

      if (shouldShowModePicker(this.settings)) {
        this.bootSplash = false;
        this.bootSplashError = false;
        this.showNetworkNotice = false;
        this.showModePicker = true;
        return;
      }

      if (shouldShowNetworkNotice(this.settings)) {
        this.bootSplash = false;
        this.bootSplashError = false;
        this.showModePicker = false;
        this.showNetworkNotice = true;
        return;
      }

      if (this.dmBgEnabled) {
        const qsHealth = await checkQuickShadeHealth({ timeoutMs: 1000 });
        this.quickShadeOk = !!(qsHealth && qsHealth.ok);
        this.quickShadeChecked = true;
      }
      if (this.loggedIn && this.dmBgEnabled && this.quickShadeOk) {
        this._startQuickShadeBgSync();
        this._syncQuickShadeBgWorker();
      }
      if (this.dmBgEnabled && this.quickShadeOk && await this.checkQuickShadeLaunch()) {
        return;
      }
      if (this._isBackground || this._unloaded) {
        this._bootDeferred = true;
        return;
      }
      if (!this._bootStarted) {
        await this.startInitialFeedBoot();
      }
    },

    async onPickUiMode(mode) {
      if (this._pickingMode) return;
      this._pickingMode = true;
      try {
        const next = mode === 'portrait' ? 'portrait' : 'landscape';
        this.settings = Object.assign({}, this.settings, {
          uiMode: next,
          uiModeChosen: true,
          modePickerVersion: MODE_PICKER_VERSION
        });
        await saveVideoSettings(this.settings);
        this.showModePicker = false;
        this.ptSubPage = '';
        this.drawerOpen = false;
        this.drawerClosing = false;
        this.immersive = false;
        if (shouldShowNetworkNotice(this.settings)) {
          this.bootSplash = false;
          this.bootSplashError = false;
          this.showNetworkNotice = true;
          return;
        }
        await this.startInitialFeedBoot();
      } finally {
        this._pickingMode = false;
      }
    },

    async onDismissNetworkNotice() {
      if (this._dismissingNotice) return;
      this._dismissingNotice = true;
      try {
        this.settings = Object.assign({}, this.settings, {
          networkNoticeVersion: NETWORK_NOTICE_VERSION
        });
        await saveVideoSettings(this.settings);
        this.showNetworkNotice = false;
        await this.startInitialFeedBoot();
      } finally {
        this._dismissingNotice = false;
      }
    },

    async startInitialFeedBoot() {
      this.bootSplash = true;
      this.bootSplashError = false;
      this.bootSplashText = '正在加载视频';
      this.tab = 'feed';
      this.mode = 'play';
      this.ptSubPage = '';
      if (this._isBackground || this._unloaded) {
        this._bootDeferred = true;
        this.play = Object.assign({}, this.play, { state: 'loading', note: '正在加载视频' });
        return;
      }
      this._bootDeferred = false;
      this._bootStarted = true;
      this.play = Object.assign({}, this.play, { state: 'loading', note: '正在加载视频' });
      await this.loadFeed(true);
      if (this._isBackground || this._unloaded) {
        this._bootDeferred = true;
        this._bootStarted = false;
        this.bootSplashError = false;
        this.bootSplashText = '正在加载视频';
        if (this.feedItems.length === 0) this.feedError = '';
        return;
      }
      if (this.tab === 'feed' && this.mode === 'play') {
        if (this.feedItems.length > 0) {
          this.startFeedPlayback(0);
        } else {
          const errMsg = this.feedError || '视频加载失败，请重试';
          this.play = Object.assign({}, this.play, {
            state: 'error',
            note: errMsg
          });
          if (this.bootSplash) {
            this.bootSplashError = true;
            this.bootSplashText = errMsg;
          }
        }
      }
    },

    async onRetryBoot() {
      if (this._isBackground || this._unloaded) {
        this._bootDeferred = true;
        return;
      }
      this.bootSplash = true;
      this.bootSplashError = false;
      this.bootSplashText = '正在加载视频';
      this._bootDeferred = false;
      this._bootStarted = true;
      try {
        if (!this.client.jar.get('ttwid')) {
          await this.client.bootstrap(true);
          await saveCookies(this.client.exportCookies());
        }
      } catch (e) { /* continue to feed retry */ }
      if (this._isBackground || this._unloaded) {
        this._bootDeferred = true;
        this._bootStarted = false;
        this.bootSplashError = false;
        this.bootSplashText = '正在加载视频';
        return;
      }
      await this.loadFeed(true);
      if (this._isBackground || this._unloaded) {
        this._bootDeferred = true;
        this._bootStarted = false;
        this.bootSplashError = false;
        this.bootSplashText = '正在加载视频';
        if (this.feedItems.length === 0) this.feedError = '';
        return;
      }
      if (this.feedItems.length > 0) {
        this.startFeedPlayback(0);
      } else {
        this.bootSplashError = true;
        this.bootSplashText = this.feedError || '视频加载失败，请重试';
      }
    },

    onSkipBootSplash() {
      this.bootSplash = false;
      this.bootSplashError = false;
    },

    stopPlaybackForBrowse() {
      this.gen++;
      this._openingPlay = false;
      this.resetSpeed2x({ applyRate: false });
      this.stopPoll();
      this.clearPhotoTimer();
      this.clearBarTimer();
      this.clearTapTimer();
      this.clearAnimTimers();
      this._seeking = false;
      this.photoPaused = false;
      this.bgmPlaying = false;
      player.stopSync();
      this.play = emptyPlay();
      this.immersive = false;
      this.barVisible = false;
      this.drawerOpen = false;
      this.drawerClosing = false;
      this.spaceClosing = false;
      closeSession(this.makeCtx(this.gen));
    },

    async selectTab(id) {
      if (id === 'feed') {
        const hasActiveFeed = !!(this.play.session || (this.curItem && this.curItem.isImages && (this.play.state === 'playing' || this.play.state === 'paused')));
        const alreadyFeed = this.mode === 'play' && this.tab === 'feed' && hasActiveFeed && !this.playFromSub && !this.ptSubPage;
        this.tab = 'feed';
        this.ptSubPage = '';
        this.playFromSub = false;
        this.immersive = false;
        if (alreadyFeed) return;
        this.drawerOpen = false;
        this.drawerClosing = false;
        if (this.feedItems.length > 0) {
          this.mode = 'play';
          const idx = Math.max(0, Math.min(this.feedPlayIdx, this.feedItems.length - 1));
          this.startFeedPlayback(idx);
        } else {
          if (this.mode === 'play') this.stopPlaybackForBrowse();
          this.mode = 'play';
          this.curItem = emptyItem();
          this.play = Object.assign({}, emptyPlay(), { state: 'loading', note: '正在获取推荐视频…' });
          await this.loadFeed(true);
          if (this._isBackground || this._unloaded) {
            if (this.feedItems.length === 0) {
              this._bootDeferred = true;
              this.feedError = '';
            }
            return;
          }
          if (this.tab === 'feed' && this.mode === 'play') {
            if (this.feedItems.length > 0) this.startFeedPlayback(0);
            else this.play = Object.assign({}, this.play, { state: 'error', note: this.feedError || '加载失败' });
          }
        }
        return;
      }

      if (id === 'follow') {
        if (!this.loggedIn) {
          if (this.mode === 'play') this.stopPlaybackForBrowse();
          this.ptSubPage = '';
          this.mode = 'browse';
          this.tab = 'follow';
          return;
        }
        const hasActiveFollow = !!(this.play.session || (this.curItem && this.curItem.isImages && (this.play.state === 'playing' || this.play.state === 'paused')));
        const alreadyFollow = this.mode === 'play' && this.tab === 'follow' && hasActiveFollow && !this.playFromSub && !this.ptSubPage;
        this.tab = 'follow';
        this.ptSubPage = '';
        this.playFromSub = false;
        this.immersive = false;
        if (alreadyFollow) return;
        this.drawerOpen = false;
        this.drawerClosing = false;
        if (this.followItems.length > 0) {
          this.mode = 'play';
          const idx = Math.max(0, Math.min(this.followPlayIdx, this.followItems.length - 1));
          this.startFollowPlayback(idx);
        } else {
          if (this.mode === 'play') this.stopPlaybackForBrowse();
          this.mode = 'play';
          this.curItem = emptyItem();
          this.play = Object.assign({}, emptyPlay(), { state: 'loading', note: '正在获取关注视频…' });
          await this.loadFollowFeed(true);
          if (this._isBackground || this._unloaded) {
            if (this.followItems.length === 0) this.followError = '';
            return;
          }
          if (this.tab === 'follow' && this.mode === 'play') {
            if (this.followItems.length > 0) {
              this.startFollowPlayback(0);
            } else if (this.followError) {
              this.play = Object.assign({}, this.play, { state: 'error', note: this.followError });
            } else {
              this.mode = 'browse';
            }
          }
        }
        return;
      }

      if (this.mode === 'play') {
        this.stopPlaybackForBrowse();
      }
      this.bootSplash = false;
      this.ptSubPage = '';
      this.mode = 'browse';
      this.tab = id;
      if (id === 'search') {
        if (this.searchHotWords.length === 0 || this.searchSuggestWords.length === 0) {
          this.loadSearchHome(false);
        }
      }
      if (id !== 'msg') {
        this._stopChatLivePoll();
        this._stopMsgListPoll();
      }
      if (id === 'msg' && this.loggedIn) {
        if (this.msgConvs.length === 0) {
          this.loadMessages(true);
        } else {
          this._pollConversationListSilent(true);
          if (!this.isPortraitMode && this.activeConv) {
            this._pollActiveChatMessages(this.activeConv, this._msgSelectGen || 0);
            this._startChatLivePoll(this.activeConv, this._msgSelectGen || 0);
            if (this.msgItems.length > 0) this.scrollMsgToBottom(this._msgSelectGen);
          }
        }
        this._startMsgListPoll();
      }
      if (id === 'mine') this.refreshMineView();
      if (id === 'setting') this.refreshQuickShadeStatus();
    },

    startFeedPlayback(idx) {
      if (this.feedItems.length === 0) return;
      this.playFromSub = false;
      this.playlist = this.feedItems.slice();
      this.playlistIdx = Math.max(0, Math.min(idx, this.playlist.length - 1));
      this.feedPlayIdx = this.playlistIdx;
      this.playItem(this.playlist[this.playlistIdx]);
    },

    startFollowPlayback(idx) {
      if (this.followItems.length === 0) return;
      this.playFromSub = false;
      this.playlist = this.followItems.slice();
      this.playlistIdx = Math.max(0, Math.min(idx, this.playlist.length - 1));
      this.followPlayIdx = this.playlistIdx;
      this.playItem(this.playlist[this.playlistIdx]);
    },

    async onRefreshFeedStream() {
      if (this._shouldSuppressSpeedClick()) return;
      if (this.tab === 'follow') {
        this.showToast('正在刷新关注…');
        await this.loadFollowFeed(true);
        if (this._isBackground || this._unloaded) return;
        if (this.tab === 'follow' && this.mode === 'play' && this.followItems.length > 0) {
          this.startFollowPlayback(0);
        }
        return;
      }
      this.showToast('正在刷新推荐…');
      await this.loadFeed(true);
      if (this._isBackground || this._unloaded) return;
      if (this.tab === 'feed' && this.mode === 'play' && this.feedItems.length > 0) {
        this.startFeedPlayback(0);
      }
    },

    rememberPortraitSeen(items) {
      if (!Array.isArray(items) || items.length === 0) return;
      if (!this._portraitSeenIds) this._portraitSeenIds = [];
      if (!this._portraitSeenMap) this._portraitSeenMap = {};
      let changed = false;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const id = it && it.id ? String(it.id) : '';
        if (!id || this._portraitSeenMap[id]) continue;
        this._portraitSeenMap[id] = true;
        this._portraitSeenIds.push(id);
        changed = true;
      }
      if (!changed) return;
      if (this._portraitSeenIds.length > 200) {
        this._portraitSeenIds = this._portraitSeenIds.slice(-200);
        const nextMap = {};
        for (let i = 0; i < this._portraitSeenIds.length; i++) {
          nextMap[this._portraitSeenIds[i]] = true;
        }
        this._portraitSeenMap = nextMap;
      }
      savePortraitSeen(this._portraitSeenIds);
    },

    _applyCappedListAppend(targetKey, playIdxKey, tabName, incoming) {
      const prev = Array.isArray(this[targetKey]) ? this[targetKey] : [];
      const seen = {};
      const merged = prev.slice();
      for (let i = 0; i < merged.length; i++) {
        if (merged[i] && merged[i].id) seen[merged[i].id] = true;
      }
      for (let i = 0; i < incoming.length; i++) {
        const it = incoming[i];
        if (it && it.id && !seen[it.id]) {
          merged.push(it);
          seen[it.id] = true;
        }
      }
      let trim = 0;
      if (merged.length > MAX_FEED_ITEMS) {
        const overflow = merged.length - MAX_FEED_ITEMS;
        const isActiveTab = !this.playFromSub && this.tab === tabName;
        const activeIdx = isActiveTab ? (Number(this.playlistIdx) || 0) : (Number(this[playIdxKey]) || 0);
        const safeAnchor = Math.max(0, activeIdx);
        trim = Math.min(overflow, safeAnchor);
        if (trim > 0) {
          merged.splice(0, trim);
        }
      }
      this[targetKey] = merged;
      if (trim > 0) {
        const curPlayIdx = Number(this[playIdxKey]) || 0;
        this[playIdxKey] = Math.max(0, Math.min(merged.length - 1, curPlayIdx - trim));
        if (!this.playFromSub && this.tab === tabName) {
          this.playlistIdx = Math.max(0, Math.min(merged.length - 1, (Number(this.playlistIdx) || 0) - trim));
          this.playlist = merged.slice();
        }
      }
    },

    /* ---------------- FEED (推荐: tab/feed or mobile /aweme/v1/feed/) ---------------- */
    async loadFeed(reset) {
      if (this.feedLoading) return;
      this.feedLoading = true;
      this.feedError = '';
      if (reset) {
        this.feedRefreshIdx = 1;
        this.mobileFeedCursor = 0;
        this.feedStatusText = '加载中…';
      }
      try {
        if (!this.client.jar.get('ttwid')) await this.client.bootstrap();

        if (this.isPortraitMode) {
          const portraitOnly = this.settings.portraitFilter === 'portrait_only';
          const collected = [];
          const seenMob = {};
          const existingIds = {};
          if (!reset) {
            for (let i = 0; i < this.feedItems.length; i++) {
              const fid = this.feedItems[i] && this.feedItems[i].id ? String(this.feedItems[i].id) : '';
              if (fid) {
                existingIds[fid] = true;
                seenMob[fid] = true;
              }
            }
          }
          const histMap = this._portraitSeenMap || {};
          const histKeys = Object.keys(histMap);
          for (let i = 0; i < histKeys.length; i++) {
            seenMob[histKeys[i]] = true;
          }
          const fallbackPool = [];
          const fallbackSeen = {};
          const maxBatches = 3;
          const targetCount = reset ? 5 : 4;
          for (let b = 0; b < maxBatches; b++) {
            const curCursor = (reset && b === 0) ? 0 : this.mobileFeedCursor;
            let pullType = 2;
            let isColdStart = 0;
            if (reset && b === 0) {
              if (!this._mobileFeedPullCount) {
                pullType = 0;
                isColdStart = 1;
              } else {
                pullType = 1;
                isColdStart = 0;
              }
            }
            const cachedItemNum = (reset ? 0 : this.feedItems.length) + collected.length;
            const res = await this.client.getMobileFeed({
              count: 6,
              maxCursor: curCursor,
              pullType: pullType,
              isColdStart: isColdStart,
              cachedItemNum: cachedItemNum
            });
            this._mobileFeedPullCount = (this._mobileFeedPullCount || 0) + 1;
            const rawList = (res && Array.isArray(res.aweme_list)) ? res.aweme_list : [];
            const batchNorm = [];
            for (let i = 0; i < rawList.length; i++) {
              const item = normalizeAweme(rawList[i]);
              if (!item || !item.id) continue;
              if (!seenMob[item.id]) {
                batchNorm.push(item);
              } else if (!existingIds[item.id] && !fallbackSeen[item.id]) {
                fallbackSeen[item.id] = true;
                fallbackPool.push(item);
              }
            }
            const filtered = portraitOnly
              ? batchNorm.filter(function (it) { return it.isPortrait || it.isImages; })
              : batchNorm;
            const chosen = filtered.length > 0 ? filtered : batchNorm;
            for (let i = 0; i < chosen.length; i++) {
              const item = chosen[i];
              if (!seenMob[item.id]) {
                seenMob[item.id] = true;
                collected.push(item);
              }
            }
            this.mobileFeedCursor = Number(res && res.max_cursor) || 0;
            if (collected.length >= targetCount || rawList.length === 0) break;
          }

          let finalItems = collected;
          if (finalItems.length === 0 && fallbackPool.length > 0) {
            const fbFiltered = portraitOnly
              ? fallbackPool.filter(function (it) { return it.isPortrait || it.isImages; })
              : fallbackPool;
            finalItems = fbFiltered.length > 0 ? fbFiltered : fallbackPool;
          }

          if (reset) {
            this.feedItems = finalItems;
          } else {
            this._applyCappedListAppend('feedItems', 'feedPlayIdx', 'feed', finalItems);
          }
          this.rememberPortraitSeen(finalItems);
          this.feedStatusText = this.feedItems.length > 0 ? ('共 ' + this.feedItems.length + ' 条') : '暂无内容';
          saveCookiesDebounced(this.client.exportCookies());
          logWarn('[douyin] mobile/feed ok count=' + finalItems.length + ' total=' + this.feedItems.length);
          return;
        }

        const filterIds = (!reset && this.feedItems.length > 0)
          ? this.feedItems.slice(-20).map(function (x) { return x.id; }).join(',')
          : '';
        const res = await this.client.getTabFeed({
          count: 10,
          refreshIndex: this.feedRefreshIdx,
          pullType: reset ? 0 : 2,
          viewCount: reset ? 0 : this.feedItems.length,
          filterGids: filterIds
        });
        const list = (res && Array.isArray(res.aweme_list)) ? res.aweme_list : [];
        const normalized = [];
        const seenInit = {};
        for (let i = 0; i < list.length; i++) {
          const item = normalizeAweme(list[i]);
          if (item && !seenInit[item.id]) {
            seenInit[item.id] = true;
            normalized.push(item);
          }
        }
        this.feedRefreshIdx++;
        // Douyin Web tab/feed refresh_index=1 returns 2 fast first-screen items; fetch batch 2 immediately
        if (reset && normalized.length < 5) {
          try {
            const ids1 = normalized.map(function (x) { return x.id; }).join(',');
            const res2 = await this.client.getTabFeed({
              count: 10,
              refreshIndex: this.feedRefreshIdx,
              pullType: 2,
              viewCount: normalized.length,
              filterGids: ids1
            });
            const list2 = (res2 && Array.isArray(res2.aweme_list)) ? res2.aweme_list : [];
            for (let i = 0; i < list2.length; i++) {
              const item = normalizeAweme(list2[i]);
              if (item && !seenInit[item.id]) {
                seenInit[item.id] = true;
                normalized.push(item);
              }
            }
            this.feedRefreshIdx++;
          } catch (e2) {
            logWarn('[douyin] feed batch2 err: ' + ((e2 && e2.message) || e2));
          }
        }
        if (reset) {
          this.feedItems = normalized;
        } else {
          this._applyCappedListAppend('feedItems', 'feedPlayIdx', 'feed', normalized);
        }
        this.feedStatusText = this.feedItems.length > 0 ? ('共 ' + this.feedItems.length + ' 条') : '暂无内容';
        saveCookiesDebounced(this.client.exportCookies());
        logWarn('[douyin] tab/feed ok count=' + normalized.length + ' total=' + this.feedItems.length);
      } catch (e) {
        const msg = (e && e.message) || '加载失败';
        this.feedError = msg;
        this.feedStatusText = '加载失败';
        logWarn('[douyin] feed err: ' + msg);
      } finally {
        this.feedLoading = false;
      }
    },

    /* ---------------- SEARCH (Hot Board / Suggest / General / Video / User) ---------------- */
    async loadSearchHome(force) {
      if (this.searchHomeLoading && !force) return;
      this.searchHomeLoading = true;
      try {
        if (!this.client.jar.get('ttwid')) await this.client.bootstrap();
        await Promise.all([
          this.loadHotWords(!!force),
          this.loadSuggestWords()
        ]);
      } finally {
        this.searchHomeLoading = false;
      }
    },

    async loadHotWords(force) {
      if (!force && this.searchHotWords.length > 0) return;
      try {
        const res = await this.client.getHotSearch({ boardType: 0 });
        const list = normalizeHotWords(res);
        if (list.length > 0) this.searchHotWords = list;
        logWarn('[douyin] hot/search ok count=' + list.length);
      } catch (e) {
        logWarn('[douyin] hot/search err: ' + ((e && e.message) || e));
      }
    },

    async loadSuggestWords() {
      try {
        const res = await this.client.getSuggestWords({ count: 9 });
        const list = normalizeSuggestWords(res);
        if (list.length > 0) this.searchSuggestWords = list;
        logWarn('[douyin] suggest_words ok count=' + list.length);
      } catch (e) {
        logWarn('[douyin] suggest_words err: ' + ((e && e.message) || e));
      }
    },

    async addSearchHistory(word) {
      const kw = String(word || '').trim();
      if (!kw) return;
      const next = [kw];
      for (let i = 0; i < this.searchHistory.length && next.length < 12; i++) {
        if (this.searchHistory[i] !== kw) next.push(this.searchHistory[i]);
      }
      this.searchHistory = next;
      await saveSearchHistory(next);
    },

    async onClearSearchHistory() {
      this.searchHistory = [];
      await saveSearchHistory([]);
      this.showToast('已清空搜索历史');
    },

    async onOpenSearchInput() {
      this._imBusy = true;
      try {
        const r = await input.open({
          value: this.searchQuery || '',
          placeholder: '搜索抖音视频或用户',
          maxlength: 60
        });
        if (r && r.confirmed) {
          const kw = String(r.text || '').trim();
          this.searchQuery = kw;
          if (kw) {
            this.submitSearchQuery(kw);
          }
        }
      } finally {
        this._imBusy = false;
      }
    },

    onClearSearchInput() {
      this.searchQuery = '';
      this.searchFilterOpen = false;
      if (this.searchView === 'result') {
        this.searchView = 'home';
      }
    },

    onSubmitSearch() {
      const kw = String(this.searchQuery || '').trim();
      if (!kw) {
        this.onOpenSearchInput();
        return;
      }
      this.submitSearchQuery(kw);
    },

    onQuickSearch(word) {
      const kw = String(word || '').trim();
      if (!kw) return;
      this.searchQuery = kw;
      this.submitSearchQuery(kw);
    },

    submitSearchQuery(kw) {
      const clean = String(kw || '').trim();
      if (!clean) return;
      this.searchQuery = clean;
      this.searchActiveQuery = clean;
      this.searchView = 'result';
      this.searchFilterOpen = false;
      this.addSearchHistory(clean);
      this.executeSearch(true);
    },

    onBackSearchHome() {
      this.searchView = 'home';
      this.searchFilterOpen = false;
    },

    selectSearchSub(subId) {
      if (this.searchSub === subId && !this.searchResultEmpty) return;
      this.searchSub = subId;
      this.searchFilterOpen = false;
      this.executeSearch(true);
    },

    onSelectSearchSort(val) {
      this.searchSortType = String(val || '0');
      this.searchFilterOpen = false;
      this.executeSearch(true);
    },

    onSelectSearchTime(val) {
      this.searchPublishTime = String(val || '0');
      this.searchFilterOpen = false;
      this.executeSearch(true);
    },

    async executeSearch(reset) {
      const kw = String(this.searchActiveQuery || this.searchQuery || '').trim();
      if (!kw) return;
      if (this.searchLoading && !reset) return;
      const myGen = ++this._searchGen;
      const sub = this.searchSub;
      this.searchLoading = true;
      this.searchError = '';
      this.searchNeedLogin = false;
      if (reset) {
        this.searchCursor = 0;
        this.searchHasMore = false;
        this.searchId = '';
        this.searchStatusText = '搜索中…';
        if (sub === 'user') this.searchUserItems = [];
        else this.searchVideoItems = [];
      }
      try {
        if (!this.client.jar.get('ttwid')) await this.client.bootstrap();
        const opts = {
          offset: reset ? 0 : this.searchCursor,
          count: 12,
          searchId: reset ? '' : this.searchId,
          sortType: this.searchSortType,
          publishTime: this.searchPublishTime
        };
        let raw = null;
        if (sub === 'user') {
          raw = await this.client.searchUsers(kw, opts);
        } else if (sub === 'video') {
          raw = await this.client.searchVideos(kw, opts);
        } else {
          raw = await this.client.searchGeneral(kw, opts);
        }
        if (this._searchGen !== myGen) return;

        if (sub === 'user') {
          const parsed = normalizeSearchUsers(raw);
          if (parsed.needLogin) {
            this.searchNeedLogin = true;
            this.searchStatusText = '需要登录';
            return;
          }
          if (parsed.needVerify && parsed.users.length === 0) {
            this.searchError = '触发风控验证，请稍后重试';
            this.searchStatusText = '触发风控';
            return;
          }
          if (reset) {
            this.searchUserItems = parsed.users;
          } else {
            const seen = {};
            const merged = this.searchUserItems.slice();
            for (let i = 0; i < merged.length; i++) seen[merged[i].secUid || merged[i].uid] = true;
            for (let i = 0; i < parsed.users.length; i++) {
              const k = parsed.users[i].secUid || parsed.users[i].uid;
              if (!seen[k]) {
                merged.push(parsed.users[i]);
                seen[k] = true;
              }
            }
            this.searchUserItems = merged;
          }
          this.searchCursor = parsed.cursor || this.searchUserItems.length;
          this.searchHasMore = !!(parsed.hasMore && parsed.users.length > 0);
          if (parsed.searchId) this.searchId = parsed.searchId;
          this.searchStatusText = this.searchUserItems.length > 0 ? ('共 ' + this.searchUserItems.length + ' 位用户') : '暂无结果';
          logWarn('[douyin] search/user ok kw=' + kw.length + ' count=' + parsed.users.length + ' total=' + this.searchUserItems.length);
        } else {
          const parsed = normalizeSearchVideos(raw);
          if (parsed.needLogin) {
            this.searchNeedLogin = true;
            this.searchStatusText = '需要登录';
            return;
          }
          if (parsed.needVerify && parsed.items.length === 0) {
            this.searchError = '触发风控验证，请稍后重试';
            this.searchStatusText = '触发风控';
            return;
          }
          if (reset) {
            this.searchVideoItems = parsed.items;
          } else {
            const seen = {};
            const merged = this.searchVideoItems.slice();
            for (let i = 0; i < merged.length; i++) seen[merged[i].id] = true;
            for (let i = 0; i < parsed.items.length; i++) {
              if (!seen[parsed.items[i].id]) {
                merged.push(parsed.items[i]);
                seen[parsed.items[i].id] = true;
              }
            }
            this.searchVideoItems = merged;
          }
          this.searchCursor = parsed.cursor || this.searchVideoItems.length;
          this.searchHasMore = !!(parsed.hasMore && parsed.items.length > 0);
          if (parsed.searchId) this.searchId = parsed.searchId;
          this.searchStatusText = this.searchVideoItems.length > 0 ? ('共 ' + this.searchVideoItems.length + ' 条结果') : '暂无结果';
          logWarn('[douyin] search/' + sub + ' ok kw=' + kw.length + ' count=' + parsed.items.length + ' total=' + this.searchVideoItems.length);
        }
        saveCookiesDebounced(this.client.exportCookies());
      } catch (e) {
        if (this._searchGen !== myGen) return;
        const msg = (e && e.message) || '搜索失败';
        if (!this.loggedIn && (msg.indexOf('len=0') >= 0 || msg.indexOf('非JSON') >= 0)) {
          this.searchNeedLogin = true;
          this.searchStatusText = '需要登录';
        } else {
          this.searchError = msg;
          this.searchStatusText = '搜索失败';
        }
        logWarn('[douyin] search/' + sub + ' err: ' + msg);
      } finally {
        if (this._searchGen === myGen) this.searchLoading = false;
      }
    },

    onPlaySearchVideo(idx) {
      this._prevMode = 'browse';
      this._prevTab = 'search';
      this.ptSubPage = '';
      this.playFromSub = true;
      this.drawerOpen = false;
      this.playlist = this.searchVideoItems.slice();
      this.playlistIdx = idx;
      this.playItem(this.playlist[idx]);
    },

    onOpenSearchUserSpace(u) {
      if (!u || !u.secUid) return;
      this.openAuthorSpace(u.secUid, u.uid, u, 'browse');
    },

    async onToggleFollowSearchUser(u) {
      if (!this.loggedIn) {
        this.showToast('请先扫码登录');
        return;
      }
      if (!u || !u.secUid) return;
      const next = u.followed ? 0 : 1;
      try {
        await this.executeFollow(u.uid, u.secUid, next, '');
      } catch (e) {
        logWarn('[douyin] search follow err: ' + ((e && e.message) || e));
        this.showToast('关注操作失败');
      }
    },

    /* ---------------- FOLLOW FEED (关注: /aweme/v1/web/follow/feed/) ---------------- */
    async loadFollowFeed(reset) {
      if (this.followLoading) return;
      if (!this.loggedIn) {
        this.followError = '请先扫码登录';
        return;
      }
      this.followLoading = true;
      this.followError = '';
      if (reset) {
        this.followCursor = 0;
        this.followLevel = 1;
        this.followHasMore = true;
        this.followStatusText = '加载中…';
      }
      try {
        if (!this.client.jar.get('ttwid')) await this.client.bootstrap();
        const res = await this.client.getFollowFeed({
          cursor: reset ? 0 : this.followCursor,
          level: reset ? 1 : this.followLevel,
          count: 20,
          pullType: reset ? 0 : 2
        });
        const items = normalizeFollowFeedItems(res);
        if (reset) {
          this.followItems = items;
        } else {
          this._applyCappedListAppend('followItems', 'followPlayIdx', 'follow', items);
        }
        this.followCursor = Number(res && res.cursor) || 0;
        this.followLevel = Number(res && res.level) || 1;
        this.followHasMore = !!(res && res.has_more && this.followCursor > 0);
        this.followStatusText = this.followItems.length > 0 ? ('共 ' + this.followItems.length + ' 条') : '暂无动态';
        saveCookiesDebounced(this.client.exportCookies());
        logWarn('[douyin] follow/feed ok count=' + items.length + ' total=' + this.followItems.length);
      } catch (e) {
        const msg = (e && e.message) || '关注动态加载失败';
        this.followError = msg;
        this.followStatusText = '加载失败';
        logWarn('[douyin] follow/feed err: ' + msg);
      } finally {
        this.followLoading = false;
      }
    },

    async onRetryFollowFeed() {
      await this.loadFollowFeed(true);
      if (this._isBackground || this._unloaded) return;
      if (this.tab === 'follow' && this.followItems.length > 0) {
        this.mode = 'play';
        this.startFollowPlayback(0);
      }
    },

    /* ---------------- PLAYBACK ---------------- */
    _cancelVideoRectAnim() {
      this._rectAnimToken = (this._rectAnimToken || 0) + 1;
      if (this._rectAnimTimer) {
        clearTimeout(this._rectAnimTimer);
        this._rectAnimTimer = 0;
      }
    },

    _canAnimateVideoRect(fromBox, toBox) {
      if (this.isPortraitMode || this.immersive) return false;
      if (!this.play || !this.play.session || this.play.state !== 'playing') return false;
      if (this.curItem && this.curItem.isImages) return false;
      if (!fromBox || !toBox) return false;
      if (fromBox.width !== toBox.width || fromBox.height !== toBox.height) return false;
      if (fromBox.x === toBox.x && fromBox.y === toBox.y) return false;
      const prof = currentProfile();
      if (!prof || prof.swScale !== 0) return false;
      return true;
    },

    animateVideoRect(fromBox, toBox, durationMs) {
      this._cancelVideoRectAnim();
      if (this._isBackground || this._unloaded) return false;
      if (!this.play || !this.play.session || !toBox) return false;
      const startBox = fromBox ? Object.assign({}, fromBox) : null;
      const endBox = Object.assign({}, toBox);
      if (!this._canAnimateVideoRect(startBox, endBox)) {
        this._rectAnimBox = endBox;
        this.syncVideoRect();
        return false;
      }
      const token = ++this._rectAnimToken;
      const myGen = this.gen;
      const session = this.play.session;
      const prof = currentProfile();
      const dur = Math.max(80, Number(durationMs) || DRAWER_IN_MS);
      const startTs = Date.now();
      let lastKey = '';
      const step = () => {
        if (this._isBackground || this._unloaded || this._rectAnimToken !== token || this.gen !== myGen || !this.play || this.play.session !== session) {
          this._rectAnimTimer = 0;
          return;
        }
        const elapsed = Date.now() - startTs;
        const t = elapsed >= dur ? 1 : (elapsed / dur);
        const curBox = t >= 1 ? endBox : lerpRectBox(startBox, endBox, t);
        this._rectAnimBox = curBox;
        const key = curBox.x + ',' + curBox.y + ',' + curBox.width + ',' + curBox.height;
        if (key !== lastKey || t >= 1) {
          lastKey = key;
          updateVideoRect(this.makeCtx(myGen), session, curBox, {
            silent: t < 1,
            profile: prof
          });
        }
        if (t < 1) {
          this._rectAnimTimer = setTimeout(step, VIDEO_RECT_ANIM_STEP_MS);
        } else {
          this._rectAnimTimer = 0;
        }
      };
      this._rectAnimTimer = setTimeout(step, 16);
      return true;
    },

    stopPoll() {
      this._cancelVideoRectAnim();
      if (this._poll) {
        clearTimeout(this._poll);
        this._poll = 0;
      }
      if (this._seekDebounce) {
        clearTimeout(this._seekDebounce);
        this._seekDebounce = 0;
      }
    },

    async syncVideoRect() {
      this._cancelVideoRectAnim();
      if (!this.play || !this.play.session) return;
      const box = this.currentVideoAreaBox();
      this._rectAnimBox = box;
      await updateVideoRect(this.makeCtx(this.gen), this.play.session, box);
    },

    async playItem(item, startMs, dir, opts) {
      if (!item) return;
      const preserveComments = !!(opts && opts.preserveComments && this.curItem && this.curItem.id === item.id);
      const myGen = ++this.gen;
      this.resetSpeed2x({ applyRate: false });
      this.stopPoll();
      this.clearPhotoTimer();
      this.clearBarTimer();
      this.clearTapTimer();
      this._seeking = false;
      this._rectAnimBox = null;
      this.drawerLeftFade = false;
      this.barVisible = false;
      this.photoIdx = 0;
      this.photoDir = '';
      this.photoAnimKey++;
      this.photoPaused = false;
      this.bgmPlaying = false;
      this.cmtDraft = '';
      this.switchDir = dir || '';
      this.stageAnimKey++;
      this.curItem = Object.assign({}, emptyItem(), item);
      this.ptSubPage = '';
      this.mode = 'play';
      this.play = {
        state: 'loading',
        session: null,
        positionMs: Number(startMs) || 0,
        durationMs: Number(item.durationMs) || 0,
        frames: 0,
        note: ''
      };
      if (!preserveComments) {
        this.rightTab = 'cmt';
        this.comments = [];
        this.cmtCursor = 0;
        this.cmtHasMore = false;
        this.cmtError = '';
        this.cmtTotal = Number(item.commentCount) || 0;
        this.relatedItems = [];
      }
      this._everPlayed = false;
      this._recoverCount = 0;
      this._noFrameAt = Date.now();
      this._stallAt = 0;
      this._lastFrames = -1;
      this._lastPosMs = Number(startMs) || 0;
      if (this._isBackground || this._unloaded) {
        this._openingPlay = false;
        this.photoPaused = !!item.isImages;
        this.bootSplash = false;
        this.bootSplashError = false;
        this.play = {
          state: 'paused',
          session: null,
          positionMs: Number(startMs) || 0,
          durationMs: Number(item.durationMs) || 0,
          frames: 0,
          note: ''
        };
        return;
      }
      this._openingPlay = true;

      await closeSession(this.makeCtx(myGen));
      if (this.gen !== myGen || this._isBackground || this._unloaded) {
        if (this._isBackground || this._unloaded) {
          this._openingPlay = false;
          this.bgmPlaying = false;
          this.photoPaused = !!item.isImages;
          this.bootSplash = false;
          this.bootSplashError = false;
          this.play = Object.assign({}, this.play, { state: 'paused', session: null });
        }
        return;
      }

      if (item.isImages) {
        this._openingPlay = false;
        this.bootSplash = false;
        this.bootSplashError = false;
        this.play = {
          state: 'playing',
          session: null,
          positionMs: 0,
          durationMs: Number(item.durationMs) || 30000,
          frames: 1,
          note: ''
        };
        this.startPhotoTimer();
        if (item.bgmUrl) {
          openAudioBgm(this.makeCtx(myGen), {
            url: item.bgmUrl,
            durationMs: Number(item.durationMs) || 30000
          }).then((br) => {
            if (this.gen !== myGen || this._isBackground || this._unloaded) {
              if ((this._isBackground || this._unloaded) && br && br.ok) {
                player.stopSync();
                closeSession(this.makeCtx(myGen));
              }
              return;
            }
            if (!br || !br.ok) return;
            this.play = Object.assign({}, this.play, { session: br.session });
            this.bgmPlaying = true;
          }).catch(() => { /* silently continue slideshow without BGM */ });
        }
        if (this.drawerOpen && !this.drawerClosing && this.drawerMode === 'cmt' && (!preserveComments || this.comments.length === 0)) {
          this.loadComments(item.id, true, myGen);
        }
        if (!this.playFromSub && this.tab === 'feed' && this.playlistIdx >= this.playlist.length - 3 && !this.feedLoading) {
          this.loadFeed(false).then(() => {
            if (this._isBackground || this._unloaded) return;
            if (!this.playFromSub && this.tab === 'feed' && this.feedItems.length > this.playlist.length) {
              this.playlist = this.feedItems.slice();
            }
          });
        } else if (!this.playFromSub && this.tab === 'follow' && this.followHasMore && this.playlistIdx >= this.playlist.length - 3 && !this.followLoading) {
          this.loadFollowFeed(false).then(() => {
            if (this._isBackground || this._unloaded) return;
            if (!this.playFromSub && this.tab === 'follow' && this.followItems.length > this.playlist.length) {
              this.playlist = this.followItems.slice();
            }
          });
        }
        return;
      }

      const areaBox = this.currentVideoAreaBox();
      const r = await openVideo(this.makeCtx(myGen), item, {
        portrait: this.isPortraitMode,
        full: this.immersive,
        areaBox: areaBox,
        startMs: Number(startMs) || 0
      });
      if (this.gen !== myGen || this._isBackground || this._unloaded) {
        if (this._isBackground || this._unloaded) {
          if (r && r.ok) {
            player.stopSync();
            closeSession(this.makeCtx(myGen));
          }
          this._openingPlay = false;
          this.bgmPlaying = false;
          this.play = Object.assign({}, this.play, { state: 'paused', session: null });
        }
        return;
      }
      this._openingPlay = false;
      if (!r.ok) {
        this.play = Object.assign({}, this.play, { state: 'error', note: r.message || '打开视频失败' });
        if (this.bootSplash) {
          this.bootSplashError = true;
          this.bootSplashText = r.message || '视频加载失败，请重试';
        }
        logWarn('[douyin] open fail: ' + (r.message || ''));
        return;
      }

      this.bootSplash = false;
      this.bootSplashError = false;
      this.play = Object.assign({}, this.play, {
        state: 'loading',
        session: r.session,
        durationMs: r.session.durationMs || this.play.durationMs,
        frames: 0,
        note: ''
      });
      this.barVisible = false;
      this.startPoll(myGen);

      // Only load comments immediately if the comment drawer is already open;
      // otherwise load lazily when the user taps Comment (avoids swipe jank & 4-wide image downloads).
      if (this.drawerOpen && !this.drawerClosing && this.drawerMode === 'cmt' && (!preserveComments || this.comments.length === 0)) {
        this.loadComments(item.id, true, myGen);
      }

      // Prefetch next batch when approaching end of active feed playlist
      if (!this.playFromSub && this.tab === 'feed' && this.playlistIdx >= this.playlist.length - 3 && !this.feedLoading) {
        this.loadFeed(false).then(() => {
          if (this._isBackground || this._unloaded) return;
          if (!this.playFromSub && this.tab === 'feed' && this.feedItems.length > this.playlist.length) {
            this.playlist = this.feedItems.slice();
          }
        });
      } else if (!this.playFromSub && this.tab === 'follow' && this.followHasMore && this.playlistIdx >= this.playlist.length - 3 && !this.followLoading) {
        this.loadFollowFeed(false).then(() => {
          if (this._isBackground || this._unloaded) return;
          if (!this.playFromSub && this.tab === 'follow' && this.followItems.length > this.playlist.length) {
            this.playlist = this.followItems.slice();
          }
        });
      }
    },

    startPoll(myGen) {
      this.stopPoll();
      if (this.gen !== myGen || this._isBackground || this._unloaded) return;
      const self = this;
      const tick = async () => {
        self._poll = 0;
        if (self.gen !== myGen || self._isBackground || self._unloaded) return;
        const st = await readStatus(self.makeCtx(myGen));
        if (self.gen !== myGen || self._isBackground || self._unloaded) return;

        const durMs = Number(self.play.durationMs) || Number(self.curItem.durationMs) || 0;
        const stFrames = Number(st.frames) || 0;
        const hasFrame = stFrames > 0;

        if (hasFrame) {
          self._noFrameAt = 0;
          if (st.state === 'playing' || st.state === 'paused') self._everPlayed = true;
        }

        if (isStreamEnded(st, durMs)) {
          self.stopPoll();
          self.resetSpeed2x({ applyRate: false });
          self.play = Object.assign({}, self.play, { state: 'ended', positionMs: durMs, frames: stFrames, note: '已播完' });
          logWarn('[douyin] stream ended id=' + self.curItem.id);
          if (self.settings.autoPlayNext && self.playlist.length > 1) {
            self.onPlayNext();
          } else {
            // Loop current video like Douyin when 连播 is off
            self.playItem(self.curItem, 0);
          }
          return;
        }

        if (st.screenOff) {
          if (!hasFrame && self._noFrameAt > 0) self._noFrameAt = Date.now();
        } else if (self._noFrameAt > 0 && !hasFrame && Date.now() - self._noFrameAt > NO_FRAME_FAIL_MS) {
          self.stopPoll();
          self.resetSpeed2x({ applyRate: false });
          self.play = Object.assign({}, self.play, { state: 'error', note: '起播超时（无画面）' });
          logWarn('[douyin] no-frame timeout');
          return;
        }

        if (!st.screenOff && st.state === 'playing' && hasFrame) {
          if (stFrames === self._lastFrames && st.videoStallMs > STALL_SILENT_MS) {
            if (!self._stallAt) self._stallAt = Date.now();
            if (Date.now() - self._stallAt > HARD_STALL_MS - STALL_SILENT_MS && self._recoverCount < 2) {
              self._recoverCount++;
              self._stallAt = 0;
              logWarn('[douyin] hard stall -> recover #' + self._recoverCount);
              seekTo(self.makeCtx(myGen), st.positionMs, durMs);
            }
          } else {
            self._stallAt = 0;
          }
          self._lastFrames = stFrames;
        }

        const readyForHole = hasFrame || self._everPlayed;
        const nextState = st.state === 'error'
          ? 'error'
          : (st.state === 'paused'
            ? (readyForHole ? 'paused' : 'loading')
            : (st.state === 'playing'
              ? (readyForHole ? 'playing' : 'loading')
              : self.play.state));
        const nextPos = self._seeking
          ? self.play.positionMs
          : ((typeof st.positionMs === 'number' && isFinite(st.positionMs)) ? st.positionMs : self._lastPosMs);
        self._lastPosMs = nextPos;

        if (nextState === 'error') {
          self.resetSpeed2x({ applyRate: false });
        }
        const stateChanged = (nextState !== self.play.state) || (self.play.note !== '');
        const posSecChanged = self.barVisible && !self._seeking &&
          Math.floor(nextPos / 1000) !== Math.floor((Number(self.play.positionMs) || 0) / 1000);
        if (stateChanged || posSecChanged) {
          self.play = Object.assign({}, self.play, {
            state: nextState,
            positionMs: self.barVisible ? nextPos : self.play.positionMs,
            frames: stFrames || self.play.frames || 0,
            note: ''
          });
        }

        if (self.gen !== myGen || self._isBackground || self._unloaded) return;
        const delay = self._everPlayed ? 1000 : 150;
        self._poll = setTimeout(tick, delay);
      };
      this._poll = setTimeout(tick, 150);
    },

    async onRetryPlay() {
      if (this.curItem && this.curItem.id) {
        this.playItem(this.curItem);
      } else if (this.tab === 'follow') {
        this.play = Object.assign({}, this.play, { state: 'loading', note: '正在重新加载关注…' });
        await this.loadFollowFeed(true);
        if (this._isBackground || this._unloaded) return;
        if (this.followItems.length > 0) this.startFollowPlayback(0);
        else this.play = Object.assign({}, this.play, { state: 'error', note: this.followError || '暂无关注视频' });
      } else {
        this.play = Object.assign({}, this.play, { state: 'loading', note: '正在重新加载推荐…' });
        await this.loadFeed(true);
        if (this._isBackground || this._unloaded) return;
        if (this.feedItems.length > 0) this.startFeedPlayback(0);
        else this.play = Object.assign({}, this.play, { state: 'error', note: this.feedError || '加载失败' });
      }
    },

    async onTogglePlayPause() {
      if (this._isBackground || this._unloaded) return;
      if (this.curItem && this.curItem.isImages) {
        await this.onTogglePhotoPause();
        return;
      }
      if (this.play.state !== 'playing' && this.play.state !== 'paused') return;
      const wantPause = this.play.state === 'playing';
      const r = await togglePlay(this.makeCtx(this.gen), wantPause);
      if (r.ok) {
        this.play = Object.assign({}, this.play, {
          state: wantPause ? 'paused' : 'playing',
          positionMs: this.currentPlayPosMs()
        });
        if (wantPause) {
          if (this._speedGesture) this._speedGesture.clearTimerOnly();
          this.clearBarTimer();
          this.barVisible = true;
        } else {
          if (this.speed2xLocked) {
            this.applyPlaybackRate(2);
          }
          this.barVisible = true;
          this.scheduleBarAutoHide();
        }
      }
    },

    onSeekChanging(e) {
      const val = Number(e && (e.value !== undefined ? e.value : (e.detail && e.detail.value)));
      if (!isFinite(val)) return;
      this._seeking = true;
      this._pendingSeekMs = val;
      this._lastPosMs = val;
      this.clearBarTimer();
      const now = Date.now();
      if (now - (this._lastSeekUiAt || 0) >= 100) {
        this._lastSeekUiAt = now;
        this.play = Object.assign({}, this.play, { positionMs: val });
      }
    },

    onSeekChange(e) {
      const val = Number(e && (e.value !== undefined ? e.value : (e.detail && e.detail.value)));
      if (!isFinite(val)) return;
      this._seeking = false;
      this._lastPosMs = val;
      this._lastSeekUiAt = 0;
      const dur = Number(this.play.durationMs) || Number(this.curItem.durationMs) || 0;
      this.play = Object.assign({}, this.play, { positionMs: val });
      this.scheduleBarAutoHide();
      if (this._seekDebounce) clearTimeout(this._seekDebounce);
      this._seekDebounce = setTimeout(() => {
        this._seekDebounce = 0;
        if (this._isBackground || this._unloaded) return;
        seekTo(this.makeCtx(this.gen), val, dur);
      }, SEEK_DEBOUNCE_MS);
    },

    refreshFloatingBarClean() {
      if (!this.barVisible) return;
      const keepPaused = this.play && this.play.state === 'paused';
      this.clearBarTimer();
      this.barVisible = false;
      if (keepPaused) {
        if (this._barRefreshTimer) clearTimeout(this._barRefreshTimer);
        this._barRefreshTimer = setTimeout(() => {
          this._barRefreshTimer = 0;
          if (this.mode === 'play' && this.play && this.play.state === 'paused') {
            this.barVisible = true;
          }
        }, 60);
      }
    },

    openDrawer(targetMode) {
      const nextMode = targetMode === 'share' ? 'share' : 'cmt';
      if (this._drawerCloseTimer) {
        clearTimeout(this._drawerCloseTimer);
        this._drawerCloseTimer = 0;
      }
      this.refreshFloatingBarClean();
      const wasOpen = this.drawerOpen && !this.drawerClosing;
      const wasClosing = this.drawerOpen && this.drawerClosing;
      this.drawerMode = nextMode;
      this.drawerClosing = false;
      this.drawerLeftFade = false;
      if (!wasOpen) {
        this.drawerOpen = true;
        this.drawerAnimKey++;
        if (!this.isPortraitMode && !this.immersive) {
          const fromBox = (wasClosing && this._rectAnimBox) ? this._rectAnimBox : this.L.boxes.wide;
          this.animateVideoRect(fromBox, this.L.boxes.drawer, DRAWER_IN_MS);
        } else {
          this.syncVideoRect();
        }
      }
      const reqGen = this.gen;
      if (nextMode === 'share') {
        if (this.loggedIn && this.shareFriends.length === 0 && !this.shareLoading) {
          setTimeout(() => {
            if (!this.drawerOpen || this.drawerClosing || this.drawerMode !== 'share' || this.gen !== reqGen) return;
            if (this.loggedIn && this.shareFriends.length === 0 && !this.shareLoading) {
              this.loadShareFriends(false);
            }
          }, 20);
        }
      } else {
        if (this.comments.length === 0 && !this.cmtLoading && this.curItem.id) {
          const itemId = this.curItem.id;
          setTimeout(() => {
            if (!this.drawerOpen || this.drawerClosing || this.drawerMode !== 'cmt' || this.gen !== reqGen) return;
            if (this.comments.length === 0 && !this.cmtLoading && this.curItem && this.curItem.id === itemId) {
              this.loadComments(itemId, true, reqGen);
            }
          }, DRAWER_IN_MS);
        } else if (this.comments.length > 0) {
          this.hydrateCommentMedia(this.comments, reqGen);
        }
      }
    },

    onToggleDrawer() {
      if (this._shouldSuppressSpeedClick()) return;
      if (this.drawerOpen && !this.drawerClosing && this.drawerMode === 'cmt') {
        this.onCloseDrawer();
      } else {
        this.openDrawer('cmt');
      }
    },

    onToggleShareDrawer() {
      if (this._shouldSuppressSpeedClick()) return;
      if (this.drawerOpen && !this.drawerClosing && this.drawerMode === 'share') {
        this.onCloseDrawer();
      } else {
        this.openDrawer('share');
      }
    },

    showShareNotice(msg, ms) {
      this.shareNotice = String(msg || '');
      if (this._shareNoticeTimer) clearTimeout(this._shareNoticeTimer);
      if (this.shareNotice) {
        this._shareNoticeTimer = setTimeout(() => {
          this._shareNoticeTimer = 0;
          this.shareNotice = '';
        }, ms || 2400);
      }
    },

    _rebuildShareFriends() {
      this.shareFriends = normalizeShareFriends({
        selfUid: (this.selfUser && this.selfUser.uid) ? String(this.selfUser.uid) : '',
        convViews: Array.isArray(this.msgConvs) ? this.msgConvs : [],
        relationRes: this._imRelationRes || {},
        userMap: this._imUserMap || {}
      });
    },

    async loadShareFriends(force) {
      if (!this.loggedIn) return;
      if (this.shareLoading && !force) return;
      const reqGen = ++this._shareReqGen;
      this.shareLoading = true;
      this.shareError = '';
      if (!this._imUserMap) this._imUserMap = {};
      try {
        if (!this.selfUser.uid) {
          await this.refreshSelfProfile();
          if (this._shareReqGen !== reqGen) return;
        }
        const needInit = !!force || !Array.isArray(this._rawMsgConvs) || this._rawMsgConvs.length === 0;
        const needRelation = !!force || !this._imRelationLoaded || !this._imRelationRes;
        const initPromise = needInit
          ? this.client.imGetInit().catch(function () { return null; })
          : Promise.resolve(null);
        const relPromise = needRelation
          ? this.client.imGetSpotlightRelation().catch(function () { return null; })
          : Promise.resolve(null);
        const results = await Promise.all([initPromise, relPromise]);
        if (this._shareReqGen !== reqGen) return;
        const initRes = results[0];
        const relRes = results[1];
        if (relRes && typeof relRes === 'object') {
          this._imRelationLoaded = true;
          this._imRelationRes = relRes;
          const relUsers = (Array.isArray(relRes.mix_recent_share_users) ? relRes.mix_recent_share_users : [])
            .concat(Array.isArray(relRes.followings) ? relRes.followings : []);
          for (let i = 0; i < relUsers.length; i++) {
            const u = relUsers[i] && (relUsers[i].user_info || relUsers[i]);
            if (u) this._cacheImUser(u);
          }
        }
        if (initRes && Array.isArray(initRes.conversations)) {
          this._rawMsgConvs = initRes.conversations;
          this.msgConvs = initRes.conversations.map(this._buildConvView.bind(this));
        } else if (Array.isArray(this._rawMsgConvs) && this._rawMsgConvs.length > 0) {
          this.msgConvs = this._rawMsgConvs.map(this._buildConvView.bind(this));
        }
        this._rebuildShareFriends();
        if (this.shareFriends.length === 0 && !initRes && !relRes) {
          this.shareError = '好友列表加载失败，请重试';
        }
        if (Array.isArray(this.msgConvs) && this.msgConvs.length > 0) {
          this._resolveMissingImPeers(this.msgConvs);
        }
      } catch (e) {
        if (this._shareReqGen === reqGen) {
          this.shareError = (e && e.message) || '好友列表加载失败';
        }
      } finally {
        if (this._shareReqGen === reqGen) {
          this.shareLoading = false;
        }
      }
    },

    async onOpenShareSearch() {
      if (!this.loggedIn) return;
      const resumeItem = (this.mode === 'play' && this.curItem && this.curItem.id && this.play && (this.play.session || this._openingPlay))
        ? Object.assign({}, this.curItem)
        : null;
      const resumePos = this.currentPlayPosMs();
      if (resumeItem) {
        // Release hardware KMS plane before opening system keyboard so video does not cover IME
        this.gen++;
        this._openingPlay = false;
        this.stopPoll();
        this.clearBarTimer();
        player.stopSync();
        this.play = Object.assign({}, this.play, { state: 'idle', session: null });
        closeSession(this.makeCtx(this.gen));
      }
      this._imBusy = true;
      try {
        const r = await input.open({ value: this.shareQuery, placeholder: '搜索好友', maxlength: 30 });
        if (r && r.confirmed) {
          this.shareQuery = String(r.text || '').trim();
        }
      } finally {
        this._imBusy = false;
        if (resumeItem && this.mode === 'play') {
          const latest = (this.curItem && this.curItem.id === resumeItem.id) ? this.curItem : resumeItem;
          this.playItem(latest, resumePos);
        }
      }
    },

    onClearShareSearch() {
      this.shareQuery = '';
    },

    async onShareToFriend(friend) {
      if (!this.loggedIn) {
        this.showShareNotice('请先扫码登录');
        return;
      }
      if (!friend || !friend.key || !this.curItem || !this.curItem.id) return;
      const targetItem = Object.assign({}, this.curItem);
      const targetFriend = Object.assign({}, friend);
      const sk = targetItem.id + ':' + targetFriend.key;
      if (this.shareSendingMap[sk]) return;
      if (this.shareSentMap[sk]) {
        this.showShareNotice('已分享给 ' + targetFriend.displayName);
        return;
      }
      const nextSending = Object.assign({}, this.shareSendingMap);
      nextSending[sk] = true;
      this.shareSendingMap = nextSending;
      try {
        const r = await this.client.imSendVideoMessage({
          itemId: targetItem.id,
          awemeType: targetItem.awemeType || 0,
          desc: targetItem.desc || '',
          width: targetItem.width || 720,
          height: targetItem.height || 1280,
          cover: targetItem.cover || '',
          coverUri: targetItem.coverUri || '',
          coverUrlList: targetItem.coverUrlList || [],
          authorUid: targetItem.authorUid || '',
          authorAvatar: targetItem.authorAvatar || '',
          authorAvatarUri: targetItem.authorAvatarUri || '',
          authorAvatarUrlList: targetItem.authorAvatarUrlList || [],
          conversationId: targetFriend.conversationId || '',
          conversationShortId: targetFriend.conversationShortId || '0',
          conversationType: targetFriend.conversationType || 1,
          ticket: targetFriend.ticket || '',
          targetUid: targetFriend.uid || '',
          targetSecUid: targetFriend.secUid || '',
          selfUid: (this.selfUser && this.selfUser.uid) ? String(this.selfUser.uid) : ''
        });
        if (r && r.ok) {
          const nextSent = Object.assign({}, this.shareSentMap);
          nextSent[sk] = true;
          this.shareSentMap = nextSent;

          // Cache newly created conversation info on the friend row for future shares
          if (r.conversationId && !targetFriend.conversationId) {
            this.shareFriends = this.shareFriends.map(function (it) {
              if (it.key !== targetFriend.key) return it;
              return Object.assign({}, it, {
                conversationId: r.conversationId,
                conversationShortId: r.conversationShortId || '0',
                conversationType: r.conversationType || 1,
                ticket: r.ticket || '',
                subText: '最近联系'
              });
            });
          }

          // Update share count across item lists
          const nextCount = (Number(targetItem.shareCount) || 0) + 1;
          this.syncItemState(targetItem.id, {
            shareCount: nextCount,
            shareText: formatCount(nextCount)
          });

          // Update IM conversation preview if already loaded
          const cid = r.conversationId || targetFriend.conversationId;
          if (cid && Array.isArray(this.msgConvs) && this.msgConvs.length > 0) {
            const preview = '[视频] ' + clipText(targetItem.desc || '分享视频', 20);
            this.msgConvs = this.msgConvs.map(function (c) {
              return c.conversationId === cid
                ? Object.assign({}, c, { lastText: preview, timeText: '刚刚' })
                : c;
            });
          }

          saveCookiesDebounced(this.client.exportCookies());
          this.showShareNotice('已分享给 ' + targetFriend.displayName);
          this.showToast('已分享给 ' + targetFriend.displayName);
        } else {
          const err = (r && r.errorDesc) || '分享失败';
          logWarn('[douyin] share fail: ' + err + ' code=' + (r && r.errorCode));
          this.showShareNotice(err);
          this.showToast(err);
        }
      } catch (e) {
        const err = (e && e.message) || '分享失败，请重试';
        logWarn('[douyin] share err: ' + err);
        this.showShareNotice(err);
        this.showToast(err);
      } finally {
        const doneSending = Object.assign({}, this.shareSendingMap);
        delete doneSending[sk];
        this.shareSendingMap = doneSending;
      }
    },

    onCloseDrawer() {
      if (!this.drawerOpen || this.drawerClosing) return;
      this.drawerClosing = true;
      this.drawerAnimKey++;
      let animatedClose = false;
      if (!this.isPortraitMode && !this.immersive) {
        const fromBox = this._rectAnimBox || this.L.boxes.drawer;
        if (this._canAnimateVideoRect(fromBox, this.L.boxes.wide)) {
          animatedClose = this.animateVideoRect(fromBox, this.L.boxes.wide, DRAWER_OUT_MS);
        }
      }
      if (this._drawerCloseTimer) clearTimeout(this._drawerCloseTimer);
      this._drawerCloseTimer = setTimeout(() => {
        this._drawerCloseTimer = 0;
        this.drawerOpen = false;
        this.drawerClosing = false;
        this.drawerLeftFade = true;
        this.refreshFloatingBarClean();
        if (!animatedClose) {
          this.syncVideoRect();
        }
      }, DRAWER_OUT_MS);
    },

    onToggleImmersive() {
      this.immersive = !this.immersive;
      this.clearBarTimer();
      this.barVisible = false;
      this.syncVideoRect();
    },

    applyPlaybackRate(rate) {
      const r = rate >= 1.5 ? 2 : 1;
      if (typeof player.setRateSync === 'function') {
        player.setRateSync(r);
      } else if (typeof player.setRate === 'function') {
        player.setRate(r).catch(() => {});
      }
    },

    _canTriggerSpeed2x() {
      const hasModal = !!(
        (this.loginModal && this.loginModal.visible) ||
        (this.cmtImgViewer && this.cmtImgViewer.visible) ||
        this.sponsorModalVisible ||
        this.showModePicker ||
        this.showNetworkNotice ||
        this.bootSplash ||
        (this.isPortraitMode && this.ptSubPage)
      );
      return canUseSpeed2x({
        mode: this.mode,
        itemId: this.curItem && this.curItem.id,
        isImages: !!(this.curItem && this.curItem.isImages),
        playState: this.play && this.play.state,
        hasModal: hasModal
      });
    },

    _syncSpeed2xState(st) {
      if (!st) return;
      if (this.speed2xActive !== !!st.active) this.speed2xActive = !!st.active;
      if (this.speed2xPressing !== !!st.pressing) this.speed2xPressing = !!st.pressing;
      if (this.speed2xLocked !== !!st.locked) this.speed2xLocked = !!st.locked;
      if (this.speed2xSlideReady !== !!st.slideReady) this.speed2xSlideReady = !!st.slideReady;
      const nextMode = st.pressMode || '';
      if (this.speed2xPressMode !== nextMode) this.speed2xPressMode = nextMode;
    },

    _shouldSuppressSpeedClick() {
      return !!(this._speedGesture && this._speedGesture.isClickSuppressed());
    },

    resetSpeed2x(opts) {
      if (this._speedGesture) {
        this._speedGesture.reset(opts);
      } else {
        this._syncSpeed2xState({
          active: false,
          pressing: false,
          locked: false,
          slideReady: false,
          pressMode: ''
        });
      }
    },

    onSpeedOnlyTS(e) {
      if (this._speedGesture) this._speedGesture.onTouchStart(e);
    },

    onSpeedOnlyTM(e) {
      if (this._speedGesture) this._speedGesture.onTouchMove(e);
    },

    onSpeedOnlyTE(e) {
      if (this._speedGesture) this._speedGesture.onTouchEnd(e);
    },

    onSpeedOnlyTC() {
      if (this._speedGesture) this._speedGesture.onTouchCancel();
    },

    onSheetVideoTap() {
      if (this._shouldSuppressSpeedClick()) return;
      this.onCloseDrawer();
    },

    onClickPlayPrev() {
      if (this._shouldSuppressSpeedClick()) return;
      this.onPlayPrev();
    },

    onClickPlayNext() {
      if (this._shouldSuppressSpeedClick()) return;
      this.onPlayNext();
    },

    onStageTS(e) {
      const ts = (e && e.changedTouches) || [];
      if (ts.length > 0) {
        this._stageStartX = Number(ts[0].pageX) || 0;
        this._stageStartY = Number(ts[0].pageY) || 0;
        this._stageSwiped = false;
      }
      if (this._speedGesture) this._speedGesture.onTouchStart(e);
    },

    onStageTM(e) {
      if (this._speedGesture) this._speedGesture.onTouchMove(e);
    },

    onStageTC() {
      if (this._speedGesture) this._speedGesture.onTouchCancel();
    },

    onStageTE(e) {
      if (this._speedGesture) {
        const sp = this._speedGesture.onTouchEnd(e);
        if (sp && sp.handled) {
          this._stageSwiped = true;
          this.clearTapTimer();
          return;
        }
      }
      const ts = (e && e.changedTouches) || [];
      if (ts.length === 0) return;
      const now = Date.now();
      if (now - (this._lastSwipeAt || 0) < 220) return;
      const endX = Number(ts[0].pageX);
      const endY = Number(ts[0].pageY);
      if (!isFinite(endY)) return;
      const dx = isFinite(endX) ? (endX - this._stageStartX) : 0;
      const dy = endY - this._stageStartY;
      if (Math.abs(dy) >= 38 && Math.abs(dy) >= Math.abs(dx)) {
        this._stageSwiped = true;
        this._lastSwipeAt = now;
        this.clearTapTimer();
        this.clearBarTimer();
        this.barVisible = false;
        if (dy < 0) this.onPlayNext();
        else this.onPlayPrev();
        return;
      }
      if (this.curItem && this.curItem.isImages && Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy)) {
        this._stageSwiped = true;
        this._lastSwipeAt = now;
        this.clearTapTimer();
        if (dx < 0) this.onPhotoNext();
        else this.onPhotoPrev();
        return;
      }
      if (!this.immersive && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy)) {
        this._stageSwiped = true;
        this._lastSwipeAt = now;
        this.clearTapTimer();
        if (dx < 0 && !this.drawerOpen) {
          this.openDrawer();
        } else if (dx > 0 && this.drawerOpen) {
          this.onCloseDrawer();
        }
      }
    },

    onStageTap() {
      if (this._shouldSuppressSpeedClick()) {
        this._stageSwiped = false;
        return;
      }
      const now = Date.now();
      if (this._stageSwiped || (now - (this._lastSwipeAt || 0) < 320)) {
        this._stageSwiped = false;
        return;
      }
      if (this.play.state === 'loading' || this.play.state === 'error') return;
      if (now - (this._lastTapAt || 0) < DUP_TAP_MS) return;
      this._lastTapAt = now;

      if (this._tapTimer) {
        clearTimeout(this._tapTimer);
        this._tapTimer = 0;
        this.onTogglePlayPause();
        return;
      }
      this._tapTimer = setTimeout(() => {
        this._tapTimer = 0;
        this.toggleBarVisible();
      }, DOUBLE_TAP_MS);
    },

    onPlayPrev() {
      if (this.playlist.length === 0) return;
      const nextIdx = this.playlistIdx > 0 ? this.playlistIdx - 1 : 0;
      if (nextIdx === this.playlistIdx) {
        this.showToast('已经是第一条了');
        return;
      }
      this.playlistIdx = nextIdx;
      if (!this.playFromSub && this.tab === 'feed') this.feedPlayIdx = nextIdx;
      else if (!this.playFromSub && this.tab === 'follow') this.followPlayIdx = nextIdx;
      this.playItem(this.playlist[nextIdx], 0, 'prev');
    },

    async onPlayNext() {
      if (this.playlist.length === 0) return;
      if (this.playlistIdx + 1 >= this.playlist.length) {
        if (!this.playFromSub && this.tab === 'follow') {
          if (this.followHasMore) {
            this.showToast('加载更多关注…');
            await this.loadFollowFeed(false);
            if (this._isBackground || this._unloaded) return;
            this.playlist = this.followItems.slice();
          }
        } else if (!this.playFromSub && this.tab === 'feed') {
          this.showToast('加载更多推荐…');
          await this.loadFeed(false);
          if (this._isBackground || this._unloaded) return;
          this.playlist = this.feedItems.slice();
        }
        if (this.playlistIdx + 1 >= this.playlist.length) {
          this.showToast('没有更多视频了');
          return;
        }
      }
      this.playlistIdx = this.playlistIdx + 1;
      if (!this.playFromSub && this.tab === 'feed') this.feedPlayIdx = this.playlistIdx;
      else if (!this.playFromSub && this.tab === 'follow') this.followPlayIdx = this.playlistIdx;
      this.playItem(this.playlist[this.playlistIdx], 0, 'next');
    },

    onPtStageTS(e) {
      const ts = (e && e.changedTouches) || [];
      if (ts.length > 0) {
        this._ptStartX = Number(ts[0].pageX) || 0;
        this._ptStartY = Number(ts[0].pageY) || 0;
        this._ptSwiped = false;
      }
      if (this._speedGesture) this._speedGesture.onTouchStart(e);
    },

    onPtStageTM(e) {
      if (this._speedGesture) this._speedGesture.onTouchMove(e);
    },

    onPtStageTC() {
      if (this._speedGesture) this._speedGesture.onTouchCancel();
    },

    onPtStageTE(e) {
      if (this._speedGesture) {
        const sp = this._speedGesture.onTouchEnd(e);
        if (sp && sp.handled) {
          this._ptSwiped = true;
          this.clearPtTapTimer();
          return;
        }
      }
      const ts = (e && e.changedTouches) || [];
      if (ts.length === 0) return;
      const now = Date.now();
      if (now - (this._ptLastSwipeAt || 0) < 220) return;
      const endX = Number(ts[0].pageX);
      const endY = Number(ts[0].pageY);
      if (!isFinite(endY) && !isFinite(endX)) return;
      const dx = isFinite(endX) ? (endX - this._ptStartX) : 0;
      const dy = isFinite(endY) ? (endY - this._ptStartY) : 0;
      if (Math.abs(dy) >= 34 && Math.abs(dy) >= Math.abs(dx)) {
        this._ptSwiped = true;
        this._ptLastSwipeAt = now;
        this.clearPtTapTimer();
        this.clearBarTimer();
        this.barVisible = false;
        if (dy < 0) this.onPlayNext();
        else this.onPlayPrev();
        return;
      }
      if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy) && this.curItem && this.curItem.isImages) {
        this._ptSwiped = true;
        this._ptLastSwipeAt = now;
        this.clearPtTapTimer();
        if (dx < 0) this.onPhotoNext();
        else this.onPhotoPrev();
      }
    },

    onPtStageTap() {
      if (this._shouldSuppressSpeedClick()) {
        this._ptSwiped = false;
        return;
      }
      const now = Date.now();
      if (this._ptSwiped || (now - (this._ptLastSwipeAt || 0) < 320)) {
        this._ptSwiped = false;
        return;
      }
      if (this.play.state === 'loading' || this.play.state === 'error') return;
      if (now - (this._ptLastTapAt || 0) < DUP_TAP_MS) return;
      this._ptLastTapAt = now;

      if (this._ptTapTimer) {
        clearTimeout(this._ptTapTimer);
        this._ptTapTimer = 0;
        this.onTogglePlayPause();
        return;
      }
      this._ptTapTimer = setTimeout(() => {
        this._ptTapTimer = 0;
        if (this.curItem && this.curItem.isImages) return;
        this.toggleBarVisible();
      }, DOUBLE_TAP_MS);
    },

    selectPtTab(id) {
      this.ptSubPage = '';
      this.selectTab(id);
    },

    onOpenPtSetting() {
      this._stopChatLivePoll();
      this._stopMsgListPoll();
      if (this.mode === 'play') {
        this.stopPlaybackForBrowse();
      }
      this.bootSplash = false;
      this._prevMode = this.mode;
      this._prevTab = this.tab;
      this.ptSubPage = 'setting';
      this.refreshQuickShadeStatus();
    },

    onOpenPtSearch() {
      this._stopChatLivePoll();
      this._stopMsgListPoll();
      if (this.mode === 'play') {
        this.stopPlaybackForBrowse();
      }
      this.bootSplash = false;
      this._prevMode = this.mode;
      this._prevTab = this.tab;
      this.ptSubPage = 'search';
      if (this.searchHotWords.length === 0 || this.searchSuggestWords.length === 0) {
        this.loadSearchHome(false);
      }
    },

    onBackPtSearch() {
      if (this.searchView === 'result') {
        this.searchView = 'home';
        this.searchNeedLogin = false;
        this.searchError = '';
        return;
      }
      this.onClosePtSubPage();
    },

    onClosePtSubPage() {
      this.ptSubPage = '';
      if (this.tab === 'feed' || this.tab === 'follow') {
        this.selectTab(this.tab);
      } else {
        this.mode = 'browse';
        if (this.tab === 'msg' && this.loggedIn) {
          this._pollConversationListSilent(true);
          this._startMsgListPoll();
        }
      }
    },

    onSelectPtConv(conv) {
      if (!conv) return;
      this._stopMsgListPoll();
      this.ptSubPage = 'chat';
      this.selectConversation(conv);
    },

    onClosePtChat() {
      this._stopChatLivePoll();
      this.onCloseMsgEmoji();
      this.ptSubPage = '';
      this.tab = 'msg';
      this.mode = 'browse';
      if (this.loggedIn) {
        this._pollConversationListSilent(true);
        this._startMsgListPoll();
      }
    },

    onRefreshPtChat() {
      if (this.activeConv) this.selectConversation(this.activeConv);
    },

    onOpenChatVideo(m) {
      this.onPlayImVideo(m);
    },

    onOpenMsgInput() {
      this.onComposeMessage();
    },

    onSendMsg() {
      this.onSendMessage();
    },

    onSendShareVideo(f) {
      this.onShareToFriend(f);
    },

    onFollowSpaceUser() {
      this.onToggleFollowAuthor();
    },

    async onOpenCommentInput() {
      const resumeItem = (this.mode === 'play' && this.curItem && this.curItem.id && !this.curItem.isImages && this.play && (this.play.session || this._openingPlay))
        ? Object.assign({}, this.curItem)
        : null;
      const resumePos = this.currentPlayPosMs();
      if (resumeItem) {
        // Release hardware KMS plane before opening system IME so video never covers keyboard
        this.gen++;
        this._openingPlay = false;
        this.stopPoll();
        this.clearBarTimer();
        player.stopSync();
        this.play = Object.assign({}, this.play, { state: 'idle', session: null });
        closeSession(this.makeCtx(this.gen));
      }
      this._imBusy = true;
      try {
        const r = await input.open({ value: this.cmtDraft || '', placeholder: '说点什么…', maxlength: 120 });
        if (r && r.confirmed) {
          this.cmtDraft = String(r.text || '').trim();
        }
      } finally {
        this._imBusy = false;
        if (resumeItem && this.mode === 'play') {
          const latest = (this.curItem && this.curItem.id === resumeItem.id) ? this.curItem : resumeItem;
          this.playItem(latest, resumePos);
        }
      }
    },

    onSendComment() {
      if (!String(this.cmtDraft || '').trim()) {
        this.onOpenCommentInput();
        return;
      }
      this.showToast('暂不支持发布评论');
    },

    async onCyclePlayQuality() {
      const next = nextQuality(this.settings.quality);
      this.settings = Object.assign({}, this.settings, { quality: next });
      await saveVideoSettings(this.settings);
      this.showToast('清晰度 ' + next.toUpperCase());
      if (this.mode === 'play' && this.curItem && this.curItem.id && !this.curItem.isImages) {
        const pos = this.currentPlayPosMs();
        this.playItem(this.curItem, pos);
      }
    },

    async onExitPlay() {
      if (this._shouldSuppressSpeedClick()) return;
      this.stopPlaybackForBrowse();
      this.playFromSub = false;
      this.mode = this._prevMode || 'browse';
      if (this.isPortraitMode && this._prevMode === 'space') {
        this.ptSubPage = 'space';
        return;
      }
      if (this.mode === 'browse' && this._prevTab) {
        this.tab = this._prevTab;
        if (this.isPortraitMode && this.tab === 'search') {
          this.ptSubPage = 'search';
        } else if (this.isPortraitMode && this.tab === 'msg' && this.activeConvId) {
          this.ptSubPage = 'chat';
          if (this.loggedIn && this.activeConv) {
            this._pollActiveChatMessages(this.activeConv, this._msgSelectGen || 0);
            this._startChatLivePoll(this.activeConv, this._msgSelectGen || 0);
          }
        } else if (this.tab === 'msg') {
          if (this.msgItems.length > 0) this.scrollMsgToBottom(this._msgSelectGen);
          if (this.loggedIn) {
            this._pollConversationListSilent(true);
            this._startMsgListPoll();
            if (!this.isPortraitMode && this.activeConv) {
              this._pollActiveChatMessages(this.activeConv, this._msgSelectGen || 0);
              this._startChatLivePoll(this.activeConv, this._msgSelectGen || 0);
            }
          }
        }
      }
    },

    /* ---------------- COMMENTS & RELATED ---------------- */
    ensureEmojiMap() {
      if (this._emojiMap && Object.keys(this._emojiMap).length > 0) {
        return Promise.resolve(this._emojiMap);
      }
      if (this._emojiLoadPromise) {
        return this._emojiLoadPromise;
      }
      const self = this;
      const p = this.client.getEmojiList().then(function (res) {
        const mapped = buildEmojiMap(res);
        const cnt = mapped ? Object.keys(mapped).length : 0;
        if (cnt > 0) {
          self._emojiMap = mapped;
          return mapped;
        }
        self._emojiLoadPromise = null;
        logWarn('[douyin] emoji list returned 0 entries');
        return {};
      }).catch(function (e) {
        self._emojiLoadPromise = null;
        logWarn('[douyin] emoji list err: ' + ((e && e.message) || e));
        return {};
      });
      this._emojiLoadPromise = p;
      return p;
    },

    _applyCachedCommentMedia(resolvedMap) {
      if (!resolvedMap || typeof resolvedMap !== 'object') return;
      const keys = Object.keys(resolvedMap);
      if (keys.length === 0) return;

      function patchOne(c) {
        if (!c || typeof c !== 'object') return c;
        let changed = false;
        let nextTokens = c.tokens;
        if (Array.isArray(c.tokens) && c.tokens.length > 0) {
          let tokChanged = false;
          const mappedTokens = new Array(c.tokens.length);
          for (let i = 0; i < c.tokens.length; i++) {
            const tk = c.tokens[i];
            if (tk && tk.type === 'emoji' && tk.key && !tk.src && resolvedMap[tk.key]) {
              mappedTokens[i] = Object.assign({}, tk, { src: resolvedMap[tk.key] });
              tokChanged = true;
            } else {
              mappedTokens[i] = tk;
            }
          }
          if (tokChanged) {
            nextTokens = mappedTokens;
            changed = true;
          }
        }
        let nextStickerSrc = c.stickerSrc;
        if (c.stickerKey && !c.stickerSrc && resolvedMap[c.stickerKey]) {
          nextStickerSrc = resolvedMap[c.stickerKey];
          changed = true;
        }
        let nextImages = c.images;
        if (Array.isArray(c.images) && c.images.length > 0) {
          let imgChanged = false;
          const mappedImages = new Array(c.images.length);
          for (let i = 0; i < c.images.length; i++) {
            const im = c.images[i];
            if (im && im.key && !im.src && resolvedMap[im.key]) {
              mappedImages[i] = Object.assign({}, im, { src: resolvedMap[im.key] });
              imgChanged = true;
            } else {
              mappedImages[i] = im;
            }
          }
          if (imgChanged) {
            nextImages = mappedImages;
            changed = true;
          }
        }
        let nextReplies = c.replies;
        if (Array.isArray(c.replies) && c.replies.length > 0) {
          let repChanged = false;
          const mappedReplies = new Array(c.replies.length);
          for (let i = 0; i < c.replies.length; i++) {
            const nr = patchOne(c.replies[i]);
            mappedReplies[i] = nr;
            if (nr !== c.replies[i]) repChanged = true;
          }
          if (repChanged) {
            nextReplies = mappedReplies;
            changed = true;
          }
        }
        if (!changed) return c;
        return Object.assign({}, c, {
          tokens: nextTokens,
          stickerSrc: nextStickerSrc,
          images: nextImages,
          replies: nextReplies
        });
      }

      const list = Array.isArray(this.comments) ? this.comments : [];
      if (list.length === 0) return;
      let anyChanged = false;
      const nextComments = new Array(list.length);
      for (let i = 0; i < list.length; i++) {
        const nc = patchOne(list[i]);
        nextComments[i] = nc;
        if (nc !== list[i]) anyChanged = true;
      }
      if (anyChanged) {
        this.comments = nextComments;
      }
    },

    async hydrateCommentMedia(commentList, myGen) {
      if (!Array.isArray(commentList) || commentList.length === 0) return;
      const seen = {};
      const tasks = [];
      for (let i = 0; i < commentList.length; i++) {
        const c = commentList[i];
        if (!c || typeof c !== 'object') continue;
        if (Array.isArray(c.tokens)) {
          for (let j = 0; j < c.tokens.length; j++) {
            const tk = c.tokens[j];
            if (tk && tk.type === 'emoji' && tk.url && tk.key && !tk.src && !seen[tk.key]) {
              seen[tk.key] = true;
              tasks.push({ key: tk.key, url: tk.url });
            }
          }
        }
        if (c.stickerNeedsCache && c.stickerUrl && c.stickerKey && !c.stickerSrc && !seen[c.stickerKey]) {
          seen[c.stickerKey] = true;
          tasks.push({ key: c.stickerKey, url: c.stickerUrl });
        }
        if (Array.isArray(c.images)) {
          for (let j = 0; j < c.images.length; j++) {
            const im = c.images[j];
            if (im && im.needsCache && im.url && im.key && !im.src && !seen[im.key]) {
              seen[im.key] = true;
              tasks.push({ key: im.key, url: im.url });
            }
          }
        }
      }
      if (tasks.length === 0) return;

      const BATCH = 4;
      let pendingResolved = {};
      let pendingCount = 0;
      let lastFlushAt = Date.now();
      for (let i = 0; i < tasks.length; i += BATCH) {
        if (this.gen !== myGen) return;
        if (!(this.drawerOpen && !this.drawerClosing && this.drawerMode === 'cmt')) return;
        const slice = tasks.slice(i, i + BATCH);
        const results = await Promise.all(slice.map(function (t) {
          return cacheRemoteImage(t.url, t.key).then(function (localSrc) {
            return { key: t.key, src: localSrc || '' };
          }).catch(function () {
            return { key: t.key, src: '' };
          });
        }));
        if (this.gen !== myGen) return;
        for (let j = 0; j < results.length; j++) {
          if (results[j] && results[j].src) {
            pendingResolved[results[j].key] = results[j].src;
            pendingCount++;
          }
        }
        const now = Date.now();
        if (pendingCount > 0 && (now - lastFlushAt >= 450 || i + BATCH >= tasks.length)) {
          this._applyCachedCommentMedia(pendingResolved);
          pendingResolved = {};
          pendingCount = 0;
          lastFlushAt = now;
        }
      }
      if (pendingCount > 0 && this.gen === myGen) {
        this._applyCachedCommentMedia(pendingResolved);
      }
    },

    async loadComments(awemeId, reset, myGen) {
      if (this.cmtLoading && !reset) return;
      this.cmtLoading = true;
      this.cmtError = '';
      if (reset) {
        this.cmtCursor = 0;
        this.comments = [];
      }
      try {
        const res = await this.client.getComments(awemeId, { cursor: this.cmtCursor, count: 15 });
        if (this.gen !== myGen) return;
        const emojiMap = (this._emojiMap && Object.keys(this._emojiMap).length > 0)
          ? this._emojiMap
          : (await this.ensureEmojiMap());
        if (this.gen !== myGen) return;
        const list = (res && Array.isArray(res.comments)) ? res.comments : [];
        const norm = [];
        for (let i = 0; i < list.length; i++) {
          const c = normalizeComment(list[i], { emojiMap: emojiMap, lookupCache: getCachedImagePath });
          if (c) norm.push(c);
        }
        const mergedComments = reset ? norm : this.comments.concat(norm);
        const cappedComments = mergedComments.length > MAX_COMMENTS
          ? mergedComments.slice(0, MAX_COMMENTS)
          : mergedComments;
        this.comments = cappedComments;
        this.cmtCursor = Number(res && res.cursor) || 0;
        this.cmtHasMore = !!(res && res.has_more) && mergedComments.length < MAX_COMMENTS;
        if (res && typeof res.total === 'number' && res.total > 0) this.cmtTotal = res.total;
        this.hydrateCommentMedia(reset ? cappedComments : norm, myGen);
      } catch (e) {
        if (this.gen !== myGen) return;
        this.cmtError = (e && e.message) || '评论加载失败';
      } finally {
        if (this.gen === myGen) this.cmtLoading = false;
      }
    },

    loadMoreComments() {
      if (!this.curItem.id) return;
      this.loadComments(this.curItem.id, false, this.gen);
    },

    async onToggleCommentReplies(cmt) {
      if (cmt.repliesOpen) {
        cmt.repliesOpen = false;
        this.comments = this.comments.slice();
        return;
      }
      if (cmt.replies.length > 0) {
        cmt.repliesOpen = true;
        this.comments = this.comments.slice();
        return;
      }
      cmt.repliesLoading = true;
      this.comments = this.comments.slice();
      const myGen = this.gen;
      try {
        const res = await this.client.getCommentReplies(this.curItem.id, cmt.cid, { cursor: 0, count: 10 });
        if (this.gen !== myGen) return;
        const emojiMap = (this._emojiMap && Object.keys(this._emojiMap).length > 0)
          ? this._emojiMap
          : (await this.ensureEmojiMap());
        if (this.gen !== myGen) return;
        const list = (res && Array.isArray(res.comments)) ? res.comments : [];
        const norm = [];
        for (let i = 0; i < list.length; i++) {
          const r = normalizeComment(list[i], { emojiMap: emojiMap, lookupCache: getCachedImagePath });
          if (r) norm.push(r);
        }
        cmt.replies = norm;
        cmt.repliesOpen = true;
        this.hydrateCommentMedia(norm, myGen);
      } catch (e) {
        this.showToast('回复加载失败');
      } finally {
        cmt.repliesLoading = false;
        this.comments = this.comments.slice();
      }
    },

    async onSwitchRelatedTab() {
      this.rightTab = 'rel';
      if (this.relatedItems.length > 0 || !this.curItem.id) return;
      this.relLoading = true;
      const myGen = this.gen;
      try {
        const res = await this.client.getRelatedFeed(this.curItem.id, { count: 10 });
        if (this.gen !== myGen) return;
        const list = (res && Array.isArray(res.aweme_list)) ? res.aweme_list : [];
        const norm = [];
        for (let i = 0; i < list.length; i++) {
          const it = normalizeAweme(list[i]);
          if (it) norm.push(it);
        }
        this.relatedItems = norm;
      } catch (e) {
        this.showToast('相关推荐加载失败');
      } finally {
        if (this.gen === myGen) this.relLoading = false;
      }
    },

    onPlayRelatedItem(idx) {
      this.playlist = this.relatedItems.slice();
      this.playlistIdx = idx;
      this.playItem(this.playlist[idx]);
    },

    /* ---------------- INTERACTIONS ---------------- */
    syncItemState(awemeId, patch) {
      if (!awemeId) return;
      if (this.curItem && this.curItem.id === awemeId) {
        this.curItem = Object.assign({}, this.curItem, patch);
      }
      const lists = [this.playlist, this.feedItems, this.searchVideoItems, this.followItems, this.relatedItems];
      for (let k = 0; k < lists.length; k++) {
        const arr = lists[k];
        if (!Array.isArray(arr)) continue;
        for (let i = 0; i < arr.length; i++) {
          if (arr[i] && arr[i].id === awemeId) {
            arr[i] = Object.assign({}, arr[i], patch);
          }
        }
      }
    },

    syncAuthorFollow(secUid, followed) {
      if (!secUid) return;
      if (this.curItem && this.curItem.authorSecUid === secUid) {
        this.curItem = Object.assign({}, this.curItem, { followed: !!followed });
      }
      if (this.space && this.space.user && this.space.user.secUid === secUid) {
        this.space = Object.assign({}, this.space, {
          user: Object.assign({}, this.space.user, { followed: !!followed })
        });
      }
      const lists = [this.playlist, this.feedItems, this.searchVideoItems, this.followItems, this.relatedItems];
      for (let k = 0; k < lists.length; k++) {
        const arr = lists[k];
        if (!Array.isArray(arr)) continue;
        for (let i = 0; i < arr.length; i++) {
          if (arr[i] && arr[i].authorSecUid === secUid) {
            arr[i] = Object.assign({}, arr[i], { followed: !!followed });
          }
        }
      }
      if (Array.isArray(this.searchUserItems) && this.searchUserItems.length > 0) {
        this.searchUserItems = this.searchUserItems.map(function (u) {
          return (u && u.secUid === secUid) ? Object.assign({}, u, { followed: !!followed }) : u;
        });
      }
    },

    openActionMfa(title, decision, pendingAction) {
      this._actionResumeItem = null;
      this._actionResumePos = 0;
      if (this.mode === 'play') {
        this._actionResumeItem = this.curItem && this.curItem.id ? this.curItem : null;
        this._actionResumePos = this.currentPlayPosMs();
        this.stopPlaybackForBrowse();
      }
      this.loginModal = {
        visible: true,
        step: 'mfa',
        mfaMode: 'action',
        mfaTitle: title || '安全验证',
        mfaWay: '',
        mfaType: '',
        qrPath: '',
        statusText: '触发安全验证，请点击发送短信验证码',
        hintText: '验证通过后将自动完成操作',
        smsCode: '',
        smsDisplay: '______',
        verifyCtx: decision || {},
        pendingAction: pendingAction || null
      };
    },

    async executeDigg(awemeId, next, verifyTicket, targetItem) {
      const itemRef = targetItem || (this.curItem && this.curItem.id === awemeId ? this.curItem : null);
      const base = itemRef ? (Number(itemRef.diggCount) || 0) : 0;
      const r = await this.client.diggAweme(awemeId, {
        diggType: next,
        selfUid: this.selfUser.uid,
        verifyTicket: verifyTicket || ''
      });
      if (r && r.ok) {
        const cnt = Math.max(0, base + (next === 1 ? 1 : -1));
        this.syncItemState(awemeId, { liked: next === 1, diggCount: cnt, diggText: formatCount(cnt) });
        saveCookiesDebounced(this.client.exportCookies());
        this.showToast(next === 1 ? '已点赞' : '已取消点赞');
        return true;
      }
      if (r && r.needMfa && r.verifyDecision && !verifyTicket) {
        this.openActionMfa('安全验证（点赞）', r.verifyDecision, (ticket) => this.executeDigg(awemeId, next, ticket, itemRef));
        return false;
      }
      logWarn('[douyin] digg fail status=' + (r && r.status_code) + ' http=' + (r && r.httpStatus));
      this.showToast((r && r.status_msg) || '点赞操作失败');
      return false;
    },

    async onToggleDigg() {
      if (this._shouldSuppressSpeedClick()) return;
      if (!this.loggedIn) {
        this.showToast('请先扫码登录');
        return;
      }
      if (!this.curItem || !this.curItem.id) return;
      const targetItem = Object.assign({}, this.curItem);
      const next = targetItem.liked ? 0 : 1;
      try {
        await this.executeDigg(targetItem.id, next, '', targetItem);
      } catch (e) {
        logWarn('[douyin] digg err: ' + ((e && e.message) || e));
        this.showToast('点赞请求失败');
      }
    },

    async executeCollect(awemeId, next, verifyTicket, targetItem) {
      const itemRef = targetItem || (this.curItem && this.curItem.id === awemeId ? this.curItem : null);
      const base = itemRef ? (Number(itemRef.collectCount) || 0) : 0;
      const r = await this.client.collectAweme(awemeId, {
        action: next,
        selfUid: this.selfUser.uid,
        verifyTicket: verifyTicket || ''
      });
      if (r && r.ok) {
        const cnt = Math.max(0, base + (next === 1 ? 1 : -1));
        this.syncItemState(awemeId, { collected: next === 1, collectCount: cnt, collectText: formatCount(cnt) });
        saveCookiesDebounced(this.client.exportCookies());
        this.showToast(next === 1 ? '已收藏' : '已取消收藏');
        return true;
      }
      if (r && r.needMfa && r.verifyDecision && !verifyTicket) {
        this.openActionMfa('安全验证（收藏）', r.verifyDecision, (ticket) => this.executeCollect(awemeId, next, ticket, itemRef));
        return false;
      }
      logWarn('[douyin] collect fail status=' + (r && r.status_code) + ' http=' + (r && r.httpStatus));
      this.showToast((r && r.status_msg) || '收藏操作失败');
      return false;
    },

    async onToggleCollect() {
      if (this._shouldSuppressSpeedClick()) return;
      if (!this.loggedIn) {
        this.showToast('请先扫码登录');
        return;
      }
      if (!this.curItem || !this.curItem.id) return;
      const targetItem = Object.assign({}, this.curItem);
      const next = targetItem.collected ? 0 : 1;
      try {
        await this.executeCollect(targetItem.id, next, '', targetItem);
      } catch (e) {
        logWarn('[douyin] collect err: ' + ((e && e.message) || e));
        this.showToast('收藏请求失败');
      }
    },

    async executeFollow(userId, secUserId, next, verifyTicket) {
      const r = await this.client.followUser({
        userId: userId,
        secUserId: secUserId,
        actionType: next,
        selfUid: this.selfUser.uid,
        verifyTicket: verifyTicket || ''
      });
      if (r && r.ok) {
        this.syncAuthorFollow(secUserId, next === 1);
        saveCookiesDebounced(this.client.exportCookies());
        this.showToast(next === 1 ? '已关注' : '已取消关注');
        return true;
      }
      if (r && r.needMfa && r.verifyDecision && !verifyTicket) {
        this.openActionMfa('安全验证（关注）', r.verifyDecision, (ticket) => this.executeFollow(userId, secUserId, next, ticket));
        return false;
      }
      logWarn('[douyin] follow fail status=' + (r && r.status_code) + ' http=' + (r && r.httpStatus) + ' mfa=' + (r && r.needMfa ? 1 : 0));
      this.showToast((r && r.status_msg) || '触发风控，请验证后重试');
      return false;
    },

    async onFollowCurrent() {
      if (this._shouldSuppressSpeedClick()) return;
      if (!this.loggedIn) {
        this.showToast('请先扫码登录');
        return;
      }
      if (!this.curItem || !this.curItem.authorSecUid) return;
      const next = this.curItem.followed ? 0 : 1;
      try {
        await this.executeFollow(this.curItem.authorUid, this.curItem.authorSecUid, next, '');
      } catch (e) {
        logWarn('[douyin] follow err: ' + ((e && e.message) || e));
        this.showToast('关注请求失败');
      }
    },

    onOpenCurrentAuthor() {
      if (this._shouldSuppressSpeedClick()) return;
      if (!this.curItem.authorSecUid) return;
      const secUid = this.curItem.authorSecUid;
      const uid = this.curItem.authorUid;
      const seedUser = Object.assign({}, emptyUser(), {
        uid: uid || '',
        secUid: secUid,
        nickname: this.curItem.authorName || '',
        sNick: clipText(this.curItem.authorName || '', 12),
        avatar: this.curItem.authorAvatar || '',
        followed: !!this.curItem.followed
      });
      this.stopPlaybackForBrowse();
      this.openAuthorSpace(secUid, uid, seedUser, 'play');
    },

    /* ---------------- AUTHOR SPACE ---------------- */
    async openAuthorSpace(secUid, uid, seedUser, returnMode) {
      if (!secUid) return;
      if (this._spaceCloseTimer) {
        clearTimeout(this._spaceCloseTimer);
        this._spaceCloseTimer = 0;
      }
      if (this._msgScrollTimer) {
        clearTimeout(this._msgScrollTimer);
        this._msgScrollTimer = 0;
      }
      if (this._msgReadyTimer) {
        clearTimeout(this._msgReadyTimer);
        this._msgReadyTimer = 0;
      }
      this._stopChatLivePoll();
      this._stopMsgListPoll();
      this._spaceReturnMode = returnMode || 'browse';
      this._spacePrevSub = this.ptSubPage || '';
      this.spaceClosing = false;
      this.spaceAnimKey++;
      this.mode = 'space';
      if (this.isPortraitMode) this.ptSubPage = 'space';
      this.space = {
        secUid: secUid,
        uid: uid || '',
        user: seedUser ? Object.assign({}, emptyUser(), seedUser) : emptyUser(),
        posts: [],
        cursor: 0,
        hasMore: false,
        loading: true,
        statusText: '加载中…'
      };
      this.refreshAuthorSpace();
    },

    async refreshAuthorSpace() {
      const secUid = this.space.secUid;
      if (!secUid) return;
      const reqGen = ++this._authorReqGen;
      this.space = Object.assign({}, this.space, { loading: true, statusText: '加载中…' });
      try {
        const pr = await this.client.getUserProfile(secUid);
        if (this._authorReqGen !== reqGen) return;
        const u = pr && pr.user ? normalizeUser(pr.user) : emptyUser();
        this.space = Object.assign({}, this.space, { user: u });
      } catch (e) {
        if (this._authorReqGen !== reqGen) return;
      }
      try {
        const res = await this.client.getUserPosts(secUid, { maxCursor: 0, count: 16 });
        if (this._authorReqGen !== reqGen) return;
        const list = (res && Array.isArray(res.aweme_list)) ? res.aweme_list : [];
        const norm = [];
        for (let i = 0; i < list.length; i++) {
          const it = normalizeAweme(list[i]);
          if (it) norm.push(it);
        }
        this.space = Object.assign({}, this.space, {
          posts: norm,
          cursor: Number(res && res.max_cursor) || 0,
          hasMore: !!(res && res.has_more),
          loading: false,
          statusText: norm.length > 0 ? ('共 ' + norm.length + ' 个') : '暂无作品'
        });
        saveCookiesDebounced(this.client.exportCookies());
      } catch (e) {
        if (this._authorReqGen !== reqGen) return;
        const msg = (e && e.message) || '加载失败';
        logWarn('[douyin] author posts err: ' + msg);
        this.space = Object.assign({}, this.space, {
          loading: false,
          statusText: this.loggedIn ? '加载失败，请重试' : '暂无权限或需登录'
        });
      }
    },

    async loadMoreAuthorPosts() {
      if (this.space.loading || !this.space.hasMore) return;
      const reqGen = this._authorReqGen;
      const secUid = this.space.secUid;
      this.space = Object.assign({}, this.space, { loading: true });
      try {
        const res = await this.client.getUserPosts(secUid, { maxCursor: this.space.cursor, count: 16 });
        if (this._authorReqGen !== reqGen) return;
        const list = (res && Array.isArray(res.aweme_list)) ? res.aweme_list : [];
        const norm = [];
        for (let i = 0; i < list.length; i++) {
          const it = normalizeAweme(list[i]);
          if (it) norm.push(it);
        }
        this.space = Object.assign({}, this.space, {
          posts: this.space.posts.concat(norm),
          cursor: Number(res && res.max_cursor) || 0,
          hasMore: !!(res && res.has_more),
          loading: false
        });
      } catch (e) {
        if (this._authorReqGen !== reqGen) return;
        this.space = Object.assign({}, this.space, { loading: false });
      }
    },

    async onToggleFollowAuthor() {
      if (!this.loggedIn) {
        this.showToast('请先扫码登录');
        return;
      }
      const u = this.space.user;
      if (!u || !u.secUid) return;
      const next = u.followed ? 0 : 1;
      try {
        await this.executeFollow(u.uid, u.secUid, next, '');
      } catch (e) {
        logWarn('[douyin] author follow err: ' + ((e && e.message) || e));
        this.showToast('关注失败');
      }
    },

    onPlaySpaceVideo(idx) {
      this._prevMode = 'space';
      this.ptSubPage = '';
      this.playFromSub = true;
      this.drawerOpen = false;
      this.playlist = this.space.posts.slice();
      this.playlistIdx = idx;
      this.playItem(this.playlist[idx]);
    },

    onBackFromSpace() {
      if (this.spaceClosing) return;
      if (this.isPortraitMode) {
        const prevSub = this._spacePrevSub || '';
        this._spacePrevSub = '';
        if (this._spaceReturnMode === 'play' && (this.tab === 'feed' || this.tab === 'follow')) {
          this.ptSubPage = '';
          this.selectTab(this.tab);
        } else {
          this.ptSubPage = prevSub;
          this.mode = 'browse';
          if (this.loggedIn && this.tab === 'msg') {
            if (prevSub === 'chat' && this.activeConv) {
              this._pollActiveChatMessages(this.activeConv, this._msgSelectGen || 0);
              this._startChatLivePoll(this.activeConv, this._msgSelectGen || 0);
            } else if (!prevSub) {
              this._pollConversationListSilent(true);
              this._startMsgListPoll();
            }
          }
        }
        return;
      }
      this.spaceClosing = true;
      this.spaceAnimKey++;
      if (this._spaceCloseTimer) clearTimeout(this._spaceCloseTimer);
      this._spaceCloseTimer = setTimeout(() => {
        this._spaceCloseTimer = 0;
        this.spaceClosing = false;
        if (this._spaceReturnMode === 'play' && (this.tab === 'feed' || this.tab === 'follow')) {
          this.selectTab(this.tab);
        } else {
          this.mode = 'browse';
          if (this.loggedIn && this.tab === 'msg') {
            this._pollConversationListSilent(true);
            this._startMsgListPoll();
            if (this.activeConv) {
              this._pollActiveChatMessages(this.activeConv, this._msgSelectGen || 0);
              this._startChatLivePoll(this.activeConv, this._msgSelectGen || 0);
            }
          }
        }
      }, SPACE_OUT_MS);
    },

    /* ---------------- MINE ---------------- */
    async refreshSelfProfile() {
      try {
        const pr = await this.client.getSelfProfile();
        if (pr && pr.user) {
          this.selfUser = normalizeUser(pr.user);
          if (this.selfUser && this.selfUser.uid) {
            saveDmMeta({ selfUid: String(this.selfUser.uid) }).catch(function () { /* non-fatal */ });
          }
        }
      } catch (e) {
        logWarn('[douyin] self profile err: ' + ((e && e.message) || e));
      }
    },

    selectMineSub(sub) {
      this.mineSub = sub;
      this.refreshMineView();
    },

    async refreshMineView() {
      const reqGen = ++this._mineReqGen;
      const targetSub = this.mineSub;
      this.mineEmptyText = '';
      if (!this.loggedIn) {
        this.mineVideoItems = [];
        this.mineUserItems = [];
        this.mineEmptyText = '请先扫码登录';
        return;
      }
      if (!this.selfUser.secUid) {
        this.mineEmptyText = '加载中…';
        await this.refreshSelfProfile();
        if (this._mineReqGen !== reqGen) return;
      }
      if (!this.selfUser.secUid) {
        this.mineVideoItems = [];
        this.mineUserItems = [];
        this.mineEmptyText = '账号资料获取失败，请重试';
        return;
      }
      this.mineEmptyText = '加载中…';
      try {
        if (targetSub === 'posts') {
          const r = await this.client.getUserPosts(this.selfUser.secUid, { maxCursor: 0, count: 16 });
          if (this._mineReqGen !== reqGen) return;
          this.mineVideoItems = (r.aweme_list || []).map(normalizeAweme).filter(Boolean);
          this.mineEmptyText = this.mineVideoItems.length === 0 ? '暂无作品' : '';
          saveCookiesDebounced(this.client.exportCookies());
        } else if (targetSub === 'favorite') {
          const r = await this.client.getUserFavorite(this.selfUser.secUid, { maxCursor: 0, count: 16 });
          if (this._mineReqGen !== reqGen) return;
          this.mineVideoItems = (r.aweme_list || []).map(normalizeAweme).filter(Boolean);
          this.mineEmptyText = this.mineVideoItems.length === 0 ? '暂无喜欢内容或已设私密' : '';
          saveCookiesDebounced(this.client.exportCookies());
        } else if (targetSub === 'collect') {
          const r = await this.client.getCollectionList({ cursor: 0, count: 12 });
          if (this._mineReqGen !== reqGen) return;
          this.mineVideoItems = (r.aweme_list || []).map(normalizeAweme).filter(Boolean);
          this.mineEmptyText = this.mineVideoItems.length === 0 ? '暂无收藏内容' : '';
          saveCookiesDebounced(this.client.exportCookies());
        } else if (targetSub === 'following') {
          const r = await this.client.getFollowingList({ userId: this.selfUser.uid, secUserId: this.selfUser.secUid, count: 30 });
          if (this._mineReqGen !== reqGen) return;
          this.mineUserItems = (r.followings || []).map(normalizeUser).filter(Boolean);
          this.mineEmptyText = this.mineUserItems.length === 0 ? '暂无关注' : '';
        } else if (targetSub === 'follower') {
          const r = await this.client.getFollowerList({ userId: this.selfUser.uid, secUserId: this.selfUser.secUid, count: 30 });
          if (this._mineReqGen !== reqGen) return;
          this.mineUserItems = (r.followers || []).map(normalizeUser).filter(Boolean);
          this.mineEmptyText = this.mineUserItems.length === 0 ? '暂无粉丝' : '';
        }
      } catch (e) {
        if (this._mineReqGen !== reqGen) return;
        this.mineEmptyText = (e && e.message) || '加载失败';
      }
    },

    onPlayMineVideo(idx) {
      this._prevMode = 'browse';
      this._prevTab = 'mine';
      this.ptSubPage = '';
      this.playFromSub = true;
      this.drawerOpen = false;
      this.playlist = this.mineVideoItems.slice();
      this.playlistIdx = idx;
      this.playItem(this.playlist[idx]);
    },

    /* ---------------- PRIVATE MESSAGES ---------------- */
    _cacheImUser(u) {
      const nu = normalizeImUser(u);
      if (!nu) return null;
      if (!this._imUserMap) this._imUserMap = {};
      if (nu.uid) this._imUserMap[nu.uid] = nu;
      if (nu.secUid) this._imUserMap[nu.secUid] = nu;
      return nu;
    },

    _lookupImUser(uid, secUid) {
      const map = this._imUserMap || {};
      if (uid && map[String(uid)]) return map[String(uid)];
      if (secUid && map[String(secUid)]) return map[String(secUid)];
      return null;
    },

    _buildConvView(c) {
      const selfUid = (this.selfUser && this.selfUser.uid) ? String(this.selfUser.uid) : '';
      const peer = resolveImPeer(c, selfUid);
      const u = peer.isGroup ? null : this._lookupImUser(peer.peerUid, peer.peerSecUid);
      const titleText = peer.isGroup
        ? clipText(peer.groupName || '群聊', 12)
        : (u ? u.displayName : (peer.peerUid ? ('好友 ' + peer.peerUid.slice(-4)) : '抖音好友'));
      const avatar = peer.isGroup ? peer.groupIcon : (u ? u.avatar : '');
      const lm = c.lastMessage || null;
      const lastText = lm ? formatImMessageText(lm.content, lm.messageType, titleText) : '无消息';
      const timeText = (lm && lm.timestampMs) ? formatTimeAgo(Math.floor(Number(lm.timestampMs) / 1000)) : '';
      const streak = parseImStreak(c);
      const sparkText = streak ? streak.text : '';
      const sparkIcon = streak ? (SPARK_ICONS[streak.iconKey] || iconSparkNormal) : '';
      const sparkCls = streak ? ('dy-spark-txt ' + streak.colorCls) : 'dy-spark-txt';
      const sparkPtCls = streak ? ('dy-pt-spark-txt ' + streak.colorCls) : 'dy-pt-spark-txt';
      const readCache = (this._imReadIndexMap && this._imReadIndexMap[c.conversationId]) || null;
      const lastMsgRead = readCache ? isConvLastMsgRead(Object.assign({}, c, { isGroup: peer.isGroup }), readCache, selfUid) : false;
      const localReadIdx = (this._imLocalReadIdxMap && this._imLocalReadIdxMap[c.conversationId]) || '';
      const activeOpen = this._isChatViewVisible() && this.activeConvId === c.conversationId;
      const hasUnread = activeOpen ? false : isConvUnread(c, selfUid, localReadIdx);
      const ptTitleMax = sparkText ? 6 : 9;
      const ptLastMax = lastMsgRead ? 12 : (hasUnread ? 13 : 15);
      return Object.assign({}, c, {
        isGroup: peer.isGroup,
        peerUid: peer.peerUid,
        peerSecUid: (u && u.secUid) || peer.peerSecUid,
        titleText: titleText,
        ptTitleText: clipText(titleText, ptTitleMax),
        avatar: avatar,
        timeText: timeText,
        lastText: lastText,
        ptLastText: clipText(lastText, ptLastMax),
        streak: streak,
        sparkText: sparkText,
        sparkIcon: sparkIcon,
        sparkCls: sparkCls,
        sparkPtCls: sparkPtCls,
        lastMsgRead: lastMsgRead,
        hasUnread: hasUnread
      });
    },

    _stopChatLivePoll() {
      if (this._msgChatPollTimer) {
        clearInterval(this._msgChatPollTimer);
        this._msgChatPollTimer = 0;
      }
      if (this._msgSentSyncTimer) {
        clearTimeout(this._msgSentSyncTimer);
        this._msgSentSyncTimer = 0;
      }
      this._chatPollTick = 0;
    },

    _stopMsgListPoll() {
      if (this._msgListPollTimer) {
        clearInterval(this._msgListPollTimer);
        this._msgListPollTimer = 0;
      }
    },

    _collectQuickShadePeerNames() {
      const merged = {};
      function putName(uid, name) {
        const id = String(uid || '').trim();
        if (!id || id.indexOf('MS4w') === 0 || id.length > 32) return;
        const n = stripEmoji(name == null ? '' : name).replace(/\s+/g, ' ').trim();
        if (isPlaceholderPeerName(n)) return;
        if (!merged[id]) {
          merged[id] = n;
        }
      }

      // 1. Live resolved IM user map (prefer unclipped remarkName || nickname)
      const userMap = this._imUserMap || {};
      const mapKeys = Object.keys(userMap);
      for (let i = 0; i < mapKeys.length; i++) {
        const u = userMap[mapKeys[i]];
        if (!u || !u.uid) continue;
        putName(u.uid, u.remarkName || u.nickname || '');
      }

      // 2. Spotlight relation cache (followings + recent share users)
      const rel = this._imRelationRes || {};
      const relLists = [];
      if (Array.isArray(rel.followings)) relLists.push(rel.followings);
      if (Array.isArray(rel.mix_recent_share_users)) relLists.push(rel.mix_recent_share_users);
      for (let li = 0; li < relLists.length; li++) {
        const arr = relLists[li];
        for (let i = 0; i < arr.length; i++) {
          const entry = arr[i];
          const u = entry && (entry.user_info || entry);
          if (!u) continue;
          putName(u.uid || u.user_id, u.remark_name || u.nickname || '');
        }
      }

      // 3. Current conversation views (excluding group chats and placeholders)
      const convs = Array.isArray(this.msgConvs) ? this.msgConvs : [];
      for (let i = 0; i < convs.length; i++) {
        const c = convs[i];
        if (!c || c.isGroup || !c.peerUid) continue;
        putName(c.peerUid, c.titleText || '');
      }

      // 4. Persisted peerNames fallback from previous sessions
      const saved = this._imPeerNames || {};
      const savedKeys = Object.keys(saved);
      for (let i = 0; i < savedKeys.length; i++) {
        putName(savedKeys[i], saved[savedKeys[i]]);
      }

      return normalizePeerNames(merged, MAX_PEER_NAMES);
    },

    _persistImPeerNames() {
      const next = this._collectQuickShadePeerNames();
      const sig = JSON.stringify(next);
      if (sig === this._lastSavedPeerNamesSig) {
        return false;
      }
      this._imPeerNames = next;
      this._lastSavedPeerNamesSig = sig;
      saveDmMeta({ peerNames: next }).catch(function () { /* non-fatal */ });
      return true;
    },

    _buildQuickShadeWorkerConfig() {
      const jar = this.client && this.client.jar;
      let cookie = '';
      if (jar && typeof jar.toString === 'function') {
        cookie = String(jar.toString() || '');
      }
      const uifid = (jar && jar.uifid) ? String(jar.uifid) : '';
      const imToken = (this.client && this.client.imToken)
        ? String(this.client.imToken)
        : (jar && typeof jar.get === 'function' ? String(jar.get('im_token') || '') : '');
      const dev = (this.client && typeof this.client.exportMobileDevice === 'function')
        ? this.client.exportMobileDevice()
        : {};
      const selfUid = (this.selfUser && this.selfUser.uid)
        ? String(this.selfUser.uid)
        : ((this.client && this.client.selfUid) ? String(this.client.selfUid) : '');
      const readMap = (this._imLocalReadIdxMap && typeof this._imLocalReadIdxMap === 'object')
        ? Object.assign({}, this._imLocalReadIdxMap)
        : {};
      const peerNames = this._collectQuickShadePeerNames();
      return {
        cookie: cookie,
        uifid: uifid,
        imToken: imToken,
        deviceId: String((dev && dev.deviceId) || ''),
        iid: String((dev && dev.iid) || ''),
        openudid: String((dev && dev.openudid) || ''),
        selfUid: selfUid,
        localReadIdxMap: readMap,
        peerNames: peerNames
      };
    },

    _syncQuickShadeBgWorker(opts) {
      if (!this.loggedIn || !this.dmBgEnabled || !this.quickShadeOk) {
        return Promise.resolve({ ok: false, skipped: true });
      }
      const o = opts || {};
      const cfg = this._buildQuickShadeWorkerConfig();
      return registerDouyinBgWorker(cfg, {
        bootAutoStart: !!this.dmAutoStart,
        intervalSec: 45,
        timeoutMs: o.timeoutMs
      }).catch(function () {
        return { ok: false, error: 'REGISTER_ERR' };
      });
    },

    _syncQuickShadeDms(convs, force) {
      if (!this.loggedIn || !this.dmBgEnabled || !this.quickShadeOk) return;
      const list = Array.isArray(convs) ? convs : [];
      syncDouyinDmsToQuickShade(list, {
        selfUid: (this.selfUser && this.selfUser.uid) ? String(this.selfUser.uid) : '',
        localReadIdxMap: this._imLocalReadIdxMap || null,
        force: !!force
      }).catch(function () { /* non-fatal */ });
    },

    _stopQuickShadeBgSync() {
      if (this._qsBgPollTimer) {
        clearInterval(this._qsBgPollTimer);
        this._qsBgPollTimer = 0;
      }
    },

    _startQuickShadeBgSync() {
      this._stopQuickShadeBgSync();
      if (!this.loggedIn || !this.dmBgEnabled || !this.quickShadeOk || this._isBackground) return;
      const self = this;
      this._qsBgPollTimer = setInterval(function () {
        if (!self.loggedIn || !self.dmBgEnabled || !self.quickShadeOk || self._isBackground) {
          self._stopQuickShadeBgSync();
          return;
        }
        self._pollQuickShadeDmsBg();
      }, QS_BG_DM_POLL_MS);
    },

    async _pollQuickShadeDmsBg() {
      if (!this.loggedIn || !this.dmBgEnabled || !this.quickShadeOk || this._isBackground || this._imBusy || this.msgLoading || this._msgListSyncBusy || this._qsBgSyncBusy) {
        return;
      }
      if (this._isMsgListVisible() || this._openingPlay) return;
      if (this.mode === 'play' && this.play && this.play.state === 'playing' && this.immersive) return;
      this._qsBgSyncBusy = true;
      try {
        if (!this.selfUser.uid) {
          await this.refreshSelfProfile();
        }
        const res = await this.client.imGetInit();
        if (!this.loggedIn || this._isBackground) return;
        const convs = (res && Array.isArray(res.conversations)) ? res.conversations : null;
        if (!convs) return;
        const views = convs.map(this._buildConvView.bind(this));
        this._syncQuickShadeDms(views, false);
      } catch (e) {
        /* silent background sync */
      } finally {
        this._qsBgSyncBusy = false;
      }
    },

    _findConvForLaunch(convViews, convId, uid) {
      const list = Array.isArray(convViews) ? convViews : [];
      const cid = String(convId || '').trim();
      const targetUid = String(uid || '').trim();
      if (cid) {
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          if (c && String(c.conversationId || '') === cid) return c;
        }
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          if (c && String(c.conversationShortId || '') === cid) return c;
        }
      }
      if (targetUid) {
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          if (c && !c.isGroup && String(c.peerUid || '') === targetUid) return c;
        }
      }
      return null;
    },

    _tryConsumePendingLaunchConv() {
      const cid = this._pendingLaunchConvId;
      const uid = this._pendingLaunchUid;
      if (!cid && !uid) return false;
      const match = this._findConvForLaunch(this.msgConvs, cid, uid);
      if (!match) return false;
      this._pendingLaunchConvId = '';
      this._pendingLaunchUid = '';
      if (this.isPortraitMode) {
        this.onSelectPtConv(match);
      } else {
        this.selectConversation(match);
      }
      return true;
    },

    async openImConvFromLaunch(convId, uid) {
      if (this.mode === 'play') {
        this.stopPlaybackForBrowse();
      }
      this.bootSplash = false;
      this.bootSplashError = false;
      this.showModePicker = false;
      this.showNetworkNotice = false;
      this.drawerOpen = false;
      this.drawerClosing = false;
      this.mode = 'browse';
      this.tab = 'msg';
      this.ptSubPage = '';
      if (!this.loggedIn) {
        this._pendingLaunchConvId = '';
        this._pendingLaunchUid = '';
        this.showToast('请先扫码登录后查看私信');
        return;
      }
      this._pendingLaunchConvId = String(convId || '').trim();
      this._pendingLaunchUid = String(uid || '').trim();
      if (this._tryConsumePendingLaunchConv()) {
        this._pollConversationListSilent(true);
        this._startMsgListPoll();
        return;
      }
      await this.loadMessages(true);
      if (this._pendingLaunchConvId || this._pendingLaunchUid) {
        if (!this._tryConsumePendingLaunchConv()) {
          this._pendingLaunchConvId = '';
          this._pendingLaunchUid = '';
        }
      }
    },

    async checkQuickShadeLaunch() {
      const launch = await consumeQuickShadeLaunch();
      if (!launch) return false;
      if (launch.tab === 'im' || launch.tab === 'message' || launch.tab === 'dm' || launch.convId) {
        await this.openImConvFromLaunch(launch.convId, launch.uid);
        return true;
      }
      return false;
    },

    _isChatViewVisible() {
      if (this.isPortraitMode) return this.ptSubPage === 'chat' && !!this.activeConvId;
      return this.mode === 'browse' && this.tab === 'msg' && !!this.activeConvId;
    },

    _isMsgListVisible() {
      if (this.isPortraitMode) return this.mode === 'browse' && this.tab === 'msg' && !this.ptSubPage;
      return this.mode === 'browse' && this.tab === 'msg';
    },

    _recordLocalRead(convId, idxStr) {
      if (!convId || !idxStr || idxStr === '0') return;
      if (!this._imLocalReadIdxMap) this._imLocalReadIdxMap = {};
      const prev = this._imLocalReadIdxMap[convId] || '';
      if (!prev || compareDecStr(idxStr, prev) > 0) {
        this._imLocalReadIdxMap[convId] = String(idxStr);
        saveDmMeta({ localReadIdxMap: this._imLocalReadIdxMap }).catch(function () { /* non-fatal */ });
        if (this.dmBgEnabled && this.loggedIn) {
          this._syncQuickShadeBgWorker();
        }
      }
      let changed = false;
      const next = (this.msgConvs || []).map(function (c) {
        if (c && c.conversationId === convId && c.hasUnread) {
          changed = true;
          return Object.assign({}, c, { hasUnread: false });
        }
        return c;
      });
      if (changed) {
        this.msgConvs = next;
        this._syncQuickShadeDms(this.msgConvs, false);
      }
    },

    _buildConvListSig(convs) {
      if (!Array.isArray(convs) || convs.length === 0) return '';
      const parts = [];
      for (let i = 0; i < convs.length; i++) {
        const c = convs[i];
        if (!c) continue;
        const lm = c.lastMessage || {};
        const st = parseImStreak(c);
        const rIdx = (c.settingInfo && c.settingInfo.readIndex) || '';
        parts.push([
          c.conversationId || '',
          lm.serverMessageId || '',
          lm.indexInConversationStr || lm.indexInConversation || '',
          lm.timestampMs || 0,
          st ? (st.text + ':' + st.iconKey) : '',
          rIdx
        ].join('|'));
      }
      return parts.join(';');
    },

    _startChatLivePoll(conv, myGen) {
      this._stopChatLivePoll();
      if (!conv || !conv.conversationId || !this.loggedIn || this._isBackground) return;
      const self = this;
      this._chatPollTick = 0;
      this._msgChatPollTimer = setInterval(function () {
        if (self._msgSelectGen !== myGen || !self._isChatViewVisible() || !self.loggedIn || self._isBackground) {
          self._stopChatLivePoll();
          return;
        }
        self._chatPollTick = (self._chatPollTick || 0) + 1;
        const curConv = (self.activeConv && self.activeConv.conversationId === conv.conversationId) ? self.activeConv : conv;
        self._pollActiveChatMessages(curConv, myGen);
        if (self._chatPollTick % 2 === 0) {
          self._refreshActiveChatReadReceipt(curConv, myGen, true);
        }
      }, CHAT_LIVE_POLL_MS);
    },

    _startMsgListPoll() {
      this._stopMsgListPoll();
      if (!this._isMsgListVisible() || !this.loggedIn || this._isBackground) return;
      const self = this;
      this._msgListPollTimer = setInterval(function () {
        if (!self._isMsgListVisible() || !self.loggedIn || self._isBackground) {
          self._stopMsgListPoll();
          return;
        }
        self._pollConversationListSilent(false);
      }, MSG_LIST_POLL_MS);
    },

    async _pollConversationListSilent(forceRefresh) {
      if (!this.loggedIn || this._isBackground || this._imBusy || this.msgLoading || this._msgListSyncBusy) return;
      this._msgListSyncBusy = true;
      try {
        if (!this.selfUser.uid) {
          await this.refreshSelfProfile();
        }
        const res = await this.client.imGetInit();
        if (!this.loggedIn || this._isBackground) return;
        const convs = (res && Array.isArray(res.conversations)) ? res.conversations : null;
        if (!convs) return;

        const sig = this._buildConvListSig(convs);
        const now = Date.now();
        const ageExpired = (now - (this._lastConvListRenderAt || 0)) >= 45000;
        const changed = forceRefresh || sig !== this._lastConvListSig || ageExpired;
        if (changed) {
          this._lastConvListSig = sig;
          this._lastConvListRenderAt = now;
          this._rawMsgConvs = convs;
          this.msgConvs = convs.map(this._buildConvView.bind(this));
          if (this.activeConvId) {
            for (let i = 0; i < this.msgConvs.length; i++) {
              if (this.msgConvs[i].conversationId === this.activeConvId) {
                this.activeConv = this.msgConvs[i];
                break;
              }
            }
          } else if (this.msgConvs.length > 0 && !this.isPortraitMode && this.mode === 'browse' && this.tab === 'msg') {
            this.selectConversation(this.msgConvs[0]);
          }
          this._resolveMissingImPeers(this.msgConvs);
          this._refreshConvListReadStatus(this.msgConvs);
          this._syncQuickShadeDms(this.msgConvs, false);
        }

        // In landscape (or if active chat is visible), immediately pull active chat tail if a newer message arrived
        if (this._isChatViewVisible() && this.activeConv && this.activeConv.lastMessage) {
          const lm = this.activeConv.lastMessage;
          const lmId = String(lm.serverMessageId || '');
          let known = false;
          if (lmId) {
            for (let i = this.msgItems.length - 1; i >= 0; i--) {
              const it = this.msgItems[i];
              if (it && (it.serverMessageId === lmId || it.key === lmId)) {
                known = true;
                break;
              }
            }
          }
          if (lmId && !known) {
            this._pollActiveChatMessages(this.activeConv, this._msgSelectGen || 0);
          }
        }
      } catch (e) {
        /* silent background poll; keep existing UI intact */
      } finally {
        this._msgListSyncBusy = false;
      }
    },

    async _pollActiveChatMessages(conv, myGen) {
      if (!conv || !conv.conversationId || !this.loggedIn || this._isBackground || this._imBusy) return;
      if (this.msgChatLoading || this._chatSyncBusy) return;
      if (this._msgSelectGen !== myGen) return;
      this._chatSyncBusy = true;
      const cid = conv.conversationId;
      try {
        const res = await this.client.imGetConversationHistory(cid, {
          conversationShortId: conv.conversationShortId,
          conversationType: conv.conversationType || 1,
          direction: 1,
          anchorIndex: '0',
          count: 12
        });
        if (this._msgSelectGen !== myGen || !this.activeConv || this.activeConv.conversationId !== cid) return;
        const rawList = (res && Array.isArray(res.messages)) ? res.messages : [];
        if (rawList.length === 0) return;

        const selfUid = (this.selfUser && this.selfUser.uid) ? String(this.selfUser.uid) : '';
        const peerName = (this.activeConv && this.activeConv.titleText) || conv.titleText || '好友';
        const ordered = rawList.slice().sort(function (a, b) {
          const ta = Number(a && a.timestampMs) || 0;
          const tb = Number(b && b.timestampMs) || 0;
          if (ta !== tb) return ta - tb;
          return compareDecStr(
            (a && (a.indexInConversationStr || a.indexInConversation)) || '0',
            (b && (b.indexInConversationStr || b.indexInConversation)) || '0'
          );
        });

        const existingKeys = {};
        const existingIds = {};
        const existingIdxs = {};
        const current = this.msgItems.slice();
        for (let i = 0; i < current.length; i++) {
          const it = current[i];
          if (!it) continue;
          if (it.key) existingKeys[it.key] = i;
          if (it.serverMessageId) existingIds[it.serverMessageId] = i;
          if (it.indexInConversationStr && it.indexInConversationStr !== '0') {
            existingIdxs[it.indexInConversationStr] = i;
          }
        }

        let updatedExisting = false;
        let updatedRawTail = null;
        const appended = [];
        const missingIds = [];
        const seenMissing = {};
        let newestRaw = null;
        if (!this._imAwemeCache) this._imAwemeCache = {};

        for (let i = 0; i < ordered.length; i++) {
          const raw = ordered[i];
          if (!raw) continue;
          const u = this._lookupImUser(raw.senderUid, raw.senderSecUid);
          const sName = u ? u.displayName : (conv.isGroup ? '' : peerName);
          let norm = normalizeImMessage(raw, {
            index: i,
            selfUid: selfUid,
            senderName: sName,
            peerName: peerName,
            emojiMap: this._emojiMap,
            lookupCache: getCachedImagePath
          });
          if (!norm) continue;

          // 1. Already present by key / serverMessageId / indexInConversationStr -> backfill index if needed
          let hitPos = -1;
          if (norm.serverMessageId && existingIds[norm.serverMessageId] !== undefined) {
            hitPos = existingIds[norm.serverMessageId];
          } else if (existingKeys[norm.key] !== undefined) {
            hitPos = existingKeys[norm.key];
          } else if (norm.indexInConversationStr && existingIdxs[norm.indexInConversationStr] !== undefined) {
            hitPos = existingIdxs[norm.indexInConversationStr];
          }

          // 2. Match optimistic locally-sent text message awaiting server index
          if (hitPos < 0 && norm.isMe && norm.kind === 'text') {
            for (let j = current.length - 1; j >= Math.max(0, current.length - 5); j--) {
              const cand = current[j];
              if (cand && cand.isMe && !cand.indexInConversationStr && cand.kind === 'text' &&
                  (!cand.serverMessageId || !norm.serverMessageId || cand.serverMessageId === norm.serverMessageId) &&
                  cand.bodyText === norm.bodyText && Math.abs((cand.timestampMs || 0) - (norm.timestampMs || 0)) < 45000) {
                hitPos = j;
                break;
              }
            }
          }

          if (hitPos >= 0) {
            const old = current[hitPos];
            if (old && (!old.indexInConversationStr || !old.serverMessageId) && norm.indexInConversationStr) {
              current[hitPos] = Object.assign({}, old, {
                key: norm.key,
                serverMessageId: norm.serverMessageId || old.serverMessageId,
                indexInConversation: norm.indexInConversation || old.indexInConversation,
                indexInConversationStr: norm.indexInConversationStr
              });
              existingKeys[norm.key] = hitPos;
              if (norm.serverMessageId) existingIds[norm.serverMessageId] = hitPos;
              existingIdxs[norm.indexInConversationStr] = hitPos;
              updatedExisting = true;
              if (hitPos === current.length - 1) updatedRawTail = raw;
            }
            continue;
          }

          if (norm.kind === 'video' && norm.itemId) {
            const cached = this._imAwemeCache[norm.itemId];
            if (cached) {
              norm = applyImAwemeDetail(norm, cached);
            } else if (!seenMissing[norm.itemId]) {
              seenMissing[norm.itemId] = true;
              missingIds.push(norm.itemId);
            }
          }
          existingKeys[norm.key] = current.length + appended.length;
          if (norm.serverMessageId) existingIds[norm.serverMessageId] = current.length + appended.length;
          if (norm.indexInConversationStr) existingIdxs[norm.indexInConversationStr] = current.length + appended.length;
          appended.push(norm);
          newestRaw = raw;
        }

        if (appended.length === 0 && !updatedExisting) return;

        let merged = appended.length > 0 ? current.concat(appended) : current;
        const cachedReadIdx = (this._imReadIndexMap && this._imReadIndexMap[cid]) || null;
        if (cachedReadIdx) {
          merged = applyImReadReceipts(merged, {
            selfUid: selfUid,
            isGroup: !!conv.isGroup,
            readIndexes: cachedReadIdx
          });
        }
        this.msgItems = merged;

        if (appended.length > 0) {
          const tailMsg = merged[merged.length - 1];
          const tailIdx = tailMsg && tailMsg.indexInConversationStr ? tailMsg.indexInConversationStr : '';
          if (tailIdx && tailIdx !== '0') {
            this._recordLocalRead(cid, tailIdx);
            this.client.imMarkConversationRead(conv, {
              readIndex: tailIdx,
              serverMessageId: tailMsg.serverMessageId
            }).catch(function () { /* non-fatal */ });
          }

          // Update conversation list preview & bubble active conv to top
          if (newestRaw) {
            const previewText = formatImMessageText(newestRaw.content, newestRaw.messageType, peerName);
            const tText = newestRaw.timestampMs ? formatTimeAgo(Math.floor(Number(newestRaw.timestampMs) / 1000)) : '刚刚';
            const fromSelf = !!(selfUid && String(newestRaw.senderUid || '') === selfUid);
            if (Array.isArray(this._rawMsgConvs)) {
              for (let i = 0; i < this._rawMsgConvs.length; i++) {
                if (this._rawMsgConvs[i] && this._rawMsgConvs[i].conversationId === cid) {
                  this._rawMsgConvs[i] = Object.assign({}, this._rawMsgConvs[i], { lastMessage: newestRaw });
                  break;
                }
              }
            }
            let updatedConv = null;
            const others = [];
            for (let i = 0; i < this.msgConvs.length; i++) {
              const c = this.msgConvs[i];
              if (c && c.conversationId === cid) {
                updatedConv = Object.assign({}, c, {
                  lastMessage: newestRaw,
                  lastText: previewText,
                  ptLastText: clipText(previewText, 15),
                  timeText: tText,
                  lastMsgRead: fromSelf ? false : c.lastMsgRead,
                  hasUnread: false
                });
              } else if (c) {
                others.push(c);
              }
            }
            if (updatedConv) {
              this.msgConvs = [updatedConv].concat(others);
              this.activeConv = updatedConv;
              this._syncQuickShadeDms(this.msgConvs, false);
            }
          }

          // Auto-scroll to bottom unless user explicitly loaded older pages and is reading top history
          if (!this._msgViewingOlder) {
            this.scrollMsgToBottom(myGen, false);
          }

          if (missingIds.length > 0) {
            this._hydrateImVideos(missingIds, conv.conversationShortId, myGen, !!this._msgViewingOlder);
          }
          this._hydrateImStickers(appended, myGen, !!this._msgViewingOlder);
          this._hydrateImTextEmojis(appended, myGen);
        }

        if (updatedRawTail && appended.length === 0) {
          const tailIdx = String(updatedRawTail.indexInConversationStr || '');
          if (tailIdx && tailIdx !== '0') {
            this._recordLocalRead(cid, tailIdx);
          }
          const pText = formatImMessageText(updatedRawTail.content, updatedRawTail.messageType, peerName);
          const tText = updatedRawTail.timestampMs ? formatTimeAgo(Math.floor(Number(updatedRawTail.timestampMs) / 1000)) : '刚刚';
          this._updateConvLastMessageLocal(cid, updatedRawTail, pText, tText, false);
        }

        // Refresh read receipt immediately when new message arrived or optimistic message got indexed
        this._refreshActiveChatReadReceipt(this.activeConv || conv, myGen, true);
      } catch (e) {
        /* silent background poll */
      } finally {
        this._chatSyncBusy = false;
      }
    },

    async _hydrateImStickers(msgList, myGen, skipAutoBottom) {
      if (!Array.isArray(msgList) || msgList.length === 0) return;
      const seen = {};
      const tasks = [];
      for (let i = 0; i < msgList.length; i++) {
        const m = msgList[i];
        if (!m || m.kind !== 'sticker' || !m.stickerNeedsCache || m.stickerSrc || !m.stickerKey) continue;
        const urls = (Array.isArray(m.stickerUrls) && m.stickerUrls.length > 0)
          ? m.stickerUrls
          : (m.stickerUrl ? [m.stickerUrl] : []);
        if (urls.length === 0 || seen[m.stickerKey]) continue;
        seen[m.stickerKey] = true;
        tasks.push({ key: m.stickerKey, urls: urls });
      }
      if (tasks.length === 0) return;

      async function cacheFirstOk(urls, key) {
        const lim = Math.min(urls.length, 3);
        for (let u = 0; u < lim; u++) {
          const localSrc = await cacheRemoteImage(urls[u], key);
          if (localSrc) return localSrc;
        }
        return '';
      }

      const BATCH = 4;
      let pendingResolved = {};
      let pendingCount = 0;
      let totalApplied = 0;
      let lastFlushAt = Date.now();
      const applyResolved = (map) => {
        let changed = false;
        const next = this.msgItems.map(function (m) {
          if (!m || m.kind !== 'sticker' || !m.stickerKey || m.stickerSrc) return m;
          if (map[m.stickerKey]) {
            changed = true;
            return Object.assign({}, m, { stickerSrc: map[m.stickerKey], stickerNeedsCache: false });
          }
          return m;
        });
        if (changed) {
          this.msgItems = next;
          totalApplied++;
        }
      };
      for (let i = 0; i < tasks.length; i += BATCH) {
        if (this._msgSelectGen !== myGen) return;
        const slice = tasks.slice(i, i + BATCH);
        const results = await Promise.all(slice.map(function (t) {
          return cacheFirstOk(t.urls, t.key).then(function (src) {
            return { key: t.key, src: src || '' };
          }).catch(function () {
            return { key: t.key, src: '' };
          });
        }));
        if (this._msgSelectGen !== myGen) return;
        for (let j = 0; j < results.length; j++) {
          if (results[j] && results[j].src) {
            pendingResolved[results[j].key] = results[j].src;
            pendingCount++;
          }
        }
        const now = Date.now();
        if (pendingCount > 0 && (now - lastFlushAt >= 500 || i + BATCH >= tasks.length)) {
          applyResolved(pendingResolved);
          pendingResolved = {};
          pendingCount = 0;
          lastFlushAt = now;
        }
      }
      if (pendingCount > 0 && this._msgSelectGen === myGen) {
        applyResolved(pendingResolved);
      }
      if (totalApplied > 0 && !skipAutoBottom && !this._msgViewingOlder && this._msgSelectGen === myGen) {
        this.scrollMsgToBottom(myGen, false);
      }
    },

    _updateConvReadFlagsBatch(readMap) {
      if (!readMap || typeof readMap !== 'object') return;
      const cids = Object.keys(readMap);
      if (cids.length === 0) return;
      if (!this._imReadIndexMap) this._imReadIndexMap = {};
      for (let i = 0; i < cids.length; i++) {
        this._imReadIndexMap[cids[i]] = readMap[cids[i]];
      }
      const selfUid = (this.selfUser && this.selfUser.uid) ? String(this.selfUser.uid) : '';
      let changed = false;
      const next = (this.msgConvs || []).map(function (c) {
        if (!c || !readMap[c.conversationId]) return c;
        const readFlag = isConvLastMsgRead(c, readMap[c.conversationId], selfUid);
        if (c.lastMsgRead === readFlag) return c;
        changed = true;
        const baseLast = c.lastMessage
          ? formatImMessageText(c.lastMessage.content, c.lastMessage.messageType, c.titleText)
          : c.lastText;
        return Object.assign({}, c, {
          lastMsgRead: readFlag,
          ptLastText: clipText(baseLast, readFlag ? 12 : 15)
        });
      });
      if (changed) {
        this.msgConvs = next;
        if (this.activeConv && readMap[this.activeConv.conversationId]) {
          for (let i = 0; i < next.length; i++) {
            if (next[i].conversationId === this.activeConv.conversationId) {
              this.activeConv = next[i];
              break;
            }
          }
        }
      }
    },

    _updateConvReadFlag(convId, readIndexes) {
      if (!convId || !Array.isArray(readIndexes)) return;
      const map = {};
      map[convId] = readIndexes;
      this._updateConvReadFlagsBatch(map);
    },

    async _refreshActiveChatReadReceipt(conv, myGen, isPoll) {
      if (!conv || !conv.conversationId || !this.loggedIn || this._imBusy) return;
      const selfUid = (this.selfUser && this.selfUser.uid) ? String(this.selfUser.uid) : '';
      if (!selfUid) return;
      // Find the latest self-sent non-system message; if it is still awaiting its server index, do NOT stamp an older message
      let targetMsg = null;
      for (let i = this.msgItems.length - 1; i >= 0; i--) {
        const m = this.msgItems[i];
        if (m && m.isMe && m.kind !== 'system') {
          targetMsg = m;
          break;
        }
      }
      if (!targetMsg || !targetMsg.indexInConversationStr || targetMsg.indexInConversationStr === '0') return;
      if (isPoll && (targetMsg.readReceiptText === '已读' || targetMsg.readReceiptText === '全部已读')) {
        return;
      }
      try {
        const readRes = await this.client.imGetReadIndex(conv);
        if (this._msgSelectGen !== myGen) return;
        const indexes = (readRes && Array.isArray(readRes.indexes)) ? readRes.indexes : [];
        this._updateConvReadFlag(conv.conversationId, indexes);

        // Best-effort privacy switch check (cached per serverMessageId to avoid redundant calls on 5s poll)
        let switchData = null;
        if (targetMsg.serverMessageId && /^\d+$/.test(targetMsg.serverMessageId)) {
          if (!this._imReadSwitchCache) this._imReadSwitchCache = {};
          if (this._imReadSwitchCache[targetMsg.serverMessageId]) {
            switchData = this._imReadSwitchCache[targetMsg.serverMessageId];
          } else if (!isPoll || !this._imReadSwitchCache[targetMsg.serverMessageId]) {
            try {
              const sw = await this.client.imCheckMsgReadSwitch([{
                msg_id: Number(targetMsg.serverMessageId) || targetMsg.serverMessageId,
                conv_id: conv.conversationId,
                conv_short_id: Number(conv.conversationShortId) || conv.conversationShortId,
                create_time: Number(targetMsg.timestampMs) || Date.now(),
                conv_type: Number(conv.conversationType) || 1
              }]);
              if (sw && typeof sw === 'object') {
                this._imReadSwitchCache[targetMsg.serverMessageId] = sw;
                switchData = sw;
              }
            } catch (e) { /* non-fatal: fall back to read index */ }
          }
        }
        if (this._msgSelectGen !== myGen) return;
        const nextItems = applyImReadReceipts(this.msgItems, {
          selfUid: selfUid,
          isGroup: !!conv.isGroup,
          readIndexes: indexes,
          switchData: switchData
        });
        if (nextItems !== this.msgItems) {
          this.msgItems = nextItems;
        }
      } catch (e) {
        if (!isPoll) logWarn('[douyin] im read index err: ' + ((e && e.message) || e));
      }
    },

    async _refreshConvListReadStatus(convViews) {
      const selfUid = (this.selfUser && this.selfUser.uid) ? String(this.selfUser.uid) : '';
      if (!selfUid || !Array.isArray(convViews)) return;
      const targets = [];
      for (let i = 0; i < convViews.length && targets.length < 6; i++) {
        const c = convViews[i];
        if (!c || c.isGroup || !c.lastMessage || c.lastMsgRead) continue;
        if (String(c.lastMessage.senderUid || '') !== selfUid) continue;
        if (!c.lastMessage.indexInConversationStr || c.lastMessage.indexInConversationStr === '0') continue;
        targets.push(c);
      }
      if (targets.length === 0) return;
      const readMap = {};
      const BATCH = 3;
      for (let i = 0; i < targets.length; i += BATCH) {
        const slice = targets.slice(i, i + BATCH);
        const results = await Promise.all(slice.map((c) => {
          return this.client.imGetReadIndex(c).then(function (r) {
            return { cid: c.conversationId, indexes: (r && Array.isArray(r.indexes)) ? r.indexes : null };
          }).catch(function () {
            return null;
          });
        }));
        for (let j = 0; j < results.length; j++) {
          if (results[j] && results[j].indexes) {
            readMap[results[j].cid] = results[j].indexes;
          }
        }
      }
      this._updateConvReadFlagsBatch(readMap);
    },

    _getDomModule() {
      if (this.$dom && typeof this.$dom.scrollToElement === 'function') return this.$dom;
      if (this.$root && this.$root.$dom && typeof this.$root.$dom.scrollToElement === 'function') return this.$root.$dom;
      if (this.$page && this.$page.$dom && typeof this.$page.$dom.scrollToElement === 'function') return this.$page.$dom;
      try {
        if (typeof weex !== 'undefined' && weex && typeof weex.requireModule === 'function') {
          const d = weex.requireModule('dom');
          if (d && typeof d.scrollToElement === 'function') return d;
        }
      } catch (e) { /* ignore */ }
      return null;
    },

    _scrollToEl(el, opts) {
      if (!el) return false;
      try {
        const dom = this._getDomModule();
        if (dom && typeof dom.scrollToElement === 'function') {
          dom.scrollToElement(el, opts || { animated: false });
          return true;
        }
      } catch (e) {
        logWarn('[douyin] scrollToElement err: ' + ((e && e.message) || e));
      }
      return false;
    },

    scrollMsgToBottom(expectedGen, singlePass) {
      const self = this;
      const gen = expectedGen !== undefined ? expectedGen : (this._msgSelectGen || 0);
      if (this._msgScrollTimer) {
        clearTimeout(this._msgScrollTimer);
        this._msgScrollTimer = 0;
      }
      if (this._msgReadyTimer) {
        clearTimeout(this._msgReadyTimer);
        this._msgReadyTimer = 0;
      }
      this._msgScrollReady = false;
      this._msgScrollY = -9999;
      this._msgAtTop = false;
      const doScroll = function () {
        if (self._msgSelectGen !== gen) return;
        const inPtChat = self.isPortraitMode && self.ptSubPage === 'chat';
        if (!inPtChat && (self.mode !== 'browse' || self.tab !== 'msg')) return;
        const tail = self.$refs && self.$refs.msgTail;
        if (tail) {
          self._scrollToEl(tail, { animated: false });
        } else if (self.$refs && Array.isArray(self.$refs.msgNodes) && self.$refs.msgNodes.length > 0) {
          self._scrollToEl(self.$refs.msgNodes[self.$refs.msgNodes.length - 1], { animated: false });
        }
      };
      this.$nextTick(function () {
        doScroll();
        if (!singlePass) {
          self._msgScrollTimer = setTimeout(function () {
            self._msgScrollTimer = 0;
            if (!self._msgUserScrolled) doScroll();
          }, 140);
          self._msgReadyTimer = setTimeout(function () {
            self._msgReadyTimer = 0;
            if (self._msgSelectGen === gen) self._msgScrollReady = true;
          }, 320);
        } else {
          self._msgReadyTimer = setTimeout(function () {
            self._msgReadyTimer = 0;
            if (self._msgSelectGen === gen) self._msgScrollReady = true;
          }, 120);
        }
      });
    },

    onMsgScrollStart() {
      this._msgUserScrolled = true;
    },

    onMsgScroll(e) {
      let y = null;
      if (e && e.contentOffset && e.contentOffset.y !== undefined) {
        y = Number(e.contentOffset.y);
      } else if (e && e.detail && e.detail.scrollTop !== undefined) {
        y = Number(e.detail.scrollTop);
      } else if (e && e.scrollTop !== undefined) {
        y = Number(e.scrollTop);
      }
      if (y === null || !isFinite(y)) return;
      const prevY = this._msgScrollY;
      this._msgScrollY = y;
      const nearTop = Math.abs(y) <= 36;
      this._msgAtTop = nearTop;
      if (nearTop && this._msgScrollReady && (prevY === undefined || Math.abs(prevY) > 36)) {
        this.onLoadOlderMessages(false);
      }
    },

    onMsgScrollEnd() {
      if (this._msgScrollReady && this._msgAtTop) {
        this.onLoadOlderMessages(false);
      }
    },

    onMsgTS(e) {
      const ts = (e && e.changedTouches) || [];
      if (ts.length > 0) {
        this._msgTouchStartY = Number(ts[0].pageY) || 0;
      }
    },

    onMsgTE(e) {
      const ts = (e && e.changedTouches) || [];
      if (ts.length === 0) return;
      const dy = (Number(ts[0].pageY) || 0) - (this._msgTouchStartY || 0);
      if (dy >= 42 && this._msgScrollReady && this._msgAtTop) {
        this.onLoadOlderMessages(false);
      }
    },

    onMsgScrollToUpper() {
      this._msgAtTop = true;
      this.onLoadOlderMessages(false);
    },

    _sortAndNormalizeImBatch(msgs, conv, existingKeys) {
      const selfUid = (this.selfUser && this.selfUser.uid) ? String(this.selfUser.uid) : '';
      const peerName = (conv && conv.titleText) || '好友';
      if (!this._imAwemeCache) this._imAwemeCache = {};
      const ordered = (msgs || []).slice().sort(function (a, b) {
        const ta = Number(a && a.timestampMs) || 0;
        const tb = Number(b && b.timestampMs) || 0;
        if (ta !== tb) return ta - tb;
        return compareDecStr(
          (a && (a.indexInConversationStr || a.indexInConversation)) || '0',
          (b && (b.indexInConversationStr || b.indexInConversation)) || '0'
        );
      });
      const normList = [];
      const missingIds = [];
      const seenIds = {};
      const seenKeys = existingKeys || {};
      for (let i = 0; i < ordered.length; i++) {
        const raw = ordered[i];
        const u = this._lookupImUser(raw.senderUid, raw.senderSecUid);
        const sName = u ? u.displayName : (conv && conv.isGroup ? '' : peerName);
        let item = normalizeImMessage(raw, {
          index: i,
          selfUid: selfUid,
          senderName: sName,
          peerName: peerName,
          emojiMap: this._emojiMap,
          lookupCache: getCachedImagePath
        });
        if (!item) continue;
        if (seenKeys[item.key]) continue;
        seenKeys[item.key] = true;
        if (item.kind === 'video' && item.itemId) {
          const cached = this._imAwemeCache[item.itemId];
          if (cached) {
            item = applyImAwemeDetail(item, cached);
          } else if (!seenIds[item.itemId]) {
            seenIds[item.itemId] = true;
            missingIds.push(item.itemId);
          }
        }
        normList.push(item);
      }
      const oldestIdx = ordered.length > 0
        ? (ordered[0].indexInConversationStr || String(ordered[0].indexInConversation || ''))
        : '';
      return { items: normList, missingIds: missingIds, oldestIdx: oldestIdx };
    },

    async loadMessages(force) {
      if (!this.loggedIn || this.msgLoading) return;
      this.msgLoading = true;
      this.msgError = '';
      if (!this._imUserMap) this._imUserMap = {};
      try {
        if (!this.selfUser.uid) {
          await this.refreshSelfProfile();
        }
        const needRelation = !!force || !this._imRelationLoaded;
        const initPromise = this.client.imGetInit();
        const relPromise = needRelation
          ? this.client.imGetSpotlightRelation().catch(function () { return null; })
          : Promise.resolve(null);
        const results = await Promise.all([initPromise, relPromise]);
        const res = results[0];
        const rel = results[1];
        if (rel && Array.isArray(rel.followings)) {
          this._imRelationLoaded = true;
          this._imRelationRes = rel;
          for (let i = 0; i < rel.followings.length; i++) {
            this._cacheImUser(rel.followings[i]);
          }
        }
        const convs = (res && res.conversations) || [];
        this._rawMsgConvs = convs;
        this._lastConvListSig = this._buildConvListSig(convs);
        this._lastConvListRenderAt = Date.now();
        this.msgConvs = convs.map(this._buildConvView.bind(this));
        const consumedLaunch = this._tryConsumePendingLaunchConv();
        if (!consumedLaunch) {
          if (this.activeConvId) {
            for (let i = 0; i < this.msgConvs.length; i++) {
              if (this.msgConvs[i].conversationId === this.activeConvId) {
                this.activeConv = this.msgConvs[i];
                break;
              }
            }
          } else if (this.msgConvs.length > 0 && !this.isPortraitMode) {
            this.selectConversation(this.msgConvs[0]);
          }
        }
        this._resolveMissingImPeers(this.msgConvs);
        this._refreshConvListReadStatus(this.msgConvs);
        const peerNamesChanged = this._persistImPeerNames();
        this._syncQuickShadeDms(this.msgConvs, false);
        if (peerNamesChanged && this.dmBgEnabled && this.loggedIn) {
          this._syncQuickShadeBgWorker();
        }
        if (this._isMsgListVisible()) {
          this._startMsgListPoll();
        }
      } catch (e) {
        this.msgError = (e && e.message) || '私信加载失败';
      } finally {
        this.msgLoading = false;
      }
    },

    async _resolveMissingImPeers(convViews) {
      const missing = [];
      const seen = {};
      for (let i = 0; i < convViews.length; i++) {
        const cv = convViews[i];
        if (!cv || cv.isGroup) continue;
        const key = cv.peerUid || cv.peerSecUid;
        if (!key || seen[key]) continue;
        if (!this._lookupImUser(cv.peerUid, cv.peerSecUid)) {
          seen[key] = true;
          missing.push({ uid: cv.peerUid, secUid: cv.peerSecUid });
        }
        if (missing.length >= 8) break;
      }
      if (missing.length === 0) return;
      let changed = false;
      for (let i = 0; i < missing.length; i++) {
        try {
          const u = await this.client.imGetUserProfileScene({
            userId: missing[i].uid,
            secUserId: missing[i].secUid
          });
          if (u && (u.nickname || u.remark_name || u.uid)) {
            this._cacheImUser(u);
            changed = true;
          }
        } catch (e) { /* skip unresolved stranger */ }
      }
      if (changed && Array.isArray(this._rawMsgConvs)) {
        this.msgConvs = this._rawMsgConvs.map(this._buildConvView.bind(this));
        this._persistImPeerNames();
        this._syncQuickShadeDms(this.msgConvs, false);
        if (this.dmBgEnabled && this.loggedIn) {
          this._syncQuickShadeBgWorker();
        }
        if (this.shareFriends.length > 0 || (this.drawerOpen && this.drawerMode === 'share')) {
          this._rebuildShareFriends();
        }
        if (this.activeConvId) {
          for (let i = 0; i < this.msgConvs.length; i++) {
            if (this.msgConvs[i].conversationId === this.activeConvId) {
              this.activeConv = this.msgConvs[i];
              const peerName = this.activeConv.titleText;
              this.msgItems = this.msgItems.map(function (m) {
                if (m.isMe || m.kind === 'system') return m;
                return Object.assign({}, m, { senderLabel: peerName });
              });
              break;
            }
          }
        }
      }
    },

    async selectConversation(conv) {
      const myGen = (this._msgSelectGen || 0) + 1;
      this._msgSelectGen = myGen;
      this.onCloseMsgEmoji();
      this.activeConvId = conv.conversationId;
      this.activeConv = conv;
      this.msgItems = [];
      this.msgChatLoading = true;
      this.msgHasMore = false;
      this.msgLoadingOlder = false;
      this.msgNextIndex = '';
      this._msgScrollReady = false;
      this._msgUserScrolled = false;
      this._msgViewingOlder = false;
      const hadEmojiMap = !!(this._emojiMap && Object.keys(this._emojiMap).length > 0);
      if (!hadEmojiMap) {
        const self = this;
        this.ensureEmojiMap().then(function (map) {
          if (self._msgSelectGen !== myGen || !map || Object.keys(map).length === 0) return;
          if (!Array.isArray(self.msgItems) || self.msgItems.length === 0) return;
          let changed = false;
          const next = self.msgItems.map(function (m) {
            if (!m || m.kind !== 'text' || m.messageType === 17 || m.messageType === 22) return m;
            const rawText = m.rawText || m.bodyText || '';
            if (rawText.indexOf('[') < 0) return m;
            const parsed = parseCommentTokens(rawText, map, getCachedImagePath);
            if (!parsed.hasEmoji) return m;
            changed = true;
            return Object.assign({}, m, { hasEmoji: true, tokens: parsed.tokens });
          });
          if (changed) {
            self.msgItems = next;
            self._hydrateImTextEmojis(next, myGen);
          }
        }).catch(function () { /* non-fatal */ });
      }
      try {
        const res = await this.client.imGetConversationHistory(conv.conversationId, {
          conversationShortId: conv.conversationShortId,
          conversationType: conv.conversationType || 1,
          direction: 1,
          anchorIndex: '0',
          count: 20
        });
        if (this._msgSelectGen !== myGen) return;
        const msgs = (res && res.messages) || [];
        const batch = this._sortAndNormalizeImBatch(msgs, conv, {});
        const nextIdx = (res && res.nextIndex) || batch.oldestIdx || '';
        this.msgItems = batch.items;
        this.msgNextIndex = nextIdx;
        this.msgHasMore = !!(res && res.hasMore && nextIdx && nextIdx !== '0');
        this.msgChatLoading = false;
        this.scrollMsgToBottom(myGen, false);

        // Fetch peer read receipt watermark + mark conversation read + start live message/read sync
        this._refreshActiveChatReadReceipt(conv, myGen, false);
        this._startChatLivePoll(conv, myGen);
        if (batch.items.length > 0) {
          const tailMsg = batch.items[batch.items.length - 1];
          if (tailMsg && tailMsg.indexInConversationStr && tailMsg.indexInConversationStr !== '0') {
            this._recordLocalRead(conv.conversationId, tailMsg.indexInConversationStr);
            this.client.imMarkConversationRead(conv, {
              readIndex: tailMsg.indexInConversationStr,
              serverMessageId: tailMsg.serverMessageId
            }).catch(function () { /* non-fatal */ });
          }
        }

        if (batch.missingIds.length > 0) {
          this._hydrateImVideos(batch.missingIds, conv.conversationShortId, myGen, false);
        }
        this._hydrateImStickers(batch.items, myGen, false);
        this._hydrateImTextEmojis(batch.items, myGen);
      } catch (e) {
        if (this._msgSelectGen === myGen) {
          this.msgChatLoading = false;
          this.showToast('历史消息加载失败');
        }
      }
    },

    async onLoadOlderMessages(fromTap) {
      if (!this.activeConv || this.msgLoadingOlder || !this.msgHasMore || !this.msgNextIndex) return;
      if (!fromTap && !this._msgScrollReady) return;
      const now = Date.now();
      if (!fromTap && now - (this._lastOlderLoadAt || 0) < 700) return;
      this._lastOlderLoadAt = now;

      const conv = this.activeConv;
      const myGen = this._msgSelectGen || 0;
      const anchor = this.msgNextIndex;
      this.msgLoadingOlder = true;
      this._msgUserScrolled = true;
      this._msgViewingOlder = true;
      try {
        const res = await this.client.imGetConversationHistory(conv.conversationId, {
          conversationShortId: conv.conversationShortId,
          conversationType: conv.conversationType || 1,
          direction: 1,
          anchorIndex: anchor,
          count: 20
        });
        if (this._msgSelectGen !== myGen) return;
        const msgs = (res && res.messages) || [];
        const existingKeys = {};
        for (let i = 0; i < this.msgItems.length; i++) {
          existingKeys[this.msgItems[i].key] = true;
        }
        const batch = this._sortAndNormalizeImBatch(msgs, conv, existingKeys);
        const nextIdx = (res && res.nextIndex) || batch.oldestIdx || '';
        const stuck = !nextIdx || nextIdx === '0' || nextIdx === anchor || msgs.length === 0;
        this.msgNextIndex = stuck ? '' : nextIdx;
        this.msgHasMore = !stuck && !!(res && res.hasMore);

        if (batch.items.length > 0) {
          const anchorPos = batch.items.length;
          this._msgScrollReady = false;
          this._msgAtTop = false;
          this._msgScrollY = -9999;
          this.msgItems = batch.items.concat(this.msgItems);
          const self = this;
          this.$nextTick(function () {
            if (self._msgSelectGen !== myGen) return;
            const nodes = self.$refs && self.$refs.msgNodes;
            if (Array.isArray(nodes) && nodes[anchorPos]) {
              self._scrollToEl(nodes[anchorPos], { animated: false });
            }
            if (self._msgReadyTimer) clearTimeout(self._msgReadyTimer);
            self._msgReadyTimer = setTimeout(function () {
              self._msgReadyTimer = 0;
              if (self._msgSelectGen === myGen) self._msgScrollReady = true;
            }, 350);
          });
          if (batch.missingIds.length > 0) {
            this._hydrateImVideos(batch.missingIds, conv.conversationShortId, myGen, true);
          }
          this._hydrateImStickers(batch.items, myGen, true);
          this._hydrateImTextEmojis(batch.items, myGen);
        }
      } catch (e) {
        if (this._msgSelectGen === myGen) {
          this.showToast('加载更早消息失败');
        }
      } finally {
        if (this._msgSelectGen === myGen) {
          this.msgLoadingOlder = false;
        }
      }
    },

    async _hydrateImVideos(itemIds, convShortId, myGen, skipAutoBottom) {
      if (!this._imAwemeCache) this._imAwemeCache = {};
      // Batch in chunks of 15 to keep URL length and payload light on RK3562
      for (let offset = 0; offset < itemIds.length; offset += 15) {
        if (this._msgSelectGen !== myGen) return;
        const chunk = itemIds.slice(offset, offset + 15);
        try {
          const r = await this.client.getMultiAwemeDetail(chunk, {
            conversationShortId: convShortId
          });
          if (this._msgSelectGen !== myGen) return;
          const details = (r && Array.isArray(r.aweme_details)) ? r.aweme_details : null;
          if (!details) continue;
          const returnedIds = {};
          for (let i = 0; i < details.length; i++) {
            const a = details[i];
            if (a && a.aweme_id) {
              returnedIds[String(a.aweme_id)] = true;
              const norm = normalizeAweme(a);
              if (norm) this._imAwemeCache[norm.id] = norm;
            }
          }
          const cache = this._imAwemeCache;
          this.msgItems = this.msgItems.map(function (m) {
            if (m.kind !== 'video' || !m.itemId) return m;
            if (cache[m.itemId]) return applyImAwemeDetail(m, cache[m.itemId]);
            if (chunk.indexOf(m.itemId) >= 0 && !returnedIds[m.itemId]) {
              return Object.assign({}, m, { unavailable: true });
            }
            return m;
          });
          if (!skipAutoBottom && !this._msgUserScrolled) {
            this.scrollMsgToBottom(myGen, true);
          }
        } catch (e) {
          logWarn('[douyin] multi/aweme/detail err: ' + ((e && e.message) || e));
        }
      }
    },

    async onPlayImVideo(msg) {
      if (!msg || msg.kind !== 'video') return;
      if (msg.unavailable) {
        this.showToast('该视频已失效或不可查看');
        return;
      }
      let aweme = msg.aweme || (this._imAwemeCache && msg.itemId ? this._imAwemeCache[msg.itemId] : null);
      if (!aweme && msg.itemId) {
        this.showToast('正在加载视频…', 1500);
        try {
          const r = await this.client.getAwemeDetail(msg.itemId);
          aweme = normalizeAweme(r && r.aweme_detail);
          if (aweme) {
            if (!this._imAwemeCache) this._imAwemeCache = {};
            this._imAwemeCache[aweme.id] = aweme;
            this.msgItems = this.msgItems.map(function (m) {
              return (m.kind === 'video' && m.itemId === aweme.id) ? applyImAwemeDetail(m, aweme) : m;
            });
          }
        } catch (e) {
          logWarn('[douyin] im aweme detail err: ' + ((e && e.message) || e));
        }
      }
      if (!aweme) {
        this.showToast('该作品暂时无法查看');
        return;
      }
      const list = [];
      let targetIdx = 0;
      for (let i = 0; i < this.msgItems.length; i++) {
        const it = this.msgItems[i];
        if (it.kind === 'video' && it.aweme) {
          if (it.itemId === aweme.id) targetIdx = list.length;
          list.push(it.aweme);
        }
      }
      if (list.length === 0) {
        list.push(aweme);
        targetIdx = 0;
      }
      this._prevMode = 'browse';
      this._prevTab = 'msg';
      this.ptSubPage = '';
      this.playFromSub = true;
      this.drawerOpen = false;
      this.playlist = list;
      this.playlistIdx = targetIdx;
      this.playItem(this.playlist[targetIdx]);
    },

    onOpenChatPeerSpace() {
      const conv = this.activeConv;
      if (!conv || conv.isGroup || !conv.peerSecUid) return;
      const seedUser = Object.assign({}, emptyUser(), {
        uid: conv.peerUid || '',
        secUid: conv.peerSecUid,
        nickname: conv.titleText || '',
        sNick: clipText(conv.titleText || '', 12),
        avatar: conv.avatar || ''
      });
      this.openAuthorSpace(conv.peerSecUid, conv.peerUid, seedUser, 'browse');
    },

    async _hydrateImTextEmojis(msgList, myGen) {
      if (!Array.isArray(msgList) || msgList.length === 0) return;
      const seen = {};
      const tasks = [];
      for (let i = 0; i < msgList.length; i++) {
        const m = msgList[i];
        if (!m || m.kind !== 'text' || !m.hasEmoji || !Array.isArray(m.tokens)) continue;
        for (let j = 0; j < m.tokens.length; j++) {
          const tk = m.tokens[j];
          if (tk && tk.type === 'emoji' && tk.url && tk.key && !tk.src && !seen[tk.key]) {
            seen[tk.key] = true;
            tasks.push({ key: tk.key, url: tk.url });
          }
        }
      }
      if (tasks.length === 0) return;
      const BATCH = 4;
      let pendingResolved = {};
      let pendingCount = 0;
      let lastFlushAt = Date.now();
      const applyResolved = (map) => {
        let changed = false;
        const next = this.msgItems.map(function (m) {
          if (!m || m.kind !== 'text' || !m.hasEmoji || !Array.isArray(m.tokens)) return m;
          let tokChanged = false;
          const mappedTokens = m.tokens.map(function (tk) {
            if (tk && tk.type === 'emoji' && tk.key && !tk.src && map[tk.key]) {
              tokChanged = true;
              return Object.assign({}, tk, { src: map[tk.key] });
            }
            return tk;
          });
          if (!tokChanged) return m;
          changed = true;
          return Object.assign({}, m, { tokens: mappedTokens });
        });
        if (changed) {
          this.msgItems = next;
        }
      };
      for (let i = 0; i < tasks.length; i += BATCH) {
        if (this._msgSelectGen !== myGen) return;
        const slice = tasks.slice(i, i + BATCH);
        const results = await Promise.all(slice.map(function (t) {
          return cacheRemoteImage(t.url, t.key).then(function (localSrc) {
            return { key: t.key, src: localSrc || '' };
          }).catch(function () {
            return { key: t.key, src: '' };
          });
        }));
        if (this._msgSelectGen !== myGen) return;
        for (let j = 0; j < results.length; j++) {
          if (results[j] && results[j].src) {
            pendingResolved[results[j].key] = results[j].src;
            pendingCount++;
          }
        }
        const now = Date.now();
        if (pendingCount > 0 && (now - lastFlushAt >= 450 || i + BATCH >= tasks.length)) {
          applyResolved(pendingResolved);
          pendingResolved = {};
          pendingCount = 0;
          lastFlushAt = now;
        }
      }
      if (pendingCount > 0 && this._msgSelectGen === myGen) {
        applyResolved(pendingResolved);
      }
    },

    onCloseMsgEmoji() {
      this._emojiPickerGen = (this._emojiPickerGen || 0) + 1;
      this.msgEmojiOpen = false;
      this.msgEmojiLoading = false;
      this._emoHydratingKeys = {};
    },

    onToggleMsgEmoji() {
      if (!this.activeConvId) return;
      if (this.msgEmojiOpen) {
        this.onCloseMsgEmoji();
        return;
      }
      this._emoFailedKeys = {};
      this.msgEmojiOpen = true;
      if (this.msgEmojiTab === 'fav') {
        const myGen = (this._emojiPickerGen || 0) + 1;
        this._emojiPickerGen = myGen;
        this._openFavStickersTab(myGen);
      } else {
        this._openMsgEmojiPicker();
      }
      this.scrollMsgToBottom(this._msgSelectGen || 0, false);
    },

    onSwitchMsgEmojiTab(tab) {
      const next = tab === 'fav' ? 'fav' : 'emoji';
      if (this.msgEmojiTab === next) return;
      this.msgEmojiTab = next;
      this._emoScrollLastAt = 0;
      this._emojiPickerGen = (this._emojiPickerGen || 0) + 1;
      const myGen = this._emojiPickerGen;
      if (next === 'emoji') {
        this._openMsgEmojiPicker();
      } else {
        this._openFavStickersTab(myGen);
      }
    },

    async _openMsgEmojiPicker() {
      const myGen = (this._emojiPickerGen || 0) + 1;
      this._emojiPickerGen = myGen;
      if (!Array.isArray(this._emojiPickerList) || this._emojiPickerList.length === 0) {
        this.msgEmojiLoading = true;
        this.msgEmojiItems = [];
        const map = await this.ensureEmojiMap();
        if (this._emojiPickerGen !== myGen || !this.msgEmojiOpen || this.msgEmojiTab !== 'emoji') return;
        this._emojiPickerList = buildEmojiPickerItems(map, getCachedImagePath);
        this.msgEmojiLoading = false;
      }
      const list = (this._emojiPickerList || []).map(function (it) {
        return {
          name: it.name,
          key: it.key,
          url: it.url,
          src: it.src || getCachedImagePath(it.key) || ''
        };
      });
      this.msgEmojiItems = list;
      const initCount = 30;
      this._hydrateEmojiRange(0, Math.min(list.length, initCount), myGen);
    },

    async _openFavStickersTab(pickerGen) {
      if (this._favStickersLoaded && this.msgFavStickers.length > 0) {
        const refreshed = this.msgFavStickers.map(function (st) {
          if (st.src) return st;
          const cached = getCachedImagePath(st.key);
          return cached ? Object.assign({}, st, { src: cached, needsCache: false }) : st;
        });
        this.msgFavStickers = refreshed;
        this._hydrateFavRange(0, Math.min(refreshed.length, 16), pickerGen);
        return;
      }
      await this._loadFavStickers(false);
    },

    async _loadFavStickers(loadMore) {
      if (loadMore) {
        if (this.msgFavLoadingMore || this.msgFavCompleted || this.msgFavLoading) return;
        this.msgFavLoadingMore = true;
      } else {
        if (this.msgFavLoading) return;
        this.msgFavLoading = true;
        this.msgFavError = '';
      }
      const myFavGen = (this._favStickersGen || 0) + 1;
      this._favStickersGen = myFavGen;
      const cursor = loadMore ? (this.msgFavCursor || 0) : 0;
      try {
        const res = await this.client.imGetFavoriteStickers({ cursor: cursor, pageSize: 100 });
        if (this._favStickersGen !== myFavGen) return;
        const norm = normalizeFavoriteStickers(res, getCachedImagePath);
        const existing = loadMore ? this.msgFavStickers.slice() : [];
        const seen = {};
        for (let i = 0; i < existing.length; i++) seen[existing[i].id] = true;
        const appended = [];
        for (let i = 0; i < norm.stickers.length; i++) {
          const s = norm.stickers[i];
          if (s && !seen[s.id]) {
            seen[s.id] = true;
            appended.push(s);
          }
        }
        const merged = existing.concat(appended);
        this.msgFavStickers = merged;
        this.msgFavCursor = norm.nextCursor;
        this.msgFavCompleted = norm.isCompleted || (loadMore && appended.length === 0);
        this.msgFavTotal = norm.totalCount || merged.length;
        this._favStickersLoaded = true;
        this.msgFavError = '';
        if (this.msgEmojiOpen && this.msgEmojiTab === 'fav') {
          const pGen = this._emojiPickerGen || 0;
          const startIdx = loadMore ? existing.length : 0;
          const endIdx = Math.min(merged.length, startIdx + 16);
          this._hydrateFavRange(startIdx, endIdx, pGen);
        }
      } catch (e) {
        if (this._favStickersGen === myFavGen && !loadMore) {
          this.msgFavError = (e && e.message) ? String(e.message) : '加载失败';
        } else if (loadMore) {
          this.showToast('加载更多失败', 1400);
        }
      } finally {
        if (this._favStickersGen === myFavGen) {
          this.msgFavLoading = false;
          this.msgFavLoadingMore = false;
        }
      }
    },

    onRetryFavStickers() {
      this._emoFailedKeys = {};
      this._loadFavStickers(false);
    },

    onLoadMoreFavStickers() {
      this._loadFavStickers(true);
    },

    onEmoPanelScroll(e) {
      if (!this.msgEmojiOpen) return;
      const now = Date.now();
      const isEnd = !!(e && e.type === 'scrollend');
      if (!isEnd && now - (this._emoScrollLastAt || 0) < 150) return;
      this._emoScrollLastAt = now;
      let rawY = 0;
      if (e && e.contentOffset && typeof e.contentOffset.y === 'number') rawY = e.contentOffset.y;
      else if (e && e.detail && typeof e.detail.scrollTop === 'number') rawY = e.detail.scrollTop;
      else if (e && typeof e.scrollTop === 'number') rawY = e.scrollTop;
      const y = Math.abs(rawY || 0);
      const vwPx = ((this.L && this.L.num && this.L.num.width) || 960) / 100;
      const pGen = this._emojiPickerGen || 0;
      if (this.msgEmojiTab === 'emoji') {
        const listLen = this.msgEmojiItems.length;
        if (listLen === 0) return;
        const cols = this.isPortraitMode ? 6 : 10;
        const rowH = (this.isPortraitMode ? 4.1667 : 3.3333) * vwPx;
        const viewH = this.isPortraitMode ? (21.8 * vwPx) : 88;
        const firstRow = Math.max(0, Math.floor(y / Math.max(12, rowH)));
        const visRows = Math.max(2, Math.ceil(viewH / Math.max(12, rowH)));
        const start = firstRow * cols;
        const end = Math.min(listLen, (firstRow + visRows + 2) * cols);
        this._hydrateEmojiRange(start, end, pGen);
      } else {
        const listLen = this.msgFavStickers.length;
        if (listLen === 0) return;
        const cols = this.isPortraitMode ? 4 : 8;
        const rowH = (this.isPortraitMode ? 6.6667 : 7.2917) * vwPx;
        const viewH = this.isPortraitMode ? (21.8 * vwPx) : 88;
        const firstRow = Math.max(0, Math.floor(y / Math.max(24, rowH)));
        const visRows = Math.max(2, Math.ceil(viewH / Math.max(24, rowH)));
        const start = firstRow * cols;
        const end = Math.min(listLen, (firstRow + visRows + 2) * cols);
        this._hydrateFavRange(start, end, pGen);
      }
    },

    async _hydrateEmojiRange(start, end, pickerGen) {
      const list = this.msgEmojiItems;
      if (!Array.isArray(list) || list.length === 0) return;
      if (!this._emoHydratingKeys) this._emoHydratingKeys = {};
      if (!this._emoFailedKeys) this._emoFailedKeys = {};
      const lo = Math.max(0, start || 0);
      const hi = Math.min(list.length, end || 0);
      const tasks = [];
      for (let i = lo; i < hi; i++) {
        const it = list[i];
        if (!it || it.src || !it.url || !it.key) continue;
        if (this._emoHydratingKeys[it.key] || this._emoFailedKeys[it.key]) continue;
        this._emoHydratingKeys[it.key] = true;
        tasks.push({ key: it.key, url: it.url });
      }
      if (tasks.length === 0) return;
      const BATCH = 4;
      let pendingResolved = {};
      let pendingCount = 0;
      let lastFlushAt = Date.now();
      const applyResolved = (map) => {
        let changed = false;
        const next = this.msgEmojiItems.map(function (it) {
          if (!it || it.src || !map[it.key]) return it;
          changed = true;
          return Object.assign({}, it, { src: map[it.key] });
        });
        if (changed) this.msgEmojiItems = next;
        const srcList = this._emojiPickerList || [];
        for (let k = 0; k < srcList.length; k++) {
          if (srcList[k] && !srcList[k].src && map[srcList[k].key]) {
            srcList[k].src = map[srcList[k].key];
          }
        }
      };
      for (let i = 0; i < tasks.length; i += BATCH) {
        if (this._emojiPickerGen !== pickerGen || !this.msgEmojiOpen || this.msgEmojiTab !== 'emoji') {
          for (let r = i; r < tasks.length; r++) delete this._emoHydratingKeys[tasks[r].key];
          return;
        }
        const batch = tasks.slice(i, i + BATCH);
        const results = await Promise.all(batch.map(function (t) {
          return cacheRemoteImage(t.url, t.key).then(function (localSrc) {
            return { key: t.key, src: localSrc || '' };
          }).catch(function () {
            return { key: t.key, src: '' };
          });
        }));
        for (let j = 0; j < results.length; j++) {
          const r = results[j];
          if (!r) continue;
          delete this._emoHydratingKeys[r.key];
          if (r.src) {
            pendingResolved[r.key] = r.src;
            pendingCount++;
          } else {
            this._emoFailedKeys[r.key] = true;
          }
        }
        if (this._emojiPickerGen !== pickerGen || !this.msgEmojiOpen || this.msgEmojiTab !== 'emoji') {
          for (let r = i + BATCH; r < tasks.length; r++) delete this._emoHydratingKeys[tasks[r].key];
          return;
        }
        const now = Date.now();
        if (pendingCount > 0 && (now - lastFlushAt >= 350 || i + BATCH >= tasks.length)) {
          applyResolved(pendingResolved);
          pendingResolved = {};
          pendingCount = 0;
          lastFlushAt = now;
        }
      }
      if (pendingCount > 0 && this._emojiPickerGen === pickerGen && this.msgEmojiOpen && this.msgEmojiTab === 'emoji') {
        applyResolved(pendingResolved);
      }
    },

    async _hydrateFavRange(start, end, pickerGen) {
      const list = this.msgFavStickers;
      if (!Array.isArray(list) || list.length === 0) return;
      if (!this._emoHydratingKeys) this._emoHydratingKeys = {};
      if (!this._emoFailedKeys) this._emoFailedKeys = {};
      const lo = Math.max(0, start || 0);
      const hi = Math.min(list.length, end || 0);
      const tasks = [];
      for (let i = lo; i < hi; i++) {
        const st = list[i];
        if (!st || st.src || !st.key || !Array.isArray(st.urls) || st.urls.length === 0) continue;
        if (this._emoHydratingKeys[st.key] || this._emoFailedKeys[st.key]) continue;
        this._emoHydratingKeys[st.key] = true;
        tasks.push({ key: st.key, urls: st.urls });
      }
      if (tasks.length === 0) return;

      async function cacheFirstTwo(urls, key) {
        const lim = Math.min(urls.length, 2);
        for (let u = 0; u < lim; u++) {
          const localSrc = await cacheRemoteImage(urls[u], key);
          if (localSrc) return localSrc;
        }
        return '';
      }

      const BATCH = 4;
      let pendingResolved = {};
      let pendingCount = 0;
      let lastFlushAt = Date.now();
      const applyResolved = (map) => {
        let changed = false;
        const next = this.msgFavStickers.map(function (st) {
          if (!st || st.src || !map[st.key]) return st;
          changed = true;
          return Object.assign({}, st, { src: map[st.key], needsCache: false });
        });
        if (changed) this.msgFavStickers = next;
      };
      for (let i = 0; i < tasks.length; i += BATCH) {
        if (this._emojiPickerGen !== pickerGen || !this.msgEmojiOpen || this.msgEmojiTab !== 'fav') {
          for (let r = i; r < tasks.length; r++) delete this._emoHydratingKeys[tasks[r].key];
          return;
        }
        const batch = tasks.slice(i, i + BATCH);
        const results = await Promise.all(batch.map(function (t) {
          return cacheFirstTwo(t.urls, t.key).then(function (localSrc) {
            return { key: t.key, src: localSrc || '' };
          }).catch(function () {
            return { key: t.key, src: '' };
          });
        }));
        for (let j = 0; j < results.length; j++) {
          const r = results[j];
          if (!r) continue;
          delete this._emoHydratingKeys[r.key];
          if (r.src) {
            pendingResolved[r.key] = r.src;
            pendingCount++;
          } else {
            this._emoFailedKeys[r.key] = true;
          }
        }
        if (this._emojiPickerGen !== pickerGen || !this.msgEmojiOpen || this.msgEmojiTab !== 'fav') {
          for (let r = i + BATCH; r < tasks.length; r++) delete this._emoHydratingKeys[tasks[r].key];
          return;
        }
        const now = Date.now();
        if (pendingCount > 0 && (now - lastFlushAt >= 350 || i + BATCH >= tasks.length)) {
          applyResolved(pendingResolved);
          pendingResolved = {};
          pendingCount = 0;
          lastFlushAt = now;
        }
      }
      if (pendingCount > 0 && this._emojiPickerGen === pickerGen && this.msgEmojiOpen && this.msgEmojiTab === 'fav') {
        applyResolved(pendingResolved);
      }
    },

    async onSendFavSticker(st) {
      if (!this.activeConv || !st || this.msgSending) return;
      const conv = this.activeConv;
      const cid = conv.conversationId;
      const myGen = this._msgSelectGen || 0;
      const selfUid = (this.selfUser && this.selfUser.uid) ? String(this.selfUser.uid) : '';
      this.msgSending = true;
      try {
        const r = await this.client.imSendStickerMessage({
          conversationId: cid,
          conversationShortId: conv.conversationShortId,
          ticket: conv.ticket,
          conversationType: conv.conversationType || 1,
          idStr: st.id,
          uri: st.uri,
          urlList: st.urlList,
          displayName: st.displayName,
          width: st.width,
          height: st.height,
          packageId: st.packageId,
          aweType: 501
        });
        if (r && r.ok) {
          const sentTs = Date.now();
          const smid = String(r.serverMessageId || '');
          const label = st.displayName ? ('[表情] ' + st.displayName) : '[表情包]';
          const sentRawMsg = {
            conversationId: cid,
            conversationType: conv.conversationType || 1,
            serverMessageId: smid,
            indexInConversation: 0,
            indexInConversationStr: '',
            conversationShortId: String(conv.conversationShortId || '0'),
            messageType: 5,
            senderUid: selfUid,
            timestampMs: sentTs,
            senderSecUid: (this.selfUser && this.selfUser.secUid) || '',
            content: {
              aweType: 501,
              id: st.id,
              display_name: st.displayName,
              width: st.width,
              height: st.height,
              url: { uri: st.uri, url_list: st.urlList }
            }
          };
          this._updateConvLastMessageLocal(cid, sentRawMsg, label, '刚刚', true);
          this.onCloseMsgEmoji();
          if (this._msgSelectGen === myGen && this.activeConv && this.activeConv.conversationId === cid) {
            const cleared = this.msgItems.map(function (m) {
              return m.readReceiptText
                ? Object.assign({}, m, { readReceiptText: '', readReceiptShowAvatar: false, readReceiptUnread: false })
                : m;
            });
            const optimisticMsg = {
              key: smid || ('sent_stk_' + sentTs),
              serverMessageId: smid,
              indexInConversation: 0,
              indexInConversationStr: '',
              timestampMs: sentTs,
              messageType: 5,
              kind: 'sticker',
              isMe: true,
              senderUid: selfUid,
              senderLabel: '我',
              timeText: '刚刚',
              bodyText: label,
              stickerUrl: (Array.isArray(st.urls) && st.urls[0]) || '',
              stickerUrls: Array.isArray(st.urls) ? st.urls : [],
              stickerKey: st.key,
              stickerSrc: st.src || getCachedImagePath(st.key) || '',
              stickerNeedsCache: !(st.src || getCachedImagePath(st.key)),
              stickerName: st.displayName || '表情包',
              stickerCompact: false,
              readReceiptText: '未读',
              readReceiptShowAvatar: false,
              readReceiptUnread: true
            };
            this.msgItems = cleared.concat([optimisticMsg]);
            this._msgUserScrolled = false;
            this._msgViewingOlder = false;
            this.scrollMsgToBottom(myGen, false);
            if (optimisticMsg.stickerNeedsCache) {
              this._hydrateImStickers([optimisticMsg], myGen, false);
            }
            this._scheduleSentMessageSync(conv, cid, myGen, smid, 0);
          }
          this.showToast('已发送');
        } else {
          this.showToast((r && r.errorDesc) ? clipText(r.errorDesc, 26) : '发送失败');
        }
      } catch (e) {
        this.showToast((e && e.message) ? clipText(e.message, 26) : '发送失败');
      } finally {
        this.msgSending = false;
      }
    },

    onPickMsgEmoji(em) {
      if (!em || !em.name) return;
      const cur = String(this.msgDraft || '');
      if (cur.length + em.name.length > 120) {
        this.showToast('消息已达字数上限', 1400);
        return;
      }
      this.msgDraft = cur + em.name;
    },

    async onComposeMessage() {
      this.onCloseMsgEmoji();
      this._imBusy = true;
      try {
        const r = await input.open({ value: this.msgDraft, placeholder: '输入私信内容', maxlength: 120 });
        if (r && r.confirmed) {
          this.msgDraft = r.text || '';
        }
      } finally {
        this._imBusy = false;
      }
    },

    _updateConvLastMessageLocal(cid, rawMsg, previewText, timeText, bubbleToTop) {
      if (!cid || !rawMsg) return;
      if (Array.isArray(this._rawMsgConvs)) {
        for (let i = 0; i < this._rawMsgConvs.length; i++) {
          if (this._rawMsgConvs[i] && this._rawMsgConvs[i].conversationId === cid) {
            this._rawMsgConvs[i] = Object.assign({}, this._rawMsgConvs[i], { lastMessage: rawMsg });
            break;
          }
        }
      }
      let updatedConv = null;
      const others = [];
      const nextList = [];
      for (let i = 0; i < this.msgConvs.length; i++) {
        const c = this.msgConvs[i];
        if (c && c.conversationId === cid) {
          updatedConv = Object.assign({}, c, {
            lastMessage: rawMsg,
            lastText: previewText,
            ptLastText: clipText(previewText, 15),
            timeText: timeText || '刚刚',
            lastMsgRead: false,
            hasUnread: false
          });
          nextList.push(updatedConv);
        } else if (c) {
          others.push(c);
          nextList.push(c);
        }
      }
      if (updatedConv) {
        this.msgConvs = bubbleToTop ? [updatedConv].concat(others) : nextList;
        if (this.activeConv && this.activeConv.conversationId === cid) {
          this.activeConv = updatedConv;
        }
      }
    },

    _scheduleSentMessageSync(conv, cid, myGen, serverMessageId, attempt) {
      if (this._msgSentSyncTimer) {
        clearTimeout(this._msgSentSyncTimer);
        this._msgSentSyncTimer = 0;
      }
      const self = this;
      const delayMs = attempt === 0 ? 900 : 1800;
      this._msgSentSyncTimer = setTimeout(function () {
        self._msgSentSyncTimer = 0;
        if (self._msgSelectGen !== myGen || !self.activeConv || self.activeConv.conversationId !== cid) return;
        self.client.imGetConversationHistory(cid, {
          conversationShortId: conv.conversationShortId,
          conversationType: conv.conversationType || 1,
          direction: 1,
          anchorIndex: '0',
          count: 8
        }).then(function (hist) {
          if (self._msgSelectGen !== myGen || !self.activeConv || self.activeConv.conversationId !== cid) return;
          const rawList = (hist && hist.messages) || [];
          const selfUid = (self.selfUser && self.selfUser.uid) ? String(self.selfUser.uid) : '';
          const matched = matchSentImMessageIndex(self.msgItems, rawList, selfUid);
          if (matched.changed) {
            self.msgItems = matched.items;
            const latestMatched = matched.matchedRaws[matched.matchedRaws.length - 1];
            if (latestMatched && latestMatched.indexInConversationStr && latestMatched.indexInConversationStr !== '0') {
              self._recordLocalRead(cid, latestMatched.indexInConversationStr);
              const peerName = (self.activeConv && self.activeConv.titleText) || conv.titleText || '好友';
              const pText = formatImMessageText(latestMatched.content, latestMatched.messageType, peerName);
              self._updateConvLastMessageLocal(cid, latestMatched, pText, '刚刚', false);
            }
          }
          // Check whether the specific newly-sent message has received its server index yet
          let targetIndexed = false;
          for (let i = self.msgItems.length - 1; i >= 0; i--) {
            const it = self.msgItems[i];
            if (!it || !it.isMe) continue;
            if (serverMessageId && it.serverMessageId === serverMessageId) {
              targetIndexed = !!(it.indexInConversationStr && it.indexInConversationStr !== '0');
              break;
            }
          }
          if (targetIndexed) {
            self._refreshActiveChatReadReceipt(self.activeConv || conv, myGen, false);
          } else if (attempt < 2) {
            self._scheduleSentMessageSync(conv, cid, myGen, serverMessageId, attempt + 1);
          }
        }).catch(function () {
          if (attempt < 1 && self._msgSelectGen === myGen && self.activeConv && self.activeConv.conversationId === cid) {
            self._scheduleSentMessageSync(conv, cid, myGen, serverMessageId, attempt + 1);
          }
        });
      }, delayMs);
    },

    async onSendMessage() {
      if (!this.activeConv || !this.msgDraft.trim() || this.msgSending) return;
      const text = this.msgDraft.trim();
      const conv = this.activeConv;
      const cid = conv.conversationId;
      const myGen = this._msgSelectGen || 0;
      const selfUid = (this.selfUser && this.selfUser.uid) ? String(this.selfUser.uid) : '';
      this.msgSending = true;
      try {
        const r = await this.client.imSendTextMessage({
          conversationId: cid,
          conversationShortId: conv.conversationShortId,
          ticket: conv.ticket,
          conversationType: conv.conversationType || 1,
          text: text
        });
        if (r && r.ok) {
          const sentTs = Date.now();
          const smid = String(r.serverMessageId || '');
          const sentRawMsg = {
            conversationId: cid,
            conversationType: conv.conversationType || 1,
            serverMessageId: smid,
            indexInConversation: 0,
            indexInConversationStr: '',
            conversationShortId: String(conv.conversationShortId || '0'),
            messageType: 7,
            senderUid: selfUid,
            timestampMs: sentTs,
            senderSecUid: (this.selfUser && this.selfUser.secUid) || '',
            content: { aweType: 700, type: 0, richTextInfos: [], text: text }
          };
          this._updateConvLastMessageLocal(cid, sentRawMsg, clipText(text, 24), '刚刚', true);
          if (this.msgDraft.trim() === text) {
            this.msgDraft = '';
          }
          if (this._msgSelectGen === myGen && this.activeConv && this.activeConv.conversationId === cid) {
            const parsed = parseCommentTokens(text, this._emojiMap || null, getCachedImagePath);
            const cleared = this.msgItems.map(function (m) {
              return m.readReceiptText
                ? Object.assign({}, m, { readReceiptText: '', readReceiptShowAvatar: false, readReceiptUnread: false })
                : m;
            });
            const optimisticMsg = {
              key: smid || ('sent_' + sentTs),
              serverMessageId: smid,
              indexInConversation: 0,
              indexInConversationStr: '',
              timestampMs: sentTs,
              kind: 'text',
              isMe: true,
              senderUid: selfUid,
              senderLabel: '我',
              timeText: '刚刚',
              bodyText: clipText(text, 48),
              rawText: parsed.text || text,
              hasEmoji: parsed.hasEmoji,
              tokens: parsed.tokens,
              readReceiptText: '未读',
              readReceiptShowAvatar: false,
              readReceiptUnread: true
            };
            this.msgItems = cleared.concat([optimisticMsg]);
            this.onCloseMsgEmoji();
            this._msgUserScrolled = false;
            this._msgViewingOlder = false;
            this.scrollMsgToBottom(myGen, false);
            if (parsed.hasEmoji) {
              this._hydrateImTextEmojis([optimisticMsg], myGen);
            }
            // Sync real server indexInConversation for the sent message so live read-receipt polling tracks it safely
            this._scheduleSentMessageSync(conv, cid, myGen, smid, 0);
          }
          this.showToast('已发送');
        } else {
          this.showToast((r && r.errorDesc) ? clipText(r.errorDesc, 26) : '发送失败');
        }
      } catch (e) {
        this.showToast((e && e.message) ? clipText(e.message, 26) : '发送失败');
      } finally {
        this.msgSending = false;
      }
    },

    /* ---------------- QR LOGIN + SMS MFA ---------------- */
    stopQrPoll() {
      this._qrPollGen++;
      if (this._qrTimer) {
        clearTimeout(this._qrTimer);
        this._qrTimer = 0;
      }
    },

    async onOpenLogin() {
      this._actionResumeItem = null;
      this._actionResumePos = 0;
      if (this.mode === 'play') {
        this._actionResumeItem = (this.curItem && this.curItem.id) ? this.curItem : null;
        this._actionResumePos = this.currentPlayPosMs();
        this.stopPlaybackForBrowse();
      }
      this.loginModal = {
        visible: true,
        step: 'qr',
        mfaMode: 'login',
        mfaTitle: '短信二次验证',
        mfaWay: '',
        mfaType: '',
        qrPath: '',
        statusText: '正在获取二维码…',
        hintText: '请打开手机抖音 App 扫码登录',
        smsCode: '',
        smsDisplay: '______',
        verifyCtx: null,
        pendingAction: null
      };
      this.onRefreshQr();
    },

    async onRefreshQr() {
      this.stopQrPoll();
      this.loginModal = Object.assign({}, this.loginModal, {
        step: 'qr',
        qrPath: '',
        statusText: '正在获取二维码…'
      });
      try {
        await this.client.bootstrap();
        const qr = await this.client.getQrCode();
        const fn = 'dy_qr_' + Date.now() + '.png';
        const wr = await writeQrPngFile(fn, qr.qrcodeBase64);
        if (!wr || !wr.ok) {
          this.loginModal = Object.assign({}, this.loginModal, { statusText: '二维码写入失败' });
          return;
        }
        this.loginModal = Object.assign({}, this.loginModal, {
          qrPath: 'file://' + wr.path,
          statusText: '请使用手机抖音 App 扫码',
          hintText: '二维码有效期约 60 秒'
        });
        this.startQrPoll(qr.token);
      } catch (e) {
        this.loginModal = Object.assign({}, this.loginModal, { statusText: '获取失败，请刷新重试' });
        logWarn('[douyin] qr get err: ' + ((e && e.message) || e));
      }
    },

    startQrPoll(token) {
      this.stopQrPoll();
      const myGen = this._qrPollGen;
      const schedule = (delayMs) => {
        if (this._qrPollGen !== myGen || !this.loginModal.visible || this.loginModal.step !== 'qr') return;
        this._qrTimer = setTimeout(async () => {
          this._qrTimer = 0;
          if (this._qrPollGen !== myGen || !this.loginModal.visible || this.loginModal.step !== 'qr') return;
          let nextDelay = 2200;
          try {
            const r = await this.client.checkQrConnect(token, this.loginModal.verifyCtx);
            if (this._qrPollGen !== myGen || !this.loginModal.visible || this.loginModal.step !== 'qr') return;
            if (r.state === 'throttled') {
              nextDelay = 5000;
              this.loginModal = Object.assign({}, this.loginModal, { statusText: '请求较频繁，稍后自动重试…' });
            } else if (r.state === 'scanned') {
              this.loginModal = Object.assign({}, this.loginModal, { statusText: '已扫码，请在手机确认' });
            } else if (r.state === 'expired') {
              this.stopQrPoll();
              this.loginModal = Object.assign({}, this.loginModal, { statusText: '二维码已过期，请刷新' });
              return;
            } else if (r.state === 'verify') {
              this.stopQrPoll();
              this.loginModal = Object.assign({}, this.loginModal, {
                step: 'mfa',
                mfaWay: '',
                mfaType: '',
                verifyCtx: r.verifyContext,
                statusText: '需要短信二次验证，请点击发送验证码',
                smsCode: '',
                smsDisplay: '______'
              });
              return;
            } else if (r.state === 'confirmed') {
              this.stopQrPoll();
              await this.onLoginSuccess();
              return;
            }
          } catch (e) {
            nextDelay = 3000;
          }
          schedule(nextDelay);
        }, delayMs);
      };
      schedule(2200);
    },

    async onSendMfaSms() {
      if (!this.loginModal.verifyCtx) return;
      try {
        const candidates = pickMfaWays(this.loginModal.verifyCtx);
        let sc = null;
        let usedCand = null;
        let firstErr = '';
        for (let i = 0; i < candidates.length; i++) {
          const cand = candidates[i];
          const res = this.loginModal.mfaMode === 'action'
            ? await this.client.sendSmsCodeSecondary(this.loginModal.verifyCtx, cand)
            : await this.client.sendSmsCodeForQr(this.loginModal.verifyCtx, cand);
          if (res && res.message === 'success') {
            sc = res;
            usedCand = cand;
            break;
          }
          if (!firstErr && res && res.data && res.data.description) {
            firstErr = String(res.data.description);
          }
          sc = res;
        }
        if (sc && sc.message === 'success' && usedCand) {
          const mob = (sc.data && sc.data.mobile) || '绑定手机';
          this.loginModal = Object.assign({}, this.loginModal, {
            mfaWay: usedCand.way,
            mfaType: usedCand.type,
            statusText: '已发送至 ' + mob
          });
        } else {
          const desc = firstErr || (sc && sc.data && sc.data.description) || '发送失败，请稍后重试';
          this.loginModal = Object.assign({}, this.loginModal, { statusText: desc });
        }
      } catch (e) {
        this.loginModal = Object.assign({}, this.loginModal, { statusText: '短信接口异常' });
      }
    },

    async onMfaKey(val) {
      let code = this.loginModal.smsCode || '';
      if (val === 'DEL') {
        code = code.slice(0, -1);
      } else if (val === 'OK') {
        if (code.length < 4) {
          this.loginModal = Object.assign({}, this.loginModal, { statusText: '请输入完整短信验证码' });
          return;
        }
        await this.submitMfaCode(code);
        return;
      } else if (code.length < 6) {
        code += val;
      }
      const padded = code + '______'.slice(code.length);
      this.loginModal = Object.assign({}, this.loginModal, { smsCode: code, smsDisplay: padded });
    },

    async submitMfaCode(code) {
      this.loginModal = Object.assign({}, this.loginModal, { statusText: '正在校验验证码…' });
      try {
        const baseCands = pickMfaWays(this.loginModal.verifyCtx);
        const candidates = [];
        if (this.loginModal.mfaWay) {
          candidates.push({
            way: this.loginModal.mfaWay,
            type: this.loginModal.mfaType || (this.loginModal.mfaWay === 'assist_mobile_sms_verify' ? '39' : '22')
          });
        }
        for (let i = 0; i < baseCands.length; i++) {
          if (!this.loginModal.mfaWay || baseCands[i].way !== this.loginModal.mfaWay) {
            candidates.push(baseCands[i]);
          }
        }
        if (this.loginModal.mfaMode === 'action') {
          let vc = null;
          for (let i = 0; i < candidates.length; i++) {
            vc = await this.client.validateSmsCodeSecondary(this.loginModal.verifyCtx, code, candidates[i]);
            if (vc && vc.message === 'success') break;
          }
          if (!vc || vc.message !== 'success') {
            this.loginModal = Object.assign({}, this.loginModal, { statusText: '验证码错误，请重试' });
            return;
          }
          const ticket = (vc.data && vc.data.ticket) || '';
          const act = this.loginModal.pendingAction;
          const resumeItem = this._actionResumeItem;
          const resumePos = this._actionResumePos || 0;
          this._actionResumeItem = null;
          this._actionResumePos = 0;
          await saveCookies(this.client.exportCookies());
          this.loginModal = Object.assign({}, this.loginModal, { visible: false, pendingAction: null });
          if (typeof act === 'function') {
            await act(ticket);
          }
          if (resumeItem && this.mode === 'play') {
            const latest = (this.curItem && this.curItem.id === resumeItem.id) ? this.curItem : resumeItem;
            this.playItem(latest, resumePos);
          }
          return;
        }
        let vc = null;
        let usedWay = candidates[0].way;
        for (let i = 0; i < candidates.length; i++) {
          usedWay = candidates[i].way;
          vc = await this.client.validateSmsCodeForQr(this.loginModal.verifyCtx, code, candidates[i]);
          if (vc && vc.message === 'success') break;
        }
        if (!vc || vc.message !== 'success') {
          this.loginModal = Object.assign({}, this.loginModal, { statusText: '验证码错误，请重试' });
          return;
        }
        const retryCtx = Object.assign({}, this.loginModal.verifyCtx, {
          passport_mfa_retry_tag: '1',
          std_verify_way: usedWay,
          std_verify_token: (vc.data && vc.data.ticket) || this.loginModal.verifyCtx.std_verify_token || ''
        });
        const r = await this.client.checkQrConnect(this.client.qrToken, retryCtx);
        if (r && r.state === 'confirmed') {
          await this.onLoginSuccess();
        } else {
          this.loginModal = Object.assign({}, this.loginModal, { statusText: '登录验证未完成，请重扫二维码' });
        }
      } catch (e) {
        this.loginModal = Object.assign({}, this.loginModal, { statusText: '验证请求异常' });
      }
    },

    async onLoginSuccess() {
      this.loggedIn = true;
      await this.client.ensureUifid(false);
      await saveCookies(this.client.exportCookies());
      this.loginModal = Object.assign({}, this.loginModal, { visible: false, pendingAction: null });
      cleanupQrFiles();
      if (this.dmBgEnabled && this.quickShadeOk) {
        this._startQuickShadeBgSync();
      }
      this.feedItems = [];
      this.followItems = [];
      this.feedRefreshIdx = 1;
      this.followCursor = 0;
      this.followLevel = 1;
      this.followHasMore = true;
      this.followPlayIdx = 0;
      this.msgConvs = [];
      this.msgItems = [];
      this.activeConvId = '';
      this.activeConv = null;
      this.msgDraft = '';
      this.onCloseMsgEmoji();
      this.msgEmojiTab = 'emoji';
      this.msgFavStickers = [];
      this.msgFavLoading = false;
      this.msgFavLoadingMore = false;
      this.msgFavError = '';
      this.msgFavCursor = 0;
      this.msgFavCompleted = false;
      this.msgFavTotal = 0;
      this._favStickersLoaded = false;
      this._favStickersGen = (this._favStickersGen || 0) + 1;
      this._emoHydratingKeys = {};
      this._emoFailedKeys = {};
      this.msgHasMore = false;
      this.msgLoadingOlder = false;
      this.msgNextIndex = '';
      this._rawMsgConvs = [];
      this._imUserMap = {};
      this._imRelationLoaded = false;
      this._imRelationRes = null;
      this._imPeerNames = {};
      this._lastSavedPeerNamesSig = '';
      this._imAwemeCache = {};
      this._imReadIndexMap = {};
      this._imLocalReadIdxMap = {};
      this._imReadSwitchCache = {};
      this._lastConvListSig = '';
      this._lastConvListRenderAt = 0;
      this.shareFriends = [];
      this.shareError = '';
      this.shareQuery = '';
      this.shareNotice = '';
      this.shareSentMap = {};
      this.shareSendingMap = {};
      this.showToast('登录成功');
      await this.refreshSelfProfile();
      if (this.dmBgEnabled && this.loggedIn) {
        this._syncQuickShadeBgWorker();
      }
      if (this.tab === 'search' && this.searchView === 'result' && this.searchActiveQuery) {
        this.executeSearch(true);
      } else if (this.tab === 'feed') {
        await this.loadFeed(true);
        if (this._isBackground || this._unloaded) return;
        if (this.tab === 'feed' && this.feedItems.length > 0) {
          this.startFeedPlayback(0);
        }
      } else if (this.tab === 'follow') {
        this.selectTab('follow');
      } else if (this.tab === 'msg') {
        this.loadMessages(true);
      } else {
        this.refreshMineView();
      }
    },

    async onImportCookie() {
      this._imBusy = true;
      try {
        const r = await input.open({ value: '', placeholder: '粘贴抖音网页 Cookie', maxlength: 4000 });
        if (r && r.confirmed && r.text) {
          this.client.loadCookies(r.text);
          if (this.client.isLoggedIn()) {
            await this.onLoginSuccess();
          } else {
            this.showToast('未检测到 sessionid，请确认 Cookie');
          }
        }
      } finally {
        this._imBusy = false;
      }
    },

    onOpenSponsorModal() {
      if (this.mode === 'play') this.stopPlaybackForBrowse();
      this.sponsorModalVisible = true;
    },

    onCloseSponsorModal() {
      this.sponsorModalVisible = false;
    },

    onOpenCommentImage(images, startIdx) {
      if (!Array.isArray(images) || images.length === 0) return;
      const idxIn = Math.max(0, Math.min(Number(startIdx) || 0, images.length - 1));
      const clicked = images[idxIn];
      if (!clicked || !clicked.src) return;
      const items = [];
      let mappedIdx = 0;
      for (let i = 0; i < images.length; i++) {
        const im = images[i];
        if (!im || !im.src) continue;
        if (i === idxIn) mappedIdx = items.length;
        const cachedHi = im.originKey ? getCachedImagePath(im.originKey) : '';
        const originUrls = (Array.isArray(im.originUrls) && im.originUrls.length > 0)
          ? im.originUrls.slice()
          : (im.originUrl ? [im.originUrl] : (im.url ? [im.url] : []));
        items.push({
          src: cachedHi || im.originSrc || im.src,
          thumbSrc: im.src,
          originUrl: im.originUrl || '',
          originUrls: originUrls,
          originKey: im.originKey || '',
          hiLoaded: !!cachedHi
        });
      }
      if (items.length === 0) return;
      this.openCommentMediaViewer('image', items, mappedIdx);
    },

    onOpenCommentSticker(cmt) {
      if (!cmt || !cmt.stickerSrc) return;
      const stkUrls = (Array.isArray(cmt.stickerUrls) && cmt.stickerUrls.length > 0)
        ? cmt.stickerUrls.slice()
        : (cmt.stickerUrl ? [cmt.stickerUrl] : []);
      const items = [{
        src: cmt.stickerSrc,
        thumbSrc: cmt.stickerSrc,
        originUrl: cmt.stickerUrl || '',
        originUrls: stkUrls,
        originKey: cmt.stickerKey || '',
        hiLoaded: String(cmt.stickerSrc).indexOf('file://') === 0
      }];
      this.openCommentMediaViewer('sticker', items, 0);
    },

    openCommentMediaViewer(kind, items, startIdx) {
      if (!Array.isArray(items) || items.length === 0) return;
      if (!this._cmtImgResume && this.mode === 'play') {
        this._cmtImgResume = {
          item: (this.curItem && this.curItem.id) ? this.curItem : null,
          posMs: this.currentPlayPosMs(),
          wasState: this.play ? this.play.state : 'idle',
          wasPhotoIdx: this.photoIdx || 0,
          wasPhotoPaused: !!this.photoPaused,
          wasCmtDraft: this.cmtDraft || ''
        };
      }
      // Release KMS video plane / BGM WITHOUT clearing drawerOpen, comments, or expanded replies
      this.gen++;
      this._openingPlay = false;
      this.stopPoll();
      this.clearPhotoTimer();
      this.clearBarTimer();
      this.clearTapTimer();
      this.clearAnimTimers();
      this._seeking = false;
      this.bgmPlaying = false;
      player.stopSync();
      this.play = emptyPlay();
      closeSession(this.makeCtx(this.gen));

      const safeIdx = Math.max(0, Math.min(Number(startIdx) || 0, items.length - 1));
      this.cmtImgViewer = {
        visible: true,
        kind: kind === 'sticker' ? 'sticker' : 'image',
        items: items,
        index: safeIdx,
        statusText: ''
      };
      this.hydrateCmtImgCurrent();
    },

    async hydrateCmtImgCurrent() {
      const v = this.cmtImgViewer;
      if (!v || !v.visible || !Array.isArray(v.items) || v.items.length === 0) return;
      const idx = Math.max(0, Math.min(v.index || 0, v.items.length - 1));
      const cur = v.items[idx];
      if (!cur || cur.hiLoaded || !cur.originKey) {
        if (v.statusText) {
          this.cmtImgViewer = Object.assign({}, v, { statusText: '' });
        }
        return;
      }
      const cached = getCachedImagePath(cur.originKey);
      if (cached) {
        const nextItems = v.items.slice();
        nextItems[idx] = Object.assign({}, cur, { src: cached, hiLoaded: true });
        this.cmtImgViewer = Object.assign({}, v, { items: nextItems, statusText: '' });
        return;
      }
      const urls = Array.isArray(cur.originUrls) ? cur.originUrls : [];
      if (urls.length === 0) return;
      const isSticker = v.kind === 'sticker';
      const hasHigherRes = isSticker
        ? (String(cur.src || '').indexOf('file://') !== 0)
        : (!!cur.originUrl && cur.originUrl !== cur.thumbSrc);
      if (!hasHigherRes) return;

      const myGen = (this._cmtImgGen || 0) + 1;
      this._cmtImgGen = myGen;
      if (!isSticker) {
        this.cmtImgViewer = Object.assign({}, v, { statusText: '高清加载中…' });
      }
      for (let i = 0; i < urls.length; i++) {
        const cand = urls[i];
        if (!cand) continue;
        if (!isSticker && cand === cur.thumbSrc) {
          break;
        }
        const localSrc = await cacheRemoteImage(cand, cur.originKey).catch(function () { return ''; });
        if (!this.cmtImgViewer.visible || this._cmtImgGen !== myGen) return;
        if (localSrc) {
          const latest = this.cmtImgViewer;
          const nextItems = latest.items.slice();
          if (nextItems[idx]) {
            nextItems[idx] = Object.assign({}, nextItems[idx], { src: localSrc, hiLoaded: true });
          }
          this.cmtImgViewer = Object.assign({}, latest, { items: nextItems, statusText: '' });
          return;
        }
      }
      if (!this.cmtImgViewer.visible || this._cmtImgGen !== myGen) return;
      this.cmtImgViewer = Object.assign({}, this.cmtImgViewer, { statusText: '' });
    },

    onCmtImgPrev() {
      const v = this.cmtImgViewer;
      if (!v || !v.visible || !Array.isArray(v.items) || v.items.length <= 1) return;
      const len = v.items.length;
      const nextIdx = (v.index - 1 + len) % len;
      this._cmtImgGen = (this._cmtImgGen || 0) + 1;
      this.cmtImgViewer = Object.assign({}, v, { index: nextIdx, statusText: '' });
      this.hydrateCmtImgCurrent();
    },

    onCmtImgNext() {
      const v = this.cmtImgViewer;
      if (!v || !v.visible || !Array.isArray(v.items) || v.items.length <= 1) return;
      const len = v.items.length;
      const nextIdx = (v.index + 1) % len;
      this._cmtImgGen = (this._cmtImgGen || 0) + 1;
      this.cmtImgViewer = Object.assign({}, v, { index: nextIdx, statusText: '' });
      this.hydrateCmtImgCurrent();
    },

    onCmtImgTS(e) {
      const ts = (e && e.changedTouches) || [];
      if (ts.length > 0) {
        this._cmtImgStartX = Number(ts[0].pageX) || 0;
        this._cmtImgStartY = Number(ts[0].pageY) || 0;
      }
    },

    onCmtImgTE(e) {
      const v = this.cmtImgViewer;
      if (!v || !v.visible || !Array.isArray(v.items) || v.items.length <= 1) return;
      const ts = (e && e.changedTouches) || [];
      if (ts.length === 0) return;
      const now = Date.now();
      if (now - (this._cmtImgLastSwipeAt || 0) < 220) return;
      const endX = Number(ts[0].pageX);
      const endY = Number(ts[0].pageY);
      if (!isFinite(endX) && !isFinite(endY)) return;
      const dx = isFinite(endX) ? (endX - (this._cmtImgStartX || 0)) : 0;
      const dy = isFinite(endY) ? (endY - (this._cmtImgStartY || 0)) : 0;
      if (Math.abs(dx) >= 36 && Math.abs(dx) > Math.abs(dy)) {
        this._cmtImgLastSwipeAt = now;
        if (dx < 0) this.onCmtImgNext();
        else this.onCmtImgPrev();
      }
    },

    onCloseCommentImage() {
      this._cmtImgGen = (this._cmtImgGen || 0) + 1;
      const resume = this._cmtImgResume;
      this._cmtImgResume = null;
      this.cmtImgViewer = emptyCmtImgViewer();
      if (!resume || !resume.item || this.mode !== 'play') return;
      const latest = (this.curItem && this.curItem.id === resume.item.id) ? this.curItem : resume.item;
      if (latest.isImages) {
        const myGen = ++this.gen;
        this.photoIdx = resume.wasPhotoIdx || 0;
        this.photoPaused = !!resume.wasPhotoPaused;
        this.cmtDraft = resume.wasCmtDraft || '';
        this.play = {
          state: this.photoPaused ? 'paused' : 'playing',
          session: null,
          positionMs: 0,
          durationMs: Number(latest.durationMs) || 30000,
          frames: 1,
          note: ''
        };
        if (!this.photoPaused && !this._isBackground && !this._unloaded) {
          this.startPhotoTimer();
          if (latest.bgmUrl) {
            openAudioBgm(this.makeCtx(myGen), {
              url: latest.bgmUrl,
              durationMs: Number(latest.durationMs) || 30000
            }).then((br) => {
              if (this.gen !== myGen || this._isBackground || this._unloaded) {
                if ((this._isBackground || this._unloaded) && br && br.ok) {
                  player.stopSync();
                  closeSession(this.makeCtx(myGen));
                }
                return;
              }
              if (!br || !br.ok) return;
              this.play = Object.assign({}, this.play, { session: br.session });
              this.bgmPlaying = true;
            }).catch(() => {});
          }
        } else if (!this.photoPaused) {
          this.photoPaused = true;
          this.play = Object.assign({}, this.play, { state: 'paused', session: null });
        }
        return;
      }
      this.playItem(latest, resume.posMs || 0, '', { preserveComments: true });
      this.cmtDraft = resume.wasCmtDraft || '';
    },

    onCloseLogin() {
      this.stopQrPoll();
      cleanupQrFiles();
      const resumeItem = this._actionResumeItem;
      const resumePos = this._actionResumePos || 0;
      this._actionResumeItem = null;
      this._actionResumePos = 0;
      this.loginModal = Object.assign({}, this.loginModal, { visible: false, pendingAction: null });
      if (resumeItem && this.mode === 'play') {
        const latest = (this.curItem && this.curItem.id === resumeItem.id) ? this.curItem : resumeItem;
        this.playItem(latest, resumePos);
      }
    },

    clearAccountRuntimeState(opts) {
      const o = opts || {};
      this.stopQrPoll();
      this._stopChatLivePoll();
      this._stopMsgListPoll();
      this.clearPhotoTimer();
      this._cmtImgGen = (this._cmtImgGen || 0) + 1;
      this._cmtImgResume = null;
      this.cmtImgViewer = emptyCmtImgViewer();
      this.photoIdx = 0;
      this.photoDir = '';
      this.photoAnimKey++;
      this.photoPaused = false;
      this.bgmPlaying = false;
      this.cmtDraft = '';
      cancelAllDyHttp();
      this._authorReqGen++;
      this._mineReqGen++;
      this._msgSelectGen++;
      this._searchGen++;
      this._shareReqGen++;
      if (this._shareNoticeTimer) {
        clearTimeout(this._shareNoticeTimer);
        this._shareNoticeTimer = 0;
      }
      this.client.logout();
      this.loggedIn = false;
      this._stopQuickShadeBgSync();
      this._pendingLaunchConvId = '';
      this._pendingLaunchUid = '';
      resetQuickShadeSyncState();
      saveDmMeta({ selfUid: '', localReadIdxMap: {}, peerNames: {} }).catch(function () { /* non-fatal */ });
      unregisterDouyinBgWorker().catch(function () { /* non-fatal */ });
      if (this.quickShadeOk) {
        syncDouyinDmsToQuickShade([], { force: true }).catch(function () { /* non-fatal */ });
      }
      this.selfUser = emptyUser();
      this.feedItems = [];
      this.searchVideoItems = [];
      this.searchUserItems = [];
      this.followItems = [];
      this.playlist = [];
      this.playlistIdx = 0;
      this.curItem = emptyItem();
      this.comments = [];
      this.relatedItems = [];
      this.space = { secUid: '', uid: '', user: emptyUser(), posts: [], cursor: 0, hasMore: false, loading: false, statusText: '' };
      this.feedRefreshIdx = 1;
      this.mobileFeedCursor = 0;
      this.followCursor = 0;
      this.followLevel = 1;
      this.followHasMore = true;
      this.followPlayIdx = 0;
      this.followError = '';
      this.followStatusText = '';
      this.msgConvs = [];
      this.msgItems = [];
      this.activeConvId = '';
      this.activeConv = null;
      this.msgDraft = '';
      this.onCloseMsgEmoji();
      this.msgEmojiTab = 'emoji';
      this.msgFavStickers = [];
      this.msgFavLoading = false;
      this.msgFavLoadingMore = false;
      this.msgFavError = '';
      this.msgFavCursor = 0;
      this.msgFavCompleted = false;
      this.msgFavTotal = 0;
      this._favStickersLoaded = false;
      this._favStickersGen = (this._favStickersGen || 0) + 1;
      this._emoHydratingKeys = {};
      this._emoFailedKeys = {};
      this.msgHasMore = false;
      this.msgLoadingOlder = false;
      this.msgNextIndex = '';
      this._rawMsgConvs = [];
      this._imUserMap = {};
      this._imRelationLoaded = false;
      this._imRelationRes = null;
      this._imPeerNames = {};
      this._lastSavedPeerNamesSig = '';
      this._imAwemeCache = {};
      this._imReadIndexMap = {};
      this._imLocalReadIdxMap = {};
      this._imReadSwitchCache = {};
      this._lastConvListSig = '';
      this._lastConvListRenderAt = 0;
      this.shareFriends = [];
      this.shareLoading = false;
      this.shareError = '';
      this.shareQuery = '';
      this.shareNotice = '';
      this.shareSentMap = {};
      this.shareSendingMap = {};
      this.drawerMode = 'cmt';
      this.mineVideoItems = [];
      this.mineUserItems = [];
      if (o.clearSearchHistory) {
        this.searchHistory = [];
        saveSearchHistory([]);
      }
    },

    async onLogout() {
      this.clearAccountRuntimeState({ clearSearchHistory: true });
      await saveCookies({});
      this.showToast('已退出登录');
    },

    /* ---------------- SETTINGS ---------------- */
    async onQuickSwitchOrientation() {
      if (this._shouldSuppressSpeedClick()) return;
      if (this._switchingOrientation) return;
      this._switchingOrientation = true;
      this.onCloseMsgEmoji();
      try {
        const next = nextUiMode(this.settings.uiMode);
        const hasItem = !!(this.curItem && this.curItem.id);
        const targetItem = hasItem ? Object.assign({}, this.curItem) : null;

        // Photo-post (图文): no hardware KMS plane — keep BGM & current photo seamlessly
        if (targetItem && targetItem.isImages) {
          this.clearBarTimer();
          this.clearTapTimer();
          this.drawerOpen = false;
          this.drawerClosing = false;
          this.immersive = false;
          this.barVisible = false;
          this.ptSubPage = '';
          this.settings = Object.assign({}, this.settings, { uiMode: next, uiModeChosen: true });
          saveVideoSettings(this.settings);
          this.showToast(next === 'portrait' ? '已切换竖屏' : '已切换横屏', 1600);
          return;
        }

        // Video: capture exact playback position before reopening pipeline in the new orientation
        let resumePos = this.currentPlayPosMs();
        const durMs = Number(this.play && this.play.durationMs) || Number(targetItem && targetItem.durationMs) || 0;
        if (targetItem && this.play && this.play.session) {
          try {
            const st = await readStatus(this.makeCtx(this.gen));
            if (st && st.ok && typeof st.positionMs === 'number' && isFinite(st.positionMs) && st.positionMs > 0) {
              resumePos = st.positionMs;
            }
          } catch (e) { /* fallback to last polled positionMs */ }
        }
        if (durMs > 0 && resumePos >= durMs - 1500) {
          resumePos = 0;
        }

        this.clearBarTimer();
        this.clearTapTimer();
        this.drawerOpen = false;
        this.drawerClosing = false;
        this.immersive = false;
        this.barVisible = false;
        this.ptSubPage = '';
        if (targetItem && this.mode === 'play') {
          this.gen++;
          this._openingPlay = false;
          this.stopPoll();
          player.stopSync();
          this.play = Object.assign({}, emptyPlay(), { state: 'loading', note: '正在切换方向…' });
        }
        this.settings = Object.assign({}, this.settings, { uiMode: next, uiModeChosen: true });
        saveVideoSettings(this.settings);
        this.showToast(next === 'portrait' ? '已切换竖屏' : '已切换横屏', 1600);

        if (targetItem && this.mode === 'play') {
          await this.playItem(targetItem, resumePos, '', { preserveComments: true });
        }
      } finally {
        this._switchingOrientation = false;
      }
    },

    async onToggleUiMode() {
      const next = nextUiMode(this.settings.uiMode);
      this.stopPlaybackForBrowse();
      this.settings = Object.assign({}, this.settings, { uiMode: next, uiModeChosen: true });
      saveVideoSettings(this.settings);
      this.drawerOpen = false;
      this.drawerClosing = false;
      this.immersive = false;
      this.ptSubPage = '';
      this.playFromSub = false;
      this.feedItems = [];
      this.feedPlayIdx = 0;
      this.feedRefreshIdx = 1;
      this.mobileFeedCursor = 0;
      this.playlist = [];
      this.playlistIdx = 0;
      this.curItem = emptyItem();
      this.tab = 'feed';
      this.mode = 'play';
      this.play = Object.assign({}, emptyPlay(), { state: 'loading', note: '正在切换界面模式…' });
      this.showToast(next === 'portrait' ? '已切换为竖屏模式' : '已切换为横屏模式');
      await this.loadFeed(true);
      if (this._isBackground || this._unloaded) {
        if (this.feedItems.length === 0) this._bootDeferred = true;
        return;
      }
      if (this.tab === 'feed' && this.mode === 'play') {
        if (this.feedItems.length > 0) this.startFeedPlayback(0);
        else this.play = Object.assign({}, this.play, { state: 'error', note: this.feedError || '加载失败' });
      }
    },

    async onTogglePortraitFilter() {
      const next = nextPortraitFilter(this.settings.portraitFilter);
      this.settings = Object.assign({}, this.settings, { portraitFilter: next });
      await saveVideoSettings(this.settings);
      this.showToast(next === 'all' ? '已显示全部（含横屏）' : '已切换为仅竖屏与图文');
      if (this.isPortraitMode) {
        this.feedItems = [];
        this.feedPlayIdx = 0;
        this.mobileFeedCursor = 0;
        await this.loadFeed(true);
        if (this._isBackground || this._unloaded) return;
        if (this.tab === 'feed' && this.mode === 'play' && !this.ptSubPage && this.feedItems.length > 0) {
          this.startFeedPlayback(0);
        }
      }
    },

    async onCycleQuality() {
      this.settings = Object.assign({}, this.settings, { quality: nextQuality(this.settings.quality) });
      await saveVideoSettings(this.settings);
      this.showToast('清晰度偏好：' + this.settings.quality);
    },

    async onToggleAutoNext() {
      this.settings = Object.assign({}, this.settings, { autoPlayNext: !this.settings.autoPlayNext });
      await saveVideoSettings(this.settings);
      this.showToast(this.settings.autoPlayNext ? '自动连播已开启' : '自动连播已关闭');
      this.scheduleBarAutoHide();
    },

    async onCycleFpsCap() {
      this.settings = Object.assign({}, this.settings, { fpsCap: nextFpsCap(this.settings.fpsCap) });
      await saveVideoSettings(this.settings);
      this.showToast('帧率上限：' + this.fpsCapLabel);
    },

    async refreshQuickShadeStatus(opts) {
      const skipWorkerSync = !!(opts && opts.skipWorkerSync === true);
      const health = await checkQuickShadeHealth({ timeoutMs: 1000 });
      this.quickShadeOk = !!(health && health.ok);
      this.quickShadeChecked = true;
      if (this.loggedIn && this.dmBgEnabled && this.quickShadeOk) {
        this._startQuickShadeBgSync();
        if (!skipWorkerSync) {
          this._syncQuickShadeBgWorker();
        }
      } else {
        this._stopQuickShadeBgSync();
      }
      return this.quickShadeOk;
    },

    async onToggleDmBgReceive() {
      const nextBg = !this.dmBgEnabled;
      const saved = await saveDmSettings({ bgReceive: nextBg });
      this.dmBgEnabled = !!saved.bgReceive;
      this.dmAutoStart = !!saved.bootAutoStart;
      if (this.dmBgEnabled) {
        const ok = await this.refreshQuickShadeStatus({ skipWorkerSync: true });
        if (ok) {
          if (this.loggedIn) {
            await this._syncQuickShadeBgWorker();
            this.showToast('后台接收私信已开启');
          } else {
            this.showToast('后台接收私信已开启（登录后生效）');
          }
        } else {
          this.showToast('已开启，但未检测到 QuickShade');
        }
      } else {
        this._stopQuickShadeBgSync();
        unregisterDouyinBgWorker().catch(function () { /* non-fatal */ });
        this.showToast('后台接收私信已关闭（已联动关闭自启）');
      }
    },

    async onToggleDmAutoStart() {
      const nextAuto = !this.dmAutoStart;
      const saved = await saveDmSettings({ bootAutoStart: nextAuto });
      this.dmBgEnabled = !!saved.bgReceive;
      this.dmAutoStart = !!saved.bootAutoStart;
      if (this.dmAutoStart) {
        const ok = await this.refreshQuickShadeStatus({ skipWorkerSync: true });
        if (ok) {
          if (this.loggedIn) {
            await this._syncQuickShadeBgWorker();
          }
          this.showToast('开机自启与后台接收私信已开启');
        } else {
          this.showToast('已开启自启，但未检测到 QuickShade');
        }
      } else {
        if (this.dmBgEnabled && this.loggedIn) {
          this._syncQuickShadeBgWorker();
        } else {
          unregisterDouyinBgWorker().catch(function () { /* non-fatal */ });
        }
        this.showToast('开机自启私信模块已关闭');
      }
    },

    async onResetGuestSession() {
      this.clearAccountRuntimeState({ clearSearchHistory: false });
      await saveCookies({});
      await this.client.bootstrap();
      await saveCookies(this.client.exportCookies());
      this.showToast('已重置游客会话');
      this.loadFeed(true);
    },

    /* ---------------- LIFECYCLE & SAFE TEARDOWN ---------------- */
    onHide() {
      this.onAppHide();
    },

    onShow() {
      this.onAppShow();
    },

    onAppHide() {
      if (this._isBackground) return;
      if (this._imBusy) {
        this.clearAllTimers();
        this.resetSpeed2x({ applyRate: false });
        player.stopSync();
        flushPendingCookies();
        return;
      }
      this._isBackground = true;
      this.gen++;
      this._openingPlay = false;
      logWarn('[douyin] onAppHide -> sync teardown');
      this.clearAllTimers();
      this.resetSpeed2x({ applyRate: false });
      this._seeking = false;
      this.photoPaused = true;
      this.bgmPlaying = false;
      player.stopSync();
      if (this.mode === 'play') {
        this.play = Object.assign({}, this.play, {
          state: (this.curItem && this.curItem.id) ? 'paused' : this.play.state,
          session: null,
          positionMs: this.currentPlayPosMs()
        });
      }
      flushPendingCookies();
      cleanupQrFiles();
      cancelAllDyHttp();
      cancelAllImageJobs();
      if (this.dmBgEnabled && this.loggedIn) {
        this._syncQuickShadeBgWorker();
      }
    },

    _resumeAfterAppShow() {
      if (this._isBackground || this._unloaded) return;
      const canResumePlay = this.mode === 'play' && this.curItem && this.curItem.id && this.play && this.play.state === 'paused' && !this.play.session && !this._openingPlay;
      if (canResumePlay) {
        this.playItem(this.curItem, this.currentPlayPosMs());
        return;
      }
      const needFeedBootRecovery = (
        this.tab === 'feed' &&
        this.mode === 'play' &&
        (!this.curItem || !this.curItem.id) &&
        !this.showModePicker &&
        !this.showNetworkNotice &&
        (this._bootDeferred || this.bootSplash || this.feedError === 'DYHTTP_CANCELLED')
      );
      if (needFeedBootRecovery) {
        if (this.feedItems.length > 0) {
          this._bootDeferred = false;
          this.startFeedPlayback(Math.max(0, Math.min(this.feedPlayIdx || 0, this.feedItems.length - 1)));
        } else if (!this.feedLoading) {
          this.startInitialFeedBoot();
        }
        return;
      }
      const needFollowRecovery = (
        this.tab === 'follow' &&
        this.mode === 'play' &&
        this.loggedIn &&
        (!this.curItem || !this.curItem.id) &&
        this.followError === 'DYHTTP_CANCELLED'
      );
      if (needFollowRecovery) {
        if (this.followItems.length > 0) {
          this.startFollowPlayback(Math.max(0, Math.min(this.followPlayIdx || 0, this.followItems.length - 1)));
        } else if (!this.followLoading) {
          this.onRetryFollowFeed();
        }
        return;
      }
      if (this.loggedIn && this.tab === 'msg') {
        if (this._isChatViewVisible() && this.activeConv) {
          this._pollActiveChatMessages(this.activeConv, this._msgSelectGen || 0);
          this._startChatLivePoll(this.activeConv, this._msgSelectGen || 0);
        }
        if (this._isMsgListVisible()) {
          this._pollConversationListSilent(true);
          this._startMsgListPoll();
        }
      }
    },

    onAppShow() {
      if (!this._isBackground || this._unloaded) return;
      this._isBackground = false;
      logWarn('[douyin] onAppShow');
      if (this.loggedIn && this.dmBgEnabled && this.quickShadeOk) {
        this._startQuickShadeBgSync();
      }
      const self = this;
      if (!(this.dmBgEnabled && this.quickShadeOk)) {
        const now = Date.now();
        if (this.dmBgEnabled && !this.quickShadeOk && (now - (this._lastQsHealthRetryAt || 0) >= 30000)) {
          this._lastQsHealthRetryAt = now;
          this.refreshQuickShadeStatus().then(function (ok) {
            if (self._isBackground || self._unloaded || !ok) return;
            consumeQuickShadeLaunch().then(function (launch) {
              if (self._isBackground || self._unloaded) return;
              if (launch && (launch.tab === 'im' || launch.tab === 'message' || launch.tab === 'dm' || launch.convId)) {
                self.openImConvFromLaunch(launch.convId, launch.uid);
              }
            }).catch(function () { /* ignore */ });
          }).catch(function () { /* ignore */ });
        }
        this._resumeAfterAppShow();
        return;
      }
      consumeQuickShadeLaunch().then(function (launch) {
        if (self._isBackground || self._unloaded) return;
        if (launch && (launch.tab === 'im' || launch.tab === 'message' || launch.tab === 'dm' || launch.convId)) {
          self.openImConvFromLaunch(launch.convId, launch.uid);
          return;
        }
        self._resumeAfterAppShow();
      }).catch(function () {
        if (self._isBackground || self._unloaded) return;
        self._resumeAfterAppShow();
      });
    },

    onUnload() {
      this._unloaded = true;
      this.gen++;
      this._openingPlay = false;
      this.clearAllTimers();
      if (this._speedGesture) this._speedGesture.dispose();
      player.stopSync();
      if (this._toastTimer) clearTimeout(this._toastTimer);
      if (this._shareNoticeTimer) clearTimeout(this._shareNoticeTimer);
      unregisterAppLifecycle();
      input.dispose();
      flushPendingCookies();
      cleanupQrFiles();
      cancelAllDyHttp();
      cancelAllImageJobs();
      closeSession(this.makeCtx(this.gen));
    }
  }
};
</script>

<style lang="less" scoped>@import "base.less";</style>
