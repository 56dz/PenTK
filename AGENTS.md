# PenTK (PenDouyin) 架构与 Agent 接手指南

本文档面向后续接手本仓库的开发者与 AI Agent，系统总结 **PenTK / PenDouyin**（网易有道词典笔抖音第三方客户端）的整体架构、目录职责、核心实现原理、设备适配细节、构建测试流程以及必须遵守的平台红线。

---

## 1. 项目概览

| 项目 | 说明 |
| --- | --- |
| **应用名 / 包名** | `抖音` / `pendouyin` |
| **AppID** | `8002026122400001` |
| **当前版本** | `2.3.0`（发布件为根目录 `PenDouyin.amr`） |
| **目标硬件** | 网易有道词典笔 **X6 Pro**（`960×266`）、**X7**（`960×266`）、**X7 Pro**（`936×280`）、**P5**（`960×266`）、**X3s**（`800×254`）、**SpaceX**（`568×1210`），RK3562 / RK3566 / aarch64 glibc 2.17 |
| **运行框架** | 网易有道 **Falcon 小程序框架**（Vue 2 + QuickJS `20200705` + 自定义 Native C JSAPI `.so`） |
| **代码仓库** | `https://github.com/56dz/PenTK`（GPL-3.0） |
| **核心形态** | 单页应用（`src/pages/index/index.vue`），支持 **横屏（仿抖音网页版深色剧场）** 与 **竖屏（90° 竖握仿折叠屏外屏）** 双模式及一键无缝切屏续播 |

---

## 2. 总体架构与分层设计

```mermaid
flowchart TB
    subgraph UI["1. UI 与状态层 (Falcon Vue 2 / Weex 方言)"]
        V["src/pages/index/index.vue\n单页状态机: 登录/赞赏/选屏/开屏/横竖屏剧场/搜索/关注/私信/我的/设置"]
        S["src/styles/base.less + var.less\n纯单类 LESS, vw 字体, 无 absolute/z-index"]
        A["src/app.js + src/base-page.js\n视口初始化 / 应用级 onHide 兜底回收 / 定时器统一回收"]
    end

    subgraph DOMAIN["2. 抖音协议与业务层 (Pure ES Module, QuickJS 兼容)"]
        C["src/services/douyin/client.js\nCookieJar / Feed / 搜索 / 评论 / 写操作 / 扫码+MFA / IM"]
        SIG["sign.js + sm3.js + sha256.js + md5.js + utf8.js\na_bogus / Passport 签名 (无 BigInt, 无 node:crypto)"]
        PB["protobuf.js\n纯 JS 64-bit 十进制字符串 Varint 编解码 (IM 协议)"]
        NORM["normalize.js\n预计算 UI 字段 / 去 Emoji / 选路 / 评论表情与图文规范化"]
        HTTP["http.js\n70ms 单一定时器统一调度 HTTP 与图片缓存轮询"]
    end

    subgraph PLAY["3. 播放调度与多机型适配层"]
        PS["play_session.js + player.js + video_settings.js\n播放会话编排 / CDN 回退 / 清晰度与帧率上限"]
        DEV["device_profile.js + layout.js + screen.js\nX6 Pro / X7 / X7 Pro 运行时视口、DRM plane、列偏移、几何计算"]
        SYS["storage.js + input.js + app_lifecycle.js\nFalcon 对象式存储 / 系统输入法动态加载 / 生命周期事件总线"]
    end

    subgraph NATIVE["4. Native C JSAPI 层 (aarch64-linux-gnu.2.17)"]
        DYHTTP["libjsapi_dyhttp.so (native/csrc/dyhttp.c)\nlibcurl 固定线程池 + DNS/TLS 共享 + 二进制收发 + 16MB LRU 图片缓存与转码"]
        P2["libjsapi_player2.so (native/csrc/jsapi_player2.c 等)\n无阻塞 JSAPI + Worker 独占 GStreamer/MPP/KMS + ffmpeg FIFO 拉流 + ALSA/蓝牙"]
    end

    V --> C
    V --> NORM
    V --> PS
    V --> DEV
    V --> SYS
    A --> DEV
    A --> SYS
    C --> SIG
    C --> PB
    C --> HTTP
    PS --> DEV
    HTTP --> DYHTTP
    PS --> P2
```

