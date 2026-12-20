<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { audio } from '../engine/audio';
import { IntroAudio, INTRO_SFX_CUES } from '../engine/introAudio';
import {
  completeOpening,
  markOpeningSeen,
  opening,
  OPENING_CUES,
  OPENING_FLIGHT_MS,
} from '../engine/opening';
import { layout, profile } from '../engine/useGame';

type Scene = 'curtain' | 'dream' | 'glitch' | 'roast' | 'verdict' | 'bridge';
type RunPhase = 'loading' | 'overture' | 'dream' | 'glitch' | 'roast' | 'verdict' | 'title' | 'flight' | 'landed';

const ROOT = '/assets/intro';
const IMG = {
  heroPortrait: `${ROOT}/images/hero_portrait.webp`,
  heroPoster: `${ROOT}/images/hero_poster.webp`,
  vsignPortrait: `${ROOT}/images/vsign_portrait.webp`,
  vsignPoster: `${ROOT}/images/vsign_poster.webp`,
  blueFallback: `${ROOT}/images/blue_moment_fallback.webp`,
  mirror: `${ROOT}/images/mirror_reality.webp`,
  neon: `${ROOT}/images/neon_selfie.webp`,
  glitch: `${ROOT}/images/glitch_bg.webp`,
};
const CLIP_SRC = `${ROOT}/video/blue_moment.mp4`;
const MAX_PRELOAD_MS = 5000;

const rootEl = ref<HTMLElement | null>(null);
const canvasEl = ref<HTMLCanvasElement | null>(null);
const clipEl = ref<HTMLVideoElement | null>(null);

const scene = ref<Scene>('curtain');
const live = ref(false);
const cracked = ref(false);
const landed = ref(false);
// 默认尝试以 50% 音量自动开声；仅当浏览器拦截有声自动播放时才回退到「点击开启声音」。
const soundOn = ref(true);
const videoOk = ref(true);

const isPortrait = computed(() => layout.value === 'portrait');
const v1 = Array.from('牛皓轩');
const v2 = Array.from('自封男主角');
const v3 = Array.from('嘉豪🤣🤣🤣');
const roastCards = [
  { key: 'r1', img: IMG.mirror, q: '氛围感蓝光？', a: '卫生间对镜', tag: 'REALITY CHECK 01 / 03' },
  { key: 'r2', img: IMG.vsignPoster, q: '高冷男主？', a: '比耶', tag: 'REALITY CHECK 02 / 03' },
  { key: 'r3', img: IMG.neon, q: '命中注定？', a: '她只是顺手捡了个球。', tag: 'REALITY CHECK 03 / 03' },
];

const fx = new IntroAudio();
let disposed = false;
let finishing = false;
let rafId = 0;
let timelineStart = 0;
let currentPhase: RunPhase = 'loading';
let lastElapsed = -1;
let clipStarted = false;
let lastFxDraw = -100;
let waitTimer: number | undefined;
let preloadedImages: HTMLImageElement[] = [];

function wait(ms: number): Promise<'timeout'> {
  return new Promise((resolve) => {
    waitTimer = window.setTimeout(() => resolve('timeout'), ms);
  });
}

function loadImage(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      // 在幕布加载阶段就完成解码，避免第一镜/故障定格第一次出现时掉帧。
      const decoded = typeof img.decode === 'function' ? img.decode().catch(() => undefined) : Promise.resolve();
      void decoded.then(() => resolve(img.naturalWidth > 0));
    };
    img.onerror = () => resolve(false);
    img.src = src;
    preloadedImages.push(img);
  });
}

function preloadClip(): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = document.createElement('video');
    probe.preload = 'auto';
    probe.muted = true;
    probe.playsInline = true;
    let done = false;
    const finish = (ok: boolean): void => {
      if (done) return;
      done = true;
      probe.removeAttribute('src');
      try {
        probe.load();
      } catch {
        /* ignore */
      }
      resolve(ok);
    };
    probe.addEventListener('loadeddata', () => finish(true), { once: true });
    probe.addEventListener('error', () => finish(false), { once: true });
    probe.src = CLIP_SRC;
    try {
      probe.load();
    } catch {
      finish(false);
    }
    window.setTimeout(() => finish(probe.readyState >= 2), 9000);
  });
}

