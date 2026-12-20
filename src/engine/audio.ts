import type { GameConfig } from '../../shared/types';

/**
 * 极简音频管理：HTMLAudioElement。
 * 浏览器/微信要求在用户手势后才能播放，所以由开始按钮调用 unlock()。
 */
class AudioManager {
  private config: GameConfig | null = null;
  private bgmEl: HTMLAudioElement | null = null;
  private currentBgm: string | null = null;
  private bgmVolume = 0.55;
  private sfxVolume = 0.7;
  private fadeFrame: number | null = null;
  private duckFactor = 1;

  setConfig(cfg: GameConfig): void {
    this.config = cfg;
  }

  setVolumes(bgm: number, sfx: number): void {
    this.bgmVolume = Math.min(1, Math.max(0, bgm));
    this.sfxVolume = Math.min(1, Math.max(0, sfx));
    if (this.bgmEl && this.fadeFrame === null) this.bgmEl.volume = this.bgmVolume * this.duckFactor;
  }

  /** 播放番外真实视频时压低 BGM，让人声/原声听得清；结束或暂停即恢复。 */
  duckForVideo(factor = 0.12): void {
    this.duckFactor = Math.min(1, Math.max(0, factor));
    this.cancelFade();
    if (this.bgmEl) this.bgmEl.volume = this.bgmVolume * this.duckFactor;
  }

  restoreAfterVideo(): void {
    this.duckFactor = 1;
    this.cancelFade();
    if (this.bgmEl) this.bgmEl.volume = this.bgmVolume;
  }

  /** 在第一次用户手势时调用，尝试恢复被浏览器拦截的播放。 */
  unlock(): void {
    if (this.bgmEl && this.bgmEl.paused && this.currentBgm) {
      this.bgmEl.play().catch(() => {});
    }
  }

  private cancelFade(): void {
    if (this.fadeFrame !== null) {
      window.cancelAnimationFrame(this.fadeFrame);
      this.fadeFrame = null;
    }
  }

  private fadeIn(el: HTMLAudioElement, ms: number): void {
    this.cancelFade();
    const started = performance.now();
    const from = 0;
    const to = this.bgmVolume;
    el.volume = from;
    const step = (now: number): void => {
      if (this.bgmEl !== el) return;
      const p = Math.min(1, (now - started) / Math.max(1, ms));
      el.volume = from + (to - from) * p * p * (3 - 2 * p);
      if (p < 1) this.fadeFrame = window.requestAnimationFrame(step);
      else {
        this.fadeFrame = null;
        el.volume = to;
      }
    };
    this.fadeFrame = window.requestAnimationFrame(step);
  }

  private createBgm(id: string, volume: number): HTMLAudioElement | null {
    const def = this.config?.bgm[id];
    if (!def) {
      console.warn('[audio] 未定义的 BGM:', id);
      return null;
    }
    const el = new Audio(def.src);
    el.loop = true;
    el.preload = 'auto';
    el.volume = volume * this.duckFactor;
    el.addEventListener('error', () => console.warn('[audio] BGM 加载失败:', def.src));
    return el;
  }

  /** 只创建并预加载音轨，不尝试播放；供需要提前备好音频的场景使用。 */
  prepareBgm(id: string): void {
    if (id === this.currentBgm) return;
    this.stopBgm();
    this.duckFactor = 1;
    this.currentBgm = id;
    const el = this.createBgm(id, this.bgmVolume);
    if (!el) return;
    this.bgmEl = el;
    try {
      el.load();
    } catch {
      /* 某些内嵌浏览器可能不暴露 load()，不影响后续 play() */
    }
  }

  /**
   * 接手开场层正在播放的同一个音频元素，不重新加载、不重头播放。
   * 用于「动画音乐直接流进标题页」：后续停止、调音量、首次点击解锁都走正常 BGM 通道。
   */
  adoptBgm(id: string, el: HTMLAudioElement): void {
    this.cancelFade();
    if (this.bgmEl && this.bgmEl !== el) {
      this.bgmEl.pause();
      this.bgmEl.src = '';
    }
    this.currentBgm = id;
    this.duckFactor = 1;
    this.bgmEl = el;
    el.loop = true;
    el.preload = 'auto';
    el.volume = this.bgmVolume;
  }

  playBgm(id: string | null, opts?: { fadeInMs?: number }): void {
    if (id === null) {
      this.stopBgm();
      return;
    }
    if (id === this.currentBgm) {
      if (opts?.fadeInMs && this.bgmEl) {
        this.fadeIn(this.bgmEl, opts.fadeInMs);
        this.bgmEl.play().catch(() => {
          /* 等待用户手势，unlock() 会再试一次 */
        });
      }
      return;
    }
    // 大厅、日常、紧张、结局共用同一首音乐时：只切换逻辑场景，不打断/重启当前音轨。
    const currentDef = this.currentBgm ? this.config?.bgm[this.currentBgm] : undefined;
    const nextDef = this.config?.bgm[id];
    if (nextDef && currentDef && this.bgmEl && nextDef.src === currentDef.src) {
      this.currentBgm = id;
      return;
    }
    this.stopBgm();
    this.currentBgm = id;
    const el = this.createBgm(id, opts?.fadeInMs ? 0 : this.bgmVolume);
    if (!el) return;
    this.bgmEl = el;
    if (opts?.fadeInMs) this.fadeIn(el, opts.fadeInMs);
    el.play().catch(() => {
      /* 等待用户手势，unlock() 会再试一次 */
    });
  }

  stopBgm(): void {
    this.cancelFade();
    this.duckFactor = 1;
    if (this.bgmEl) {
      this.bgmEl.pause();
      this.bgmEl.src = '';
      this.bgmEl = null;
    }
    this.currentBgm = null;
  }

  playSfx(id: string): void {
    const def = this.config?.sfx[id];
    if (!def) return;
    const el = new Audio(def.src);
    el.volume = this.sfxVolume;
    el.play().catch(() => {});
  }
}

export const audio = new AudioManager();
