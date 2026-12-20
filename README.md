# 牛之恋 · 竖屏 / 横屏校园视觉小说框架

> 「牛皓轩」的牛，就是哞哞哞的牛。🐂
>
> 送给同学的校园向互动小说游戏——**v1.1.0 体验升级版**，已完结 10 个结局。

手机竖屏 9:16 优先、电脑自动切 16:9 横屏舞台、类 galgame 的视觉小说引擎。自研剧本 DSL（类 Ren'Py）→ 编译成 JSON → 前端播放；后端只做静态托管 + 云端存档码。

## 在线游玩与源码

- 🎮 **GitHub Pages 静态版**：<https://x1m233.github.io/>（HTTPS，手机/电脑直接打开；本地存档、自动存档、图鉴、音量与开场动画均可用）
- 🌐 **Node 完整版**：<http://124.221.0.97:8787/>（保留 Fastify + SQLite 的 8 位云端存档码与访问分析）
- 💻 **GitHub 仓库**：<https://github.com/x1m233/x1m233.github.io>（`main` 分支保存完整源码；推送到 `main` 后由 GitHub Actions 自动构建并部署到 Pages）

> GitHub Pages 仅托管 `dist/web` 静态前端，不运行 Node 服务，因此静态版不显示「云端存档码」入口，也不会发送访问分析请求；需要用存档码跨设备续玩时请访问 Node 完整版。

## 当前状态

- ✅ 框架已完成：剧本 DSL 编译器、Vite + Vue 3 + TS 播放器、Fastify + SQLite 存档码后端
- ✅ 正式版可完整通关：11 个剧本文件、10 个结局（含隐藏结局）、9 个手机事件、3 个隐藏任务
- ✅ 设备自动检测：手机默认竖屏、电脑默认 16:9 横屏；设置里可强制「自动 / 竖屏 / 横屏」并记住
- ✅ 素材：正式 WebP 插画、背景与 CG；大厅与游戏内共用用户提供的《朱迪xV金字塔之歌 赛博朋克2077》；15 秒真人实拍开场动画（Scott Buckley《Love Conquers》剪辑＋ Kevin MacLeod《Sneaky Snitch》完整原曲）；原创音效
- 🚫 全游戏保持暧昧与张力，但**不出现露骨色情内容**

## v1.1 体验升级

- **脑内护短即时反馈**：选择结束后弹出「牛皓轩 · 脑内护短播报」，用「破防了，但还在脑补她爱我」这类标题解释刚才的选项；手机事件的结果也遵守同一套反馈，收起手机后再播报，不盖住聊天内容
- **牛主任 · 脑内雷达**：设置里开启后实时显示八项数值与进度条：脑补浓度 / 破防值 / 清醒值 / 养鱼值 / 心软值 / 兄弟值 / 吃瓜值 / 黑料；旧称「妄想值」升级为「脑补浓度」
- **结局诊断书 / 分享卡**：结局页点「领取结局诊断书」生成 1080×1440 PNG，包含玩家名、结局、本局称号、牛皓轩状态、诊断结论、四项关键数值与收集进度；可保存 PNG、手机长按图片、复制完整文案
- **结局线索图**：图鉴按暧昧线 / 恋爱线 / 拒绝线 / 养鱼线 / 兄弟线 / 吃瓜线 / 隐藏线分组筛选，显示各路线收集进度；未解锁结局显示方向性「线索」而不是干巴巴的？？？
- **牛言牛语收藏**：16 条名场面 / 金句，在剧情或手机里亲眼看到对应句子时自动收录并弹轻提示；未收录条目只给寻找方向，不剧透原句
- **性能模式**：设置里新增开关，标注「旧手机 / 微信推荐」。开启后立即关闭装饰动效、过渡、背景模糊、阴影、滤镜、混合模式并隐藏标题漂浮装饰，跳过开场素材预载与自动播放；文字、选择、存档、音乐和图鉴不受影响。手动点「重看开场动画」仍按完整分镜播放，结束后自动恢复性能模式

> 性能模式的依据：访问统计里 33 次访问有 25 次来自微信内置浏览器，绝大多数是 360–440px 宽、DPR 2.5–3.2 的手机；样本中 11 次为 4 核设备。样本量不大，所以保持手动开关而不是强制开启。

## 快速开始

要求 Node.js ≥ 22.5（使用内置 `node:sqlite`；开发机为 v24.18，服务器 v24.15）。

