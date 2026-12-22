import type { ProfileData, Settings, SnapshotState } from '../../shared/types';

const NS = 'moo-vn';
const PROFILE_KEY = `${NS}:profile`;
const AUTO_KEY = `${NS}:auto`;
const saveKey = (slot: number) => `${NS}:save:${slot}`;

export const SAVE_SLOTS = 6;

export const defaultSettings: Settings = {
  textSpeed: 18,
  autoDelay: 1200,
  bgmVolume: 0.5,
  sfxVolume: 0.7,
  showStats: false,
  displayMode: 'auto',
  performanceMode: false,
  expansionInterludes: true,
  xiaoyangWatch: false,
};

export function defaultProfile(): ProfileData {
  return {
    name: '',
    endings: [],
    cgs: [],
    achievements: [],
    quotes: [],
    expansions: [],
    examBest: 0,
    examAttempts: 0,
    examWrong: [],
    phoneClues: [],
    settings: { ...defaultSettings },
  };
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('[storage] 写入失败（可能是存储已满或隐私模式）', e);
  }
}

function normalizeProfile(raw: unknown): ProfileData {
  const p = defaultProfile();
  if (!raw || typeof raw !== 'object') return p;
  const r = raw as Record<string, unknown>;
  if (typeof r.name === 'string') p.name = r.name.slice(0, 12);
  const strings = (v: unknown) =>
    Array.isArray(v) ? Array.from(new Set(v.filter((x): x is string => typeof x === 'string'))) : [];
  p.endings = strings(r.endings);
  p.cgs = strings(r.cgs);
  p.achievements = strings(r.achievements);
  p.quotes = strings(r.quotes);
  p.expansions = strings(r.expansions);
  p.examBest = typeof r.examBest === 'number' && Number.isFinite(r.examBest) ? Math.max(0, Math.min(12, Math.round(r.examBest))) : 0;
  p.examAttempts = typeof r.examAttempts === 'number' && Number.isFinite(r.examAttempts) ? Math.max(0, Math.round(r.examAttempts)) : 0;
  p.examWrong = strings(r.examWrong);
  p.phoneClues = strings(r.phoneClues);
  const s = r.settings as Record<string, unknown> | undefined;
  if (s && typeof s === 'object') {
    const num = (v: unknown, fallback: number, min: number, max: number) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
    p.settings.textSpeed = num(s.textSpeed, defaultSettings.textSpeed, 0, 100);
    p.settings.autoDelay = num(s.autoDelay, defaultSettings.autoDelay, 200, 5000);
    p.settings.bgmVolume = num(s.bgmVolume, defaultSettings.bgmVolume, 0, 1);
    p.settings.sfxVolume = num(s.sfxVolume, defaultSettings.sfxVolume, 0, 1);
    p.settings.showStats = typeof s.showStats === 'boolean' ? s.showStats : false;
    p.settings.displayMode =
      s.displayMode === 'portrait' || s.displayMode === 'landscape' ? s.displayMode : 'auto';
    p.settings.performanceMode = s.performanceMode === true;
    p.settings.expansionInterludes = s.expansionInterludes !== false;
    p.settings.xiaoyangWatch = s.xiaoyangWatch === true;
  }
  return p;
}

export function loadProfile(): ProfileData {
  return normalizeProfile(readJson(PROFILE_KEY));
}

export function saveProfile(profile: ProfileData): void {
  writeJson(PROFILE_KEY, profile);
}

function looksLikeSnapshot(v: unknown): v is SnapshotState {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return (
    o.version === 1 &&
    typeof o.pc === 'number' &&
    typeof o.playerName === 'string' &&
    !!o.vars &&
    typeof o.vars === 'object' &&
    Array.isArray(o.history)
  );
}

export function loadSnapshotRaw(slot: number): SnapshotState | null {
  const raw = readJson(saveKey(slot));
  return looksLikeSnapshot(raw) ? raw : null;
}

export function saveSnapshotRaw(slot: number, snap: SnapshotState): void {
  writeJson(saveKey(slot), snap);
}

export function deleteSnapshot(slot: number): void {
  try {
    localStorage.removeItem(saveKey(slot));
  } catch {
    /* ignore */
  }
}

export function loadAuto(): SnapshotState | null {
  const raw = readJson(AUTO_KEY);
  return looksLikeSnapshot(raw) ? raw : null;
}

export function saveAuto(snap: SnapshotState): void {
  writeJson(AUTO_KEY, snap);
}
