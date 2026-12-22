import { computed, reactive } from 'vue';
import storyJson from '../generated/story.json';
import type {
  CompiledStory,
  GameConfig,
  HistoryEntry,
  PhaseDef,
  ProfileData,
  Settings,
  SnapshotState,
  SpriteState,
  VarValue,
} from '../../shared/types';
import { evalCondition, interpolate } from '../../shared/expr';
import { audio } from './audio';
import { detectDevice } from './device';
import { EXPANSIONS, findExpansion, type ExpansionDef } from './expansions';
import { quotesForEnding, quotesInText, type QuoteEntry } from './quotes';
import { apiEndpoint } from './runtime';
import { findWatchComment } from './watchComments';
import {
  deleteSnapshot,
  loadAuto,
  loadProfile,
  loadSnapshotRaw,
  saveAuto,
  saveProfile,
  saveSnapshotRaw,
} from './storage';

export const story = storyJson as unknown as CompiledStory;
export const config: GameConfig = story.config;

/**
 * 不修改原剧本的插层锚点：找到锚点句在原始指令流里的位置，读完它后（pc+1）触发番外。
 * 原剧情代码和存档 pc 完全不动，因此 v1.1 的旧存档仍可直接读取。
 */
const expansionAnchors = new Map<number, ExpansionDef>();
for (const def of EXPANSIONS) {
  const idx = story.code.findIndex((ins) => ins.op === 'say' && ins.text.includes(def.anchorText));
  if (idx >= 0) expansionAnchors.set(idx + 1, def);
  else console.warn('[expansions] 未找到插曲锚点', def.id);
}
const playedExpansionsInRun = new Set<string>();

audio.setConfig(config);

export interface PhaseInfo extends PhaseDef {
  index: number;
}

export const profile = reactive<ProfileData>(loadProfile());
audio.setVolumes(profile.settings.bgmVolume, profile.settings.sfxVolume);

/** 性能模式只在 <html> 上挂一个类：CSS 负责降载，开场初始化负责跳过自动播放。 */
export function applyPerformanceMode(enabled = profile.settings.performanceMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('moo-perf', enabled);
}
applyPerformanceMode();

/** 启动时自动检测一次设备：手机走竖屏，电脑走横屏（设置里可强制覆盖） */
export const deviceKind = detectDevice();

/** 当前生效的画面方向 */
export const layout = computed<'portrait' | 'landscape'>(() => {
  const pref = profile.settings.displayMode;
  if (pref === 'portrait' || pref === 'landscape') return pref;
  return deviceKind === 'mobile' ? 'portrait' : 'landscape';
});

export function bgSrcFor(id: string | null): string | null {
  if (!id) return null;
  const def = config.backgrounds[id];
  if (!def) return null;
  return layout.value === 'landscape' && def.landscapeSrc ? def.landscapeSrc : def.src;
}

export function cgSrcFor(id: string | null): string | null {
  if (!id) return null;
  const def = config.cgs[id];
  if (!def) return null;
  return layout.value === 'landscape' && def.landscapeSrc ? def.landscapeSrc : def.src;
}

export function titleImageFor(): string {
  if (layout.value === 'landscape' && config.titleImageLandscape) return config.titleImageLandscape;
  return config.titleImage || '/assets/images/title.svg';
}

export const state = reactive({
  screen: 'title' as 'title' | 'game',
  mode: 'idle' as 'idle' | 'say' | 'choice' | 'ending' | 'phone',
  pc: 0,
  playerName: '',
  vars: {} as Record<string, VarValue>,
  bg: null as string | null,
  sprites: {} as Record<string, SpriteState>,
  bgm: null as string | null,
  cg: null as string | null,
  chapter: '',
  history: [] as HistoryEntry[],
  current: null as { speaker?: string; name?: string; text: string } | null,
  choices: [] as { text: string; label: string }[],
  endingId: null as string | null,
  phoneId: null as string | null,
  phoneResult: null as string | null,
  auto: false,
  skip: false,
  chapterCard: null as string | null,
  fxKind: null as 'shake' | 'flash' | null,
  fxSeq: 0,
  expansionId: null as string | null,
  expansionMode: 'story' as 'story' | 'archive',
  watchBullets: [] as WatchBullet[],
});