---

## 3. 目录结构与文件索引

```text
PenTK/
├── package.json                    # 小程序元信息(appid/version/icon)、QuickJS 配置、npm scripts
├── app_icon_note.png               # 透明底无黑边音符桌面图标
├── PenDouyin.amr                   # 预构建安装包（与 package.json 版本同步）
├── README.md                       # 对外说明与真机截图
├── AGENTS.md                       # 本文件：架构总结与 Agent 接手指南
├── src/
│   ├── app.js                      # 小程序入口：读 device_profile 设 setViewPort，挂接 app_lifecycle
│   ├── app.json                    # Falcon 页面注册（单页 index）与 LESS 路径配置
│   ├── base-page.js                # ResourcePage/BasePage：统一回收 $falcon.on / timeout / interval
│   ├── assets/icons/               # 6x 超采样 PNG 图标（由 tools/make_icons.py 生成）及 sponsor_qr.png
│   ├── styles/
│   │   ├── var.less                # 抖音网页版深色主题色板变量
│   │   └── base.less               # 全量横竖屏样式（严格单类选择器、vw 字体、合规注释）
│   ├── pages/index/
│   │   ├── index.js                # 页面入口桥接
│   │   └── index.vue               # 主单页应用（模板 + 状态 + 业务编排，约 7200 行）
│   └── services/
│       ├── app_lifecycle.js        # App 级 onShow/onHide 广播（弥补 X6 Pro 页面级 onHide/onUnload 漏触发）
│       ├── device_profile.js       # 多机型硬件画像（X6 Pro / X7 / X7 Pro）与 storage 覆盖机制
│       ├── layout.js               # 响应式几何计算（横屏剧场/抽屉/搜索/私信、竖屏 90° 旋转槽位）
│       ├── screen.js               # 逻辑坐标到物理面板坐标映射（fitLogicalRect / logicalRectToPhysicalRect）
│       ├── player.js               # player2 原生 JSAPI 封装、入参校验、错误归一化
│       ├── play_session.js         # 播放会话编排：选档、起播、CDN 切换、结束判定、熄屏检测
│       ├── video_settings.js       # 清晰度与 fpsCap 配置映射
│       ├── storage.js              # Falcon storage 异步封装（串行写链 + 超时兜底 + 内存缓存）
│       ├── input.js                # 系统输入法会话（动态 import('global')，含 uuid 匹配与 90s 看门狗）
│       └── douyin/
│           ├── client.js           # 抖音全量 API（Feed/搜索/评论/用户/写操作/扫码+MFA/IM）与 CookieJar
│           ├── http.js             # dyhttp 适配层、70ms 单定时器轮询调度、可插拔 Node transport
│           ├── sign.js             # a_bogus / webSign / Passport 加密签名、msToken/s_v_web_id 生成
│           ├── sm3.js              # 纯 JS 国密 SM3（a_bogus 依赖）
│           ├── sha256.js           # 纯 JS SHA-256 & HMAC-SHA256
│           ├── md5.js              # 纯 JS MD5
│           ├── utf8.js             # 纯 JS UTF-8 / Base64 / 字节数组工具（替代 Buffer）
│           ├── protobuf.js         # 纯 JS 64-bit 无 BigInt Protobuf 编解码（IM 信令与消息体）
│           └── normalize.js        # Feed/图文/评论(含表情与贴图)/搜索/热榜/私信/用户数据规范化
├── native/
│   ├── build.ps1                   # Windows PowerShell + uv + ziglang 一键交叉编译并同步至 libs/
│   ├── iot-miniapp-sdk/include/    # Falcon QuickJS C 扩展头文件
│   ├── stubs-aarch64/              # aarch64 glibc / libcurl / libquickjs / OpenSSL 链接桩
│   ├── stubs-aarch64-gst/          # aarch64 GStreamer / GLib 链接桩
│   └── csrc/
│       ├── dyhttp.c                # libjsapi_dyhttp.so：异步 HTTP、二维码写盘、图片缓存与转码
│       ├── jsapi_player2.c         # libjsapi_player2.so 入口：无阻塞命令投递、原子状态读取、蓝牙异步探测
│       ├── core/                   # log.c / clock.c / queue.c（无锁/轻量队列与单调时钟）
│       ├── session/                # session.c / cmd.c（worker 线程独占 GStreamer 管线、seek debounce）
│       ├── source/                 # src_http.c（ffmpeg 拉流写 Matroska FIFO，支持单/双路）
│       ├── video/                  # kms_plane.c（DRM debugfs 平面监测） / dm_overlay.c（弹幕叠加）
│       └── audio/                  # audio_out.c（ALSA card0/card1 amixer 路由与静音保护）
├── libs/                           # 预编译 .so 及多机型子目录镜像（arm64 / arm64-y01* / arm64-y02*）
├── tools/
│   ├── deploy.ps1                  # 一键打包 + ADB push + miniapp_cli install + 亮屏重启启动
│   ├── inspect_elf.py              # ELF64/AArch64、依赖库、glibc 版本与导出符号自动校验
│   └── make_icons.py               # Pillow 6x 超采样生成所有应用内 PNG 图标（零 Emoji）
├── test/
│   ├── run.js                      # 离线全量单元测试套件（56 项断言，需系统 Node 22+）
│   └── live_smoke.mjs              # 在线接口冒烟测试
└── docs/screenshots/               # X6 Pro 真机截图（weston-screenshooter 采集）
```

