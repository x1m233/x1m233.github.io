/** 共享类型：剧本编译器、前端引擎、文档都以这里为准 */

export type VarValue = number | string | boolean;

export interface VarDef {
  label?: string;
  initial: VarValue;
  min?: number;
  max?: number;
  visible?: boolean;
}

export interface PhaseDef {
  id: string;
  name: string;
  /** 进入该阶段所需的最小变量值（按升序判定，取满足条件的最高一档） */
  min: number;
  /** 阶段变化后 show 未指定表情时，男主使用的表情 id */
  expr?: string;
}

export interface PhaseConfig {
  stat: string;
  list: PhaseDef[];
}

export interface CharacterDef {
  name: string;
  color?: string;
  defaultExpr?: string;
  expressions: Record<string, string>;
}

export interface BackgroundDef {
  name?: string;
  src: string;
  /** 横屏（电脑 / 横屏模式）素材；不填则沿用 src（会被 cover 裁切） */
  landscapeSrc?: string;
}

export interface BgmDef {
  name?: string;
  src: string;
  /** 原创作者 / 演奏者；用于设置页的音乐署名 */
  artist?: string;
  /** 授权名称，例如 CC BY 4.0 */
  license?: string;
  licenseUrl?: string;
  source?: string;
}

export interface SfxDef {
  src: string;
}

export interface CgDef {
  title: string;
  src: string;
  /** 横屏 CG；不填则沿用 src */
  landscapeSrc?: string;
  desc?: string;
}

export type EndingKind = 'good' | 'normal' | 'bad' | 'hidden';

export interface EndingDef {
  id: string;
  title: string;
  kind?: EndingKind;
  hidden?: boolean;
  desc?: string;
  quote?: string;
  /** 所属路线，用于图鉴的结局线索图 */
  route?: string;
  /** 尚未解锁时显示的轻量提示，不直接剧透 */
  hint?: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc?: string;
  hidden?: boolean;
}

/* --------------------------- 手机 / 动态界面 --------------------------- */

export type PhoneApp = 'douyin' | 'moments' | 'chat';

export interface PhoneComment {
  name: string;
  text: string;
}

export interface PhoneChatMessage {
  from: 'him' | 'me' | 'system';
  text?: string;
  /** 可选的视频地址（如选鞋视频） */
  video?: string;
  videoLabel?: string;
}

export interface PhoneEffect {
  var: string;
  mode: '=' | '+=' | '-=';
  value: VarValue;
}

export interface PhoneAction {
  label: string;
  kind?: 'primary' | 'ghost' | 'danger';
  effects?: PhoneEffect[];
  /** 点完后先显示的结果文字，再点“收起手机”继续 */
  resultText?: string;
  /** 可选：结果区展示的图片（例如对方发来的截图） */
  resultImage?: string;
  /** 可选：点完直接跳到某个标签 */
  jump?: string;
}

export interface PhonePostDef {
  app: PhoneApp;
  account?: string;
  handle?: string;
  time?: string;
  text?: string;
  image?: string;
  imageCaption?: string;
  likes?: number;
  comments?: PhoneComment[];
  /** chat 模式的标题，例如“牛皓轩”或群名 */
  chatTitle?: string;
  messages?: PhoneChatMessage[];
  hint?: string;
  actions?: PhoneAction[];
}

export interface EvidenceDef {
  flag: string;
  title: string;
  desc?: string;
}

export interface GameConfig {
  meta: {
    title: string;
    subtitle?: string;
    version?: string;
  };
  /** 标题页背景图（竖屏）；不填默认 /assets/images/title.svg */
  titleImage?: string;
  /** 标题页背景图（横屏）；不填时沿用 titleImage */
  titleImageLandscape?: string;
  startLabel: string;
  player: {
    defaultName: string;
  };
  /** 男主（用于阶段状态机的自动表情） */
  lead?: string;
  characters: Record<string, CharacterDef>;
  backgrounds: Record<string, BackgroundDef>;
  bgm: Record<string, BgmDef>;
  sfx: Record<string, SfxDef>;
  cgs: Record<string, CgDef>;
  vars: Record<string, VarDef>;
  phases?: PhaseConfig;
  endings: EndingDef[];
  achievements: AchievementDef[];
  /** 手机动态/聊天事件：id → 定义 */
  phonePosts?: Record<string, PhonePostDef>;
  /** 黑料相册条目：flag 对应 vars 里的布尔变量 */
  evidence?: EvidenceDef[];
}