export const ui = reactive({
  showSettings: false,
  showGallery: false,
  showBacklog: false,
  showSaveLoad: false,
  saveLoadMode: 'save' as 'save' | 'load',
  showNamePrompt: false,
  toast: '',
  toastSeq: 0,
  feedback: null as SelfStrategyFeedback | null,
  pendingFeedback: null as SelfStrategyFeedback | null,
  showExpansionHub: false,
  showExam: false,
  showMoreModes: false,
  showPhoneArch: false,
});

export interface SelfFeedbackDelta {
  key: string;
  label: string;
  amount: number;
}

export interface SelfStrategyFeedback {
  id: number;
  title: string;
  accent: string;
  deltas: SelfFeedbackDelta[];
  phase: string;
}

export interface WatchBullet {
  id: number;
  speaker: string;
  text: string;
  tone: 'snark' | 'tea' | 'shout' | 'serious';
  lane: number;
  duration: number;
}

let watchBulletSeq = 0;
const watchBulletTimers = new Map<number, number>();

export function removeWatchBullet(id: number): void {
  const timer = watchBulletTimers.get(id);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    watchBulletTimers.delete(id);
  }
  const idx = state.watchBullets.findIndex((b) => b.id === id);
  if (idx >= 0) state.watchBullets.splice(idx, 1);
}

export function clearWatchBullets(): void {
  for (const timer of watchBulletTimers.values()) window.clearTimeout(timer);
  watchBulletTimers.clear();
  state.watchBullets.splice(0, state.watchBullets.length);
}

function emitWatchComment(text: string): void {
  if (!profile.settings.xiaoyangWatch) return;
  const comment = findWatchComment(text);
  if (!comment) return;
  const id = ++watchBulletSeq;
  const duration = Math.min(11500, 7600 + Array.from(comment.text).length * 75);
  state.watchBullets.push({
    id,
    speaker: comment.speaker,
    text: comment.text,
    tone: comment.tone,
    lane: (watchBulletSeq - 1) % 3,
    duration,
  });
  if (state.watchBullets.length > 5) removeWatchBullet(state.watchBullets[0]!.id);
  const timer = window.setTimeout(() => removeWatchBullet(id), duration + 450);
  watchBulletTimers.set(id, timer);
}

/* ------------------------------ 小工具 ------------------------------ */

let toastTimer: number | undefined;
export function toast(msg: string, ms = 2200): void {
  ui.toast = msg;
  ui.toastSeq++;
  if (toastTimer !== undefined) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    ui.toast = '';
  }, ms);
}

export function persistProfile(): void {
  saveProfile({
    name: profile.name,
    endings: [...profile.endings],
    cgs: [...profile.cgs],
    achievements: [...profile.achievements],
    quotes: [...profile.quotes],
    expansions: [...profile.expansions],
    examBest: profile.examBest,
    examAttempts: profile.examAttempts,
    examWrong: [...profile.examWrong],
    phoneClues: [...profile.phoneClues],
    settings: { ...profile.settings },
  });
}

export function updateSettings(patch: Partial<Settings>): void {
  Object.assign(profile.settings, patch);
  if ('performanceMode' in patch) applyPerformanceMode();
  if ('xiaoyangWatch' in patch && !profile.settings.xiaoyangWatch) clearWatchBullets();
  audio.setVolumes(profile.settings.bgmVolume, profile.settings.sfxVolume);
  persistProfile();
}

/* ------------------------------ 番外扩展包 · 互联网现场 ------------------------------ */

function launchExpansion(id: string, mode: 'story' | 'archive'): void {
  const def = findExpansion(id);
  if (!def) return;
  clearFeedback();
  if (toastTimer !== undefined) {
    window.clearTimeout(toastTimer);
    toastTimer = undefined;
  }
  ui.toast = '';
  state.mode = 'idle';
  state.expansionId = def.id;
  state.expansionMode = mode;
  ui.showExpansionHub = false;
  if (!profile.expansions.includes(def.id)) {
    profile.expansions.push(def.id);
    persistProfile();
  }
}

