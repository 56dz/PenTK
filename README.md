# PenTK (PenDouyin)

面向网易有道词典笔（**X6 Pro / X7 / X7 Pro / X3s / P5 / SpaceX**，RK3562 / RK3566，aarch64）的抖音第三方客户端，参考抖音网页版深色沉浸视觉风格，运行于有道 **Falcon 小程序框架**（Vue 2 + QuickJS + Native C GStreamer/MPP/DRM/Wayland 播放器）。

![version](https://img.shields.io/badge/version-2.3.0-FE2C55)
![platform](https://img.shields.io/badge/platform-Youdao%20X6%20Pro%20%7C%20X7%20%7C%20X7%20Pro%20%7C%20X3s%20%7C%20P5%20%7C%20SpaceX-blue)
![license](https://img.shields.io/badge/license-GPL--3.0-green)

---

## 核心特性

- **启动全屏开屏与直达刷视频（推荐 / 关注）**：冷启动全屏展示抖音图标、「抖音记录美好生活」与「正在加载视频」，首条推荐视频就绪后无缝进入刷视频剧场，支持上下滑动切换、双击暂停/播放；默认隐藏底部悬浮进度条，单击显示并在 5 秒无操作后自动隐藏。
- **抖音网页版深色风格与过渡动画**：右侧悬浮互动栏（头像关注、点赞、评论、收藏、分享）、评论与楼中楼抽屉、右侧「分享给朋友」抽屉、作者主页均具备平滑过渡动画。
- **视频分享给好友**：点击视频右侧分享按钮滑出抖音网页版风格的好友分享抽屉，支持搜索筛选好友与一键转发视频卡片至好友私信（自动复用已有会话或按需创建单聊会话，发送后实时更新「已分享」状态与视频分享计数）。
- **抖音搜索与热榜**：侧边栏集成独立搜索入口，搜索子菜单包含搜索历史、猜你想搜与实时抖音热榜；搜索结果页参考抖音网页版，支持「综合 / 视频 / 用户」多标签切换、排序与发布时间筛选、视频卡片网格点播以及用户关注与主页跳转。
- **账号体系与互动**：支持抖音 App 扫码登录与二次短信验证（MFA），登录后自动同步个人推荐流，支持点赞、取消点赞、收藏与关注操作；「我的」页面默认展示个人作品。
- **全新竖屏模式与一键横竖屏无缝切换（v2.0.0）**：首次启动提供竖屏 / 横屏界面偏好选择，竖屏界面仿折叠屏外屏体验（含顶部可滚动菜单、大尺寸返回按钮与透明悬浮进度条）；竖屏顶部与横屏右侧均提供一键切换按钮，切换时无缝接续当前视频进度播放。
- **图文作品与富媒体评论（v2.0.0）**：支持图文帖左右滑动浏览与 BGM 播放；评论区支持 `[看]` 等内置表情、图片表情包与评论配图展示。
- **私信体验全面升级（v2.0.0）**：支持好友火花标识、消息已读/未读回执与红点提示、活跃会话与消息列表自动实时同步接收、以及自定义动画 WebP/GIF 贴纸原生首帧解码显示（`dyhttp` 内置纯 C 首帧提取器）。
- **深度性能与内存优化（v2.0.0）**：`dyhttp` 升级为固定线程池 + DNS/TLS 会话共享与连接复用 + 16MB LRU 图片缓存上限 + 6s 转码超时保护；`player2` 异步化蓝牙探测与原子化状态读取；前端合并 HTTP/图片轮询定时器、按需懒加载评论、优化 Vue 响应式重绘与动画曲线，显著降低 RK3562 卡顿与内存占用。
- **赞赏支持入口与纯净二维码弹窗（v2.0.1）**：横竖屏设置界面第一项新增金色赞赏卡片，点击弹出等比白底微信赞赏码弹窗。
- **X7 Pro / 多机型稳定性与竖屏渲染修复（v2.1.0）**：修复 GStreamer 管线销毁竞态引起的切屏/滑视频闪退黑屏（`libjsapi_player2.so`）；修复竖屏刷视频在 X7 Pro 直写 DRM 帧缓冲下的残影与状态残留（`<video>` 硬件挖洞 + 覆盖层精准对齐 + 首帧出画门控）；修复二次短信验证（MFA）优先使用主手机号并支持辅助手机号回退，解决「未绑定手机号」报错；修复横竖屏切换 DOM 残影与设置页机型显示。
- **版本更新启动引导与校园网提示（v2.2.0）**：新增版本化一次性播放偏好弹窗与网络环境提示弹窗；播放偏好改为推荐横屏并明确提示竖屏无个性化推荐（底层限制无法解决）；新增校园网封禁/限速提示，推荐配合 PenXray 使用，并适配横竖屏双端与 KMS 平面释放保护。
- **长按二倍速与下滑锁定/取消（v2.3.0）**：
  - 原生 `libjsapi_player2.so` 新增即时 2.0x 倍速引擎：视频侧零拷贝 DMABUF PTS 分段线性重映射，音频侧纯 C 无 `libm` 48kHz 立体声 WSOLA 变速不变调（1.0x 零拷贝透传），进度条时间精准逆映射，同时兼容 GStreamer 1.14.4 与 1.22.0。
  - 长按播放区任意位置（含左侧简介区与右侧互动按钮，评论区展开时同样可用）立即进入 2.0x，简介区替换为「下滑松手锁定二倍速」提示；下滑松手锁定 2.0x（不下滑松手自动恢复 1.0x），切换下个视频重置为 1.0x；锁定状态下再次长按提示「下滑松手取消二倍速」，下滑松手切回 1.0x。
- **全机型扩展适配（X3s / P5 / SpaceX）与 SpaceX 交互优化（v2.3.0）**：
  - 新增 **SpaceX（`568×1210` 原生竖屏 + 旋转横屏）** 完整布局与 `libs/y07` / `arm64-y07` / `arm64-y07_1` 原生库镜像，优化底部系统手势安全区避让、竖屏搜索按钮、热榜与顶栏排版。
  - 新增 **X3s（`800×254`）** 与 **P5（`960×266`）** 兼容支持：自动探测 FFmpeg 4.1.3 能力（规避 `-reconnect_on_http_error` 报错）、兼容 GStreamer 1.14.4 + Weston `waylandsink`、启动同步硬件探测避免 `800×480` 占位视口误判。
- **私信表情包发送、QuickShade 通知联动与评论大图查看（v2.3.0）**：
  - 私信新增表情面板与抖音收藏表情包拉取/发送、发送安全令牌自动刷新重试及详细错误提示；新增与 **QuickShade** 通知中心联动的后台私信提醒/深链跳转与后台接收设置；评论区支持配图与表情包全屏大图查看。
- **全量代码审计修复与卡顿优化（v2.3.0）**：
  - 修复 `pb2_crop_meta_probe` 误查头文件宏（改用 `gst_mini_object_make_writable` / `gst_buffer_get_meta` / `gst_buffer_add_meta` / `gst_video_crop_meta_*` 真实导出符号）、修复 Wayland/snapshot 并发销毁安全、`direct_http` 拖进度自动切 FIFO、蓝牙异步共享缓存、`dyhttp` 4 线程与真 LRU 图片缓存；前端优化并行启动存储加载、列表上限裁剪、定时器彻底回收与响应式重绘开销。
- **多机型自适应与原生硬解播放**：
  - `src/services/device_profile.js` 与 `src/services/layout.js` 自动识别 X6 Pro（`960×266`）、X7（`960×266`）、X7 Pro（`936×280`）、P5（`960×266`）、X3s（`800×254`）与 SpaceX（`568×1210`）的视口和面板偏移。
  - 原生模块 `libjsapi_dyhttp.so`（基于 `libcurl` 的异步网络、图片转码缓存与 Cookie/二进制响应支持）和 `libjsapi_player2.so`（基于 GStreamer + Rockchip MPP 硬解 + DRM/KMS/Wayland 硬件视频平面直出 + 原生 2.0x WSOLA 倍速）。

---

## 真机截图（有道词典笔 X6 Pro，`960×266`）

> 注：剧场与评论页截图通过设备端 `weston-screenshooter` 直接采集 Weston 合成器实时输出（包含 Rockchip MPP 硬件解码视频层与 Falcon UI 层）并按 `960×266` 有效视口裁剪。

### 全屏启动开屏

![启动开屏](docs/screenshots/splash.png)

### 推荐视频剧场与悬浮进度条（单击唤出，5 秒自动隐藏）

![推荐视频剧场](docs/screenshots/theater.png)

### 评论与相关推荐抽屉

![评论抽屉](docs/screenshots/comments.png)

### 作者主页与作品列表

![作者主页](docs/screenshots/author.png)

### 搜索子菜单（搜索历史 / 猜你想搜 / 抖音热榜）

![搜索子菜单](docs/screenshots/search_home.png)

### 搜索结果页（综合视频网格 / 筛选面板 / 用户搜索）

![搜索结果综合](docs/screenshots/search_results.png)

![搜索筛选面板](docs/screenshots/search_filter.png)

![用户搜索结果](docs/screenshots/search_users.png)

### 设置页（多机型自动识别）

![设置页](docs/screenshots/settings.png)

---

## 目录结构

```text
PenTK/
├── src/
│   ├── app.js                  # 小程序入口与设备视口初始化
│   ├── app.json                # Falcon 页面配置
│   ├── base-page.js            # 页面基类与公共辅助
│   ├── pages/index/            # 单页主视图（启动开屏 / 推荐 / 搜索 / 关注 / 私信 / 我的 / 设置）
│   ├── services/
│   │   ├── douyin/             # 抖音 Web API 客户端、签名（a_bogus / passport）、Protobuf 与数据规范化
│   │   ├── device_profile.js   # X6 Pro / X7 / X7 Pro / X3s / P5 / SpaceX 运行时硬件探测
│   │   ├── layout.js           # 多机型视口与栅格几何计算
│   │   ├── player.js           # 原生播放器桥接与状态管理
│   │   ├── play_session.js     # 播放会话调度与起播控制
│   │   ├── speed_gesture.js    # 长按二倍速与下滑锁定/取消手势状态机
│   │   ├── dm_settings.js      # 私信后台接收与元信息串行持久化
│   │   ├── quickshade_notify.js# QuickShade 通知中心私信推送与深链桥接
│   │   ├── screen.js           # 屏幕方向、视频平面矩形与显示辅助
│   │   └── storage.js          # 本地配置与登录态持久化
│   ├── assets/icons/           # 应用内 UI 图标
│   └── styles/                 # LESS 样式（var.less / base.less）
├── native/                     # Native C JSAPI 源码（dyhttp / player2）与交叉编译脚本
├── libs/                       # 预编译 aarch64 动态库（多机型目录镜像）
├── docs/screenshots/           # X6 Pro 真机界面截图
├── test/                       # Node 单元测试（test/run.js）与在线冒烟测试
├── tools/                      # 图标生成、ELF 校验与 ADB 部署脚本
├── app_icon_note.png           # 透明底无黑边音符桌面图标
├── PenDouyin.amr               # 预构建安装包
├── package.json
└── LICENSE
```

---

## 开发、构建与部署

### 运行单元测试

```bash
npm test
```

### 交叉编译原生 `.so` 模块（需安装 `uv`）

```bash
npm run native
```

### 构建 `.amr` 安装包

Falcon 打包工具链（`aiot-vue-cli`）依赖 **Node 18**。确保已配置 `aiot-vue-cli` 路径后执行：

```bash
npm run build
```

或使用部署脚本一键构建并安装到已连接 ADB 的词典笔（可通过环境变量 `DY_ADB`、`NODE18_EXE`、`AIOT_VUE_CLI` 指定路径）：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/deploy.ps1
```

直接安装预构建包：

```bash
adb push PenDouyin.amr /tmp/PenDouyin.amr
adb shell "miniapp_cli install /tmp/PenDouyin.amr"
adb shell "miniapp_cli start 8002026122400001 index"
```

---

## 机型兼容性说明

- **有道词典笔 X6 Pro（`960×266`）**：真机完整验证通过（含硬解播放、2.0x 原生倍速探针、crop meta 修复、扫码登录、互动与私信）。
- **有道词典笔 SpaceX（`568×1210`）**：已通过 `dictpen-vm` 验证原生竖屏 / 旋转横屏双布局、底部手势安全区避让、原生 `.so`（`y07` 镜像）与评论抽屉布局。
- **有道词典笔 P5（`960×266`，GSt 1.14.4 + FFmpeg 4.1.3）**：已通过 `dictpen-vm` 验证安装、FFmpeg 4.1.3 兼容、横竖屏布局及双路 2.0x pad probe 挂载。
- **有道词典笔 X3s（`800×254`，GSt 1.14.4 + FFmpeg 4.1.3）**：已通过 `dictpen-vm` 验证安装、`800×254` 满幅视口、FFmpeg 4.1.3 兼容及双路 2.0x pad probe 挂载。
- **有道词典笔 X7（`960×266`）**：已通过 `dictpen-vm` 验证安装、原生 `.so` 加载、横竖屏 UI 适配与播放管线。
- **有道词典笔 X7 Pro（`936×280`）**：已通过 `dictpen-vm` 验证安装、`936×280` 适配与原生 `.so` 加载；注意 **X7 Pro OS 4.9.9+** 官方桌面内置云端应用白名单清理机制（`AppWhitelistCleaner`），联网后会自动卸载非官方白名单 `appid` 的侧载小程序。

---

## 许可协议

本项目基于 [GNU General Public License v3.0](LICENSE) 开源。