---

## 4. 核心实现机制详解

### 4.1 抖音 Web API、签名与私信协议（`src/services/douyin/`）

1. **零 Node 依赖、纯 JS 加密签名**：
   - QuickJS `20200705`（`bigNum: false`）不支持 `BigInt`、`node:crypto`、`Buffer`、`URL`。
   - `sign.js` 组合自研纯 JS `sm3.js` / `sha256.js` / `md5.js` / `utf8.js`，实现：
     - `buildSignedQuery()`：按 Host 区分参数配置，生成带 `a_bogus`（SM3 + RC4 变体 + 自定义 Base64）的签名查询串。
     - `passportEncrypt()` / `passportAidSign()` / `passportSign()`：用于登录、扫码与二次短信验证。
     - `leBytes()` 使用纯 IEEE-754 双精度整除/取模处理时间戳，彻底规避 `BigInt`。
2. **会话与安全重定向（`client.js`）**：
   - `CookieJar` 按 `domain`、`path`、`Max-Age`/`Expires` 精细管理 Cookie，并自动吸收响应头中的 `Set-Cookie`、`x-ms-token`、`x-tt-passport-mfa-token`。
   - 底层 `libcurl` 强制关闭自动跟随重定向（`CURLOPT_FOLLOWLOCATION = 0L`），由 JS 侧 `request()` 手动处理 30x，并经 `isAllowedDouyinRedirect()` 严格校验仅允许 `https://` 且命中抖音/字节域白名单（同时拦截 `@` 与 `\` 的 authority 混淆绕过）。
   - `ensureUifid()` 维护访客与登录态风控标识；所有写接口（`diggAweme` / `collectAweme` / `followUser`）支持检测风控响应头并拉起短信 MFA 验证流程（`sendSmsCodeSecondary` / `validateSmsCodeSecondary`）。
3. **内容与互动能力**：
   - **Feed**：推荐（`getTabFeed` / `getModuleFeed` / `getMobileFeed`）、关注（`getFollowFeed`）、相关推荐（`getRelatedFeed`）。
   - **图文帖**：识别 `aweme_type === 68` 或无视频流且带 `images[]` 的作品，在播放器中走图片左右滑 + BGM 音频流播放。
   - **搜索**：热榜（`getHotSearch`）、猜你想搜（`getSuggestWords`）、联想词（`getSearchSug`）、综合/视频/用户搜索（`searchGeneral` / `searchVideos` / `searchUsers`），支持排序与时间筛选。
   - **评论富媒体**：支持楼中楼回复（`getCommentReplies`）、内置 `[看]` 等表情表（`getEmojiList`）映射为可显示图片、评论图片表情包及配图展示。
   - **私信 IM（二进制 Protobuf）**：
     - `protobuf.js` 通过十进制字符串除 128 / 乘 128 实现无损 64-bit 无符号整数 varint 编解码（精准承载 `conversationShortId`、`serverMessageId`、`uid`）。
     - 完整支持会话列表初始化（`imGetInit`）、好友关系与**火花**数据（`imGetSpotlightRelation` / `imGetUserProfileScene`）、按时间倒序分页拉取历史（`imGetConversationHistory`，聊天窗默认定位最底部、上滑加载更早消息）、创建单聊会话（`imCreateSingleConversation`）、发送文本（`imSendTextMessage`）、视频卡片转发分享（`imSendVideoMessage` + `imShareReport`）、**消息已读/未读索引与回执**（`imGetReadIndex` / `imMarkConversationRead` / `imCheckMsgReadSwitch`），以及活跃聊天窗/消息页自动轮询同步接收新消息。

### 4.2 异步网络调度与图片转码缓存（`http.js` + `dyhttp.c`）

1. **JS 侧单定时器调度（`src/services/douyin/http.js`）**：
   - 为避免 QuickJS 上高频请求/图片加载产生大量并发 `setInterval` 拖慢 UI，所有在途 HTTP 与图片缓存任务统一注册进 `_pendingHttpJobs` / `_pendingImgJobs`，由**单一 70ms 定时器** `_tickScheduler()` 非阻塞调用 `takeResult()` / `takeCacheImage()` 回收结果，空闲时自动停止。
   - 支持 `setHttpTransport(fn)` 注入自定义传输器，使全部业务与协议可在桌面 Node 中离线/在线单测。
2. **Native C `libjsapi_dyhttp.so`（`native/csrc/dyhttp.c`）**：
   - 导出 API：`startRequest` / `takeResult` / `cancel` / `cancelAll` / `writeQrPng` / `cleanupQrFiles` / `startCacheImage` / `takeCacheImage` / `cancelCacheImage` / `cleanupImageCache`。
   - **固定线程池 + 连接复用**：通过 `CURLSH` 共享 DNS 与 TLS 会话，持久复用长连接；通过 `CURLOPT_XFERINFOFUNCTION` 支持立即取消在途请求。
   - **图片兼容与 16MB LRU 缓存**：Falcon `<image>` 仅对 JPEG/PNG 稳定解码，对抖音大量使用的 WebP / 动画 WebP（如自定义贴纸）/ GIF / HEIC 容易白屏或加载失败。`dyhttp` 在后台图片线程池下载至 `/tmp/dy_img/`，按文件魔数识别格式；对 WebP（含纯 C 动画 WebP 首帧解析提取）/ GIF / HEIC 调用固定路径 `/usr/bin/ffmpeg`（`fork + execl`，无 shell，6s 超时保护）转为静态 PNG 后返回 `file://` 路径，并维护 16MB LRU 缓存清理。
   - **登录二维码落盘**：`writeQrPng()` 严格正则校验文件名 `^dy_qr_[a-zA-Z0-9_-]{1,40}\.png$` 后原子写入 `/tmp/`，启动和退出时自动清理。