export function openExpansionHub(): void {
  ui.showSettings = false;
  ui.showGallery = false;
  ui.showBacklog = false;
  ui.showSaveLoad = false;
  ui.showMoreModes = false;
  ui.showExam = false;
  ui.showExpansionHub = true;
}

/* ------------------------------ 更多模式中心（v1.4） ------------------------------ */

export function openMoreModes(): void {
  ui.showSettings = false;
  ui.showGallery = false;
  ui.showBacklog = false;
  ui.showSaveLoad = false;
  ui.showExpansionHub = false;
  ui.showExam = false;
  ui.showPhoneArch = false;
  ui.showMoreModes = true;
}

export function closeMoreModes(): void {
  ui.showMoreModes = false;
}

export function openExamFromModes(): void {
  ui.showMoreModes = false;
  ui.showExam = true;
}

export function openPhoneArchaeology(): void {
  ui.showMoreModes = false;
  ui.showGallery = false;
  ui.showExpansionHub = false;
  ui.showExam = false;
  ui.showPhoneArch = true;
}

export function closePhoneArchaeology(): void {
  ui.showPhoneArch = false;
}

export function closeExpansionHub(): void {
  ui.showExpansionHub = false;
}

export function openExpansionFromHub(id: string): void {
  launchExpansion(id, 'archive');
}

/** 插曲结束：archive 回扩展包列表；story 回到原剧情同一 pc 继续执行。 */
export function finishExpansion(): void {
  if (!state.expansionId) return;
  const wasStory = state.expansionMode === 'story';
  audio.restoreAfterVideo();
  state.expansionId = null;
  state.expansionMode = 'story';
  if (wasStory) {
    state.mode = 'idle';
    runLoop();
  } else {
    ui.showExpansionHub = true;
  }
}

let chapterTimer: number | undefined;
function showChapterCard(text: string): void {
  state.chapterCard = text;
  if (chapterTimer !== undefined) window.clearTimeout(chapterTimer);
  chapterTimer = window.setTimeout(() => {
    state.chapterCard = null;
  }, 2300);
}

function triggerFx(kind: 'shake' | 'flash'): void {
  state.fxKind = kind;
  state.fxSeq++;
  window.setTimeout(() => {
    if (state.fxKind === kind) state.fxKind = null;
  }, 700);
}

function unlockEnding(id: string): void {
  if (!config.endings.some((e) => e.id === id)) return;
  if (!profile.endings.includes(id)) {
    profile.endings.push(id);
    persistProfile();
  }
  collectQuotes(quotesForEnding(id));
}

function unlockCg(id: string): void {
  if (!config.cgs[id]) return;
  if (!profile.cgs.includes(id)) {
    profile.cgs.push(id);
    persistProfile();
  }
}

function unlockAchievement(id: string): void {
  const def = config.achievements.find((a) => a.id === id);
  if (!def) return;
  if (!profile.achievements.includes(id)) {
    profile.achievements.push(id);
    persistProfile();
    toast(`隐藏任务达成 · ${def.title}`);
  }
}

/* ------------------------------ 牛言牛语收藏 ------------------------------ */

function collectQuotes(entries: QuoteEntry[]): void {
  const added: QuoteEntry[] = [];
  for (const entry of entries) {
    if (!profile.quotes.includes(entry.id)) {
      profile.quotes.push(entry.id);
      added.push(entry);
    }
  }
  if (added.length === 0) return;
  persistProfile();
  if (added.length === 1) toast(`牛言牛语收录 · ${added[0]!.source}`);
  else toast(`牛言牛语收录 · ${added.length} 条新金句`);
}

function collectQuotesFromText(text: string): void {
  collectQuotes(quotesInText(text));
}

/* ------------------------------ 脑内护短即时反馈 ------------------------------ */

