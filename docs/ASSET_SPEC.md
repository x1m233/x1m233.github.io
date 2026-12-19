# 素材规格与替换指南

占位素材在 `public/assets/` 下，由 `scripts/gen-placeholders.mjs`（SVG 图像）和 `scripts/gen-audio.mjs`（WAV 音频）生成。
正式素材做好后，**同名覆盖**对应文件即可（或者改 `story/game.config.json` 里的路径）。重新执行 `npm run build` 再部署。

## 1. 总览

| 类型 | 目录 | 当前占位文件 | 建议规格 |
| --- | --- | --- | --- |
| 标题背景（竖屏） | `public/assets/images/` | `title.svg` | 竖屏 9:16，1080×1920（或 720×1280） |
| 标题背景（横屏） | `public/assets/images/` | `title_wide.svg` | 横屏 16:9，1600×900（或 1920×1080） |
| 场景背景（竖屏） | `public/assets/images/bg/` | `campus_gate.svg`、`classroom_day.svg`、`corridor_sunset.svg`、`rooftop_night.svg` | 竖屏 9:16，1080×1920，JPG/WebP 优先 |
| 场景背景（横屏） | `public/assets/images/bg/` | `*_wide.svg`（如 `campus_gate_wide.svg`） | 横屏 16:9，1600×900，JPG/WebP 优先 |
| 男主立绘 | `public/assets/images/chars/niu/` | `default.svg`、`smile.svg`、`serious.svg`、`soft.svg`、`intense.svg`、`annoyed.svg` | 透明 PNG/WebP，同一画布，建议 1200×1800 或 1080×1620（横竖屏复用） |
| 女主立绘 | `public/assets/images/chars/you/` | `default.svg` | 同上（当前 Demo 未显示，可留空/替换） |
| CG（竖屏） | `public/assets/images/cg/` | `cg_rooftop.svg` | 竖屏 9:16，1080×1920，JPG/WebP/PNG |
| CG（横屏） | `public/assets/images/cg/` | `cg_rooftop_wide.svg` | 横屏 16:9，1600×900，JPG/WebP/PNG |
| BGM | `public/assets/audio/bgm/` | `campus_day.wav`、`tension.wav` | MP3 128–192kbps，30–90 秒可循环，< 3MB |
| 音效 | `public/assets/audio/sfx/` | `click.wav`、`chime.wav`、`moo.wav` | WAV/MP3，< 1 秒 |

> 所有路径在 `game.config.json` 里配置。建议文件名只用小写字母、数字、下划线和短横线，不要空格或中文。

## 2. 背景图

- **画幅**：竖屏 9:16（1080×1920）。游戏里用 `object-fit: cover` 铺满屏幕，不同手机会裁掉上下或左右少量边缘。
- **安全区**：
  - 顶部约 90px：顶栏（返回/章节/自动/快进/菜单）。
  - 底部约 34%：对话框或选项面板。
  - 中间 40%–85%：男主要站立的位置。人物和背景关键内容尽量放在画面的上中部、左右两侧留出主体。
- **文件格式**：JPG / WebP（推荐，体积小）、PNG、SVG 都可以；单张建议 300KB 以内（微信里加载快）。
- **替换步骤**：把新图放进 `public/assets/images/bg/`，改 `game.config.json → backgrounds.<id>.src`（或直接覆盖占位文件名），然后在剧本里 `bg <id>`。
- **新增背景**：在 `backgrounds` 里加一项 `{ "name": "…", "src": "/assets/images/bg/xxx.jpg" }`，剧本里即可 `bg xxx`。

## 3. 立绘（男主表情差分）

这是最核心的素材。

- **画布**：所有表情使用**完全相同的画布尺寸与人物位置**，这样切换表情时人物不会跳。推荐 1200×1800（2:3）或 1080×1620，透明背景。
- **构图**：半身/胸像（头顶到腰部或胸口），人物水平居中，头顶预留少量边距。游戏里立绘底部贴底、居中对齐，高度约占屏幕 83%，脸部会在屏幕中上部。
- **格式**：透明 PNG 或 WebP（或 SVG）。单张建议压缩到 300–600KB 内；如果表情包是真人照片抠图，建议统一色调、统一裁切比例、透明底。
- **文件命名**：`<expr>.svg|png|webp`，例如 `default.png`、`smile.png`。当前占位表情 id：
  - `default`：默认/冷淡（不说话也有戏）
  - `smile`：笑/愉悦
  - `serious`：认真/严肃（压迫感）
  - `soft`：柔和/放松/微妙心动
  - `intense`：强张力/侵略感/失控前兆
  - `annoyed`：无语/嫌弃/被你气到
  - 可以自行新增或改名，只要同步改 `game.config.json → characters.niu.expressions`。
- **替换方法**：
  1. 把新图放进 `public/assets/images/chars/niu/`；
  2. 在 `game.config.json` 的 `characters.niu.expressions` 里把对应 id 的路径指向新文件（如 `"/assets/images/chars/niu/smile.png"`）；
  3. 剧本里 `show niu smile`、`show niu intense` 即可使用。