```bash
npm install
npm run dev        # 前端 http://localhost:5173 + API http://localhost:8787（Vite 代理 /api）
npm run build      # 编译剧本 → 类型检查 → 构建 web → 编译 server
npm start          # 生产模式，http://localhost:8787
```

| 命令 | 作用 |
| --- | --- |
| `npm run story:build` | 编译 `story/*.story` + `game.config.json` → `src/generated/story.json` |
| `npm run dev` | 同时启动 Vite 与 API（改剧情后重新执行 `story:build`） |
| `npm run typecheck` | 前端（vue-tsc）+ 后端（tsc）类型检查 |
| `npm run build` | 正式构建（输出 `dist/web`、`dist/server`） |
| `npm start` | 运行生产构建（需先 build） |
| `npm run gen:placeholders` | 重新生成全部占位 SVG 与占位音频 |
| `node scripts/ui-smoke.mjs` | 手机视口（390×844，移动 UA）冒烟测试：标题→起名→隐藏结局→图鉴→存档→云存档码→跨设备读档→回看→设置（需先启动服务） |
| `node scripts/ui-wide-smoke.mjs` | 电脑视口（1440×900）横屏冒烟测试：自动横屏、横版素材、隐藏结局、设置里强制竖屏/横屏切换（需先启动服务） |
| `URL=http://127.0.0.1:8787/ node scripts/verify-intro.mjs` | 开场动画专项验收：双端逐镜截图、真实动态解码、开声与音乐交接、共享字标 FLIP 0px 落位、会话只播一次、跳过/重播、减少动态及素材失败降级 |
| `URL=https://x1m233.github.io/ node scripts/verify-pages.mjs` | GitHub Pages 静态版验收：标题与素材加载、本地存档、刷新续玩、确认不发送 `/api` 请求 |
| `URL=http://127.0.0.1:8791/ node scripts/verify-v11.mjs` | v1.1 专项验收：性能模式、脑内雷达、选择/手机即时反馈、牛言牛语收录、路线图、诊断书 PNG/复制/下载，以及手机排版 |
| `powershell -ExecutionPolicy Bypass -File scripts\deploy-windows.ps1` | 一键部署到云服务器（详见 `docs/DEPLOY.md`） |
| 推送到 `main` | GitHub Actions 自动部署静态站到 <https://x1m233.github.io/>（工作流见 `.github/workflows/pages.yml`） |

## 目录结构

```
哞/
├─ index.html                  Vite 入口
├─ src/                        前端（Vue 3 + TS）
│  ├─ engine/
│  │  ├─ useGame.ts            全局游戏状态机（执行指令、阶段、存档、云存档码）
│  │  ├─ audio.ts              BGM / 音效管理
│  │  └─ storage.ts            localStorage 存档 / 收藏 / 设置
│  ├─ components/              TitleScreen / GameScreen / DialogueBox / ChoicePanel /
│  │                            BacklogPanel / SaveLoadPanel / SettingsPanel / GalleryPanel / EndingScreen
│  ├─ styles/main.css          校园风 UI（奶油纸 + 樱粉 + 海军蓝）
│  └─ generated/story.json     剧本编译产物（自动生成，不要手改）
├─ shared/
│  ├─ types.ts                 共享类型（剧本、配置、快照、设置）
│  └─ expr.ts                  条件表达式解析/求值 + {变量} 插值
├─ story/
│  ├─ game.config.json         全局配置：角色、背景、音乐、变量、阶段、结局、隐藏任务
│  ├─ 01-demo.story            占位示例剧本（替换成正式剧情即可）
│  ├─ compiler.ts              DSL 编译器（带行号报错 + 引用检查）
│  └─ build.ts                 构建入口
├─ server/src/                 后端（Fastify + node:sqlite）
│  ├─ index.ts                 静态托管、/api/health、/api/saves
│  └─ db.ts                    存档码表
├─ public/assets/              立绘、背景、CG、音频（占位素材，同名覆盖即可替换）
├─ docs/
│  ├─ STORY_FORMAT.md          剧本 DSL 语法说明
│  ├─ ASSET_SPEC.md            素材规格与替换方法
│  └─ DEPLOY.md                云服务器部署说明
├─ deploy/                     服务器端 PowerShell 脚本（启动/巡检/任务）
├─ scripts/                    占位素材生成器、UI 冒烟测试、部署脚本
└─ dist/                       构建产物（不提交）
```