const FEEDBACK_COPY: Record<string, { up: string; down: string; accent: string }> = {
  delusion: { up: '她心里有我！自我攻略继续', down: '脑内滤镜碎了一角', accent: '#ff8da5' },
  breakdown: { up: '破防了，但嘴还硬', down: '牛主任长舒一口气', accent: '#ffc36e' },
  clarity: { up: '人间清醒，拒绝入戏', down: '差点被带进他的剧本', accent: '#8ed9ff' },
  fish: { up: '鱼塘水位上涨，他更来劲了', down: '鱼塘开始退潮', accent: '#8ed9c4' },
  soft: { up: '心软了一秒，不代表原谅', down: '边界感重新上线', accent: '#ffa9c4' },
  buddy: { up: '兄弟卡进度条又动了', down: '兄弟值回落', accent: '#d0b3ff' },
  melon: { up: '小板凳搬好，继续看戏', down: '瓜吃完了？', accent: '#b8e986' },
  evidence_count: { up: '黑料入袋，离塌房更近一步', down: '黑料数量有变', accent: '#f3d08b' },
};

let feedbackTimer: number | undefined;
let feedbackSeq = 0;

function clearFeedback(): void {
  if (feedbackTimer !== undefined) {
    window.clearTimeout(feedbackTimer);
    feedbackTimer = undefined;
  }
  ui.feedback = null;
  ui.pendingFeedback = null;
}

function showFeedback(feedback: SelfStrategyFeedback, ms = 4200): void {
  if (feedbackTimer !== undefined) window.clearTimeout(feedbackTimer);
  ui.feedback = feedback;
  ui.pendingFeedback = null;
  feedbackTimer = window.setTimeout(() => {
    ui.feedback = null;
    feedbackTimer = undefined;
  }, ms);
}

function makeFeedback(before: Record<string, VarValue>): SelfStrategyFeedback | null {
  const deltas: SelfFeedbackDelta[] = [];
  for (const [key, def] of Object.entries(config.vars)) {
    if (!def.label) continue;
    const prev = Number(before[key] ?? 0);
    const next = Number(state.vars[key] ?? 0);
    const amount = next - prev;
    if (Number.isFinite(amount) && amount !== 0) {
      deltas.push({ key, label: def.label, amount });
    }
  }
  if (deltas.length === 0) return null;

  const get = (key: string): number => deltas.find((d) => d.key === key)?.amount ?? 0;
  const primary = [...deltas].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))[0]!;
  const base = FEEDBACK_COPY[primary.key] ?? { up: '剧情雷达有反应', down: '数值回落', accent: '#ffb0c8' };
  let title = primary.amount > 0 ? base.up : base.down;
  let accent = base.accent;
  // 最常见的喜剧效果：嘴上破防，脑内还在继续补镜头。
  if (get('breakdown') > 0 && get('delusion') > 0) {
    title = '破防了，但还在脑补她爱我';
    accent = '#ffc36e';
  } else if (get('clarity') > 0 && get('breakdown') > 0) {
    title = '一句拆穿，他的破防你的清醒';
    accent = '#8ed9ff';
  } else if (get('delusion') >= 8) {
    title = '脑补过载！他真的开始想孩子名字了';
  } else if (get('fish') > 0 && get('delusion') > 0) {
    title = '你随手一钓，他已经自己咬钩了';
    accent = '#8ed9c4';
  }
  return {
    id: ++feedbackSeq,
    title,
    accent,
    deltas,
    phase: currentPhase()?.name ?? '',
  };
}

function announceChanges(before: Record<string, VarValue>, defer = false): void {
  const feedback = makeFeedback(before);
  if (!feedback) return;
  if (defer || state.mode === 'phone') ui.pendingFeedback = feedback;
  else showFeedback(feedback);
}

/** runLoop 会同步推进并改变 mode；通过函数读取，避免被赋值语句收窄成字面量 'idle'。 */
function modeNow(): 'idle' | 'say' | 'choice' | 'ending' | 'phone' {
  return state.mode;
}

/* ------------------------------ 变量与阶段 ------------------------------ */