### 4.3 原生硬解播放器与多机型适配（`libjsapi_player2.so` + `device_profile.js`）

1. **硬规则：JSAPI 线程零阻塞（`jsapi_player2.c` + `session.c`）**：
   - 导出 API：`open` / `pause` / `resume` / `seek` / `status` / `stop` / `setRect` / `setZoom` / `setZoomView` / `zoomStat` / `recover` / `release` / `info` / `setSound` / `setVolume` / `kmsProbe` / `logTail` / `dmFeed` / `dmMode` / `dmClear` / `btStatus`。
   - JS 线程只做参数校验、向命令队列投递消息、读取无锁原子状态快照；所有 GStreamer 调用、`fork/exec`、FIFO 操作、`amixer`、DRM debugfs 读取都在独立 worker 线程执行；`btStatus()` 在后台分离线程异步探测并缓存 8 秒。
   - `seek()` 在 worker 内做 debounce 合并背靠背拖动请求；暂停仅调用 `gst_element_set_state(PAUSED)`，严禁 `SIGSTOP`。
2. **为什么采用 `ffmpeg -> Matroska FIFO -> GStreamer`（`src_http.c`）**：
   - 设备上的 GStreamer `souphttpsrc` 仅支持 push 模式，`qtdemux` 在 push 模式下直接丢弃 seek 事件，直连 HTTP 无法精准拖拽进度。
   - 因此由 `ffmpeg` 通过 HTTP Range + `-ss` 拉流并封装为流式友好的 **Matroska** 写入 `/tmp/pb2/` 命名管道（FIFO），GStreamer 用 `filesrc ! matroskademux ! mppvideodec ! kmssink` 硬解直出。
   - 双轨源（音视频分离）使用**双 FIFO + 双 demuxer 挂载于同一 `GstPipeline`**（共享 `GstClock`），避免单 FIFO 双输入 `-ss` 时间戳错位导致 preroll 死锁。
   - FIFO 以 `O_RDWR` 打开防止读写端互相阻塞，并在 ffmpeg 退出时由 `pb2_src_reap_if_dead()` 主动关闭 `hold_fd` 以向 `filesrc` 投递正常 EOF。
