import { OPENING_CUES } from './opening';

export type IntroSfxName =
  | 'heartbeat'
  | 'impact'
  | 'shatter'
  | 'record_stop'
  | 'glitch'
  | 'whoosh'
  | 'chime'
  | 'shutter'
  | 'notify';

/** 音效调度表：仅在实际开声时触发；点开声前已经过去的音效不会补播。 */
export const INTRO_SFX_CUES: { at: number; name: IntroSfxName; gain: number }[] = [
  // 前 6.8 秒只留《Love Conquers》连续管弦乐，不再叠合成心跳音效打断听感。
  { at: OPENING_CUES.glitch, name: 'record_stop', gain: 1.0 },
  { at: OPENING_CUES.glitch + 30, name: 'glitch', gain: 0.9 },
  { at: OPENING_CUES.roast, name: 'shutter', gain: 0.9 },
  { at: OPENING_CUES.roast + 260, name: 'notify', gain: 0.85 },
  { at: OPENING_CUES.roast + 650, name: 'shutter', gain: 0.55 },
  { at: OPENING_CUES.roast + 1000, name: 'shutter', gain: 0.9 },
  { at: OPENING_CUES.roast + 1240, name: 'notify', gain: 0.8 },
  { at: OPENING_CUES.roast + 1630, name: 'shutter', gain: 0.55 },
  { at: OPENING_CUES.roast + 2000, name: 'shutter', gain: 0.95 },
  { at: OPENING_CUES.roast + 2230, name: 'notify', gain: 0.85 },
  { at: OPENING_CUES.roast + 2620, name: 'shutter', gain: 0.6 },
  { at: 12240, name: 'glitch', gain: 0.35 },
  { at: OPENING_CUES.title, name: 'impact', gain: 1.0 },
  { at: OPENING_CUES.title + 20, name: 'shatter', gain: 0.95 },
  { at: OPENING_CUES.flight, name: 'whoosh', gain: 0.95 },
  { at: OPENING_CUES.landing, name: 'chime', gain: 1.0 },
];

const SFX_SRC: Record<IntroSfxName, string> = {
  heartbeat: '/assets/audio/intro/heartbeat.wav',
  impact: '/assets/audio/intro/impact.wav',
  shatter: '/assets/audio/intro/shatter.wav',
  record_stop: '/assets/audio/intro/record_stop.wav',
  glitch: '/assets/audio/intro/glitch.wav',
  whoosh: '/assets/audio/intro/whoosh.wav',
  chime: '/assets/audio/intro/chime.wav',
  shutter: '/assets/audio/intro/shutter.wav',
  notify: '/assets/audio/intro/notify.wav',
};

type MusicKey = 'love' | 'sneaky';

/** 第二段《Sneaky Snitch》相对开场基准音量再降 40%（50% → 30%），不改变 SFX 与后续大厅音量。 */
const SNEAKY_OPENING_GAIN = 0.6;

const MUSIC_SRC: Record<MusicKey, string> = {
  love: '/assets/audio/bgm/love_conquers_intro.mp3',
// 从 6.8s 起使用《Sneaky Snitch》完整原曲，一路播到片名落位；之后由大厅音乐接棒。
  sneaky: '/assets/audio/bgm/sneaky_snitch.mp3',
};

/**
 * 开场专用音频：两段真人录制的现成音乐 + 原创点状音效。
 * 默认按 50% 音量尝试自动开声；若浏览器拦截冷启动有声自动播放，
 * onBlocked 会把界面切回「点击开启声音」，用户一点击就从当前节拍接上。
 */
export class IntroAudio {
  onBlocked?: () => void;
  private music: Partial<Record<MusicKey, HTMLAudioElement>> = {};
  private active: MusicKey | null = null;
  private enabled = false;
  private started = false;
  private pendingPlay = false;
  private generation = 0;
  private elapsed = 0;
  private bgmVolume = 0.5;
  private sfxVolume = 0.7;
  private firstTrackReady = false;
  private firstTrackReadyHandler?: () => void;

  prepare(): void {
    (['love', 'sneaky'] as MusicKey[]).forEach((key) => {
      if (this.music[key]) return;
      const el = new Audio(MUSIC_SRC[key]);
      // 先只让 192KB 的第一首配乐独占带宽；第二首/大厅曲等第一首 loadeddata 后再全速加载。
      el.preload = key === 'love' ? 'auto' : 'metadata';
      el.loop = false;
      el.volume = this.trackVolume(key);
      this.music[key] = el;
      if (key === 'love') {
        const markReady = (): void => this.notifyFirstTrackReady();
        el.addEventListener('loadeddata', markReady, { once: true });
        el.addEventListener('canplay', markReady, { once: true });
        el.addEventListener('error', markReady, { once: true });
      }
      try {
        el.load();
      } catch {
        /* ignore */
      }
    });
  }

  /** 第一首已可播放：通知外层放行第二首与大厅曲的加载。 */
  setFirstTrackReadyHandler(handler: () => void): void {
    this.firstTrackReadyHandler = handler;
    if (this.firstTrackReady) handler();
  }