function initialVars(): Record<string, VarValue> {
  const out: Record<string, VarValue> = {};
  for (const [key, def] of Object.entries(config.vars)) out[key] = def.initial;
  return out;
}

export function currentPhaseIndex(): number {
  const ph = config.phases;
  if (!ph || !ph.list || ph.list.length === 0) return -1;
  const value = Number(state.vars[ph.stat] ?? 0);
  let best = -1;
  let bestMin = -Infinity;
  ph.list.forEach((p, i) => {
    if (value >= p.min && p.min >= bestMin) {
      best = i;
      bestMin = p.min;
    }
  });
  return best === -1 ? 0 : best;
}

export function currentPhase(): PhaseInfo | null {
  const ph = config.phases;
  if (!ph || !ph.list || ph.list.length === 0) return null;
  const idx = currentPhaseIndex();
  const p = ph.list[idx];
  if (!p) return null;
  return { ...p, index: idx };
}

function buildScope(): Record<string, VarValue> {
  const scope: Record<string, VarValue> = {};
  for (const [k, v] of Object.entries(state.vars)) scope[k] = v;
  scope.player = state.playerName;
  const ph = config.phases;
  if (ph) {
    const idx = currentPhaseIndex();
    scope.phase = idx;
    scope.phaseIndex = idx;
    const p = idx >= 0 ? ph.list[idx] : undefined;
    scope.phaseId = p?.id ?? '';
    scope.phaseName = p?.name ?? '';
  }
  return scope;
}

function resolveExpr(character: string, expr?: string): string {
  if (expr) return expr;
  const ch = config.characters[character];
  if (config.lead === character && config.phases) {
    const idx = currentPhaseIndex();
    const e = idx >= 0 ? config.phases.list[idx]?.expr : undefined;
    if (e) return e;
  }
  return ch?.defaultExpr ?? Object.keys(ch?.expressions ?? {})[0] ?? 'default';
}

function applySet(name: string, mode: '=' | '+=' | '-=', value: VarValue): void {
  const def = config.vars[name];
  if (!def) return;
  let next: VarValue;
  if (mode === '=') next = value;
  else next = Number(state.vars[name] ?? 0) + (mode === '+=' ? 1 : -1) * Number(value);
  if (typeof next === 'number') {
    if (def.min !== undefined) next = Math.max(def.min, next);
    if (def.max !== undefined) next = Math.min(def.max, next);
  }
  state.vars[name] = next;
}

/* ------------------------------ 剧情执行 ------------------------------ */

function labelIndex(label: string): number {
  const idx = story.labels[label];
  if (typeof idx !== 'number') {
    console.error('[story] 找不到标签', label);
    return state.pc + 1;
  }
  return idx;
}

function makeSnapshot(): SnapshotState {
  const lastHistory = state.history[state.history.length - 1];
  const previewText = state.current?.text ?? lastHistory?.text ?? '';
  const previewName = state.current?.name ?? lastHistory?.name;
  return {
    version: 1,
    savedAt: Date.now(),
    playerName: state.playerName,
    pc: state.pc,
    vars: { ...state.vars },
    bg: state.bg,
    sprites: JSON.parse(JSON.stringify(state.sprites)) as Record<string, SpriteState>,
    bgm: state.bgm,
    cg: state.cg,
    chapter: state.chapter,
    history: state.history.slice(-200).map((h) => ({ ...h })),
    preview: {
      name: previewName,
      text: previewText,
      chapter: state.chapter,
    },
  };
}

function persistAutoNow(): void {
  try {
    saveAuto(makeSnapshot());
  } catch (e) {
    console.warn('[autosave] 失败', e);
  }
}

