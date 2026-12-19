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
import { apiEndpoint } from './runtime';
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

audio.setConfig(config);

export interface PhaseInfo extends PhaseDef {
  index: number;
}

export const profile = reactive<ProfileData>(loadProfile());
audio.setVolumes(profile.settings.bgmVolume, profile.settings.sfxVolume);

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
});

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
    settings: { ...profile.settings },
  });
}

export function updateSettings(patch: Partial<Settings>): void {
  Object.assign(profile.settings, patch);
  audio.setVolumes(profile.settings.bgmVolume, profile.settings.sfxVolume);
  persistProfile();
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
  audio.playSfx('click');
  state.choices = [];
  state.mode = 'idle';
  state.pc = labelIndex(opt.label);
  runLoop();
}

/** 在手机事件里点选一个操作；应用 effects，并显示 resultText 等待“收起手机” */
export function phoneChoose(index: number): void {
  if (state.mode !== 'phone' || !state.phoneId || state.phoneResult !== null) return;
  const def = config.phonePosts?.[state.phoneId];
  const act = def?.actions?.[index];
  if (!act) return;
  for (const eff of act.effects ?? []) applySet(eff.var, eff.mode, eff.value);
  audio.playSfx('click');
  if (act.jump) {
    state.phoneId = null;
    state.phoneResult = null;
    state.mode = 'idle';
    state.pc = labelIndex(act.jump);
    runLoop();
    return;
  }
  state.phoneResult = act.resultText ?? '';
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
