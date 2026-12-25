<template>
  <!-- Top-level Douyin Web QR Login & SMS MFA page (v-if replacement, no absolute overlays on Falcon) -->
  <div v-if="loginModal.visible" class="dy-login-page">
    <div class="dy-login-card">
      <div v-if="loginModal.step === 'qr'" class="dy-qr-box">
        <image v-if="loginModal.qrPath" class="dy-qr-img" :src="loginModal.qrPath" resize="contain"></image>
        <text v-if="!loginModal.qrPath" class="dy-state-sub">{{ loginModal.statusText }}</text>
      </div>

      <div v-if="loginModal.step === 'qr'" class="dy-login-side">
        <div class="dy-login-brand">
          <image class="dy-login-logo" :src="icons.logo" resize="contain"></image>
          <text class="dy-login-title">扫码登录抖音</text>
        </div>
        <text class="dy-login-status">{{ loginModal.statusText }}</text>
        <text class="dy-login-hint">{{ loginModal.hintText }}</text>
        <div class="dy-login-btns">
          <div class="dy-btn dy-btn-first dy-btn-rose" @click="onRefreshQr"><text class="dy-btn-text">刷新二维码</text></div>
          <div class="dy-btn" @click="onImportCookie"><text class="dy-btn-text dy-btn-text-dim">导入Cookie</text></div>
          <div class="dy-btn" @click="onCloseLogin"><text class="dy-btn-text dy-btn-text-dim">返回</text></div>
        </div>
      </div>

      <!-- SMS MFA step -->
      <div v-if="loginModal.step === 'mfa'" class="dy-login-side">
        <div class="dy-login-brand">
          <image class="dy-login-logo" :src="icons.logo" resize="contain"></image>
          <text class="dy-login-title">{{ loginModal.mfaTitle || '短信二次验证' }}</text>
        </div>
        <text class="dy-login-status">{{ loginModal.statusText }}</text>
        <div class="dy-code-box">
          <text class="dy-code-text">{{ loginModal.smsDisplay }}</text>
        </div>
        <div class="dy-login-btns">
          <div class="dy-btn dy-btn-first dy-btn-rose" @click="onSendMfaSms"><text class="dy-btn-text">发送验证码</text></div>
          <div class="dy-btn" @click="onCloseLogin"><text class="dy-btn-text dy-btn-text-dim">取消</text></div>
        </div>
      </div>

      <div v-if="loginModal.step === 'mfa'" class="dy-keypad-grid">
        <div v-for="k in mfaKeys" :key="k.id" :class="k.cls" @click="onMfaKey(k.val)">
          <text class="dy-key-text">{{ k.label }}</text>
        </div>
      </div>
    </div>
  </div>

  <!-- Top-level Fullscreen Launch Splash (100vw x 100vh) -->
  <div v-else-if="bootSplash" class="dy-splash-page">
    <image class="dy-splash-logo" :src="icons.logo" resize="contain"></image>
    <text class="dy-splash-slogan">抖音记录美好生活</text>
    <text class="dy-splash-status">{{ bootSplashText }}</text>
    <div v-if="bootSplashError" class="dy-splash-actions">
      <div class="dy-btn dy-btn-first dy-btn-rose" @click="onRetryBoot">
        <text class="dy-btn-text">重试</text>
      </div>
      <div class="dy-btn" @click="onSkipBootSplash">
        <text class="dy-btn-text dy-btn-text-dim">进入应用</text>
      </div>
    </div>
  </div>

  <!-- Main Douyin Web Application Shell -->
  <div v-else :class="rootPageClass">

    <!-- ==================== PERSISTENT DOUYIN WEB LEFT SIDEBAR ==================== -->
    <div v-if="!immersive" class="dy-rail" :style="L.rail">
      <div class="dy-brand" @click="selectTab('feed')">
        <image class="dy-brand-logo" :src="icons.logo" resize="contain"></image>
        <text class="dy-brand-name">抖音</text>
      </div>
      <div
        v-for="t in navTabs"
        :key="t.id"
        :class="tab === t.id ? (t.last ? 'dy-nav-item dy-nav-item-on dy-nav-item-last' : 'dy-nav-item dy-nav-item-on') : (t.last ? 'dy-nav-item dy-nav-item-last' : 'dy-nav-item')"
        @click="selectTab(t.id)"
      >
        <image class="dy-nav-icon" :src="tab === t.id ? t.iconOn : t.icon" resize="contain"></image>
        <text :class="tab === t.id ? 'dy-nav-label dy-nav-label-on' : 'dy-nav-label'">{{ t.label }}</text>
      </div>
    </div>

    <!-- ==================== DOUYIN WEB VIDEO THEATER (DEFAULT LAUNCH VIEW!) ==================== -->
    <!-- Immersive Full-Screen Mode (清屏: full 960x266 video + floating 5s progress bar on single-tap, double-tap pause) -->
    <div v-if="mode === 'play' && immersive" class="dy-immersive-wrap" :style="L.playFull">
      <div
        class="dy-stage-video"
        :style="showFloatingBar ? L.immersiveVideoBar : L.immersiveVideoFull"
        @touchstart="onStageTS"
        @touchend="onStageTE"
        @click="onStageTap"
      >
        <video v-if="holeVisible" class="dy-video-hole" @touchstart="onStageTS" @touchend="onStageTE" @click="onStageTap"></video>
        <div v-if="!holeVisible" :key="'imm-idle-' + stageAnimKey" :class="stageIdleClass">
          <image v-if="curItem.cover && play.state !== 'error'" class="dy-idle-cover" :src="curItem.cover" resize="contain"></image>
          <image v-if="!curItem.cover || play.state === 'error'" class="dy-idle-logo" :src="icons.logo" resize="contain"></image>
          <text v-if="!curItem.cover || play.state === 'error'" class="dy-idle-title">{{ playIdleText }}</text>
        </div>
      </div>

      <div v-if="showFloatingBar" class="dy-bar" :style="L.stageBarFull">
        <div class="dy-bar-seek-row">
          <seekbar
            class="dy-seek-bar"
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
        <div class="dy-bar-ctrl-row">
          <div class="dy-bar-left">
            <div class="dy-bar-playbtn" @click="onTogglePlayPause">
              <image class="dy-bar-playicon" :src="play.state === 'playing' ? icons.pause : icons.play" resize="contain"></image>
            </div>
            <text class="dy-bar-time">{{ posText }}</text>
            <text class="dy-bar-time-dim">{{ durSlashText }}</text>
            <text v-if="play.state === 'paused'" class="dy-bar-paused-tag">已暂停</text>
            <text v-if="toastText" class="dy-bar-toast">{{ toastText }}</text>
          </div>
          <div class="dy-bar-right">
            <div class="dy-bar-pill" @click="onCyclePlayQuality">
              <text class="dy-bar-pill-text">{{ playBadgeText }}</text>
            </div>
            <div class="dy-bar-pill dy-bar-pill-on" @click="onToggleImmersive">
              <text class="dy-bar-pill-text dy-bar-pill-text-on">退出清屏</text>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="mode === 'play' && !immersive" :class="holeVisible ? 'dy-theater' : 'dy-theater dy-theater-solid'" :style="L.content">
      <!-- Main Theater Row: Fixed Full-Height Left Info + Center Video/Floating-Bar Column + Fixed Full-Height Right Actions -->
      <div class="dy-theater-main" :style="showDrawer ? L.theaterMainDrawer : L.theaterMainWide">

        <!-- Left Seamless Black Info Column (fixed 266px height — never jumps or ghosts) -->
        <div class="dy-stage-left" :style="showDrawer ? L.stageLeftDrawer : L.stageLeftWide" @touchstart="onStageTS" @touchend="onStageTE">
          <div class="dy-stage-toprow">
            <div v-if="playFromSub" class="dy-back-pill" @click="onExitPlay">
              <image class="dy-back-icon" :src="icons.back" resize="contain"></image>
              <text class="dy-back-text">返回</text>
            </div>
            <div v-if="!playFromSub" class="dy-stage-tag" @click="onRefreshFeedStream">
              <text class="dy-stage-tag-text">{{ feedIndexLabel }}</text>
            </div>
          </div>

          <div :key="'info-' + stageAnimKey" :class="stageInfoClass">
            <div class="dy-stage-author-row">
              <div class="dy-stage-author-btn" @click="onOpenCurrentAuthor">
                <text class="dy-stage-author">{{ stageAuthorText }}</text>
              </div>
              <div
                v-if="curItem.authorSecUid"
                :class="curItem.followed ? 'dy-stage-follow dy-stage-follow-on' : 'dy-stage-follow'"
                @click="onFollowCurrent"
              >
                <text :class="curItem.followed ? 'dy-stage-follow-text dy-stage-follow-text-on' : 'dy-stage-follow-text'">{{ curItem.followed ? '已关注' : '+ 关注' }}</text>
              </div>
            </div>
            <div class="dy-stage-desc-box">
              <text class="dy-stage-desc">{{ stageDescText }}</text>
            </div>
            <text class="dy-stage-meta">{{ stageMetaText }}</text>
          </div>
        </div>

        <!-- Center Video Column (Full top-to-bottom 266px video + translucent floating bottom control bar strictly over video) -->
        <div class="dy-stage-center" :style="showDrawer ? L.stageCenterDrawer : L.stageCenterWide">
          <div
            class="dy-stage-video"
            :style="stageVideoStyle"
            @touchstart="onStageTS"
            @touchend="onStageTE"
            @click="onStageTap"
          >
            <video v-if="holeVisible" class="dy-video-hole" @touchstart="onStageTS" @touchend="onStageTE" @click="onStageTap"></video>
            <div v-if="!holeVisible" :key="'idle-' + stageAnimKey" :class="stageIdleClass">
              <image v-if="curItem.cover && play.state !== 'error'" class="dy-idle-cover" :src="curItem.cover" resize="contain"></image>
              <image v-if="!curItem.cover || play.state === 'error'" class="dy-idle-logo" :src="icons.logo" resize="contain"></image>
              <text v-if="!curItem.cover || play.state === 'error'" class="dy-idle-title">{{ playIdleText }}</text>
              <text v-if="(!curItem.cover || play.state === 'error') && play.note" class="dy-idle-sub">{{ play.note }}</text>
              <div v-if="play.state === 'error'" class="dy-btn dy-btn-first dy-btn-rose" style="margin-top: 3.0075vh;" @click="onRetryPlay">
                <text class="dy-btn-text">重试</text>
              </div>
            </div>
          </div>

          <!-- Floating Translucent Bottom Control Bar (auto-hides after 5s, single-tap shows/hides) -->
          <div v-if="showFloatingBar" :class="showDrawer ? 'dy-bar dy-bar-compact' : 'dy-bar'" :style="showDrawer ? L.stageBarDrawer : L.stageBarWide">
            <div class="dy-bar-seek-row">
              <seekbar
                class="dy-seek-bar"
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

            <div class="dy-bar-ctrl-row">
              <div class="dy-bar-left">
                <div class="dy-bar-playbtn" @click="onTogglePlayPause">
                  <image class="dy-bar-playicon" :src="play.state === 'playing' ? icons.pause : icons.play" resize="contain"></image>
                </div>
                <text class="dy-bar-time">{{ posText }}</text>
                <text class="dy-bar-time-dim">{{ durSlashText }}</text>
                <text v-if="play.state === 'paused' && !showDrawer" class="dy-bar-paused-tag">已暂停</text>
                <text v-if="toastText && !showDrawer" class="dy-bar-toast">{{ toastText }}</text>
              </div>

              <div class="dy-bar-right">
                <div :class="settings.autoPlayNext ? 'dy-bar-pill dy-bar-pill-on' : 'dy-bar-pill'" @click="onToggleAutoNext">
                  <text :class="settings.autoPlayNext ? 'dy-bar-pill-text dy-bar-pill-text-on' : 'dy-bar-pill-text'">连播</text>
                </div>
                <div class="dy-bar-pill" @click="onCyclePlayQuality">
                  <text class="dy-bar-pill-text">{{ playBadgeText }}</text>
                </div>
                <div class="dy-bar-pill" @click="onToggleImmersive">
                  <text class="dy-bar-pill-text">清屏</text>
                </div>
                <div :class="showDrawer && drawerMode === 'cmt' ? 'dy-bar-pill dy-bar-pill-on' : 'dy-bar-pill'" @click="onToggleDrawer">
                  <text :class="showDrawer && drawerMode === 'cmt' ? 'dy-bar-pill-text dy-bar-pill-text-on' : 'dy-bar-pill-text'">{{ showDrawer && drawerMode === 'cmt' ? '收起' : '评论' }}</text>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Seamless Black Douyin Action Stack + Vertical Switcher Capsule (fixed 266px height) -->
        <div :class="showDrawer ? 'dy-stage-right dy-stage-right-compact' : 'dy-stage-right'" :style="showDrawer ? L.stageRightDrawer : L.stageRightWide">
          <div :key="'act-' + stageAnimKey" :class="stageActClass">
            <div class="dy-act-avatar-btn" @click="onOpenCurrentAuthor">
              <image v-if="curItem.authorAvatar" class="dy-act-avatar-img" :src="curItem.authorAvatar" resize="cover"></image>
              <image v-if="!curItem.authorAvatar" class="dy-act-avatar-img" :src="icons.logo" resize="contain"></image>
            </div>
            <div class="dy-act-btn" @click="onToggleDigg">
              <image class="dy-act-icon" :src="curItem.liked ? icons.heartOn : icons.actionHeart" resize="contain"></image>
              <text :class="curItem.liked ? 'dy-act-count dy-act-count-rose' : 'dy-act-count'">{{ curItem.diggText }}</text>
            </div>
            <div class="dy-act-btn" @click="onToggleDrawer">
              <image class="dy-act-icon" :src="showDrawer && drawerMode === 'cmt' ? icons.commentOn : icons.comment" resize="contain"></image>
              <text :class="showDrawer && drawerMode === 'cmt' ? 'dy-act-count dy-act-count-rose' : 'dy-act-count'">{{ curItem.commentText }}</text>
            </div>
            <div class="dy-act-btn" @click="onToggleCollect">
              <image class="dy-act-icon" :src="curItem.collected ? icons.starOn : icons.actionStar" resize="contain"></image>
              <text :class="curItem.collected ? 'dy-act-count dy-act-count-gold' : 'dy-act-count'">{{ curItem.collectText }}</text>
            </div>
            <div class="dy-act-btn dy-act-btn-last" @click="onToggleShareDrawer">
              <image class="dy-act-icon" :src="showDrawer && drawerMode === 'share' ? icons.shareOn : icons.share" resize="contain"></image>
              <text :class="showDrawer && drawerMode === 'share' ? 'dy-act-count dy-act-count-rose' : 'dy-act-count'">{{ curItem.shareText || '分享' }}</text>
            </div>
          </div>

          <!-- Signature Douyin Web Vertical Up/Down Switcher Capsule -->
          <div v-if="!showDrawer" class="dy-switcher">
            <div class="dy-sw-btn" @click="onPlayPrev">
              <image class="dy-sw-icon" :src="icons.prev" resize="contain"></image>
            </div>
            <div class="dy-sw-div"></div>
            <div class="dy-sw-btn" @click="onPlayNext">
              <image class="dy-sw-icon" :src="icons.next" resize="contain"></image>
            </div>
          </div>
        </div>
      </div>

      <!-- Collapsible Right Comment / Related / Share Drawer (slide-in / slide-out animation) -->
      <div v-if="showDrawer" :key="'drw-' + drawerAnimKey" :class="drawerClass" :style="L.drawer">
        <div class="dy-drawer-head">
          <div v-if="drawerMode === 'cmt'" class="dy-drawer-tabs">
            <div :class="rightTab === 'cmt' ? 'dy-dtab dy-dtab-on' : 'dy-dtab'" @click="rightTab = 'cmt'">
              <text :class="rightTab === 'cmt' ? 'dy-dtab-text dy-dtab-text-on' : 'dy-dtab-text'">{{ cmtTabLabel }}</text>
            </div>
            <div :class="rightTab === 'rel' ? 'dy-dtab dy-dtab-on' : 'dy-dtab'" @click="onSwitchRelatedTab">
              <text :class="rightTab === 'rel' ? 'dy-dtab-text dy-dtab-text-on' : 'dy-dtab-text'">相关推荐</text>
            </div>
          </div>
          <div v-if="drawerMode === 'share'" class="dy-drawer-tabs">
            <div class="dy-dtab dy-dtab-on">
              <text class="dy-dtab-text dy-dtab-text-on">分享给朋友</text>
            </div>
          </div>
          <div class="dy-drawer-close" @click="onCloseDrawer">
            <image class="dy-drawer-close-icon" :src="icons.close" resize="contain"></image>
          </div>
        </div>

        <!-- Comments -->
        <scroller v-if="drawerMode === 'cmt' && rightTab === 'cmt'" class="dy-dscroll">
          <div v-for="c in comments" :key="c.cid" class="dy-cmt-item">
            <image v-if="c.avatar" class="dy-cmt-avatar" :src="c.avatar" resize="cover"></image>
            <image v-if="!c.avatar" class="dy-cmt-avatar" :src="icons.logo" resize="contain"></image>
            <div class="dy-cmt-main">
              <div class="dy-cmt-head">
                <text class="dy-cmt-nick">{{ c.nick }}</text>
                <div class="dy-cmt-digg-row">
                  <image class="dy-cmt-heart" :src="icons.heart" resize="contain"></image>
                  <text class="dy-cmt-digg">{{ c.diggText }}</text>
                </div>
              </div>
              <text class="dy-cmt-body">{{ c.text }}</text>
              <text v-if="c.metaText" class="dy-cmt-meta">{{ c.metaText }}</text>
              <div v-if="c.replyTotal > 0" class="dy-cmt-reply-btn" @click="onToggleCommentReplies(c)">
                <text class="dy-cmt-reply-text">{{ c.repliesOpen ? '收起回复' : (c.repliesLoading ? '加载中…' : c.replyBtnText) }}</text>
              </div>
              <div v-if="c.repliesOpen && c.replies.length > 0" class="dy-reply-box">
                <div v-for="rp in c.replies" :key="rp.cid" class="dy-reply-item">
                  <text class="dy-cmt-nick">{{ rp.nick }}</text>
                  <text class="dy-cmt-body">{{ rp.text }}</text>
                </div>
              </div>
            </div>
          </div>
          <div v-if="comments.length === 0" style="padding-top: 8vh; align-items: center;">
            <text class="dy-state-sub">{{ cmtLoading ? '正在加载评论…' : (cmtError || '暂无评论') }}</text>
          </div>
          <div v-if="cmtHasMore" class="dy-more-row">
            <div class="dy-more-btn" @click="loadMoreComments">
              <text class="dy-more-text">{{ cmtLoading ? '加载中…' : '展开更多评论' }}</text>
            </div>
          </div>
        </scroller>

        <!-- Related Videos -->
        <scroller v-if="drawerMode === 'cmt' && rightTab === 'rel'" class="dy-dscroll">
          <div v-for="(item, idx) in relatedItems" :key="item.id" class="dy-rel-card" @click="onPlayRelatedItem(idx)">
            <image class="dy-rel-thumb" :src="item.cover" resize="cover"></image>
            <div class="dy-rel-info">
              <text class="dy-rel-title">{{ item.sTitle }}</text>
              <text class="dy-rel-author">{{ item.sAuthor }}</text>
            </div>
          </div>
          <div v-if="relatedItems.length === 0" style="padding-top: 8vh; align-items: center;">
            <text class="dy-state-sub">{{ relLoading ? '正在加载相关…' : '暂无相关视频' }}</text>
          </div>
        </scroller>

        <!-- Share to Friends (Douyin Web Style) -->
        <div v-if="drawerMode === 'share' && shareNotice" class="dy-share-notice">
          <text class="dy-share-notice-text">{{ shareNotice }}</text>
        </div>

        <div v-if="drawerMode === 'share' && loggedIn" class="dy-share-search-row">
          <div class="dy-share-search-box">
            <div class="dy-share-search-hit" @click="onOpenShareSearch">
              <image class="dy-share-search-icon" :src="icons.searchSm" resize="contain"></image>
              <text :class="shareQuery ? 'dy-share-search-text' : 'dy-share-search-ph'">{{ shareQuery || '搜索好友' }}</text>
            </div>
            <div v-if="shareQuery" class="dy-share-search-clear" @click="onClearShareSearch">
              <image class="dy-share-clear-icon" :src="icons.close" resize="contain"></image>
            </div>
          </div>
        </div>

        <div v-if="drawerMode === 'share' && !loggedIn" class="dy-share-empty">
          <text class="dy-state-title">登录后分享给好友</text>
          <text class="dy-state-sub">扫码登录后可将当前视频直接私信转发给抖音好友</text>
          <div class="dy-btn dy-btn-first dy-btn-rose" style="margin-top: 3.7594vh;" @click="onOpenLogin">
            <text class="dy-btn-text">扫码登录</text>
          </div>
        </div>

        <scroller v-if="drawerMode === 'share' && loggedIn" class="dy-dscroll">
          <div v-for="f in filteredShareFriends" :key="f.key" class="dy-share-row" @click="onShareToFriend(f)">
            <image v-if="f.avatar" class="dy-share-avatar" :src="f.avatar" resize="cover"></image>
            <image v-if="!f.avatar" class="dy-share-avatar" :src="icons.logo" resize="contain"></image>
            <div class="dy-share-info">
              <text class="dy-share-name">{{ f.displayName }}</text>
              <text class="dy-share-sub">{{ f.subText }}</text>
            </div>
            <div :class="f.btnClass">
              <text :class="f.btnTextClass">{{ f.btnLabel }}</text>
            </div>
          </div>

          <div v-if="filteredShareFriends.length === 0" class="dy-share-empty-list">
            <text class="dy-state-sub">{{ shareEmptyText }}</text>
            <div v-if="!shareLoading && !shareQuery" class="dy-more-btn" style="margin-top: 2.2556vh;" @click="loadShareFriends(true)">
              <text class="dy-more-text">刷新好友列表</text>
            </div>
          </div>

          <div v-if="filteredShareFriends.length > 0" class="dy-share-foot">
            <text class="dy-share-foot-text">暂时没有更多了</text>
          </div>
        </scroller>
      </div>
    </div>

    <!-- ==================== BROWSE SHELL (搜索 / 关注 / 私信 / 我的 / 设置) ==================== -->
    <div v-if="mode === 'browse'" :key="'browse-' + tab" class="dy-content dy-tab-in" :style="L.content">
      <div v-if="toastText" class="dy-toast-bar">
        <text class="dy-toast-text">{{ toastText }}</text>
      </div>

      <!-- TAB: SEARCH (搜索子菜单 + 抖音网页版搜索结果页) -->
      <div v-if="tab === 'search'" class="dy-grow dy-col">
        <!-- Top Douyin Web Search Header -->
        <div class="dy-search-header">
          <div v-if="searchView === 'result'" class="dy-search-back" @click="onBackSearchHome">
            <image class="dy-back-icon" :src="icons.back" resize="contain"></image>
            <text class="dy-back-text">返回</text>
          </div>
          <div class="dy-search-box">
            <div class="dy-search-input-hit" @click="onOpenSearchInput">
              <image class="dy-search-icon" :src="icons.searchSm" resize="contain"></image>
              <text :class="searchQuery ? 'dy-search-text' : 'dy-search-placeholder'">{{ searchInputText }}</text>
            </div>
            <div v-if="searchQuery" class="dy-search-clear" @click="onClearSearchInput">
              <image class="dy-search-clear-icon" :src="icons.close" resize="contain"></image>
            </div>
          </div>
          <div class="dy-btn dy-btn-rose" @click="onSubmitSearch">
            <text class="dy-btn-text">搜索</text>
          </div>
        </div>

        <!-- SUB-MENU LANDING: History + Suggest Words (left) | Douyin Hot Board (right) -->
        <div v-if="searchView === 'home'" class="dy-search-home-body">
          <div class="dy-search-home-left" :style="L.searchLeft">
            <scroller class="dy-grow">
              <div v-if="searchHistory.length > 0">
                <div class="dy-sec-head">
                  <div class="dy-sec-title-row">
                    <div class="dy-sec-dot"></div>
                    <text class="dy-sec-title">搜索历史</text>
                  </div>
                  <div class="dy-sec-act" @click="onClearSearchHistory">
                    <text class="dy-sec-act-text">清空</text>
                  </div>
                </div>
                <div class="dy-chip-wrap">
                  <div v-for="hw in searchHistory" :key="hw" class="dy-chip" @click="onQuickSearch(hw)">
                    <text class="dy-chip-text">{{ hw }}</text>
                  </div>
                </div>
              </div>

              <div :class="searchHistory.length > 0 ? 'dy-sec-head dy-sec-head-gap' : 'dy-sec-head'">
                <div class="dy-sec-title-row">
                  <div class="dy-sec-dot"></div>
                  <text class="dy-sec-title">猜你想搜</text>
                </div>
                <div class="dy-sec-act" @click="loadSuggestWords">
                  <text class="dy-sec-act-text">换一换</text>
                </div>
              </div>
              <div v-if="searchSuggestWords.length > 0" class="dy-chip-wrap">
                <div v-for="sw in searchSuggestWords" :key="sw.id" class="dy-chip" @click="onQuickSearch(sw.word)">
                  <text class="dy-chip-text">{{ sw.sWord }}</text>
                </div>
              </div>
              <div v-if="searchSuggestWords.length === 0" style="padding-top: 2.2556vh;">
                <text class="dy-state-sub">{{ searchHomeLoading ? '正在加载推荐词…' : '点击上方搜索框输入关键词' }}</text>
              </div>
            </scroller>
          </div>

          <div class="dy-search-home-right" :style="L.searchRight">
            <div class="dy-sec-head">
              <div class="dy-sec-title-row">
                <div class="dy-sec-dot"></div>
                <text class="dy-sec-title">抖音热榜</text>
              </div>
              <div class="dy-sec-act" @click="loadHotWords(true)">
                <text class="dy-sec-act-text">刷新</text>
              </div>
            </div>
            <scroller class="dy-grow">
              <div v-for="h in searchHotWords" :key="h.rank" class="dy-hot-row" @click="onQuickSearch(h.word)">
                <div class="dy-hot-left">
                  <text :class="h.rankCls">{{ h.rankText }}</text>
                  <text class="dy-hot-word">{{ h.sWord }}</text>
                  <div v-if="h.badge" :class="h.badgeCls">
                    <text class="dy-hot-tag-text">{{ h.badge }}</text>
                  </div>
                </div>
                <text v-if="h.hotText" class="dy-hot-val">{{ h.hotText }}</text>
              </div>
              <div v-if="searchHotWords.length === 0" style="padding-top: 6vh; align-items: center;">
                <text class="dy-state-sub">{{ searchHomeLoading ? '正在加载抖音热榜…' : '暂无热榜数据' }}</text>
              </div>
            </scroller>
          </div>
        </div>

        <!-- DOUYIN WEB SEARCH RESULTS VIEW -->
        <div v-if="searchView === 'result'" class="dy-grow dy-col">
          <div class="dy-search-subbar">
            <div class="dy-search-tabs">
              <div
                v-for="st in searchSubTabs"
                :key="st.id"
                :class="searchSub === st.id ? 'dy-subtab dy-subtab-on' : 'dy-subtab'"
                @click="selectSearchSub(st.id)"
              >
                <text :class="searchSub === st.id ? 'dy-subtab-text dy-subtab-text-on' : 'dy-subtab-text'">{{ st.label }}</text>
              </div>
            </div>
            <div class="dy-search-subright">
              <text v-if="searchStatusText" class="dy-search-count">{{ searchStatusText }}</text>
              <div
                v-if="searchSub !== 'user'"
                :class="(searchFilterOpen || searchFilterActive) ? 'dy-filter-btn dy-filter-btn-on' : 'dy-filter-btn'"
                @click="searchFilterOpen = !searchFilterOpen"
              >
                <text :class="(searchFilterOpen || searchFilterActive) ? 'dy-filter-btn-text dy-filter-btn-text-on' : 'dy-filter-btn-text'">{{ searchFilterBtnLabel }}</text>
              </div>
            </div>
          </div>

          <!-- Douyin Web Filter Bar (Sort + Publish Time) -->
          <div v-if="searchFilterOpen && searchSub !== 'user'" class="dy-filter-panel">
            <div class="dy-filter-row">
              <text class="dy-filter-lbl">排序</text>
              <div
                v-for="opt in searchSortOpts"
                :key="opt.id"
                :class="searchSortType === opt.id ? 'dy-filter-pill dy-filter-pill-on' : 'dy-filter-pill'"
                @click="onSelectSearchSort(opt.id)"
              >
                <text :class="searchSortType === opt.id ? 'dy-filter-pill-text dy-filter-pill-text-on' : 'dy-filter-pill-text'">{{ opt.label }}</text>
              </div>
            </div>
            <div class="dy-filter-row dy-filter-row-last">
              <text class="dy-filter-lbl">时间</text>
              <div
                v-for="opt in searchTimeOpts"
                :key="opt.id"
                :class="searchPublishTime === opt.id ? 'dy-filter-pill dy-filter-pill-on' : 'dy-filter-pill'"
                @click="onSelectSearchTime(opt.id)"
              >
                <text :class="searchPublishTime === opt.id ? 'dy-filter-pill-text dy-filter-pill-text-on' : 'dy-filter-pill-text'">{{ opt.label }}</text>
              </div>
            </div>
          </div>

          <!-- Login Required Prompt -->
          <div v-if="searchNeedLogin" class="dy-state-box">
            <text class="dy-state-text">请先登录后继续搜索</text>
            <text class="dy-state-sub">抖音网页版搜索接口需要账号登录态</text>
            <div class="dy-btn dy-btn-first dy-btn-rose" style="margin-top: 3.0075vh;" @click="onOpenLogin">
              <text class="dy-btn-text">扫码登录</text>
            </div>
          </div>

          <!-- Loading / Error / Empty States -->
          <div v-if="!searchNeedLogin && searchLoading && searchResultEmpty" class="dy-state-box">
            <text class="dy-state-text">{{ searchLoadingText }}</text>
          </div>
          <div v-if="!searchNeedLogin && !searchLoading && searchError && searchResultEmpty" class="dy-state-box">
            <text class="dy-state-text">{{ searchError }}</text>
            <div class="dy-btn dy-btn-first dy-btn-rose" style="margin-top: 2.2556vh;" @click="executeSearch(true)">
              <text class="dy-btn-text">重试</text>
            </div>
          </div>
          <div v-if="!searchNeedLogin && !searchLoading && !searchError && searchResultEmpty" class="dy-state-box">
            <text class="dy-state-text">未找到相关结果</text>
            <text class="dy-state-sub">可尝试更换关键词或切换筛选条件</text>
          </div>

          <!-- General / Video Multi-Column Grid (Douyin Web Style) -->
          <scroller v-if="!searchNeedLogin && searchSub !== 'user' && searchVideoItems.length > 0" class="dy-scroll">
            <div class="dy-grid" :style="L.contentInner">
              <div v-for="(item, idx) in searchVideoItems" :key="item.id" class="dy-card" :style="L.card" @click="onPlaySearchVideo(idx)">
                <div class="dy-thumb-box" :style="L.thumb">
                  <image class="dy-thumb" :style="L.thumb" :src="item.cover" resize="cover"></image>
                </div>
                <div class="dy-card-body">
                  <div class="dy-card-title-box"><text class="dy-card-title">{{ item.sTitle }}</text></div>
                  <div class="dy-card-meta">
                    <div class="dy-card-author-box"><text class="dy-card-author">{{ item.sAuthor }}</text></div>
                    <div class="dy-card-stat-row">
                      <image class="dy-stat-icon" :src="icons.heart" resize="contain"></image>
                      <text class="dy-card-stat">{{ item.diggText }}</text>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div v-if="searchHasMore" class="dy-more-row">
              <div class="dy-more-btn" @click="executeSearch(false)">
                <text class="dy-more-text">{{ searchLoading ? '加载中…' : '加载更多' }}</text>
              </div>
            </div>
          </scroller>

          <!-- User Search Single-Column List (Douyin Web Style) -->
          <scroller v-if="!searchNeedLogin && searchSub === 'user' && searchUserItems.length > 0" class="dy-scroll">
            <div v-for="u in searchUserItems" :key="u.secUid || u.uid" class="dy-su-row">
              <div class="dy-su-left" @click="onOpenSearchUserSpace(u)">
                <image class="dy-su-avatar" :src="u.avatar || icons.logo" resize="cover"></image>
                <div class="dy-su-info">
                  <div class="dy-su-top">
                    <text class="dy-su-nick">{{ u.sNick }}</text>
                    <div v-if="u.verifyText" class="dy-su-verify">
                      <text class="dy-su-verify-text">{{ u.verifyText }}</text>
                    </div>
                  </div>
                  <text class="dy-su-stats">{{ u.statsText }}</text>
                  <text class="dy-su-sig">{{ u.signature }}</text>
                </div>
              </div>
              <div :class="u.followed ? 'dy-btn' : 'dy-btn dy-btn-rose'" @click="onToggleFollowSearchUser(u)">
                <text :class="u.followed ? 'dy-btn-text dy-btn-text-dim' : 'dy-btn-text'">{{ u.followed ? '已关注' : '+ 关注' }}</text>
              </div>
            </div>
            <div v-if="searchHasMore" class="dy-more-row">
              <div class="dy-more-btn" @click="executeSearch(false)">
                <text class="dy-more-text">{{ searchLoading ? '加载中…' : '加载更多' }}</text>
              </div>
            </div>
          </scroller>
        </div>
      </div>

      <!-- TAB: FOLLOW (关注: unauthenticated prompt or empty state fallback) -->
      <div v-if="tab === 'follow'" class="dy-grow dy-col">
        <div v-if="!loggedIn" class="dy-state-box">
          <text class="dy-state-text">登录后查看关注作者的视频动态</text>
          <text class="dy-state-sub">使用抖音 App 扫码即可同步关注视频流</text>
          <div class="dy-btn dy-btn-first dy-btn-rose" style="margin-top: 3.0075vh;" @click="onOpenLogin"><text class="dy-btn-text">立即登录</text></div>
        </div>

        <div v-if="loggedIn" class="dy-grow dy-col">
          <div class="dy-topbar">
            <div class="dy-topbar-left">
              <text class="dy-topbar-title">关注</text>
              <text v-if="followStatusText" class="dy-topbar-sub">{{ followStatusText }}</text>
            </div>
            <div class="dy-topbar-actions">
              <div class="dy-btn" @click="onRetryFollowFeed">
                <image class="dy-btn-icon" :src="icons.refresh" resize="contain"></image>
                <text class="dy-btn-text dy-btn-text-dim">刷新</text>
              </div>
            </div>
          </div>
          <div class="dy-state-box">
            <text class="dy-state-text">{{ followLoading ? '正在加载关注动态…' : (followError || '暂无关注视频动态') }}</text>
            <text v-if="!followLoading && !followError" class="dy-state-sub">你关注的作者发布新视频后将在这里展示</text>
            <div v-if="!followLoading" class="dy-btn dy-btn-first dy-btn-rose" style="margin-top: 2.2556vh;" @click="onRetryFollowFeed"><text class="dy-btn-text">重试</text></div>
          </div>
        </div>
      </div>

      <!-- TAB: PRIVATE MESSAGES (私信) -->
      <div v-if="tab === 'msg'" class="dy-grow dy-col">
        <div v-if="!loggedIn" class="dy-state-box">
          <text class="dy-state-text">登录后查看抖音私信</text>
          <text class="dy-state-sub">使用抖音 App 扫码即可同步会话与消息</text>
          <div class="dy-btn dy-btn-first dy-btn-rose" style="margin-top: 3.0075vh;" @click="onOpenLogin"><text class="dy-btn-text">立即登录</text></div>
        </div>

        <div v-if="loggedIn" class="dy-msg-wrap">
          <div class="dy-msg-list" :style="L.msgList">
            <div class="dy-topbar">
              <text class="dy-topbar-title">私信</text>
              <div class="dy-btn" @click="loadMessages(true)">
                <text class="dy-btn-text dy-btn-text-dim">刷新</text>
              </div>
            </div>
            <scroller class="dy-grow">
              <div v-for="conv in msgConvs" :key="conv.conversationId" :class="activeConvId === conv.conversationId ? 'dy-conv-item dy-conv-item-on' : 'dy-conv-item'" @click="selectConversation(conv)">
                <image class="dy-conv-avatar" :src="conv.avatar || icons.logo" resize="cover"></image>
                <div class="dy-conv-body">
                  <div class="dy-conv-top">
                    <text class="dy-conv-title">{{ conv.titleText }}</text>
                    <text v-if="conv.timeText" class="dy-conv-time">{{ conv.timeText }}</text>
                  </div>
                  <text class="dy-conv-last">{{ conv.lastText }}</text>
                </div>
              </div>
              <div v-if="msgConvs.length === 0" style="padding-top: 4.5113vh; align-items: center;">
                <text class="dy-state-sub">{{ msgLoading ? '加载中…' : (msgError || '暂无私信会话') }}</text>
              </div>
            </scroller>
          </div>

          <div class="dy-msg-chat" :style="L.msgChat">
            <div v-if="activeConv" class="dy-chat-head">
              <div class="dy-chat-peer" @click="onOpenChatPeerSpace">
                <image class="dy-chat-peer-avatar" :src="activeConv.avatar || icons.logo" resize="cover"></image>
                <text class="dy-chat-peer-name">{{ activeConv.titleText }}</text>
              </div>
              <div v-if="!activeConv.isGroup && activeConv.peerSecUid" class="dy-chat-peer-btn" @click="onOpenChatPeerSpace">
                <text class="dy-chat-peer-btn-text">主页</text>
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
              <div v-if="activeConvId && msgItems.length > 0 && (msgHasMore || msgLoadingOlder)" class="dy-msg-more-bar" @click="onLoadOlderMessages(true)">
                <text class="dy-msg-more-text">{{ msgLoadingOlder ? '正在加载更早消息…' : '下拉或点击加载更早消息' }}</text>
              </div>
              <div v-if="activeConvId && msgItems.length > 0 && !msgHasMore && !msgLoadingOlder" class="dy-msg-more-bar">
                <text class="dy-msg-more-text">已显示全部历史消息</text>
              </div>
              <div v-for="m in msgItems" :key="m.key" ref="msgNodes">
                <div v-if="m.kind === 'system'" class="dy-msg-sys-row">
                  <text class="dy-msg-sys-text">{{ m.bodyText }}</text>
                </div>

                <div v-if="m.kind !== 'system'" :class="m.isMe ? 'dy-msg-row-me' : 'dy-msg-row'">
                  <div class="dy-msg-meta">
                    <text class="dy-msg-sender">{{ m.senderLabel }}</text>
                    <text v-if="m.timeText" class="dy-msg-time">{{ m.timeText }}</text>
                  </div>

                  <div v-if="m.kind === 'text'" :class="m.isMe ? 'dy-msg-bubble dy-msg-bubble-me' : 'dy-msg-bubble'">
                    <text class="dy-msg-bubble-text">{{ m.bodyText }}</text>
                  </div>

                  <div v-if="m.kind === 'sticker'" :class="m.isMe ? 'dy-msg-sticker-box dy-msg-sticker-box-me' : 'dy-msg-sticker-box'">
                    <image v-if="m.stickerUrl" :class="m.stickerCompact ? 'dy-msg-sticker-sm' : 'dy-msg-sticker-lg'" :src="m.stickerUrl" resize="contain"></image>
                    <text v-if="!m.stickerUrl" class="dy-msg-bubble-text">{{ m.bodyText }}</text>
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
                </div>
              </div>
              <div v-if="msgItems.length === 0" class="dy-state-box" style="padding-top: 10vh;">
                <text class="dy-state-sub">{{ msgChatLoading ? '消息加载中…' : (activeConvId ? '暂无历史消息' : '请选择左侧会话') }}</text>
              </div>
              <div ref="msgTail" style="height: 0.7519vh;"></div>
            </scroller>
            <div v-if="activeConvId" class="dy-msg-input-row">
              <div class="dy-msg-input-box" @click="onComposeMessage">
                <text class="dy-msg-input-text">{{ msgDraftDisplay }}</text>
              </div>
              <div class="dy-btn dy-btn-rose" @click="onSendMessage">
                <image class="dy-btn-icon" :src="icons.send" resize="contain"></image>
                <text class="dy-btn-text">发送</text>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB: MINE (Douyin Web Horizontal Profile) -->
      <div v-if="tab === 'mine'" class="dy-grow dy-col">
        <div class="dy-profile-banner">
          <div class="dy-profile-left">
            <image v-if="loggedIn && selfUser.avatar" class="dy-profile-avatar" :src="selfUser.avatar" resize="cover"></image>
            <image v-if="!loggedIn || !selfUser.avatar" class="dy-profile-avatar" :src="icons.logo" resize="contain"></image>
            <div class="dy-profile-info">
              <text class="dy-profile-nick">{{ loggedIn ? selfUser.sNick : '未登录抖音账号' }}</text>
              <div v-if="loggedIn" class="dy-profile-stats">
                <div class="dy-profile-stat" @click="selectMineSub('following')">
                  <text class="dy-profile-stat-lbl">关注</text>
                  <text class="dy-profile-stat-num">{{ selfUser.followingText }}</text>
                </div>
                <div class="dy-profile-stat" @click="selectMineSub('follower')">
                  <text class="dy-profile-stat-lbl">粉丝</text>
                  <text class="dy-profile-stat-num">{{ selfUser.followerText }}</text>
                </div>
                <div class="dy-profile-stat">
                  <text class="dy-profile-stat-lbl">获赞</text>
                  <text class="dy-profile-stat-num">{{ selfUser.favoritedText }}</text>
                </div>
              </div>
              <text class="dy-profile-sig">{{ loggedIn ? selfUser.signature : '扫码登录后可同步作品、喜欢、收藏、关注与私信' }}</text>
            </div>
          </div>

          <div class="dy-profile-actions">
            <div v-if="!loggedIn" class="dy-btn dy-btn-first dy-btn-rose" @click="onOpenLogin"><text class="dy-btn-text">扫码登录</text></div>
            <div v-if="!loggedIn" class="dy-btn" @click="onImportCookie"><text class="dy-btn-text dy-btn-text-dim">导入Cookie</text></div>
            <div v-if="loggedIn" class="dy-btn dy-btn-first" @click="onLogout"><text class="dy-btn-text dy-btn-text-dim">退出登录</text></div>
          </div>
        </div>

        <div class="dy-subtabs">
          <div v-for="st in mineSubTabs" :key="st.id" :class="mineSub === st.id ? 'dy-subtab dy-subtab-on' : 'dy-subtab'" @click="selectMineSub(st.id)">
            <text :class="mineSub === st.id ? 'dy-subtab-text dy-subtab-text-on' : 'dy-subtab-text'">{{ st.label }}</text>
          </div>
        </div>

        <scroller class="dy-scroll">
          <div v-if="mineSub === 'posts' || mineSub === 'favorite' || mineSub === 'collect'" class="dy-grid" :style="L.contentInner">
            <div v-for="(item, idx) in mineVideoItems" :key="item.id" class="dy-card" :style="L.mineCard" @click="onPlayMineVideo(idx)">
              <div class="dy-thumb-box" :style="L.mineThumb">
                <image class="dy-thumb" :style="L.mineThumb" :src="item.cover" resize="cover"></image>
              </div>
              <div class="dy-card-body">
                <div class="dy-card-title-box"><text class="dy-card-title">{{ item.sTitle }}</text></div>
                <div class="dy-card-meta">
                  <div class="dy-card-author-box"><text class="dy-card-author">{{ item.sAuthor }}</text></div>
                </div>
              </div>
            </div>
          </div>

          <div v-if="mineSub === 'following' || mineSub === 'follower'">
            <div v-for="u in mineUserItems" :key="u.secUid || u.uid" class="dy-user-row" @click="openAuthorSpace(u.secUid, u.uid)">
              <div class="dy-user-left">
                <image class="dy-user-avatar" :src="u.avatar" resize="cover"></image>
                <div class="dy-user-info">
                  <text class="dy-user-nick">{{ u.sNick }}</text>
                  <text class="dy-user-sig">{{ u.signature }}</text>
                </div>
              </div>
              <div class="dy-user-cta"><text class="dy-user-cta-text">主页 →</text></div>
            </div>
          </div>

          <div v-if="mineEmptyText" style="padding-top: 6vh; align-items: center;">
            <text class="dy-state-sub">{{ mineEmptyText }}</text>
          </div>
        </scroller>
      </div>

      <!-- TAB: SETTINGS (设置) -->
      <div v-if="tab === 'setting'" class="dy-grow dy-col">
        <div class="dy-topbar">
          <div class="dy-topbar-left">
            <text class="dy-topbar-title">设置</text>
            <text class="dy-topbar-sub">{{ settingSubtitle }}</text>
          </div>
        </div>
        <scroller class="dy-scroll">
          <div class="dy-set-item" @click="onCycleQuality">
            <div class="dy-set-left">
              <text class="dy-set-title">视频清晰度偏好</text>
              <text class="dy-set-desc">优先匹配 H.264 硬解档位（推荐、搜索与关注同步生效）</text>
            </div>
            <div class="dy-set-val"><text class="dy-set-val-text">{{ settings.quality }}</text></div>
          </div>

          <div class="dy-set-item" @click="onToggleAutoNext">
            <div class="dy-set-left">
              <text class="dy-set-title">自动连播下一条</text>
              <text class="dy-set-desc">当前视频播放完毕后自动滑向下一条推荐视频</text>
            </div>
            <div :class="settings.autoPlayNext ? 'dy-set-val dy-set-val-on' : 'dy-set-val'">
              <text :class="settings.autoPlayNext ? 'dy-set-val-text dy-set-val-text-on' : 'dy-set-val-text'">{{ settings.autoPlayNext ? '开启' : '关闭' }}</text>
            </div>
          </div>

          <div class="dy-set-item" @click="onCycleFpsCap">
            <div class="dy-set-left">
              <text class="dy-set-title">渲染帧率上限</text>
              <text class="dy-set-desc">限制 30fps 可降低机身发热与功耗</text>
            </div>
            <div class="dy-set-val"><text class="dy-set-val-text">{{ fpsCapLabel }}</text></div>
          </div>

          <div class="dy-set-item" @click="onResetGuestSession">
            <div class="dy-set-left">
              <text class="dy-set-title">重置游客会话与缓存</text>
              <text class="dy-set-desc">如遇推荐流异常或接口限频，可刷新设备凭证</text>
            </div>
            <div class="dy-set-val"><text class="dy-set-val-text">重置</text></div>
          </div>
        </scroller>
      </div>
    </div>

    <!-- ==================== AUTHOR SPACE (Horizontal Douyin Web Profile with slide transition) ==================== -->
    <div v-if="mode === 'space'" :key="'space-' + spaceAnimKey" :class="spaceClass" :style="L.content">
      <div v-if="toastText" class="dy-toast-bar">
        <text class="dy-toast-text">{{ toastText }}</text>
      </div>
      <div class="dy-profile-banner">
        <div class="dy-profile-left">
          <div class="dy-back-pill" style="margin-right: 1.0417vw;" @click="onBackFromSpace">
            <image class="dy-back-icon" :src="icons.back" resize="contain"></image>
            <text class="dy-back-text">返回</text>
          </div>
          <image v-if="space.user.avatar" class="dy-profile-avatar" :src="space.user.avatar" resize="cover"></image>
          <image v-if="!space.user.avatar" class="dy-profile-avatar" :src="icons.logo" resize="contain"></image>
          <div class="dy-profile-info">
            <text class="dy-profile-nick">{{ space.user.sNick }}</text>
            <div class="dy-profile-stats">
              <div class="dy-profile-stat">
                <text class="dy-profile-stat-lbl">关注</text>
                <text class="dy-profile-stat-num">{{ space.user.followingText }}</text>
              </div>
              <div class="dy-profile-stat">
                <text class="dy-profile-stat-lbl">粉丝</text>
                <text class="dy-profile-stat-num">{{ space.user.followerText }}</text>
              </div>
              <div class="dy-profile-stat">
                <text class="dy-profile-stat-lbl">获赞</text>
                <text class="dy-profile-stat-num">{{ space.user.favoritedText }}</text>
              </div>
            </div>
            <text class="dy-profile-sig">{{ space.user.signature }}</text>
          </div>
        </div>
        <div class="dy-profile-actions">
          <div :class="space.user.followed ? 'dy-btn dy-btn-first' : 'dy-btn dy-btn-first dy-btn-rose'" @click="onToggleFollowAuthor">
            <text class="dy-btn-text">{{ space.user.followed ? '已关注' : '+ 关注' }}</text>
          </div>
        </div>
      </div>

      <div class="dy-subtabs">
        <div class="dy-subtab dy-subtab-on">
          <text class="dy-subtab-text dy-subtab-text-on">{{ spaceSubLabel }}</text>
        </div>
      </div>

      <scroller class="dy-scroll">
        <div class="dy-grid" :style="L.contentInner">
          <div v-for="(item, idx) in space.posts" :key="item.id" class="dy-card" :style="L.mineCard" @click="onPlaySpaceVideo(idx)">
            <div class="dy-thumb-box" :style="L.mineThumb">
              <image class="dy-thumb" :style="L.mineThumb" :src="item.cover" resize="cover"></image>
            </div>
            <div class="dy-card-body">
              <div class="dy-card-title-box"><text class="dy-card-title">{{ item.sTitle }}</text></div>
              <div class="dy-card-meta">
                <div class="dy-card-author-box"><text class="dy-card-author">{{ item.diggText }}赞</text></div>
              </div>
            </div>
          </div>
        </div>
        <div v-if="space.hasMore" class="dy-more-row">
          <div class="dy-more-btn" @click="loadMoreAuthorPosts">
            <text class="dy-more-text">{{ space.loading ? '加载中…' : '加载更多作品' }}</text>
          </div>
        </div>
      </scroller>
    </div>

  </div>