3. **音频路由（`audio_out.c`）**：
   - RK3562 上 `alsasink` 默认走 `card1`（aw883xx 功放），出厂混音器默认静音，需在 worker 线程通过 `amixer` 显式设置 `card0 "Playback Path"=SPK` 与 `card1 Master=100%` 并回读确认。
4. **KMS 平面叠加与“挖洞”原理**：
   - `kmssink` 将视频直接渲染到 DRM/KMS 硬件平面。播放页在视频矩形区域通过透明背景“挖洞”（由 `index.vue` 中 `holeVisible` 计算属性控制）。
   - 任何覆盖全屏的页面/弹窗（登录页、赞赏码弹窗、设置页、搜索页、系统输入法）**必须先使 `holeVisible` 为 `false` 并停止播放以释放 KMS 平面**，否则视频画面会遮挡 UI 或在退出后残留。
5. **多机型显示参数对照（`device_profile.js` + `layout.js`）**：

| 机型 | 逻辑视口 | `planeId` | `swScale` | `panelXOffset` | `barOverlay` | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| **X6 Pro** | `960 × 266` | `76`（Esmart1-win0 硬件缩放） | `0`（零拷贝） | `107` | `false` | 真机全量验证基线 |
| **X7** | `960 × 266` | 同 X6 Pro 探测回退 | 按探测 | 按探测 | 按探测 | `dictpen-vm` 验证通过 |
| **X7 Pro** | `936 × 280` | `-1`（kmssink 自选） | `2`（软件缩放到窗口，不互换旋转宽高） | `0` | `true` | `dictpen-vm` 验证通过；注意 OS 4.9.9+ 云端 `AppWhitelistCleaner` 会联网卸载非白名单 `appid` |

> 运维/真机调参可通过 storage 键 `bili_device_profile`（JSON）覆盖任意字段，无需重新打包。

### 4.4 横竖屏双模式与单页 UI 状态机（`index.vue` + `base.less` + `layout.js`）