onMounted(() => {
  disposed = false;
  finishing = false;
  // 手动重看时暂时豁免性能模式的“零动画”规则，保证 15 秒分镜仍按节拍播放。
  document.documentElement.classList.add('moo-perf-playing');
  fx.onBlocked = () => {
    if (disposed || finishing) return;
    soundOn.value = false;
  };
  fx.setVolumes(0.5, profile.settings.sfxVolume);
  window.addEventListener('keydown', onKeydown);
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  // 真实动态很小（约 150KB）：尽早并行预载，保证 3.0s 的蓝光镜头能播真视频；
  // 若到镜头开始时仍未缓冲好，startClip() 会立刻降级为该镜头的静态蓝光画面。
  void preloadClip().then((ok) => {
    if (!disposed && !clipStarted) videoOk.value = ok;
  });
  void boot();
});

async function boot(): Promise<void> {
  const critical = isPortrait.value
    ? [IMG.heroPortrait, IMG.vsignPortrait, IMG.mirror, IMG.neon, IMG.glitch]
    : [IMG.heroPoster, IMG.vsignPoster, IMG.mirror, IMG.neon, IMG.glitch];
  const result = await Promise.race([
    Promise.all(critical.map(loadImage)).then((all) => ({ timedOut: false as const, all })),
    wait(MAX_PRELOAD_MS).then(() => ({ timedOut: true as const, all: [] as boolean[] })),
  ]);
  if (waitTimer !== undefined) window.clearTimeout(waitTimer);
  if (disposed) return;
  if (result.timedOut || result.all.some((ok) => !ok)) {
    // 关键图片未就绪：整段跳过，绝不播半残动画。
    finishAll(true);
    return;
  }
  // 先让真实照片优先拿到带宽；随后再并行预热标题大图、两段音乐和 2 秒真实动态。
  opening.assetsWarm = true;
  // 音频分级加载：第一首 192KB 配乐先独享带宽，loadeddata 后再放行 Sneaky Snitch 与大厅曲。
  fx.setFirstTrackReadyHandler(() => {
    if (disposed) return;
    fx.warmRemaining();
    audio.prepareBgm('title');
  });
  fx.prepare();
  startTimeline();
}

function startTimeline(): void {
  live.value = true;
  currentPhase = 'overture';
  opening.phase = 'overture';
  fx.start(0);
  if (soundOn.value) fx.enable();
  timelineStart = performance.now();
  if (rootEl.value) rootEl.value.dataset.startedAt = String(timelineStart);
  lastElapsed = -1;
  rafId = window.requestAnimationFrame(frame);
}

function frame(now: number): void {
  if (disposed || finishing) return;
  const elapsed = Math.max(0, now - timelineStart);
  if (elapsed >= OPENING_CUES.finish) {
    // 后台标签页恢复时一次跨过很多秒：直接落到可操作的标题页，不补播音效。
    if (currentPhase !== 'landed') {
      handoffLobbyMusic(220);
      clearTitleElement();
      opening.reveal = 1;
    }
    finishAll(false);
    return;
  }

  fx.tick(elapsed);
  for (const cue of INTRO_SFX_CUES) {
    if (lastElapsed < cue.at && elapsed >= cue.at) fx.playSfx(cue.name, cue.gain);
  }
  lastElapsed = elapsed;
  advance(elapsed);
  // 粒子只需“流动感”，不需要跟满高刷屏：30fps 左右足够，把 GPU/Canvas 时间让给视频与字标。
  const fxStep = elapsed >= OPENING_CUES.title && elapsed < OPENING_CUES.landing + 760 ? 24 : 32;
  if (now - lastFxDraw >= fxStep - 0.5) {
    draw(elapsed);
    lastFxDraw = now;
  }
  rafId = window.requestAnimationFrame(frame);
}

