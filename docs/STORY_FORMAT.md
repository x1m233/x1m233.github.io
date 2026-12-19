# 剧本格式说明（MooScript）

类 Ren'Py 的轻量文本剧本。`story/` 下所有 `*.story` 文件按文件名顺序一起编译，配合 `story/game.config.json` 输出 `src/generated/story.json`。

```bash
npm run story:build
```

编译失败会打印 `文件:行号  原因`，包括：未声明变量、未知角色/表情/背景/音乐/结局、标签重复或不存在、`if` 未闭合、选项格式错误、`set` 类型不匹配等。

- 注释：整行以 `#` 或 `//` 开头（行内注释不处理）。
- 缩进仅为了好看，语法不依赖缩进。
- 空行会被忽略。
- 标签名只允许 `${ASCII 字母/数字/_/-}`，以字母或下划线开头。

## 1. 标签与流程

```
label start
...
label c1_end
...
jump c1_end
```

也可以写 `=== start ===`，效果等同 `label start`。`game.config.json` 里的 `startLabel` 指定起始标签（默认 `start`）。

`jump` 立即跳转；`choice` 的每个选项必须给出目标标签；`if` 块结束自动继续往下。

## 2. 对话与旁白

```
niu: 小心点。……{player}，你每次都这么冒失？
牛皓轩：也可以用全角冒号。
旁白: 放学铃响过第三遍，走廊里只剩下风吹动窗帘的声音。
narrator: 同上。
这是没有前缀的旁白。
```

- **角色台词**：`<角色 id>: 文本`（半角或全角冒号）。角色 id 必须在 `characters` 中定义；显示名取配置里的 `name`。台词里可以再出现冒号，因为只按开头的英文 id 切分。
- **旁白**：普通正文行，或以 `旁白:` / `narrator:` / `narr:` 开头（前缀会被去掉，只显示正文）。
- **文本插值**：`{player}` → 玩家输入的名字；`{变量名}` → 当前变量值；未知占位符保持原样。
- 不要在正文里写 HTML；会按纯文本显示。
- 文本中允许中文引号、省略号等任意字符。

> 以英文单词 + 空格开头的行若不是已知指令、也不是 `角色id: 台词`，会被当作「不认识的指令」报错，避免指令拼写错误被当成旁白。中文旁白不受影响。

## 3. 指令速查

| 指令 | 写法 | 说明 |
| --- | --- | --- |
| 背景 | `bg campus_gate`、`bg corridor_sunset fade`、`bg rooftop_night cut` | 切换背景；转场 `fade`（默认）或 `cut`。id 来自 `backgrounds` |
| 立绘显示 | `show niu smile`、`show niu at left`、`show niu intense at right` | 语法 `show <角色> [表情] [at left|center|right]`，默认居中。**省略表情**时：男主（`lead`）取当前阶段对应表情；其他角色取 `defaultExpr` |
| 立绘隐藏 | `hide niu`、`hide all` | 移除角色立绘 |
| 音乐 | `bgm tension`、`bgm stop` | 切换/停止 BGM，id 来自 `bgm` |
| 音效 | `sfx click` | 播放一次音效，id 来自 `sfx` |
| 变量 | `set affection += 4`、`set saw_note = true`、`set mood = "calm"` | 变量必须先在 `vars` 声明；`+=`/`-=` 仅用于数字；`=` 必须是同类型字面量；数值会按 `min`/`max` 夹紧 |
| 条件 | `if <条件>` / `elif <条件>` / `else` / `endif` | 可嵌套；条件在运行到该处时求值 |
| 选项 | 见下 | 条件不满足的选项直接隐藏 |
| 章节卡 | `chapter 第一幕 · 屋顶的风` | 居中浮现标题卡约 2.3 秒（不阻塞剧情，点击可跳过） |
| CG | `cg cg_rooftop`、`cg off` | 全屏 CG；显示并解锁收藏；`cg off` 关闭 |
| 画面特效 | `fx shake`、`fx flash` | 震屏 / 闪白 |
| 隐藏任务 | `achievement a_note` | 解锁隐藏任务并弹提示；id 来自 `achievements` |
| 结局 | `ending e_secret` | 进入结局画面并解锁结局；id 来自 `endings` |

### 选项语法

```
choice
- "「谁要找你哭，少自作多情。」" -> c1_retort
- "「你在这儿等我？」" -> c1_wait
- "「那本笔记本上，其实写了我的名字吧？」" if saw_note && affection >= 12 -> c3_secret
```

- 选项文字**必须用双引号包裹**（内部双引号写成 `\"`）。
- 条件写在文字与 `->` 之间：`if <条件>`；不满足时该选项对玩家不可见。
- 选项行必须紧跟 `choice`（中间可隔空行/注释）。选项文字与标签都是必填。
- 选项显示后自动关闭自动播放/快进，等玩家点击。
- 条件选项都隐藏时，仍应至少保留一个无条件选项（否则编译期无法检测，运行时会保留一个空选择并报控制台错误）。

### 条件表达式

支持：

- 数字、字符串（单/双引号）、`true` / `false`
- 变量名与保留变量
- 括号 `( )`
- 一元 `!`、`-`
- 算术 `+ - * /`（`+` 只要有一边是字符串就是拼接）
- 比较 `== != > >= < <=`
- 逻辑 `&& ||`（短路；`&&` 优先级高于 `||`）