function runLoop(): void {
  if (state.expansionId) return;
  if (profile.settings.expansionInterludes) {
    const inserted = expansionAnchors.get(state.pc);
    if (inserted && !playedExpansionsInRun.has(inserted.id)) {
      // 标记本轮已播；回到原 pc 后继续原剧情，不修改任何变量、选项或结局条件。
      playedExpansionsInRun.add(inserted.id);
      state.mode = 'idle';
      launchExpansion(inserted.id, 'story');
      return;
    }
  }
  let guard = 0;
  while (guard++ < 100000) {
    const ins = story.code[state.pc];
    if (!ins) {
      console.error('[story] pc 越界', state.pc);
      state.mode = 'ending';
      state.endingId = null;
      return;
    }
    switch (ins.op) {
      case 'bg':
        state.bg = ins.id;
        state.pc++;
        break;
      case 'show': {
        const prev = state.sprites[ins.character];
        state.sprites[ins.character] = {
          expr: resolveExpr(ins.character, ins.expr),
          at: ins.at ?? prev?.at ?? 'center',
        };
        state.pc++;
        break;
      }
      case 'hide':
        if (ins.character === 'all') state.sprites = {};
        else delete state.sprites[ins.character];
        state.pc++;
        break;
      case 'bgm':
        state.bgm = ins.id;
        audio.playBgm(ins.id);
        state.pc++;
        break;
      case 'sfx':
        audio.playSfx(ins.id);
        state.pc++;
        break;
      case 'set':
        applySet(ins.name, ins.mode, ins.value);
        state.pc++;
        break;
      case 'jump':
        state.pc = labelIndex(ins.label);
        break;
      case 'jumpIfNot':
        state.pc = evalCondition(ins.cond, buildScope()) ? state.pc + 1 : labelIndex(ins.label);
        break;
      case 'achievement':
        unlockAchievement(ins.id);
        state.pc++;
        break;
      case 'cg':
        state.cg = ins.id;
        if (ins.id) unlockCg(ins.id);
        state.pc++;
        break;
      case 'fx':
        triggerFx(ins.kind);
        state.pc++;
        break;
      case 'chapter':
        state.chapter = ins.text;
        showChapterCard(ins.text);
        state.pc++;
        break;
      case 'say': {
        const name = ins.speaker ? config.characters[ins.speaker]?.name ?? ins.speaker : undefined;
        state.current = {
          speaker: ins.speaker,
          name,
          text: interpolate(ins.text, buildScope(), state.playerName),
        };
        state.choices = [];
        state.mode = 'say';
        collectQuotesFromText(state.current.text);
        emitWatchComment(state.current.text);
        persistAutoNow();
        return;
      }
      case 'choice': {
        const scope = buildScope();
        const visible = ins.options.filter((o) => !o.cond || evalCondition(o.cond, scope));
        if (visible.length === 0) console.error('[story] choice 没有任何可用选项 @ pc', state.pc);
        state.choices = visible.map((o) => ({
          text: interpolate(o.text, scope, state.playerName),
          label: o.label,
        }));
        state.current = null;
        state.mode = 'choice';
        state.auto = false;
        state.skip = false;
        if (chapterTimer !== undefined) {
          window.clearTimeout(chapterTimer);
          chapterTimer = undefined;
        }
        state.chapterCard = null;
        persistAutoNow();
        return;
      }
      case 'ending':
        state.endingId = ins.id;
        state.mode = 'ending';
        state.auto = false;
        state.skip = false;
        clearWatchBullets();
        unlockEnding(ins.id);
        return;
      case 'phone': {
        const def = config.phonePosts?.[ins.id];
        if (!def) {
          console.error('[story] 未定义的手机事件', ins.id);
          state.pc++;
          break;
        }
        state.phoneId = ins.id;
        state.phoneResult = null;
        state.current = null;
        state.choices = [];
        state.mode = 'phone';
        state.auto = false;
        state.skip = false;
        persistAutoNow();
        return;
      }
      default:
        console.warn('[story] 未知指令', ins);
        state.pc++;
        break;
    }
  }
  console.error('[story] 单次执行指令数超过上限，可能存在死循环');
}

/* ------------------------------ 对外操作 ------------------------------ */

export function advance(): void {
  if (state.mode !== 'say') return;
  if (state.current) {
    state.history.push({
      speaker: state.current.speaker,
      name: state.current.name,
      text: state.current.text,
    });
    if (state.history.length > 300) state.history.splice(0, state.history.length - 300);
  }
  state.current = null;
  state.pc++;
  state.mode = 'idle';
  runLoop();
}