function advance(elapsed: number): void {
  if (currentPhase === 'overture' && elapsed >= OPENING_CUES.dream) {
    currentPhase = 'dream';
    scene.value = 'dream';
    opening.phase = 'dream';
  }
  if (currentPhase === 'dream' && !clipStarted && elapsed >= OPENING_CUES.blueShot) {
    clipStarted = true;
    startClip();
  }
  if (currentPhase === 'dream' && elapsed >= OPENING_CUES.glitch) {
    stopClip();
    currentPhase = 'glitch';
    scene.value = 'glitch';
    opening.phase = 'glitch';
  }
  if (currentPhase === 'glitch' && elapsed >= OPENING_CUES.roast) {
    currentPhase = 'roast';
    scene.value = 'roast';
    opening.phase = 'roast';
  }
  if (currentPhase === 'roast' && elapsed >= OPENING_CUES.verdict) {
    currentPhase = 'verdict';
    scene.value = 'verdict';
    opening.phase = 'verdict';
  }
  if (currentPhase === 'verdict' && elapsed >= OPENING_CUES.title) enterTitle(elapsed);
  if (currentPhase === 'title') {
    applyTitleHold(elapsed);
    if (elapsed >= OPENING_CUES.flight) {
      currentPhase = 'flight';
      opening.phase = 'flight';
      applyFlight(0);
    }
    if (cracked.value && elapsed >= OPENING_CUES.title + 560) cracked.value = false;
  } else if (currentPhase === 'flight') {
    const p = Math.min(1, (elapsed - OPENING_CUES.flight) / OPENING_FLIGHT_MS);
    applyFlight(p);
    if (elapsed >= OPENING_CUES.landing) land();
  }
}

/* ------------------------------ 真实动态镜头 ------------------------------ */

function startClip(): void {
  const v = clipEl.value;
  if (!v || !videoOk.value) return;
  if (v.readyState < 2) {
    // 慢网兜底：同一节拍、同一机位改用真实视频帧的静态图慢推，绝不出现空镜。
    videoOk.value = false;
    return;
  }
  try {
    v.currentTime = 0;
    v.playbackRate = 0.92;
    const p = v.play();
    if (p) p.catch(() => { if (!disposed) videoOk.value = false; });
  } catch {
    videoOk.value = false;
  }
}

function stopClip(): void {
  const v = clipEl.value;
  if (!v) return;
  try {
    v.pause();
  } catch {
    /* ignore */
  }
}

/* ------------------------------ 共享字标 FLIP ------------------------------ */

let titleEl: HTMLElement | null = null;
let titleScreenEl: HTMLElement | null = null;
let targetLocal = { left: 0, top: 0, width: 1, height: 1 };
let titleScale = 1;
let titleDx = 0;
let titleDy = 0;
let titleCenter = { x: 0, y: 0 };

function setupTitleGeometry(): void {
  const host = rootEl.value;
  // 真实字标在相邻的 TitleScreen 中，而不是开场层内部。
  const device = host?.closest('.device');
  const el = device?.querySelector<HTMLElement>('.title-screen .e-title-main') ?? null;
  titleScreenEl = device?.querySelector<HTMLElement>('.title-screen') ?? null;
  titleScreenEl?.style.setProperty('--intro-reveal', '0');
  if (!host || !el) return;
  titleEl = el;
  const hostRect = host.getBoundingClientRect();
  const rect = el.getBoundingClientRect();
  targetLocal = {
    left: rect.left - hostRect.left,
    top: rect.top - hostRect.top,
    width: rect.width,
    height: rect.height,
  };
  const desiredWidth = hostRect.width * (isPortrait.value ? 0.9 : 0.66);
  titleScale = Math.max(1.08, Math.min(2.2, desiredWidth / Math.max(1, rect.width)));
  titleCenter = {
    x: hostRect.width * 0.5,
    y: hostRect.height * (isPortrait.value ? 0.43 : 0.46),
  };
  titleDx = titleCenter.x - targetLocal.width * titleScale * 0.5 - targetLocal.left;
  titleDy = titleCenter.y - targetLocal.height * titleScale * 0.5 - targetLocal.top;
}

function setTitleTransform(dx: number, dy: number, scale: number): void {
  if (!titleEl) return;
  titleEl.style.transformOrigin = '0 0';
  titleEl.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
  titleEl.style.willChange = 'transform';
}

function applyTitleHold(elapsed: number): void {
  if (!titleEl) return;
  const rel = Math.max(0, (elapsed - OPENING_CUES.title) / 1000);
  const p = Math.min(1, rel / 0.22);
  // 中央砸出时短促地收束；落位时位置零过冲。
  const pop = 1 + 0.14 * Math.pow(1 - p, 2.2);
  const s = titleScale * pop;
  const dx = titleCenter.x - targetLocal.width * s * 0.5 - targetLocal.left;
  const dy = titleCenter.y - targetLocal.height * s * 0.5 - targetLocal.top;
  setTitleTransform(dx, dy, s);
}