  private notifyFirstTrackReady(): void {
    if (this.firstTrackReady) return;
    this.firstTrackReady = true;
    this.firstTrackReadyHandler?.();
  }

  /** 第一首缓冲就绪后，再把第二首完整原曲切到 auto 全速预载。 */
  warmRemaining(): void {
    const el = this.music.sneaky;
    if (!el) return;
    el.preload = 'auto';
    try {
      el.load();
    } catch {
      /* ignore */
    }
  }

  setVolumes(bgm: number, sfx: number): void {
    this.bgmVolume = Math.min(1, Math.max(0, bgm));
    this.sfxVolume = Math.min(1, Math.max(0, sfx));
    (['love', 'sneaky'] as MusicKey[]).forEach((key) => {
      const el = this.music[key];
      if (el) el.volume = this.trackVolume(key);
    });
  }

  private trackVolume(key: MusicKey): number {
    return this.bgmVolume * (key === 'sneaky' ? SNEAKY_OPENING_GAIN : 1);
  }

  start(elapsedMs: number): void {
    this.started = true;
    this.elapsed = elapsedMs;
    if (this.enabled) this.syncMusic(elapsedMs);
  }

  /** 必须在用户 click / keydown 的同步调用栈里触发。 */
  enable(): void {
    this.enabled = true;
    this.generation++;
    this.pendingPlay = false;
    if (this.started) this.syncMusic(this.elapsed);
  }

  disable(): void {
    this.enabled = false;
    this.generation++;
    this.pendingPlay = false;
    this.active = null;
    this.pauseMusic();
  }

  tick(elapsedMs: number): void {
    this.elapsed = elapsedMs;
    if (this.started && this.enabled) this.syncMusic(elapsedMs);
  }

  playSfx(name: IntroSfxName, gain = 1): void {
    if (!this.enabled) return;
    const src = SFX_SRC[name];
    if (!src) return;
    const el = new Audio(src);
    el.preload = 'auto';
    el.volume = Math.min(1, Math.max(0, this.sfxVolume * gain));
    el.play().catch(() => {});
  }

  pauseMusic(): void {
    (['love', 'sneaky'] as MusicKey[]).forEach((key) => {
      const el = this.music[key];
      if (el) el.pause();
    });
  }

  /**
   * 把当前正在播放（或已定位好）的曲目从开场管理器移交出去：
   * 返回同一个音频元素，后续不再由 dispose() 暂停或销毁，方便标题页零缝隙续播。
   */
  releaseActiveTrack(): { key: MusicKey; el: HTMLAudioElement } | null {
    const key = this.active;
    if (!key) return null;
    const el = this.music[key];
    if (!el) return null;
    delete this.music[key];
    this.active = null;
    el.loop = true;
    return { key, el };
  }

  dispose(): void {
    this.started = false;
    this.enabled = false;
    this.generation++;
    this.pendingPlay = false;
    this.active = null;
    this.pauseMusic();
    (['love', 'sneaky'] as MusicKey[]).forEach((key) => {
      const el = this.music[key];
      if (el) {
        el.pause();
        el.removeAttribute('src');
        el.load();
      }
    });
    this.music = {};
  }

  private pauseForSwitch(): void {
    (['love', 'sneaky'] as MusicKey[]).forEach((key) => {
      const el = this.music[key];
      if (el) el.pause();
    });
  }

  private syncMusic(elapsedMs: number): void {
    // 6.8s 故障切到第二段《Sneaky Snitch》，继续到片名落位后交给大厅曲。
    const want: MusicKey | null = elapsedMs < OPENING_CUES.glitch ? 'love' : 'sneaky';

    if (want !== this.active) {
      this.pauseForSwitch();
      this.active = want;
    }
    if (!want) return;

    const el = this.music[want];
    if (!el) return;
    el.volume = this.trackVolume(want);
    const expected = want === 'love' ? elapsedMs / 1000 : (elapsedMs - OPENING_CUES.glitch) / 1000;
    if (el.paused && !this.pendingPlay) {
      // 只在开始播放/切换曲目/静音后重新开声时定位一次。
      // 播放过程中绝不按时间轴强行 seek：网络短暂缓冲时让音乐自然等数据，宁晚不卡。
      try {
        const safe = Number.isFinite(el.duration) && el.duration > 0
          ? Math.min(Math.max(0, expected), Math.max(0, el.duration - 0.08))
          : Math.max(0, expected);
        el.currentTime = safe;
      } catch {
        /* ignore */
      }
      const gen = this.generation;
      this.pendingPlay = true;
      const playback = el.play();
      if (playback && typeof playback.then === 'function') {
        playback
          .then(() => {
            if (gen === this.generation) this.pendingPlay = false;
          })
          .catch(() => {
            if (gen !== this.generation) return;
            this.pendingPlay = false;
            // 自动播放被浏览器拦截（或媒体无法播放）：回到待点击开声状态，不打断动画。
            this.enabled = false;
            this.active = null;
            this.pauseMusic();
            this.onBlocked?.();
          });
      } else {
        this.pendingPlay = false;
      }
    }
  }
}