## 已实现的机制

- 剧本 DSL：`label`、对话/旁白、`bg`、`show/hide`、`bgm/sfx`、`set`、`if/elif/else/endif`、`choice`（带隐藏条件）、`jump`、`chapter`、`cg`、`fx`（shake/flash）、`achievement`、`ending`
- 文案插值：`{player}`（玩家输入的名字）、`{变量名}`
- **男主阶段状态机**：`vars.affection` 等数值变量 → `phases` 阈值分档（疏离/在意/动摇/失控）；`show` 不写表情时自动取当前阶段对应的 `expr`；条件里可直接用 `phase`、`phaseName` 等
- 多结局 + 隐藏结局 + 隐藏任务/隐藏选项：通过变量 + `if` 条件控制
- 竖屏校园风 UI：标题页、起名、章节卡、打字机对话、选项面板、立绘表情差分切换、背景淡入淡出、CG 全屏、自定义章节
- 音频：大厅（标题页）与游戏内日常/紧张/结局统一使用维护者提供的《朱迪xV金字塔之歌 赛博朋克2077》，同曲切换场景不重启、循环播放、独立音量；开场动画仍为《Love Conquers》剪辑→《Sneaky Snitch》，片名落位后淡入大厅曲；首次点击解锁自动播放限制（兼容微信浏览器）；署名见 [`CREDITS.md`](CREDITS.md)
- 15 秒开场入场动画：品牌幕布即加载首镜；真实近照拍成伪乙女大片 → 心动滤镜故障 → 真实对拍快切 → 冷幽默定版 → 真实「牛之恋」字标从中央飞入标题页原位置。默认以 50% 音量尝试自动开声，第二段《Sneaky Snitch》降到 30%，大厅曲恢复 50%；若浏览器拦截冷启动有声自动播放，则显示「点击开启声音」，点击画面或胶囊后从当前节拍接上；`M` 开声/静音、`Esc` 跳过；每个浏览器会话只自动播一次，设置里可「重看开场动画」；竖屏与横屏分别构图；关键素材失败直接降级进标题页
- 玩家系统：每局可重新输入女主名字（最多 12 字），第一人称
- 自动播放、快进（停在选项）、点击/空格/回车推进
- 6 个本地存档位 + 自动存档 + 对话回看 + 设置（文字速度/自动停顿/音量/牛主任脑内雷达/性能模式）+ 收藏图鉴（结局 / CG / 隐藏任务 / 牛言牛语）+ 结局诊断书
- 无账号：本地进度 + **8 位云端存档码**（上传当前进度得到存档码，任意设备输入即可读档）
- 设备与布局：自动检测设备，手机竖屏全屏、电脑 16:9 横屏舞台（左上标题+右侧菜单的横屏标题页、居中加宽对话框/选项）；设置里可强制切换画面模式并持久化
- 横版素材：标题 `titleImageLandscape`、背景 `landscapeSrc`、CG `landscapeSrc`；缺省时回退用竖版图裁切显示
- 响应式：手机全屏竖屏；电脑 16:9 横屏；强制竖屏时在桌面端居中显示 9:16 手机画幅

## 改剧情 / 改素材

- 剧情：编辑 `story/*.story`（可新增多个 `.story` 文件，按文件名顺序编译）和 `story/game.config.json`，然后 `npm run story:build`。语法见 [`docs/STORY_FORMAT.md`](docs/STORY_FORMAT.md)。
- 素材：按 [`docs/ASSET_SPEC.md`](docs/ASSET_SPEC.md) 的规格产出图片/音频，同名覆盖 `public/assets/...` 里的占位文件，或在 `story/game.config.json` 里改路径。
- 部署：见 [`docs/DEPLOY.md`](docs/DEPLOY.md)。

## 说明

- `story/01-demo.story` 里的剧情、四个结局、隐藏任务名称都是**框架占位示范**，不是正式人设与文案。
- 男主气质路线（高冷禁欲 / 温柔腹黑 / 痞帅直球 / 病娇偏执 等）与正式背景确定后，再重写剧本与 `phases`、结局。
- 占位立绘与背景由 `scripts/gen-placeholders.mjs` 生成，仅用来跑通框架；真实素材由主人制作后替换。
- 演示用占位音频由 `scripts/gen-audio.mjs` 合成，正式版本建议换成真实 BGM/音效文件。
