import { reactive } from 'vue';

export type OpeningPhase =
  | 'idle'
  | 'loading'
  | 'overture'
  | 'dream'
  | 'glitch'
  | 'roast'
  | 'verdict'
  | 'title'
  | 'flight'
  | 'landed';

/** 精确到毫秒的主时间线；与 OpeningIntro.vue、introAudio.ts 共用。 */
export const OPENING_CUES = {
  overture: 0,
  dream: 800,
  blueShot: 3000,
  glitch: 6800,
  roast: 7600,
  verdict: 10600,
  title: 12400,
  flight: 13200,
  landing: 14250,
  finish: 15000,
} as const;

export const OPENING_FLIGHT_MS = OPENING_CUES.landing - OPENING_CUES.flight;

export const INTRO_SEEN_KEY = 'moo-vn:intro-seen:v1';
const REDUCED_KEY = 'moo-vn:intro-reduced-recorded:v1';

/** 全局开场状态：App 用它决定是否挂载开场层，TitleScreen 用它配合字标飞入。 */
export const opening = reactive({
  active: false,
  phase: 'idle' as OpeningPhase,
  /** 飞入过程中标题页其它元素的显现进度，0..1 */
  reveal: 0,
  /** 关键开场素材就绪后置 true，再允许标题页的大图在后面预热 */
  assetsWarm: false,
});

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;
}

/**
 * 首次加载时调用一次。
 * 每个浏览器会话只自动播放一次；返回后标题页图鉴等照常工作。
 */
export function initOpening(skipForPerformance = false): void {
  if (typeof window === 'undefined') return;
  if (opening.active) return;
  if (skipForPerformance) {
    // 性能模式：不预载 15 秒开场的图片/视频/双轨音乐，直接进入完整标题页。
    // 不写“已看”标记；之后在设置里手动点「重看开场动画」仍可完整播放。
    opening.active = false;
    opening.phase = 'idle';
    opening.assetsWarm = false;
    return;
  }
  try {
    if (prefersReducedMotion()) {
      // 本轮会话不自动播放动效；不把「已看」标记为永久，只记本轮降级状态。
      sessionStorage.setItem(REDUCED_KEY, '1');
      opening.active = false;
      opening.phase = 'idle';
      opening.assetsWarm = false;
      return;
    }
    const seen = sessionStorage.getItem(INTRO_SEEN_KEY) === '1';
    if (seen) {
      opening.active = false;
      opening.phase = 'idle';
      opening.assetsWarm = false;
      return;
    }
  } catch {
    /* 禁用了 storage 时仍允许本次播放 */
  }
  opening.active = true;
  opening.phase = 'loading';
  opening.reveal = 0;
  opening.assetsWarm = false;
}

export function markOpeningSeen(): void {
  try {
    sessionStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    /* ignore */
  }
}

/** 正常播完或跳过：解除覆盖层、标记本会话已看、清理飞入状态。 */
export function completeOpening(): void {
  opening.active = false;
  opening.phase = 'idle';
  opening.reveal = 0;
  opening.assetsWarm = false;
  markOpeningSeen();
}

/** 设置里的「重看开场」：调用方先回到标题页，再启动一次手动重播。 */
export function replayOpening(): void {
  opening.reveal = 0;
  opening.assetsWarm = false;
  opening.phase = 'loading';
  opening.active = true;
}