</template>

<script>
import { DouyinClient } from '../../services/douyin/client.js';
import {
  normalizeAweme,
  normalizeFollowFeedItems,
  normalizeComment,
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
  clipText
} from '../../services/douyin/normalize.js';
import { writeQrPngFile, cleanupQrFiles, cancelAllDyHttp } from '../../services/douyin/http.js';
import { buildProfile, readFalconEnv, ensureProfile } from '../../services/device_profile.js';
import { layoutStyles } from '../../services/layout.js';
import * as player from '../../services/player.js';
import {
  openVideo,
  closeSession,
  updateVideoRect,
  togglePlay,
  seekTo,
  readStatus,
  isStreamEnded
} from '../../services/play_session.js';
import {
  loadCookies,
  saveCookies,
  loadSearchHistory,
  saveSearchHistory,
  logWarn
} from '../../services/storage.js';
import {
  DEFAULT_VIDEO_SETTINGS,
  loadVideoSettings,
  saveVideoSettings,
  nextQuality,
  nextFpsCap
} from '../../services/video_settings.js';
import { input } from '../../services/input.js';
import { registerAppLifecycle, unregisterAppLifecycle } from '../../services/app_lifecycle.js';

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

const NO_FRAME_FAIL_MS = 15000;
const STALL_SILENT_MS = 8000;
const HARD_STALL_MS = 25000;
const SEEK_DEBOUNCE_MS = 250;
const AUTO_HIDE_BAR_MS = 5000;
const DOUBLE_TAP_MS = 280;
const DUP_TAP_MS = 65;
const DRAWER_OUT_MS = 170;
const SPACE_OUT_MS = 170;