export function choose(index: number): void {
  if (state.mode !== 'choice') return;
  const opt = state.choices[index];
  if (!opt) return;
  const before = { ...state.vars };
  audio.playSfx('click');
  state.choices = [];
  state.mode = 'idle';
  state.pc = labelIndex(opt.label);
  runLoop();
  if (modeNow() === 'ending') clearFeedback();
  else announceChanges(before);
}

/** 在手机事件里点选一个操作；应用 effects，并显示 resultText 等待“收起手机” */
export function phoneChoose(index: number): void {
  if (state.mode !== 'phone' || !state.phoneId || state.phoneResult !== null) return;
  const def = config.phonePosts?.[state.phoneId];
  const act = def?.actions?.[index];
  if (!act) return;
  const before = { ...state.vars };
  for (const eff of act.effects ?? []) applySet(eff.var, eff.mode, eff.value);
  audio.playSfx('click');
  if (act.jump) {
    state.phoneId = null;
    state.phoneResult = null;
    state.mode = 'idle';
    state.pc = labelIndex(act.jump);
    runLoop();
    if (modeNow() !== 'ending') announceChanges(before);
    return;
  }
  state.phoneResult = act.resultText ?? '';
  collectQuotesFromText(state.phoneResult);
  ui.feedback = null;
  announceChanges(before, true);
}

/** 收起手机，继续下一条剧情指令 */
export function phoneContinue(): void {
  if (state.mode !== 'phone') return;
  const def = state.phoneId ? config.phonePosts?.[state.phoneId] : null;
  if (state.phoneResult === null && def && def.actions && def.actions.length > 0) return;
  state.phoneId = null;
  state.phoneResult = null;
  state.pc++;
  state.mode = 'idle';
  runLoop();
  const pending = ui.pendingFeedback;
  ui.pendingFeedback = null;
  if (pending && modeNow() !== 'ending') {
    if (modeNow() === 'phone') ui.pendingFeedback = pending;
    else showFeedback(pending);
  }
}

export function startNew(name?: string): void {
  const clean = (name ?? '').trim().slice(0, 12) || config.player.defaultName;
  state.playerName = clean;
  profile.name = clean;
  state.vars = initialVars();
  state.bg = null;
  state.sprites = {};
  state.bgm = null;
  state.cg = null;
  state.chapter = '';
  state.history = [];
  state.current = null;
  state.choices = [];
  state.endingId = null;
  state.mode = 'idle';
  state.auto = false;
  state.skip = false;
  state.chapterCard = null;
  state.fxKind = null;
  state.phoneId = null;
  state.phoneResult = null;
  state.expansionId = null;
  playedExpansionsInRun.clear();
  clearWatchBullets();
  clearFeedback();
  if (chapterTimer !== undefined) window.clearTimeout(chapterTimer);
  audio.stopBgm();
  state.screen = 'game';
  ui.showNamePrompt = false;
  closePanels();
  const start = story.labels[config.startLabel];
  if (typeof start !== 'number') {
    console.error('[story] 起始标签不存在', config.startLabel);
    return;
  }
  state.pc = start;
  persistProfile();
  runLoop();
}

export function loadSnapshot(snap: SnapshotState | null): boolean {
  if (!snap || typeof snap !== 'object' || snap.version !== 1) {
    toast('存档数据损坏');
    return false;
  }
  if (typeof snap.pc !== 'number' || snap.pc < 0 || snap.pc >= story.code.length) {
    toast('存档与当前剧情版本不匹配');
    return false;
  }
  state.playerName = snap.playerName || config.player.defaultName;
  state.vars = { ...initialVars(), ...snap.vars };
  state.pc = snap.pc;
  state.bg = snap.bg ?? null;
  state.sprites = JSON.parse(JSON.stringify(snap.sprites ?? {})) as Record<string, SpriteState>;
  state.bgm = snap.bgm ?? null;
  state.cg = snap.cg ?? null;
  state.chapter = snap.chapter ?? '';
  state.history = Array.isArray(snap.history)
    ? snap.history.slice(-300).map((h) => ({ ...h }))
    : [];
  state.current = null;
  state.choices = [];
  state.endingId = null;
  state.mode = 'idle';
  state.auto = false;
  state.skip = false;
  state.chapterCard = null;
  state.fxKind = null;
  state.phoneId = null;
  state.phoneResult = null;
  state.expansionId = null;
  playedExpansionsInRun.clear();
  clearWatchBullets();
  clearFeedback();
  state.screen = 'game';
  closePanels();
  audio.stopBgm();
  if (state.bgm) audio.playBgm(state.bgm);
  runLoop();
  return true;
}