保留变量（无需在 `vars` 声明）：

| 名称 | 说明 |
| --- | --- |
| `player` | 玩家输入的名字（字符串） |
| `phase` / `phaseIndex` | 当前阶段序号（从 0 开始） |
| `phaseId` / `phaseName` | 当前阶段的 id / 显示名 |

其余变量必须先在 `game.config.json → vars` 中声明，否则编译报错。`game.config.json → phases.stat` 指定的变量应为数字。

**隐藏条件示例**：在某个分支 `set saw_note = true`，之后用 `if saw_note && affection >= 12` 追加一个隐藏选项，再跳到隐藏结局标签。

## 4. 示例剧本

```
label start
chapter 序章 · 放学后的走廊
bg campus_gate fade
bgm campus_day
achievement a_start
sfx chime
show niu default
旁白: 放学铃响过第三遍，走廊里只剩下风吹动窗帘的声音。
niu: 小心点。……{player}，你每次都这么冒失？
choice
- "「谁要找你哭，少自作多情。」" -> c1_retort
- "「你在这儿等我？」" -> c1_wait

label c1_retort
set affection += 4
show niu smile
niu: 行，嘴还挺硬。
jump summary

label c1_wait
set affection += 5
set brave = true
show niu serious
niu: 谁等你了。
jump summary

label summary
show niu
if affection >= 10
  niu: 你今天，有一点不一样。
else
  niu: 走了。
endif
ending e_he
```

可选「隐藏分支 + 隐藏结局」写法：

```
choice
- "「那本笔记上，写了我的名字吧？」" if saw_note && affection >= 12 -> c3_secret
- "「顺路。」" -> c3_cold

label c3_secret
set heart_said = true
set affection += 6
achievement a_brave
show niu intense
fx flash
jump final_choice

label final_choice
choice
- "「牛皓轩，我喜欢你。」" if heart_said && affection >= 16 -> end_secret
- "「明天放学，还一起走吗？」" if affection >= 12 -> end_he
- "「这个问题，等下次再答。」" -> end_normal

label end_secret
cg cg_rooftop
achievement a_secret
ending e_secret
```

## 5. game.config.json 结构

| 字段 | 说明 |
| --- | --- |
| `meta` | `{ title, subtitle?, version? }`：标题页与设置页显示 |
| `titleImage?` | 标题页背景图路径（竖屏），默认 `/assets/images/title.svg` |
| `titleImageLandscape?` | 横屏标题页背景图；不填沿用 `titleImage` |
| `startLabel` | 起始标签名 |
| `player.defaultName` | 名字输入框为空时使用的默认名 |
| `lead` | 男主角色 id；`phases` 自动表情只作用于他 |
| `characters` | `{ [id]: { name, color?, defaultExpr?, expressions: { [expr]: 图片路径 } } }` |
| `backgrounds` | `{ [id]: { name?, src, landscapeSrc? } }`：`landscapeSrc` 是电脑横屏素材，不填则沿用 `src` 裁切 |
| `bgm` | `{ [id]: { name?, src } }` |
| `sfx` | `{ [id]: { src } }` |
| `cgs` | `{ [id]: { title, src, landscapeSrc?, desc? } }`：`landscapeSrc` 用于电脑横屏 |
| `vars` | `{ [name]: { label?, initial, min?, max?, visible? } }`：`label` 有值时会出现在「心绪面板」（在设置里打开） |
| `phases` | `{ stat, list: [{ id, name, min, expr? }] }`：按 `min` 阈值取满足条件的最高档；`expr` 用于省略表情的 `show` |
| `endings` | `[{ id, title, kind?: good/normal/bad/hidden, hidden?, desc?, quote? }]` |
| `achievements` | `[{ id, title, desc?, hidden? }]` |

`characters` 里示例：

```json
{
  "niu": {
    "name": "牛皓轩",
    "color": "#3b5bdb",
    "defaultExpr": "default",
    "expressions": {
      "default": "/assets/images/chars/niu/default.svg",
      "smile": "/assets/images/chars/niu/smile.svg",
      "serious": "/assets/images/chars/niu/serious.svg",
      "soft": "/assets/images/chars/niu/soft.svg",
      "intense": "/assets/images/chars/niu/intense.svg",
      "annoyed": "/assets/images/chars/niu/annoyed.svg"
    }
  }
}
```

`color` 会用作对话框名字标签的底色。

`phases` 里 `expr` 必须在 `lead` 角色的 `expressions` 里存在（编译期检查）。

## 6. 写作约定

- 正式剧情、结局文案、男主气质由主人确定后，直接重写 `story/01-demo.story`（或拆成多个文件）与 `story/game.config.json`。
- 全游戏走**暧昧、克制、有张力**的路线，不写露骨色情内容；张力靠氛围、距离、对话与细节呈现。
- 变量命名建议：`affection`（心动值）、`saw_note` / `heart_said` 等布尔旗标；新增变量记得在 `vars` 里声明初始值。
- 想新增「隐藏任务」：先在 `achievements` 里加条目，再在剧情分支里 `achievement <id>`。
- 想新增男主表情：把图片放进 `public/assets/images/chars/niu/`，在 `characters.niu.expressions` 注册，然后 `show niu <expr>`。
- 想新增阶段：在 `phases.list` 加 `{ id, name, min, expr }`，阈值保持升序。
