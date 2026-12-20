# 《牛之恋》音乐与素材署名

## 大厅与游戏内背景音乐

大厅（标题页）与游戏内所有背景音乐场景统一使用项目维护者提供的音频：

| 项目 | 内容 |
|---|---|
| 显示名称 | 朱迪xV金字塔之歌 赛博朋克2077 |
| 文件前缀署名 | Viii_E |
| 专辑标签 | 金字塔之歌 |
| 来源 | 维护者本地提供：`F:\CloudMusic\电台节目\Viii_E - 朱迪xV金字塔之歌 赛博朋克2077.mp3` |
| 网页文件 | `public/assets/audio/bgm/pyramid_song.mp3`（与源文件逐字节一致，SHA-256 相同） |
| 时长 / 规格 | 约 2 分 27 秒，MP3 约 151 kbps，2.65 MiB |
| 使用位置 | 开场落位后的大厅 BGM；游戏内 `campus_day`（日常）、`tension`（紧张/处刑）、`ending`（结局）全部沿用同一首，不切歌、不重启 |

该曲由项目维护者自行提供并指定用于本项目；授权范围以提供者原始授权为准，不属于下方 CC BY 曲目。

## 开场动画音乐

开场动画（15 秒）与大厅/游戏内音乐分开，仍使用以下两首真人作曲的现成录音。开场默认以 **50% 音量**尝试自动开声，第二段《Sneaky Snitch》单独压到 **30%**，片名落位后大厅曲恢复自己的音量；若浏览器拦截冷启动有声自动播放，则显示「点击开启声音」，用户点击后从当前节拍接上。

| 使用位置 | 曲名 | 作者 | 使用片段 | 改动说明 | 来源与许可 |
|---|---|---|---|---|---|
| 0.0–6.8s 伪电影预告 → 唱片急停 | Love Conquers | Scott Buckley | 原曲约 160.10–166.90s | 取终章推向高潮的 6.8s；整体降 8dB 与后段平衡；0.32s 淡入、0.08s 淡出 | [官方曲目页](https://www.scottbuckley.com.au/library/love-conquers/) · [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/) |
| 6.8s 滤镜翻车 → 现实校验 → 定版 → 片名飞入；片名落位时停止 | Sneaky Snitch | Kevin MacLeod | 完整原曲，自开头播放至约 14.25s | 原曲未修改、未裁剪；片名落位后交棒给大厅 BGM | [incompetech.com — Sneaky Snitch](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Sneaky%20Snitch.mp3) · [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/) |

**Scott Buckley 要求的署名格式：**

> 'Love Conquers' by Scott Buckley - released under CC-BY 4.0. www.scottbuckley.com.au

**Kevin MacLeod 署名：**

> "Sneaky Snitch" Kevin MacLeod (incompetech.com)
> Licensed under Creative Commons: By Attribution 4.0 License
> http://creativecommons.org/licenses/by/4.0/

以上署名同时显示在游戏内「设置」面板底部的音乐署名区。

## 原创音效

`public/assets/audio/intro/` 下的 `heartbeat.wav`、`impact.wav`、`shatter.wav`、`record_stop.wav`、`glitch.wav`、`whoosh.wav`、`chime.wav`、`shutter.wav`、`notify.wav` 是项目原创的程序合成音效，由 `scripts/gen-intro-sfx.py` 生成，不含任何第三方采样。当前开场配乐段不再排入 `heartbeat.wav`，避免打断第一首音乐。

游戏内 `click.wav`、`chime.wav`、`moo.wav` 为项目内用 `scripts/gen-audio.mjs` 合成的程序音效。

## 开场真实照片与动态素材

开场仅使用能从原始资料确认是牛皓轩本人的实拍素材，来源为项目内 `douyin-data/photos/` 的原始照片及 `原始素材/` 的真实动态。网页所用 `public/assets/intro/images/` 与 `public/assets/intro/video/blue_moment.mp4` 是为网页性能而生成的派生副本：做了裁切、压缩、暖金/暗调/故障双色等调色烘焙和 H.264 转码；原始文件未被改动，未做 AI 重绘或换脸。片中片名、装饰图形、故障切片、粒子、UI 与全部动态字效均由本项目原创实现。

## 番外扩展包 · 牛主任的互联网现场（v1.2）

扩展包只用项目维护者提供或从「历历在目」公开主页抓取到的牛皓轩影像；网页文件在 `public/assets/expansions/`，原始文件保持未改动。

| 插曲 | 原始来源 | 网页派生副本 | 文案处理 |
| --- | --- | --- | --- |
| 篮球场营业实录 | 维护者提供的 `原始素材/f68212bc1805be664747d37b427f81b7.mp4`：牛皓轩篮球原片 14.28″，720×1280，HEVC+AAC | `videos/basketball.mp4`：全片完整保留，仅转码 H.264 High / yuv420p / AAC 96k 并启用 faststart；封面取 1.2s 帧 | 按原帖文案「热爱可抵岁月漫长。」照录；原剧情评论区吐槽只作为游戏文本呈现 |
| 蓝青色深夜原声 | `douyin-data/videos/7714208894277872805.mp4`（原帖 <https://www.douyin.com/video/7714208894277872805>，画面为《顽疾》歌词，音乐信息标注「历历在目创作的原声」） | `videos/lyrics.mp4`：取源视频 53.5–68.5s 的 15″ 副歌节选；H.264/AAC 转码；封面为节选开头附近帧 | 原帖 `desc` 为空字符串，因此不添加任何文案，界面只说明「原帖未配文案 / 只有这一版原声」 |
| 《Phigros》高难营业实录 | `douyin-data/videos/7612460240773218681.mp4`（原帖 <https://www.douyin.com/video/7612460240773218681>，画面《Chronomia》IN Lv.15 实机） | `videos/phigros.mp4`：取源视频 31–43s 的 12″ 高难片段；H.264/AAC 转码；封面取源 35s 的实机帧 | 原帖文案「让时间倒流吧#phigros #流量」逐字照录 |

扩展包的标题、导语、手机外框、播放按钮、回看中心与剧情锚点均为本项目原创实现；原始视频未做 AI 重绘、换脸或篡改。视频中的音乐/游戏画面权利归原权利人，仅用于同学间非商业二创游戏内的原帖回顾。