1. **顶层视图优先级（`index.vue` `<template>` 互斥 `v-if / v-else-if`）**：
   由于 Falcon 不支持 `position: absolute` / `z-index` 浮层，所有模态页均为顶层互斥替换：
   1. `loginModal.visible && isPortraitMode` / `loginModal.visible`（扫码登录 + 短信 MFA 软键盘）
   2. `sponsorModalVisible && isPortraitMode` / `sponsorModalVisible`（纯净白底赞赏二维码弹窗）
   3. `showModePicker`（首次启动竖屏/横屏界面偏好选择）
   4. `bootSplash && isPortraitMode` / `bootSplash`（全屏启动开屏）
   5. `isPortraitMode && mode === 'play' && !ptSubPage`（竖屏刷视频/图文主剧场）
   6. `isPortraitMode`（竖屏子页：搜索/热榜/关注/私信/我的/作者主页/设置）
   7. 横屏主壳：左侧 88px 固定导航栏 +（视频剧场 / 浏览壳[搜索/关注/私信/我的/设置] / 作者主页）
2. **竖屏 90° 竖握实现机制**：
   - 词典笔物理屏幕为 `266×960`（横向逻辑画布 `960×266`）。竖屏模式利用逻辑 flex-row 三段槽位 `[Bottom Area / Sheet | Video Hole | Top Bar]`，每个槽位内部旋转 `rotate(90deg)`。
   - **关键细节**：`layout.js` 中所有竖屏槽位高度/宽度强制取偶数（`& ~1`），彻底消除 90° 旋转后的 `0.5px` 亚像素缝隙与模糊。
   - **横竖屏一键无缝切换**：竖屏顶部菜单与横屏右侧互动栏均提供切换按钮，切换时保留当前播放条目与进度，按目标方向重新计算视频矩形并续播。
3. **剧场交互与动画优化**：
   - 视频区覆盖上下全高（`y = 0..H`），进度条默认隐藏，单击显隐且 5 秒无操作自动隐藏，上下滑切视频时保持隐藏；双击暂停/播放。
   - 评论抽屉、分享给好友抽屉、作者主页、上下切视频与图文左右切页均采用轻量属性过渡动画；评论按需懒加载，避免刷视频热路径请求堆积。
   - 设置页第一项（横竖屏双端）为金色赞赏卡片，点击弹出仅含裁剪二维码的等比白底弹窗。

---

## 5. 硬性规范与踩坑红线（接手必读）

> 以下每一条都源自真机实验或代码审计，修改代码时必须严格遵守。

### 5.1 QuickJS `20200705` 运行时限制
- **严禁**使用 `BigInt`（`123n`）、可选链 `?.`、空值合并 `??`、`String.prototype.replaceAll()`。
- **严禁**引入 Node 内置模块（`crypto`/`fs`/`http`/`buffer`/`url`）；跨环境测试通过 `http.js` 的 `setHttpTransport()` 注入。
- 64 位整数 ID（如抖音 `conversation_short_id`、`server_message_id`、`aweme_id`）必须保持**字符串**传递与比较，严禁转为 `Number` 截断精度。

### 5.2 Falcon / Weex UI 方言与商店审核合规
- **LESS 选择器**：仅允许**单类选择器**（如 `.dy-card`）；禁用后代/子代选择器（`.a .b`）、组合选择器（`.a.b`）、伪类（`:active`）与 `@media`。
- **布局与定位**：禁用 `flex: 1`（显式写 `flex-grow` / `flex-shrink` / `flex-basis`）、禁用 `position: absolute`、`z-index`、`linear-gradient`、`@click.stop`。
- **单位规范**：
  - `font-size` 与 `line-height` **严禁出现 `px`**，必须全部使用 `vw`（基准宽 `960px`，换算公式 `vw = px / 9.6`）。
  - 近似正方形容器/图标/二维码盒必须宽高同为 `vw × vw`，防止不同宽高比机型（X6 Pro vs X7 Pro）拉伸变形。
  - 确需保留的 1px 边框须加注释 `/* px-keep: hairline */`，`0px` 加 `/* px-keep: zero */`。