function applyFlight(p: number): void {
  if (!titleEl) return;
  // 起步果断，末段平顺归零；位移与缩放同一进度，精确落到真实字标。
  const e = 1 - Math.pow(1 - p, 3);
  const s = titleScale + (1 - titleScale) * e;
  const dx = titleDx * (1 - e);
  const dy = titleDy * (1 - e);
  setTitleTransform(dx, dy, s);
  // 先让片名离开文字区，再揭开标题页的副标题/菜单，避免飞行途中与自身文字打架。
  const r = Math.min(1, Math.max(0, (e - 0.72) / 0.28));
  // 直接写 CSS 变量，绕开 Vue 每帧响应式重渲染；这里只改一个合成层的不透明度。
  titleScreenEl?.style.setProperty('--intro-reveal', (r * r * (3 - 2 * r)).toFixed(4));
}

function clearTitleElement(): void {
  if (!titleEl) return;
  titleEl.style.transform = '';
  titleEl.style.transformOrigin = '';
  titleEl.style.filter = '';
  titleEl.style.willChange = '';
  titleEl = null;
  titleScreenEl?.style.removeProperty('--intro-reveal');
  titleScreenEl = null;
}

function enterTitle(elapsed: number): void {
  currentPhase = 'title';
  scene.value = 'bridge';
  opening.phase = 'title';
  opening.reveal = 0;
  setupTitleGeometry();
  prepareCrack();
  cracked.value = true;
  applyTitleHold(elapsed);
}

function prepareCrack(): void {
  const host = rootEl.value;
  if (!host) return;
  const hr = host.getBoundingClientRect();
  const cx = hr.left + titleCenter.x;
  const cy = hr.top + titleCenter.y;
  host.querySelectorAll<HTMLElement>('.op-verdict .v-char').forEach((el, i) => {
    const r = el.getBoundingClientRect();
    const dx = cx - (r.left + r.width / 2);
    const dy = cy - (r.top + r.height / 2);
    el.style.setProperty('--dx', `${(dx * 0.86).toFixed(1)}px`);
    el.style.setProperty('--dy', `${(dy * 0.86).toFixed(1)}px`);
    el.style.setProperty('--rot', `${((i % 2 ? 1 : -1) * (28 + ((i * 37) % 170))).toFixed(0)}deg`);
    el.style.setProperty('--crack-delay', `${((i % 7) * 9).toFixed(0)}ms`);
  });
}

function land(): void {
  currentPhase = 'landed';
  landed.value = true;
  opening.phase = 'landed';
  opening.reveal = 1;
  titleScreenEl?.style.setProperty('--intro-reveal', '1');
  if (titleEl) {
    titleEl.style.transform = '';
    titleEl.style.transformOrigin = '';
    titleEl.style.filter = '';
  }
  fx.dispose();
  handoffLobbyMusic(260);
  if (cracked.value) cracked.value = false;
}

/**
 * 片名落位/跳过开场时，把声音交给大厅 BGM（用户提供的《朱迪xV金字塔之歌》）。
 * 若自动开声被浏览器拦截且用户还没点过开声，则保持已预热的标题曲暂停，等第一次点击解锁。
 */
function handoffLobbyMusic(fadeInMs: number): void {
  if (!soundOn.value) return;
  audio.playBgm('title', { fadeInMs });
}

/* ------------------------------ 开声 / 跳过 / 结束 ------------------------------ */

function enableSound(): void {
  if (finishing || soundOn.value) return;
  soundOn.value = true;
  fx.enable();
}

function toggleSound(): void {
  if (finishing) return;
  if (soundOn.value) {
    soundOn.value = false;
    fx.disable();
  } else {
    enableSound();
  }
}

function onStageClick(): void {
  if (currentPhase === 'landed') return;
  enableSound();
}

function onKeydown(e: KeyboardEvent): void {
  if (finishing) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    finishAll(true);
  } else if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    if (!e.repeat) toggleSound();
  }
}

function finishAll(fromSkip: boolean): void {
  if (finishing || disposed) return;
  finishing = true;
  if (rafId) window.cancelAnimationFrame(rafId);
  rafId = 0;
  if (waitTimer !== undefined) window.clearTimeout(waitTimer);
  stopClip();
  const wasLanded = currentPhase === 'landed';
  // 开声状态下跳过开场：直接切到大厅 BGM 并淡入；没开声则保持待解锁状态。
  fx.dispose();
  if (fromSkip && !wasLanded) handoffLobbyMusic(200);
  clearTitleElement();
  markOpeningSeen();
  completeOpening();
}