export type SpritePos = 'left' | 'center' | 'right';

export interface ChoiceOption {
  text: string;
  label: string;
  /** 条件不满足时该选项直接隐藏 */
  cond?: string;
}

export type Instruction =
  | { op: 'say'; speaker?: string; text: string }
  | { op: 'bg'; id: string; transition?: 'fade' | 'cut' }
  | { op: 'show'; character: string; expr?: string; at?: SpritePos }
  | { op: 'hide'; character: string }
  | { op: 'bgm'; id: string | null }
  | { op: 'sfx'; id: string }
  | { op: 'set'; name: string; mode: '=' | '+=' | '-='; value: VarValue }
  | { op: 'jumpIfNot'; cond: string; label: string }
  | { op: 'jump'; label: string }
  | { op: 'choice'; options: ChoiceOption[] }
  | { op: 'ending'; id: string }
  | { op: 'achievement'; id: string }
  | { op: 'cg'; id: string | null }
  | { op: 'fx'; kind: 'shake' | 'flash' }
  | { op: 'chapter'; text: string }
  | { op: 'phone'; id: string };

export interface CompiledStory {
  config: GameConfig;
  code: Instruction[];
  labels: Record<string, number>;
}

/* ------------------------------ 运行时数据 ------------------------------ */

export interface HistoryEntry {
  speaker?: string;
  name?: string;
  text: string;
}

export interface SpriteState {
  expr: string;
  at: SpritePos;
}

export type DisplayMode = 'auto' | 'portrait' | 'landscape';

export interface Settings {
  /** 打字机每字间隔（毫秒），0 = 瞬间显示 */
  textSpeed: number;
  /** 自动模式下一句停顿（毫秒） */
  autoDelay: number;
  bgmVolume: number;
  sfxVolume: number;
  /** 显示「心绪面板」：变量与男主阶段 */
  showStats: boolean;
  /** 画面模式：auto 按设备自动（手机竖屏 / 电脑横屏），也可强制 portrait / landscape */
  displayMode: DisplayMode;
  /** 性能模式：关闭装饰动效、模糊与自动开场，优先保证低端手机/微信内流畅 */
  performanceMode: boolean;
  /** 主线经过扩展包锚点时自动插入真实影像番外；关闭后仍可从标题页扩展包入口直接观看 */
  expansionInterludes: boolean;
  /** v1.4 小杨陪看弹幕：开启后名场面飘过小杨/阿凯的新吐槽，不改原剧情 */
  xiaoyangWatch: boolean;
}

export interface ProfileData {
  name: string;
  endings: string[];
  cgs: string[];
  achievements: string[];
  /** 已收录的「牛言牛语」id */
  quotes: string[];
  /** 已解锁的番外扩展包影像 id */
  expansions: string[];
  /** v1.3 牛学水平测试：历史最佳答对数（满分 12） */
  examBest: number;
  /** v1.3 牛学水平测试：累计完成次数 */
  examAttempts: number;
  /** v1.3 错题本：曾经答错过的题目 id（保留解析） */
  examWrong: string[];
  /** v1.4 牛主任的手机考古：已发现的线索 id */
  phoneClues: string[];
  settings: Settings;
}

export interface SnapshotState {
  version: number;
  savedAt: number;
  playerName: string;
  pc: number;
  vars: Record<string, VarValue>;
  bg: string | null;
  sprites: Record<string, SpriteState>;
  bgm: string | null;
  cg: string | null;
  chapter: string;
  history: HistoryEntry[];
  preview: {
    name?: string;
    text: string;
    chapter?: string;
  };
}