- **零 Emoji**：`.vue` 模板严禁任何 Unicode Emoji（词典笔字体缺字渲染为方框）；图标统一用 `tools/make_icons.py` 生成 PNG，接口下发文本统一经 `stripEmoji()` 清洗。
- **Vue 模板性能与正确性**：
  - 严禁在模板直接绑定方法调用（如 `{{ format(x) }}`）；必须在 `normalize.js` 预计算或用 `computed`。
  - 严禁同一元素同时写 `v-for` 与 `v-if`。
- **平台 API 坑点**：
  - `$falcon.jsapi.storage` 在 X6 Pro 上必须传对象参数 `getStorage({ key })` / `setStorage({ key, data })`。
  - 系统输入法模块 `'global'` 必须动态 `await import('global')`，不可顶层静态 `import`（部分固件无此模块会直接白屏）；唤起输入法前必须先释放 KMS 视频平面。
  - 清理播放器/定时器逻辑必须挂在 `src/app.js` 的 `onHide` / `onDestroy`（via `app_lifecycle.js`），X6 Pro 页面级 `onHide` / `onUnload` 不保证回调。

### 5.3 Native C 安全与稳定性红线
- **严禁 Shell 执行**：禁止 `system()`、`popen()`、`sh -c`；子进程仅允许固定绝对路径 `fork() + execl()`（如 `/usr/bin/ffmpeg`、`/usr/bin/amixer`）。
- **严禁跳过 TLS 校验**：`libcurl` 必须保持 `CURLOPT_SSL_VERIFYPEER = 1L`、`CURLOPT_SSL_VERIFYHOST = 2L`、`CURLOPT_FOLLOWLOCATION = 0L`。
- **严禁修改 `SIGCHLD`**：不可覆盖 Falcon 宿主进程的 `SIGCHLD` 处理（`SIGPIPE` 设为 `SIG_IGN` 是允许且必需的）。
- **严禁阻塞 JSAPI 线程**：所有 I/O、探测、编解码必须在独立 worker 线程或线程池完成。

### 5.4 安全、隐私与发布纪律
- **严禁泄露凭据与隐私**：绝不在日志、终端输出、`.git/config` 或提交文件中打印/写入 GitHub Token、用户 Cookie、私有聊天记录或真实账号 ID。
- **禁止入库的本地文件**：`profiles/`、`AUDIT_REPORT.md`、`8002*.amr`、`shots/`、`.falcon_/`。
- **版本发布前必检**：
  1. 同步更新 3 处版本号：`package.json`、`README.md`、`src/pages/index/index.vue`（`settingSubtitle`）；
  2. 跑通 `npm test` + `px` 字体合规检查 + ASCII/UTF-16LE 双编码敏感词扫描（覆盖源码与 `.amr`）；
  3. 严禁在未经用户明确授权的情况下，用真实登录态向好友发送私信或分享测试消息。

---

## 6. 开发、测试、构建与部署工作流

### 6.1 工具链前提（重要：双 Node 版本）
- **单元测试（`test/run.js`）**：需要系统 PATH 中的 **Node 22+**（原生支持 ESM 自动检测）。
- **Falcon `.amr` 打包（`aiot-vue-cli`）**：必须使用 **Node 18**（如 `NODE18_EXE` 环境变量指向 Node 18.20.8），Node 22 运行旧版 `aiot-vue-cli` 会报错。
- **Native 交叉编译**：需要 `uv`（自动拉取 `ziglang` 编译 `aarch64-linux-gnu.2.17`）。
- **Windows Shell**：工作环境为 Windows PowerShell 5.1（不支持 `&&` / `||`，命令串联请用 `;` 并检查 `$LASTEXITCODE`）。

### 6.2 常用命令速查