onBeforeUnmount(() => {
  disposed = true;
  document.documentElement.classList.remove('moo-perf-playing');
  if (rafId) window.cancelAnimationFrame(rafId);
  if (waitTimer !== undefined) window.clearTimeout(waitTimer);
  window.removeEventListener('keydown', onKeydown);
  window.removeEventListener('resize', resizeCanvas);
  stopClip();
  clearTitleElement();
  fx.dispose();
  preloadedImages = [];
});

/* ------------------------------ Canvas：金尘、爆点、尾迹、落位光环 ------------------------------ */

let ctx: CanvasRenderingContext2D | null = null;
let cw = 0;
let ch = 0;
let cDpr = 1;
const TAU = Math.PI * 2;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const prng = mulberry32(520520);
const DUST_COLORS = ['255,214,156', '255,158,178', '255,235,213', '247,188,126'];
const dust = Array.from({ length: 30 }, () => ({
  x: prng(),
  y: prng(),
  r: 0.7 + prng() * 2.2,
  speed: 0.018 + prng() * 0.04,
  wobble: 0.35 + prng() * 1.15,
  phase: prng() * TAU,
  twinkle: 0.8 + prng() * 2.1,
  alpha: 0.28 + prng() * 0.55,
  color: DUST_COLORS[Math.floor(prng() * DUST_COLORS.length)],
}));
const burst = Array.from({ length: 64 }, () => {
  const angle = prng() * TAU;
  const warm = prng();
  return {
    angle,
    speed: 0.16 + prng() * 0.72,
    life: 0.42 + prng() * 0.56,
    delay: prng() * 0.09,
    size: 1 + prng() * 3.1,
    stretch: 1.2 + prng() * 4,
    color: warm > 0.62 ? '255,237,214' : warm > 0.28 ? '255,187,164' : '255,139,162',
  };
});
const trail = Array.from({ length: 28 }, () => ({
  at: prng() * 0.94,
  angle: prng() * TAU,
  speed: 0.035 + prng() * 0.13,
  drift: (prng() - 0.5) * 0.18,
  life: 0.22 + prng() * 0.34,
  size: 0.9 + prng() * 2.3,
  warm: prng(),
}));

function resizeCanvas(): void {
  const canvas = canvasEl.value;
  const host = rootEl.value;
  if (!canvas || !host) return;
  const rect = host.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  cw = rect.width;
  ch = rect.height;
  // 粒子是柔光点缀，1.35–1.6 倍像素密度肉眼已足够；避免手机上 4K 级离屏填充。
  cDpr = Math.min(window.devicePixelRatio || 1, cw < 600 ? 1.35 : 1.6);
  canvas.width = Math.round(cw * cDpr);
  canvas.height = Math.round(ch * cDpr);
  ctx = canvas.getContext('2d');
  if (ctx) ctx.setTransform(cDpr, 0, 0, cDpr, 0, 0);
}

function draw(elapsed: number): void {
  if (!ctx) return;
  ctx.setTransform(cDpr, 0, 0, cDpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);

  if (elapsed >= OPENING_CUES.dream && elapsed < OPENING_CUES.glitch) drawDreamDust(elapsed);
  if (elapsed >= OPENING_CUES.title) drawTitleBurst(elapsed);
  if (elapsed >= OPENING_CUES.flight && elapsed < OPENING_CUES.landing) drawTrail(elapsed);
  if (elapsed >= OPENING_CUES.landing) drawLandingRing(elapsed);
}

function drawDreamDust(elapsed: number): void {
  if (!ctx) return;
  const t = (elapsed - OPENING_CUES.dream) / 1000;
  const fadeIn = Math.min(1, t / 0.7);
  const fadeOut = Math.min(1, Math.max(0, (OPENING_CUES.glitch - elapsed) / 280));
  const intensity = fadeIn * fadeOut;
  if (intensity <= 0) return;
  const scale = isPortrait.value ? 0.86 : 1.1;
  // 大颗柔焦光斑交给 CSS 径向渐变（静态合成层）；这里只画轻量金尘，避免逐帧 createRadialGradient。
  for (const p of dust) {
    const y = (((p.y - t * p.speed) % 1) + 1) % 1;
    const x = p.x + Math.sin(t * p.wobble + p.phase) * 0.028;
    const twinkle = 0.5 + 0.5 * Math.sin(t * p.twinkle + p.phase);
    const a = p.alpha * intensity * (0.4 + 0.6 * twinkle);
    ctx.beginPath();
    ctx.fillStyle = `rgba(${p.color},${a.toFixed(3)})`;
    ctx.arc(x * cw, y * ch, p.r * scale, 0, TAU);
    ctx.fill();
  }
}

