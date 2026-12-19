<script setup lang="ts">
import { computed } from 'vue';
import type { DisplayMode } from '../../shared/types';
import { backToTitle, config, deviceKind, profile, ui, updateSettings } from '../engine/useGame';
import { replayOpening } from '../engine/opening';
import { serverFeaturesEnabled } from '../engine/runtime';

// 大厅/日常/紧张/结局共用同一首音乐，署名去重后只显示一次。
const musicTracks = computed(() => {
  const seen = new Set<string>();
  return Object.values(config.bgm ?? {}).filter((track) => {
    if (!track.artist || seen.has(track.src)) return false;
    seen.add(track.src);
    return true;
  });
});
const musicArtists = computed(() => [...new Set(musicTracks.value.map((track) => track.artist))].join('、'));
const musicLicense = computed(() => musicTracks.value.find((track) => track.license)?.license ?? '');
const musicLicenseUrl = computed(() => musicTracks.value.find((track) => track.licenseUrl)?.licenseUrl ?? '');
const musicSourceUrl = computed(() => musicTracks.value.find((track) => track.source)?.source ?? '');

function setDisplayMode(mode: DisplayMode): void {
  updateSettings({ displayMode: mode });
}

function onRange(key: 'textSpeed' | 'autoDelay' | 'bgmVolume' | 'sfxVolume', e: Event): void {
  const value = Number((e.target as HTMLInputElement).value);
  if (key === 'textSpeed') updateSettings({ textSpeed: value });
  else if (key === 'autoDelay') updateSettings({ autoDelay: value });
  else if (key === 'bgmVolume') updateSettings({ bgmVolume: value });
  else updateSettings({ sfxVolume: value });
}

function toggleStats(): void {
  updateSettings({ showStats: !profile.settings.showStats });
}

function close(): void {
  ui.showSettings = false;
}

function replayIntro(): void {
  backToTitle();
  replayOpening();
}
</script>

<template>
  <div class="modal-mask" @click.self="close">
    <div class="modal-panel settings-panel" @click.stop>
      <div class="modal-head">
        <div>
          <div class="modal-eyebrow">SETTINGS</div>
          <h2 class="modal-title">设置</h2>
        </div>
        <button class="close-btn" @click="close">✕</button>
      </div>

      <label class="setting-row">
        <div class="setting-label">
          <span>文字速度</span>
          <span class="setting-value">
            {{ profile.settings.textSpeed === 0 ? '瞬间显示' : profile.settings.textSpeed + ' ms / 字' }}
          </span>
        </div>
        <input
          class="range"
          type="range"
          min="0"
          max="60"
          step="2"
          :value="profile.settings.textSpeed"
          @input="onRange('textSpeed', $event)"
        />
      </label>

      <label class="setting-row">
        <div class="setting-label">
          <span>自动播放停顿</span>
          <span class="setting-value">{{ (profile.settings.autoDelay / 1000).toFixed(1) }} 秒</span>
        </div>
        <input
          class="range"
          type="range"
          min="400"
          max="3000"
          step="100"
          :value="profile.settings.autoDelay"
          @input="onRange('autoDelay', $event)"
        />
      </label>

      <label class="setting-row">
        <div class="setting-label">
          <span>音乐音量</span>
          <span class="setting-value">{{ Math.round(profile.settings.bgmVolume * 100) }}%</span>
        </div>
        <input
          class="range"
          type="range"
          min="0"
          max="1"
          step="0.05"
          :value="profile.settings.bgmVolume"
          @input="onRange('bgmVolume', $event)"
        />
      </label>

      <label class="setting-row">
        <div class="setting-label">
          <span>音效音量</span>
          <span class="setting-value">{{ Math.round(profile.settings.sfxVolume * 100) }}%</span>
        </div>
        <input
          class="range"
          type="range"
          min="0"
          max="1"
          step="0.05"
          :value="profile.settings.sfxVolume"
          @input="onRange('sfxVolume', $event)"
        />
      </label>

      <div class="setting-row">
        <div class="setting-label">
          <span>画面模式</span>
          <span class="setting-value">
            检测到{{ deviceKind === 'mobile' ? '手机' : '电脑' }} · 自动为{{ deviceKind === 'mobile' ? '竖屏' : '横屏' }}
          </span>
        </div>
        <div class="mode-row">
          <button
            class="mode-btn"
            :class="{ active: profile.settings.displayMode === 'auto' }"
            @click="setDisplayMode('auto')"
          >
            自动
          </button>
          <button
            class="mode-btn"
            :class="{ active: profile.settings.displayMode === 'portrait' }"
            @click="setDisplayMode('portrait')"
          >
            竖屏
          </button>
          <button
            class="mode-btn"
            :class="{ active: profile.settings.displayMode === 'landscape' }"
            @click="setDisplayMode('landscape')"
          >
            横屏
          </button>
        </div>
        <p class="hint-line">手机默认竖屏，电脑默认横屏；切换立即生效并记住。</p>
      </div>

      <div class="switch-row">
        <div>
          <span class="switch-title">显示心绪面板</span>
          <small>游戏内显示变量与男主当前阶段（默认隐藏）</small>
        </div>
        <button
          class="toggle"
          :class="{ on: profile.settings.showStats }"
          role="switch"
          :aria-checked="profile.settings.showStats"
          @click="toggleStats"
        >
          <span class="toggle-knob"></span>
        </button>
      </div>

      <p class="about-line">
        {{ config.meta.title }} · v{{ config.meta.version || '0.0.1' }} ·
        {{ serverFeaturesEnabled ? '本地存档 + 云端存档码' : '本地存档' }}
      </p>

      <button type="button" class="opening-replay-btn" @click="replayIntro">
        <span aria-hidden="true">↻</span> 重看开场动画
      </button>

      <div v-if="musicTracks.length" class="music-credit">
        <div class="music-credit-head">MUSIC · 背景音乐</div>
        <p class="music-credit-tracks">
          <span v-for="(track, i) in musicTracks" :key="track.src">{{ i ? ' · ' : '' }}{{ track.name }}</span>
        </p>
        <p>
          {{ musicArtists }}
          <template v-if="musicSourceUrl">（<a :href="musicSourceUrl" target="_blank" rel="noopener noreferrer">来源</a>）</template>
          · 大厅与游戏内共用
        </p>
        <p v-if="musicLicense">
          Licensed under Creative Commons: By Attribution 4.0 License<br />
          <a :href="musicLicenseUrl" target="_blank" rel="noopener noreferrer">{{ musicLicense }}</a>
          · 原样使用，用于游戏循环播放
        </p>
        <p class="music-credit-intro">
          开场动画音乐：Scott Buckley《Love Conquers》（剪辑）· Kevin MacLeod《Sneaky Snitch》
        </p>
        <p class="music-credit-scott">
          “Love Conquers” by Scott Buckley – released under CC-BY 4.0.
          <a href="https://www.scottbuckley.com.au" target="_blank" rel="noopener noreferrer">www.scottbuckley.com.au</a>
        </p>
        <p class="music-credit-kevin">
          “Sneaky Snitch” Kevin MacLeod (incompetech.com) · Licensed under Creative Commons: By Attribution 4.0 License ·
          <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>
        </p>
      </div>
    </div>
  </div>
</template>