export function continueGame(): boolean {
  const snap = loadAuto();
  if (!snap) {
    toast('没有可继续的自动存档');
    return false;
  }
  return loadSnapshot(snap);
}

export function backToTitle(): void {
  state.screen = 'title';
  state.mode = 'idle';
  state.auto = false;
  state.skip = false;
  state.endingId = null;
  state.current = null;
  state.choices = [];
  state.chapterCard = null;
  state.fxKind = null;
  state.phoneId = null;
  state.phoneResult = null;
  state.expansionId = null;
  playedExpansionsInRun.clear();
  clearWatchBullets();
  clearFeedback();
  audio.stopBgm();
  closePanels();
}

export function saveToSlot(slot: number): boolean {
  try {
    saveSnapshotRaw(slot, makeSnapshot());
    toast(`已存入存档 ${slot}`);
    return true;
  } catch {
    toast('存档失败');
    return false;
  }
}

export function loadFromSlot(slot: number): boolean {
  const snap = loadSnapshotRaw(slot);
  if (!snap) {
    toast(`存档 ${slot} 是空的`);
    return false;
  }
  return loadSnapshot(snap);
}

export function removeSlot(slot: number): void {
  deleteSnapshot(slot);
  toast(`已删除存档 ${slot}`);
}

export function closePanels(): void {
  ui.showSettings = false;
  ui.showGallery = false;
  ui.showBacklog = false;
  ui.showSaveLoad = false;
  ui.showNamePrompt = false;
  ui.showExpansionHub = false;
  ui.showExam = false;
  ui.showMoreModes = false;
  ui.showPhoneArch = false;
}

/* ------------------------------ 云端存档码 ------------------------------ */

async function errorMessage(res: Response): Promise<string> {
  try {
    const j = (await res.json()) as { error?: string; message?: string };
    return j.error || j.message || '';
  } catch {
    return '';
  }
}

export async function uploadCloudSave(): Promise<string> {
  const snap = makeSnapshot();
  const endpoint = apiEndpoint('/api/saves');
  if (!endpoint) throw new Error('这是 GitHub Pages 静态版，请使用本地存档；跨设备存档码由 Node 原站提供。');
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: snap }),
  });
  if (!res.ok) {
    const msg = await errorMessage(res);
    throw new Error(msg || `上传失败（${res.status}）`);
  }
  const j = (await res.json()) as { code?: string };
  if (!j || typeof j.code !== 'string') throw new Error('服务器返回格式不对');
  return j.code;
}

export async function downloadCloudSave(code: string): Promise<SnapshotState> {
  const clean = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{8}$/.test(clean)) throw new Error('存档码是 8 位字母数字');
  const endpoint = apiEndpoint(`/api/saves/${encodeURIComponent(clean)}`);
  if (!endpoint) throw new Error('这是 GitHub Pages 静态版，请使用本地存档；跨设备存档码由 Node 原站提供。');
  const res = await fetch(endpoint);
  if (!res.ok) {
    if (res.status === 404) throw new Error('没有找到这个存档码');
    const msg = await errorMessage(res);
    throw new Error(msg || `读取失败（${res.status}）`);
  }
  const j = (await res.json()) as { data?: SnapshotState };
  if (!j || !j.data) throw new Error('服务器返回格式不对');
  return j.data;
}