- **阶段自动表情**：`phases.list[].expr` 指定每个阶段用哪张表情；剧本里只写 `show niu`（不写表情）时，游戏会自动切到当前阶段的表情。例如：疏离 → `default`，在意 → `soft`，动摇/失控 → `intense`。改表情名时记得同步更新 `phases`。
- **女主立绘**：`characters.you` 只在需要时出现；当前 Demo 是第一人称，不显示女主。可以把它换成正式形象（同一套画布与透明底规格），之后用 `show you ...` 调用。

## 4. CG

- 尺寸 1080×1920（竖屏 9:16）；游戏内会全屏显示（`object-fit: cover`），并有暗角/压暗。
- 在 `game.config.json → cgs` 注册：`"cg_xxx": { "title": "标题", "src": "/assets/images/cg/xxx.jpg", "desc": "一句话描述" }`。
- 剧本里 `cg cg_xxx` 显示并解锁图鉴，`cg off` 关闭。结局画面若当前 CG 未关闭，也会用它做背景。
- 图鉴里 CG 缩略图用 `object-fit: cover`、宽高比 9:10，自动裁切。

## 5. 标题背景

- `game.config.json → titleImage`，默认 `/assets/images/title.svg`，建议 1080×1920 竖屏。
- 标题页上方会叠标题「牛之恋」、副标题、按钮卡片。画面中上部和底部都要留出可读空间（或者用浅色天空/背景）。
- 当前占位标题图：蓝天、樱花枝、远处校园。

## 6. 音频

- **BGM**：MP3 最佳（微信浏览器兼容好），128–192kbps，30–90 秒循环；注意首尾无缝衔接（避免循环点爆音）。放在 `public/assets/audio/bgm/`，在 `game.config.json → bgm` 注册 `{ "name": "…", "src": "/assets/audio/bgm/xxx.mp3" }`；剧本用 `bgm <id>` / `bgm stop`。
- **音效**：短促 WAV/MP3（点击、风铃、牛叫等），放在 `public/assets/audio/sfx/`，在 `sfx` 注册；剧本用 `sfx <id>`。
- 音量在设置里可调（音乐/音效分开，0–100%）。
- 浏览器策略：音效需要用户第一次点击后才能播放；标题页的「开始新故事 / 继续」已经处理了手势解锁。

## 6.5 横屏素材（电脑端 16:9）

游戏会自动检测设备：**手机默认竖屏（9:16），电脑默认横屏（16:9 舞台）**。也可以在「设置 → 画面模式」里强制「自动 / 竖屏 / 横屏」，切换立即生效并记住。

横屏使用独立的一套素材，在配置里关联（不填时回退用竖屏素材裁切显示）：

| 用途 | 配置字段 | 当前占位文件 |
| --- | --- | --- |
| 横屏标题 | `titleImageLandscape` | `public/assets/images/title_wide.svg` |
| 横屏背景 | `backgrounds.<id>.landscapeSrc` | `public/assets/images/bg/<id>_wide.svg` |
| 横屏 CG | `cgs.<id>.landscapeSrc` | `public/assets/images/cg/cg_rooftop_wide.svg` |

规格：

- 画幅 16:9，建议 1600×900 或 1920×1080，JPG/WebP 优先；横屏下画面由 `object-fit: cover` 铺满 16:9 舞台。
- 安全区：
  - 顶部约 70px：顶栏（返回 / 章节 / 自动 / 快进 / 菜单）。
  - 底部约 22%：对话框或选项面板（居中、宽约 980px）；选项面板居中宽约 780px。
  - 中间：横向居中的立绘会遮挡画面中央（高度约 92%），背景主体最好放在左右两侧或上方；女男主立绘不用另做横版（同一张透明立绘复用）。
  - 标题页横屏是「左侧大标题 + 右侧菜单卡片」布局：左侧约 50% 留出干净的天空/浅色区域，右侧预留菜单卡片位置（卡片约 340px 宽，垂直居中）。
- 横屏 CG 会铺满舞台，结局画面卡片居中约 680px 宽；主体别放在正中央被卡片挡住。
- 立绘：横竖屏用同一套文件，不需要分别导出。
- 如果不做横屏素材：游戏会拿竖屏图 `cover` 进 16:9 舞台，只会露出中间很窄的一条，所以正式版建议每个标题/背景/CG 至少出一张 16:9 横版。
- 占位横屏素材由 `scripts/gen-placeholders-wide.mjs` 生成；`npm run gen:placeholders` 会同时生成竖版 + 横版 + 音频。

## 7. 字体与风格

- 界面（标题、对话、按钮、弹窗）统一使用**系统字体栈**：Windows 走微软雅黑 / Segoe UI，iPhone 走苹方 / SF，Android 走系统默认字体。不加载任何外部字体或 CDN，微信里也能正常显示。
- 界面配色：奶油纸 `#fffaf1`、樱粉 `#ffd3dd` / `#ff7a8a`、海军蓝 `#33427a`、夕阳金 `#f2b65c`。
- 主视觉风格：校园、明亮、纸张感、奶油色；男主立绘和 CG 是视觉中心，UI 不抢戏。

## 8. 重新生成占位素材

```bash
npm run gen:placeholders
```

会覆盖 `public/assets/images/` 下的全部占位 SVG（竖版 + 横版）与 `public/assets/audio/` 下的全部占位 WAV。正式素材替换后如不需要占位图，可删掉对应脚本或忽略。