function drawTitleBurst(elapsed: number): void {
  if (!ctx) return;
  const age = (elapsed - OPENING_CUES.title) / 1000;
  if (age > 1.2) return;
  const maxDim = Math.max(cw, ch);
  for (const p of burst) {
    const a = age - p.delay;
    if (a <= 0 || a >= p.life) continue;
    const easing = 1 - Math.exp(-a * 3.6);
    const dist = p.speed * maxDim * easing * 0.64;
    const x = titleCenter.x + Math.cos(p.angle) * dist;
    const y = titleCenter.y + Math.sin(p.angle) * dist * 0.82;
    const lifeP = a / p.life;
    const alpha = Math.pow(1 - lifeP, 1.35) * 0.92;
    const len = p.size * p.stretch * (1 - lifeP * 0.55);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.angle);
    ctx.fillStyle = `rgba(${p.color},${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, len, p.size * (1 - lifeP * 0.4), 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawTrail(elapsed: number): void {
  if (!ctx) return;
  const p = (elapsed - OPENING_CUES.flight) / OPENING_FLIGHT_MS;
  if (p <= 0 || p >= 1.02) return;
  const maxDim = Math.max(cw, ch);
  const tc = {
    x: targetLocal.left + targetLocal.width * 0.5,
    y: targetLocal.top + targetLocal.height * 0.5,
  };
  for (const s of trail) {
    const since = p - s.at;
    if (since <= 0) continue;
    const age = since * (OPENING_FLIGHT_MS / 1000);
    if (age >= s.life) continue;
    const q = Math.min(1, s.at);
    const e = 1 - Math.pow(1 - q, 3);
    const bx = titleCenter.x + (tc.x - titleCenter.x) * e;
    const by = titleCenter.y + (tc.y - titleCenter.y) * e;
    const x = bx + Math.cos(s.angle) * s.speed * maxDim * age + s.drift * (tc.x - titleCenter.x) * e;
    const y = by + Math.sin(s.angle) * s.speed * maxDim * age * 0.8 + 14 * age;
    const alpha = Math.pow(1 - age / s.life, 1.5) * 0.82;
    ctx.beginPath();
    ctx.fillStyle = s.warm > 0.35
      ? `rgba(255,214,166,${alpha.toFixed(3)})`
      : `rgba(255,148,170,${alpha.toFixed(3)})`;
    ctx.arc(x, y, s.size * (1 - (age / s.life) * 0.45), 0, TAU);
    ctx.fill();
  }
}

function drawLandingRing(elapsed: number): void {
  if (!ctx) return;
  const age = (elapsed - OPENING_CUES.landing) / 1000;
  if (age < 0 || age > 0.72) return;
  const cx = targetLocal.left + targetLocal.width * 0.5;
  const cy = targetLocal.top + targetLocal.height * 0.5;
  const p = age / 0.72;
  const radius = Math.max(24, targetLocal.width * 0.06) + p * Math.min(120, cw * 0.12);
  const alpha = Math.pow(1 - p, 2) * 0.78;
  ctx.save();
  ctx.strokeStyle = `rgba(255,205,157,${alpha.toFixed(3)})`;
  ctx.lineWidth = 1.5 - p * 0.8;
  ctx.shadowColor = 'rgba(255,150,165,0.75)';
  ctx.shadowBlur = 9;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TAU);
  ctx.stroke();
  ctx.restore();
}
</script>

<template>
  <div
    ref="rootEl"
    class="opening"
    :class="[`scene-${scene}`, { 'is-portrait': isPortrait, 'is-bridge': scene === 'bridge', 'is-landed': landed, 'sound-on': soundOn }]"
    role="dialog"
    aria-modal="true"
    aria-label="牛之恋开场动画"
    @click="onStageClick"
  >
    <div class="op-film" aria-hidden="true">
      <!-- 幕布：既是开场首镜，也是真实素材的加载等待画面 -->
      <section v-if="scene === 'curtain'" class="op-curtain" :class="{ 'is-live': live }">
        <div class="curtain-veil"></div>
        <div class="curtain-emblem">
          <svg viewBox="0 0 260 180" role="presentation">
            <defs>
              <linearGradient id="op-gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#fff4de" />
                <stop offset="0.42" stop-color="#ffd39a" />
                <stop offset="0.75" stop-color="#ee8da1" />
                <stop offset="1" stop-color="#ffcf91" />
              </linearGradient>
              <radialGradient id="op-heart-fill" cx="50%" cy="38%" r="72%">
                <stop offset="0" stop-color="#ff8ca5" stop-opacity="0.52" />
                <stop offset="0.55" stop-color="#d94d6d" stop-opacity="0.22" />
                <stop offset="1" stop-color="#7e2037" stop-opacity="0.08" />
              </radialGradient>
            </defs>
            <circle class="emblem-halo" cx="130" cy="107" r="70" />
            <path
              class="emblem-heart"
              d="M130 160 C130 160 68 123 68 83 C68 58 86 41 108 41 C119 41 127 47 130 55 C133 47 141 41 152 41 C174 41 194 58 194 83 C194 123 130 160 130 160 Z"
            />
            <path class="emblem-horn left" d="M84 71 C48 68 25 49 23 20 C40 34 59 39 84 43" />
            <path class="emblem-horn right" d="M176 71 C212 68 235 49 237 20 C220 34 201 39 176 43" />
          </svg>
        </div>
        <div class="curtain-studio">MOO PICTURES</div>
        <div class="curtain-rule"><i></i><b>✦</b><i></i></div>
        <div class="curtain-presents">
          <Transition name="op-fade" mode="out-in">
            <span :key="live ? 'live' : 'loading'">{{ live ? '呈　献' : '即 将 呈 献' }}</span>
          </Transition>
        </div>
        <div v-if="!live" class="curtain-loading" aria-label="正在加载开场素材"><i></i><i></i><i></i></div>
      </section>

      <!-- 前 7 秒：认真拍成一部乙女电影预告 -->
      <section v-else-if="scene === 'dream'" class="op-dream">
        <div class="dream-shot d1">
          <template v-if="isPortrait">
            <img class="dream-photo hero-photo" :src="IMG.heroPortrait" alt="" draggable="false" decoding="async" />
          </template>
          <template v-else>
            <div class="poster-wrap hero-poster">
              <span class="poster-corner pc1"></span><span class="poster-corner pc2"></span>
              <img class="poster-photo" :src="IMG.heroPoster" alt="" draggable="false" decoding="async" />
              <span class="poster-shine"></span>
            </div>
          </template>
          <div class="grade grade-warm"></div>
          <div class="light-leak leak-a"></div>
          <div class="light-leak leak-b"></div>
          <i class="dream-petal dp1"></i><i class="dream-petal dp2"></i><i class="dream-petal dp3"></i>
          <i class="dream-petal dp4"></i><i class="dream-petal dp5"></i>
        </div>

        <div class="dream-shot d2">
          <video
            v-if="videoOk"
            ref="clipEl"
            class="dream-video"
            :src="CLIP_SRC"
            muted
            playsinline
            preload="auto"
            disablepictureinpicture
            @error="videoOk = false"
          ></video>
          <img v-else class="dream-photo blue-fallback" :src="IMG.blueFallback" alt="" draggable="false" />
          <div class="grade grade-blue"></div>
          <div class="blue-bloom"></div>
        </div>

        <div class="dream-shot d3">
          <template v-if="isPortrait">
            <img class="dream-photo vsign-photo" :src="IMG.vsignPortrait" alt="" draggable="false" decoding="async" />
          </template>
          <template v-else>
            <div class="poster-wrap vsign-poster">
              <span class="poster-corner pc1"></span><span class="poster-corner pc2"></span>
              <img class="poster-photo" :src="IMG.vsignPoster" alt="" draggable="false" decoding="async" />
              <span class="poster-shine"></span>
            </div>
          </template>
          <div class="grade grade-rose"></div>
          <div class="light-leak leak-c"></div>
          <i class="dream-petal dp6"></i><i class="dream-petal dp7"></i><i class="dream-petal dp8"></i>
        </div>

        <div class="cinema-bar top"></div>
        <div class="cinema-bar bottom"></div>
        <div class="dream-cast"><i></i><span>领衔主演 · 牛皓轩</span><i></i></div>

        <div class="dream-copy">
          <div class="headline">
            <span class="h-kicker">这个夏天</span>
            <span class="h-pre">他决定成为</span>
            <span class="h-main">男主角<i>。</i></span>
          </div>
          <div class="dream-sub">
            <span>逆光、对视、心跳，</span>
            <span>他全都准备好了。</span>
          </div>
        </div>
      </section>

      <!-- 滤镜碎裂 -->
      <section v-else-if="scene === 'glitch'" class="op-glitch">
        <div class="glitch-stage">
          <img class="glitch-bg" :src="IMG.glitch" alt="" draggable="false" />
          <div class="glitch-tears"></div>
          <div class="glitch-noise"></div>
          <div class="glitch-whiteout"></div>
        </div>
        <div class="glitch-window">
          <div class="gw-bar">
            <span class="gw-dots"><i></i><i></i><i></i></span>
            <span class="gw-title">HEART.EXE</span>
            <span class="gw-x">×</span>
          </div>
          <div class="gw-content">
            <div class="gw-warning">!</div>
            <div class="gw-text"><strong>心动滤镜连接中断</strong><span>检测到过量自我攻略</span></div>
          </div>
          <div class="gw-progress"><i></i></div>
        </div>
        <div class="glitch-bottom-tag">SIGNAL LOST <b>／</b> 乙女滤镜 0%</div>
      </section>

      <!-- 真实自拍快切 -->
      <section v-else-if="scene === 'roast'" class="op-roast">
        <article v-for="card in roastCards" :key="card.key" class="roast-card" :class="card.key">
          <img class="roast-photo" :src="card.img" alt="" draggable="false" />
          <div class="roast-shade"></div>
          <div class="roast-slices"></div>
          <div class="roast-top">
            <span class="roast-rec"><i></i> REC</span>
            <span class="roast-tag">{{ card.tag }}</span>
          </div>
          <div class="roast-copy">
            <div class="roast-q">{{ card.q }}</div>
            <div class="roast-a"><span>实际：</span><strong>{{ card.a }}</strong></div>
          </div>
          <div class="roast-meter"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        </article>
      </section>

      <!-- 冷幽默定版；12.4 秒时在 DOM 里实际碎裂并被吸向中央 -->
      <section v-if="scene === 'verdict' || cracked" class="op-verdict" :class="{ 'is-cracking': cracked }">
        <div class="verdict-inner">
          <div class="v-line v1">
            <span v-for="(ch, i) in v1" :key="`a${i}`" class="v-char" :style="{ '--i': i }">{{ ch }}</span>
          </div>
          <div class="v-line v2">
            <span v-for="(ch, i) in v2" :key="`b${i}`" class="v-char" :style="{ '--i': i, '--ld': '150ms' }">{{ ch }}</span>
          </div>
          <div class="v-line v3">
            <span v-for="(ch, i) in v3" :key="`c${i}`" class="v-char" :class="{ big: i < 2, emoji: i >= 2 }" :style="{ '--i': i, '--ld': '330ms' }">{{ ch }}</span>
          </div>
        </div>
      </section>
    </div>

    <canvas ref="canvasEl" class="op-fx" aria-hidden="true"></canvas>

    <div v-if="!isPortrait && scene !== 'bridge'" class="op-side-mark" aria-hidden="true">
      <span>MOO PICTURES</span><i></i><span>MMXXVI · CASE 0520</span>
    </div>

    <button
      v-show="!landed"
      type="button"
      class="op-sound"
      :class="{ on: soundOn }"
      :aria-pressed="soundOn"
      :aria-label="soundOn ? '关闭开场声音' : '点击开启开场声音'"
      title="点击开启声音（M）"
      @click.stop="toggleSound"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path class="spk-body" d="M4 9.2h3.3L12 5.3v13.4l-4.7-3.9H4z" />
        <path v-if="soundOn" class="spk-wave w1" d="M15.4 9.1c1.2 1.5 1.2 4.3 0 5.8" />
        <path v-if="soundOn" class="spk-wave w2" d="M18 6.6c2.6 3 2.6 7.8 0 10.8" />
        <path v-else class="spk-mute" d="M16 9.5l4.5 5M20.5 9.5L16 14.5" />
      </svg>
      <span>{{ soundOn ? '点击静音' : '点击开启声音' }}</span>
    </button>

    <button
      v-show="!landed"
      type="button"
      class="op-skip"
      aria-label="跳过开场动画"
      title="跳过开场（Esc）"
      @click.stop="finishAll(true)"
    >
      <span>跳过开场</span><kbd>Esc</kbd>
    </button>
  </div>
</template>