```powershell
# 1. 运行全量单元测试（需系统 Node 22+，当前共 56 项）
npm test

# 2. 合规检查：确认 base.less 中 font-size / line-height 零 px 违规
Select-String -Path "src\styles\base.less" -Pattern "(font-size|line-height)\s*:[^;]*\dpx"

# 3. 交叉编译原生模块并校验 ELF64/AArch64（同时镜像到 libs/arm64* 目录）
powershell -NoProfile -ExecutionPolicy Bypass -File native/build.ps1

# 4. 重新生成应用内 PNG 图标（修改 tools/make_icons.py 后）
uv run --with pillow python tools/make_icons.py

# 5. 构建 QuickJS 字节码 .amr 包（打包前务必清除 .falcon_ 缓存！）
if (Test-Path .falcon_) { Remove-Item -Recurse -Force .falcon_ }
& $env:NODE18_EXE $env:AIOT_VUE_CLI -q -p
# 产物为 8002026122400001.<major>_<minor>_<patch>.amr，发布需覆盖复制为 PenDouyin.amr

# 6. 一键打包 + ADB 安装 + 亮屏启动到 X6 Pro（可传 -SkipBuild 仅部署）
powershell -NoProfile -ExecutionPolicy Bypass -File tools/deploy.ps1
```

### 6.3 真机与模拟器调试要点
- **X6 Pro 真机截屏**：直接通过 `adb shell "XDG_RUNTIME_DIR=/var/run weston-screenshooter ..."` 采集 Weston 合成输出（可同时包含 KMS 硬解视频层与 Falcon UI 层），按 `960×266` 有效区裁剪；注意 `miniapp_cli capture` 无法合成 KMS 视频层。
- **X7 / X7 Pro 兼容性验证**：可使用 `dictpen-vm`（`scripts/dpctl.py`）分别启动 `x7` / `x7pro` 镜像验证 `.amr` 安装、`.so` `dlopen`、视口几何与播放器管线；验证结束后及时关闭虚拟机释放宿主机资源。
- **无 `git.exe` 环境推送**：若当前终端无 `git.exe`，可使用 `uv run --with dulwich` 调用 `dulwich.porcelain.push`（通过 `username`/`password` 参数传入凭据并捕获 `outstream`/`errstream`，避免泄露 Token）。

---

## 7. 常见修改快速路由表

| 需求类型 | 优先查阅与修改的文件 |
| --- | --- |
| 新增/修改抖音接口、签名、风控/MFA、Cookie | `src/services/douyin/client.js`, `src/services/douyin/sign.js`, `test/run.js` |
| 修改私信 Protobuf 字段、火花、已读回执、贴纸 | `src/services/douyin/protobuf.js`, `src/services/douyin/client.js`, `src/services/douyin/normalize.js` |
| 修改 Feed/图文/评论表情/搜索数据结构 | `src/services/douyin/normalize.js`, `test/run.js` |
| 修改横屏/竖屏 UI 交互、弹窗、设置项、动画 | `src/pages/index/index.vue`, `src/styles/base.less`, `src/services/layout.js` |
| 修改多机型视口、DRM plane、视频矩形偏移 | `src/services/device_profile.js`, `src/services/layout.js`, `src/services/screen.js` |
| 修改视频起播、清晰度选择、CDN 回退、续播 | `src/services/play_session.js`, `src/services/player.js`, `src/services/video_settings.js` |
| 修改 HTTP 线程池、图片转码/缓存、动画 WebP 首帧 | `native/csrc/dyhttp.c`, `src/services/douyin/http.js`（改 C 后须跑 `native/build.ps1`） |
| 修改 GStreamer/MPP/KMS/FIFO/ALSA/蓝牙播放内核 | `native/csrc/jsapi_player2.c`, `native/csrc/session/session.c`, `native/csrc/source/src_http.c`, `native/csrc/audio/audio_out.c` |
| 新增或调整应用内 PNG 图标 | `tools/make_icons.py` → 运行生成至 `src/assets/icons/` |