function emptyPlay() {
  return { state: 'idle', session: null, positionMs: 0, durationMs: 0, frames: 0, note: '' };
}

function emptyItem() {
  return {
    kind: 'video',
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

function buildMfaKeys() {
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const keys = digits.map(function (d) {
    return { id: 'k' + d, label: d, val: d, cls: 'dy-key-btn' };
  });
  keys.push({ id: 'kdel', label: '删', val: 'DEL', cls: 'dy-key-btn' });
  keys.push({ id: 'k0', label: '0', val: '0', cls: 'dy-key-btn' });
  keys.push({ id: 'kok', label: '确认', val: 'OK', cls: 'dy-key-btn dy-key-btn-ok' });
  return keys;
}

export default {
  data() {
    const profile = buildProfile({ env: readFalconEnv() });
    return {
      L: layoutStyles(profile.layout),
      deviceModelLabel: profile.hwModel || 'X6 Pro',
      bootSplash: true,
      bootSplashText: '正在加载视频',
      bootSplashError: false,
      icons: {
        logo: iconLogo,
        searchSm: iconSearchSm,
        back: iconBack,
        close: iconClose,
        play: iconPlay,
        pause: iconPause,
        prev: iconPrev,
        next: iconNext,
        refresh: iconRefresh,
        heart: iconHeart,
        heartOn: iconHeartOn,
        actionHeart: iconActionHeart,
        starOn: iconStarOn,
        actionStar: iconActionStar,
        comment: iconComment,
        commentOn: iconCommentOn,
        send: iconSend,
        share: iconShare,
        shareOn: iconShareOn
      },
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
        qrPath: '',
        statusText: '正在获取二维码…',
        hintText: '请打开手机抖音 App 扫码登录',
        smsCode: '',
        smsDisplay: '______',
        verifyCtx: null,
        pendingAction: null
      },

      // Feed (推荐: /aweme/v1/web/tab/feed/)
      feedItems: [],
      feedLoading: false,
      feedError: '',
      feedRefreshIdx: 1,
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
      immersive: false,
      barVisible: false,
      switchDir: '',
      stageAnimKey: 0,
      drawerOpen: false,
      drawerClosing: false,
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
      shareSendingMap: {}
    };
  },

  computed: {
    rootPageClass() {
      return this.holeVisible ? 'dy-page dy-page-live' : 'dy-page';
    },
    showDrawer() {
      return this.drawerOpen && !this.immersive;
    },
    holeVisible() {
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
      if (this.switchDir === 'next') return 'dy-act-col dy-anim-next';
      if (this.switchDir === 'prev') return 'dy-act-col dy-anim-prev';
      return 'dy-act-col';
    },
    stageIdleClass() {
      if (this.switchDir === 'next') return 'dy-stage-idle dy-cover-next';
      if (this.switchDir === 'prev') return 'dy-stage-idle dy-cover-prev';
      return 'dy-stage-idle';
    },
    drawerClass() {
      return this.drawerClosing ? 'dy-drawer dy-drawer-out' : 'dy-drawer dy-drawer-in';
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
      return clipText(raw, this.showDrawer ? 7 : 10);
    },
    stageDescText() {
      return clipText(this.curItem.desc || this.curItem.lTitle || '', this.showDrawer ? 28 : 42);
    },
    stageMetaText() {
      const parts = [];
      if (this.curItem.createTimeText) parts.push(this.curItem.createTimeText);
      if (this.curItem.durationText && this.curItem.durationText !== '00:00') parts.push(this.curItem.durationText);
      return parts.join(' · ') || (this.tab === 'follow' ? '关注动态' : '抖音推荐');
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
      return this.msgDraft ? clipText(this.msgDraft, 22) : '点击输入私信内容…';
    },
    settingSubtitle() {
      return '抖音网页版 · 有道 ' + (this.deviceModelLabel || 'X6 Pro') + ' v1.0.0';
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
    this._isBackground = false;
    this._openingPlay = false;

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

    toggleBarVisible() {
      if (this.barVisible) {
        this.clearBarTimer();
        this.barVisible = false;
      } else {
        this.barVisible = true;
        this.scheduleBarAutoHide();
      }
    },

    clearTapTimer() {
      if (this._tapTimer) {
        clearTimeout(this._tapTimer);
        this._tapTimer = 0;
      }
    },

    clearAnimTimers() {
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
    },

    currentVideoAreaBox() {
      if (this.immersive) return this.L.boxes.full;
      if (this.showDrawer) return this.L.boxes.drawer;
      return this.L.boxes.wide;
    },

    showToast(msg, ms) {
      this.toastText = String(msg || '');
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
        cancelled: () => this.gen !== myGen
      };
    },

    async initApp() {
      logWarn('[douyin] initApp start (direct feed + fullscreen splash)');
      this.bootSplash = true;
      this.bootSplashError = false;
      this.bootSplashText = '正在加载视频';
      try {
        const profile = await ensureProfile();
        this.L = layoutStyles(profile.layout);
        if (profile && profile.hwModel) this.deviceModelLabel = profile.hwModel;
      } catch (e) { /* keep boot layout */ }

      this.settings = await loadVideoSettings();
      this.searchHistory = await loadSearchHistory();
      const savedCookies = await loadCookies();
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

      if (this.loggedIn) {
        await this.refreshSelfProfile();
      }

      this.play = Object.assign({}, this.play, { state: 'loading', note: '正在加载视频' });
      await this.loadFeed(true);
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
      this.bootSplash = true;
      this.bootSplashError = false;
      this.bootSplashText = '正在加载视频';
      try {
        if (!this.client.jar.get('ttwid')) {
          await this.client.bootstrap(true);
          await saveCookies(this.client.exportCookies());
        }
      } catch (e) { /* continue to feed retry */ }
      await this.loadFeed(true);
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
      this.stopPoll();
      this.clearBarTimer();
      this.clearTapTimer();
      this.clearAnimTimers();
      this._seeking = false;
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
        const alreadyFeed = this.mode === 'play' && this.tab === 'feed' && this.play.session && !this.playFromSub;
        this.tab = 'feed';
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
          this.mode = 'browse';
          this.tab = 'follow';
          return;
        }
        const alreadyFollow = this.mode === 'play' && this.tab === 'follow' && this.play.session && !this.playFromSub;
        this.tab = 'follow';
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
      this.mode = 'browse';
      this.tab = id;
      if (id === 'search') {
        if (this.searchHotWords.length === 0 || this.searchSuggestWords.length === 0) {
          this.loadSearchHome(false);
        }
      }
      if (id === 'msg' && this.loggedIn) {
        if (this.msgConvs.length === 0) this.loadMessages(true);
        else if (this.msgItems.length > 0) this.scrollMsgToBottom(this._msgSelectGen);
      }
      if (id === 'mine') this.refreshMineView();
    },

    startFeedPlayback(idx) {
      this.playFromSub = false;
      this.playlist = this.feedItems.slice();
      this.playlistIdx = Math.max(0, Math.min(idx, this.playlist.length - 1));
      this.feedPlayIdx = this.playlistIdx;
      this.playItem(this.playlist[this.playlistIdx]);
    },

    startFollowPlayback(idx) {
      this.playFromSub = false;
      this.playlist = this.followItems.slice();
      this.playlistIdx = Math.max(0, Math.min(idx, this.playlist.length - 1));
      this.followPlayIdx = this.playlistIdx;
      this.playItem(this.playlist[this.playlistIdx]);
    },

    async onRefreshFeedStream() {
      if (this.tab === 'follow') {
        this.showToast('正在刷新关注…');
        await this.loadFollowFeed(true);
        if (this.tab === 'follow' && this.mode === 'play' && this.followItems.length > 0) {
          this.startFollowPlayback(0);
        }
        return;
      }
      this.showToast('正在刷新推荐…');
      await this.loadFeed(true);
      if (this.tab === 'feed' && this.mode === 'play' && this.feedItems.length > 0) {
        this.startFeedPlayback(0);
      }
    },

    /* ---------------- FEED (推荐: tab/feed) & DISCOVER (精选: module/feed) ---------------- */
    async loadFeed(reset) {
      if (this.feedLoading) return;
      this.feedLoading = true;
      this.feedError = '';
      if (reset) {
        this.feedRefreshIdx = 1;
        this.feedStatusText = '加载中…';
      }
      try {
        if (!this.client.jar.get('ttwid')) await this.client.bootstrap();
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
          const seen = {};
          const merged = this.feedItems.slice();
          for (let i = 0; i < merged.length; i++) seen[merged[i].id] = true;
          for (let i = 0; i < normalized.length; i++) {
            if (!seen[normalized[i].id]) {
              merged.push(normalized[i]);
              seen[normalized[i].id] = true;
            }
          }
          this.feedItems = merged;
        }
        this.feedStatusText = this.feedItems.length > 0 ? ('共 ' + this.feedItems.length + ' 条') : '暂无内容';
        saveCookies(this.client.exportCookies());
        logWarn('[douyin] tab/feed ok count=' + normalized.length + ' total=' + this.feedItems.length);
      } catch (e) {
        const msg = (e && e.message) || '加载失败';
        this.feedError = msg;
        this.feedStatusText = '加载失败';
        logWarn('[douyin] tab/feed err: ' + msg);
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
        saveCookies(this.client.exportCookies());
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
          const seen = {};
          const merged = this.followItems.slice();
          for (let i = 0; i < merged.length; i++) seen[merged[i].id] = true;
          for (let i = 0; i < items.length; i++) {
            if (!seen[items[i].id]) {
              merged.push(items[i]);
              seen[items[i].id] = true;
            }
          }
          this.followItems = merged;
        }
        this.followCursor = Number(res && res.cursor) || 0;
        this.followLevel = Number(res && res.level) || 1;
        this.followHasMore = !!(res && res.has_more && this.followCursor > 0);
        this.followStatusText = this.followItems.length > 0 ? ('共 ' + this.followItems.length + ' 条') : '暂无动态';
        saveCookies(this.client.exportCookies());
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
      if (this.tab === 'follow' && this.followItems.length > 0) {
        this.mode = 'play';
        this.startFollowPlayback(0);
      }
    },

    /* ---------------- PLAYBACK ---------------- */
    stopPoll() {
      if (this._poll) {
        clearInterval(this._poll);
        this._poll = 0;
      }
      if (this._seekDebounce) {
        clearTimeout(this._seekDebounce);
        this._seekDebounce = 0;
      }
    },

    async syncVideoRect() {
      if (!this.play || !this.play.session) return;
      const box = this.currentVideoAreaBox();
      await updateVideoRect(this.makeCtx(this.gen), this.play.session, box);
    },

    async playItem(item, startMs, dir) {
      if (!item) return;
      const myGen = ++this.gen;
      this.stopPoll();
      this.clearBarTimer();
      this.clearTapTimer();
      this._seeking = false;
      this.barVisible = false;
      this.switchDir = dir || '';
      this.stageAnimKey++;
      this.curItem = Object.assign({}, emptyItem(), item);
      this.mode = 'play';
      this.play = {
        state: 'loading',
        session: null,
        positionMs: Number(startMs) || 0,
        durationMs: Number(item.durationMs) || 0,
        frames: 0,
        note: ''
      };
      this.rightTab = 'cmt';
      this.comments = [];
      this.cmtCursor = 0;
      this.cmtHasMore = false;
      this.cmtError = '';
      this.cmtTotal = Number(item.commentCount) || 0;
      this.relatedItems = [];
      this._everPlayed = false;
      this._recoverCount = 0;
      this._noFrameAt = Date.now();
      this._stallAt = 0;
      this._lastFrames = -1;
      this._openingPlay = true;

      await closeSession(this.makeCtx(myGen));
      if (this.gen !== myGen) return;

      const areaBox = this.currentVideoAreaBox();
      const r = await openVideo(this.makeCtx(myGen), item, {
        portrait: false,
        full: this.immersive,
        areaBox: areaBox,
        startMs: Number(startMs) || 0
      });
      if (this.gen !== myGen) return;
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
        state: 'playing',
        session: r.session,
        durationMs: r.session.durationMs || this.play.durationMs,
        note: ''
      });
      this.barVisible = false;
      this.startPoll(myGen);

      // Prefetch first page of comments so tapping Comment opens instantly
      this.loadComments(item.id, true, myGen);

      // Prefetch next batch when approaching end of active feed playlist
      if (!this.playFromSub && this.tab === 'feed' && this.playlistIdx >= this.playlist.length - 3 && !this.feedLoading) {
        this.loadFeed(false).then(() => {
          if (!this.playFromSub && this.tab === 'feed' && this.feedItems.length > this.playlist.length) {
            this.playlist = this.feedItems.slice();
          }
        });
      } else if (!this.playFromSub && this.tab === 'follow' && this.followHasMore && this.playlistIdx >= this.playlist.length - 3 && !this.followLoading) {
        this.loadFollowFeed(false).then(() => {
          if (!this.playFromSub && this.tab === 'follow' && this.followItems.length > this.playlist.length) {
            this.playlist = this.followItems.slice();
          }
        });
      }
    },

    startPoll(myGen) {
      this.stopPoll();
      this._poll = setInterval(async () => {
        if (this.gen !== myGen) {
          this.stopPoll();
          return;
        }
        const st = await readStatus(this.makeCtx(myGen));
        if (this.gen !== myGen) return;

        const durMs = Number(this.play.durationMs) || Number(this.curItem.durationMs) || 0;

        if (st.frames > 0) {
          this._noFrameAt = 0;
          if (st.state === 'playing') this._everPlayed = true;
        }

        if (isStreamEnded(st, durMs)) {
          this.stopPoll();
          this.play = Object.assign({}, this.play, { state: 'ended', positionMs: durMs, frames: st.frames, note: '已播完' });
          logWarn('[douyin] stream ended id=' + this.curItem.id);
          if (this.settings.autoPlayNext && this.playlist.length > 1) {
            this.onPlayNext();
          } else {
            // Loop current video like Douyin when 连播 is off
            this.playItem(this.curItem, 0);
          }
          return;
        }

        if (st.screenOff) {
          if (st.frames === 0 && this._noFrameAt > 0) this._noFrameAt = Date.now();
        } else if (this._noFrameAt > 0 && st.frames === 0 && Date.now() - this._noFrameAt > NO_FRAME_FAIL_MS) {
          this.stopPoll();
          this.play = Object.assign({}, this.play, { state: 'error', note: '起播超时（无画面）' });
          logWarn('[douyin] no-frame timeout');
          return;
        }

        if (!st.screenOff && st.state === 'playing' && st.frames > 0) {
          if (st.frames === this._lastFrames && st.videoStallMs > STALL_SILENT_MS) {
            if (!this._stallAt) this._stallAt = Date.now();
            if (Date.now() - this._stallAt > HARD_STALL_MS - STALL_SILENT_MS && this._recoverCount < 2) {
              this._recoverCount++;
              this._stallAt = 0;
              logWarn('[douyin] hard stall -> recover #' + this._recoverCount);
              seekTo(this.makeCtx(myGen), st.positionMs, durMs);
            }
          } else {
            this._stallAt = 0;
          }
          this._lastFrames = st.frames;
        }

        const nextState = st.state === 'paused' ? 'paused' : (st.state === 'error' ? 'error' : this.play.state);
        const nextPos = this._seeking
          ? this.play.positionMs
          : ((typeof st.positionMs === 'number' && isFinite(st.positionMs)) ? st.positionMs : this.play.positionMs);
        this.play = Object.assign({}, this.play, {
          state: st.state === 'playing' ? 'playing' : nextState,
          positionMs: nextPos,
          frames: st.frames,
          note: ''
        });
      }, 1000);
    },

    async onRetryPlay() {
      if (this.curItem && this.curItem.id) {
        this.playItem(this.curItem);
      } else if (this.tab === 'follow') {
        this.play = Object.assign({}, this.play, { state: 'loading', note: '正在重新加载关注…' });
        await this.loadFollowFeed(true);
        if (this.followItems.length > 0) this.startFollowPlayback(0);
        else this.play = Object.assign({}, this.play, { state: 'error', note: this.followError || '暂无关注视频' });
      } else {
        this.play = Object.assign({}, this.play, { state: 'loading', note: '正在重新加载推荐…' });
        await this.loadFeed(true);
        if (this.feedItems.length > 0) this.startFeedPlayback(0);
        else this.play = Object.assign({}, this.play, { state: 'error', note: this.feedError || '加载失败' });
      }
    },

    async onTogglePlayPause() {
      if (this.play.state !== 'playing' && this.play.state !== 'paused') return;
      const wantPause = this.play.state === 'playing';
      const r = await togglePlay(this.makeCtx(this.gen), wantPause);
      if (r.ok) {
        this.play = Object.assign({}, this.play, { state: wantPause ? 'paused' : 'playing' });
        if (wantPause) {
          this.clearBarTimer();
          this.barVisible = true;
        } else {
          this.barVisible = true;
          this.scheduleBarAutoHide();
        }
      }
    },

    onSeekChanging(e) {
      const val = Number(e && (e.value !== undefined ? e.value : (e.detail && e.detail.value)));
      if (!isFinite(val)) return;
      this._seeking = true;
      this.clearBarTimer();
      this.play = Object.assign({}, this.play, { positionMs: val });
    },

    onSeekChange(e) {
      const val = Number(e && (e.value !== undefined ? e.value : (e.detail && e.detail.value)));
      if (!isFinite(val)) return;
      this._seeking = false;
      const dur = Number(this.play.durationMs) || Number(this.curItem.durationMs) || 0;
      this.play = Object.assign({}, this.play, { positionMs: val });
      this.scheduleBarAutoHide();
      if (this._seekDebounce) clearTimeout(this._seekDebounce);
      this._seekDebounce = setTimeout(() => {
        this._seekDebounce = 0;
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
      this.drawerMode = nextMode;
      this.drawerClosing = false;
      if (!wasOpen) {
        this.drawerOpen = true;
        this.drawerAnimKey++;
        this.syncVideoRect();
      }
      if (nextMode === 'share') {
        if (this.loggedIn && this.shareFriends.length === 0 && !this.shareLoading) {
          this.loadShareFriends(false);
        }
      } else {
        if (this.comments.length === 0 && !this.cmtLoading && this.curItem.id) {
          this.loadComments(this.curItem.id, true, this.gen);
        }
      }
    },

    onToggleDrawer() {
      if (this.drawerOpen && !this.drawerClosing && this.drawerMode === 'cmt') {
        this.onCloseDrawer();
      } else {
        this.openDrawer('cmt');
      }
    },

    onToggleShareDrawer() {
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
      const resumeItem = (this.mode === 'play' && this.curItem && this.curItem.id && this.play && this.play.session)
        ? Object.assign({}, this.curItem)
        : null;
      const resumePos = Number(this.play && this.play.positionMs) || 0;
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

          saveCookies(this.client.exportCookies());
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
      if (this._drawerCloseTimer) clearTimeout(this._drawerCloseTimer);
      this._drawerCloseTimer = setTimeout(() => {
        this._drawerCloseTimer = 0;
        this.drawerOpen = false;
        this.drawerClosing = false;
        this.refreshFloatingBarClean();
        this.syncVideoRect();
      }, DRAWER_OUT_MS);
    },

    onToggleImmersive() {
      this.immersive = !this.immersive;
      this.clearBarTimer();
      this.barVisible = false;
      this.syncVideoRect();
    },

    onStageTS(e) {
      const ts = (e && e.changedTouches) || [];
      if (ts.length > 0) {
        this._stageStartX = Number(ts[0].pageX) || 0;
        this._stageStartY = Number(ts[0].pageY) || 0;
        this._stageSwiped = false;
      }
    },

    onStageTE(e) {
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
            this.playlist = this.followItems.slice();
          }
        } else if (!this.playFromSub && this.tab === 'feed') {
          this.showToast('加载更多推荐…');
          await this.loadFeed(false);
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

    async onCyclePlayQuality() {
      const next = nextQuality(this.settings.quality);
      this.settings = Object.assign({}, this.settings, { quality: next });
      await saveVideoSettings(this.settings);
      this.showToast('清晰度 ' + next.toUpperCase());
      if (this.mode === 'play' && this.curItem && this.curItem.id) {
        const pos = Number(this.play.positionMs) || 0;
        this.playItem(this.curItem, pos);
      }
    },

    async onExitPlay() {
      this.stopPlaybackForBrowse();
      this.playFromSub = false;
      this.mode = this._prevMode || 'browse';
      if (this.mode === 'browse' && this._prevTab) {
        this.tab = this._prevTab;
        if (this.tab === 'msg' && this.msgItems.length > 0) {
          this.scrollMsgToBottom(this._msgSelectGen);
        }
      }
    },

    /* ---------------- COMMENTS & RELATED ---------------- */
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
        const list = (res && Array.isArray(res.comments)) ? res.comments : [];
        const norm = [];
        for (let i = 0; i < list.length; i++) {
          const c = normalizeComment(list[i]);
          if (c) norm.push(c);
        }
        this.comments = reset ? norm : this.comments.concat(norm);
        this.cmtCursor = Number(res && res.cursor) || 0;
        this.cmtHasMore = !!(res && res.has_more);
        if (res && typeof res.total === 'number' && res.total > 0) this.cmtTotal = res.total;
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
      try {
        const res = await this.client.getCommentReplies(this.curItem.id, cmt.cid, { cursor: 0, count: 10 });
        const list = (res && Array.isArray(res.comments)) ? res.comments : [];
        const norm = [];
        for (let i = 0; i < list.length; i++) {
          const r = normalizeComment(list[i]);
          if (r) norm.push(r);
        }
        cmt.replies = norm;
        cmt.repliesOpen = true;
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
        this._actionResumePos = Number(this.play.positionMs) || 0;
        this.stopPlaybackForBrowse();
      }
      this.loginModal = {
        visible: true,
        step: 'mfa',
        mfaMode: 'action',
        mfaTitle: title || '安全验证',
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
        saveCookies(this.client.exportCookies());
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
        saveCookies(this.client.exportCookies());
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
        saveCookies(this.client.exportCookies());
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
      this._spaceReturnMode = returnMode || 'browse';
      this.spaceClosing = false;
      this.spaceAnimKey++;
      this.mode = 'space';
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
        saveCookies(this.client.exportCookies());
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
      this.playFromSub = true;
      this.drawerOpen = false;
      this.playlist = this.space.posts.slice();
      this.playlistIdx = idx;
      this.playItem(this.playlist[idx]);
    },

    onBackFromSpace() {
      if (this.spaceClosing) return;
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
        }
      }, SPACE_OUT_MS);
    },

    /* ---------------- MINE ---------------- */
    async refreshSelfProfile() {
      try {
        const pr = await this.client.getSelfProfile();
        if (pr && pr.user) {
          this.selfUser = normalizeUser(pr.user);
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
          saveCookies(this.client.exportCookies());
        } else if (targetSub === 'favorite') {
          const r = await this.client.getUserFavorite(this.selfUser.secUid, { maxCursor: 0, count: 16 });
          if (this._mineReqGen !== reqGen) return;
          this.mineVideoItems = (r.aweme_list || []).map(normalizeAweme).filter(Boolean);
          this.mineEmptyText = this.mineVideoItems.length === 0 ? '暂无喜欢内容或已设私密' : '';
          saveCookies(this.client.exportCookies());
        } else if (targetSub === 'collect') {
          const r = await this.client.getCollectionList({ cursor: 0, count: 12 });
          if (this._mineReqGen !== reqGen) return;
          this.mineVideoItems = (r.aweme_list || []).map(normalizeAweme).filter(Boolean);
          this.mineEmptyText = this.mineVideoItems.length === 0 ? '暂无收藏内容' : '';
          saveCookies(this.client.exportCookies());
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
      return Object.assign({}, c, {
        isGroup: peer.isGroup,
        peerUid: peer.peerUid,
        peerSecUid: (u && u.secUid) || peer.peerSecUid,
        titleText: titleText,
        avatar: avatar,
        timeText: timeText,
        lastText: lastText
      });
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
        if (self._msgSelectGen !== gen || self.mode !== 'browse' || self.tab !== 'msg') return;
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
        return (Number(a && a.indexInConversation) || 0) - (Number(b && b.indexInConversation) || 0);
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
          peerName: peerName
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
        this.msgConvs = convs.map(this._buildConvView.bind(this));
        if (this.activeConvId) {
          for (let i = 0; i < this.msgConvs.length; i++) {
            if (this.msgConvs[i].conversationId === this.activeConvId) {
              this.activeConv = this.msgConvs[i];
              break;
            }
          }
        } else if (this.msgConvs.length > 0) {
          this.selectConversation(this.msgConvs[0]);
        }
        this._resolveMissingImPeers(this.msgConvs);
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
      this.activeConvId = conv.conversationId;
      this.activeConv = conv;
      this.msgItems = [];
      this.msgChatLoading = true;
      this.msgHasMore = false;
      this.msgLoadingOlder = false;
      this.msgNextIndex = '';
      this._msgScrollReady = false;
      this._msgUserScrolled = false;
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

        if (batch.missingIds.length > 0) {
          this._hydrateImVideos(batch.missingIds, conv.conversationShortId, myGen, false);
        }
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
        this.showToast(msg.mediaBadge === '图文' ? '图文作品暂不支持视频播放' : '该视频暂时无法播放');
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

    async onComposeMessage() {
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

    async onSendMessage() {
      if (!this.activeConv || !this.msgDraft.trim()) return;
      const text = this.msgDraft.trim();
      try {
        const r = await this.client.imSendTextMessage({
          conversationId: this.activeConv.conversationId,
          conversationShortId: this.activeConv.conversationShortId,
          ticket: this.activeConv.ticket,
          conversationType: this.activeConv.conversationType || 1,
          text: text
        });
        if (r && r.ok) {
          const cid = this.activeConv.conversationId;
          this.msgItems = this.msgItems.concat([{
            key: 'sent_' + Date.now(),
            kind: 'text',
            isMe: true,
            senderLabel: '我',
            timeText: '刚刚',
            bodyText: text
          }]);
          this.msgConvs = this.msgConvs.map(function (c) {
            return c.conversationId === cid
              ? Object.assign({}, c, { lastText: clipText(text, 24), timeText: '刚刚' })
              : c;
          });
          this.msgDraft = '';
          this._msgUserScrolled = false;
          this.scrollMsgToBottom(this._msgSelectGen, false);
          this.showToast('已发送');
        } else {
          this.showToast((r && r.errorDesc) || '发送失败');
        }
      } catch (e) {
        this.showToast('发送失败');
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
        this._actionResumePos = Number(this.play.positionMs) || 0;
        this.stopPlaybackForBrowse();
      }
      this.loginModal = {
        visible: true,
        step: 'qr',
        mfaMode: 'login',
        mfaTitle: '短信二次验证',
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
        let sc = null;
        if (this.loginModal.mfaMode === 'action') {
          sc = await this.client.sendSmsCodeSecondary(this.loginModal.verifyCtx);
          if (!sc || sc.message !== 'success') {
            sc = await this.client.sendSmsCodeSecondary(this.loginModal.verifyCtx, { way: 'mobile_sms_verify', type: '22' });
          }
        } else {
          sc = await this.client.sendSmsCodeForQr(this.loginModal.verifyCtx);
        }
        if (sc && sc.message === 'success') {
          const mob = (sc.data && sc.data.mobile) || '绑定手机';
          this.loginModal = Object.assign({}, this.loginModal, { statusText: '已发送至 ' + mob });
        } else {
          const desc = (sc && sc.data && sc.data.description) || '发送失败，请稍后重试';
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
        if (this.loginModal.mfaMode === 'action') {
          let vc = await this.client.validateSmsCodeSecondary(this.loginModal.verifyCtx, code);
          if (!vc || vc.message !== 'success') {
            vc = await this.client.validateSmsCodeSecondary(this.loginModal.verifyCtx, code, { way: 'mobile_sms_verify', type: '22' });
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
        const vc = await this.client.validateSmsCodeForQr(this.loginModal.verifyCtx, code);
        if (!vc || vc.message !== 'success') {
          this.loginModal = Object.assign({}, this.loginModal, { statusText: '验证码错误，请重试' });
          return;
        }
        const retryCtx = Object.assign({}, this.loginModal.verifyCtx, {
          passport_mfa_retry_tag: '1',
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
      this.msgHasMore = false;
      this.msgLoadingOlder = false;
      this.msgNextIndex = '';
      this._rawMsgConvs = [];
      this._imUserMap = {};
      this._imRelationLoaded = false;
      this._imRelationRes = null;
      this._imAwemeCache = {};
      this.shareFriends = [];
      this.shareError = '';
      this.shareQuery = '';
      this.shareNotice = '';
      this.shareSentMap = {};
      this.shareSendingMap = {};
      this.showToast('登录成功');
      await this.refreshSelfProfile();
      if (this.tab === 'search' && this.searchView === 'result' && this.searchActiveQuery) {
        this.executeSearch(true);
      } else if (this.tab === 'feed') {
        await this.loadFeed(true);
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
      this.msgHasMore = false;
      this.msgLoadingOlder = false;
      this.msgNextIndex = '';
      this._rawMsgConvs = [];
      this._imUserMap = {};
      this._imRelationLoaded = false;
      this._imRelationRes = null;
      this._imAwemeCache = {};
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
      if (this._imBusy || this._isBackground) return;
      this._isBackground = true;
      this._openingPlay = false;
      logWarn('[douyin] onAppHide -> sync teardown');
      this.stopQrPoll();
      this.stopPoll();
      this.clearBarTimer();
      this.clearTapTimer();
      this.clearAnimTimers();
      this._seeking = false;
      player.stopSync();
      if (this.mode === 'play') {
        this.gen++;
        this.play = Object.assign({}, this.play, { state: 'paused', session: null });
      }
      cleanupQrFiles();
      cancelAllDyHttp();
    },

    onAppShow() {
      if (!this._isBackground) return;
      this._isBackground = false;
      logWarn('[douyin] onAppShow');
      if (this.mode === 'play' && this.curItem && this.curItem.id && this.play && this.play.state === 'paused' && !this.play.session && !this._openingPlay) {
        this.playItem(this.curItem, Number(this.play.positionMs) || 0);
      }
    },

    onUnload() {
      this.gen++;
      this._openingPlay = false;
      this.stopQrPoll();
      this.stopPoll();
      this.clearBarTimer();
      this.clearTapTimer();
      this.clearAnimTimers();
      player.stopSync();
      if (this._toastTimer) clearTimeout(this._toastTimer);
      if (this._shareNoticeTimer) clearTimeout(this._shareNoticeTimer);
      unregisterAppLifecycle();
      input.dispose();
      cleanupQrFiles();
      cancelAllDyHttp();
      closeSession(this.makeCtx(this.gen));
    }
  }
};
</script>

<style lang="less" scoped>@import "base.less";</style>
