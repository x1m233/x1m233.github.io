<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { audio } from '../engine/audio';
import { EXPANSIONS, findExpansion } from '../engine/expansions';
import { finishExpansion, state } from '../engine/useGame';

const def = computed(() => findExpansion(state.expansionId));
const total = EXPANSIONS.length;
const videoEl = ref<HTMLVideoElement | null>(null);
const started = ref(false);
const ended = ref(false);
const playing = ref(false);
const playError = ref('');

async function playVideo(): Promise<void> {
  const el = videoEl.value;
  if (!el) return;
  playError.value = '';
  try {
    if (ended.value) {
      ended.value = false;
      el.currentTime = 0;
    }
    started.value = true;
    await el.play();
  } catch {
    started.value = false;
    playError.value = '浏览器拦住了这次播放，再点一次播放按钮试试。';
  }
}

function onPlay(): void {
  started.value = true;
  ended.value = false;
  playing.value = true;
  playError.value = '';
  audio.duckForVideo();
}

function onPause(): void {
  playing.value = false;
  if (!ended.value) audio.restoreAfterVideo();
}

function onEnded(): void {
  playing.value = false;
  ended.value = true;
  audio.restoreAfterVideo();
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault();
    finishExpansion();
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  const el = videoEl.value;
  if (el) {
    el.pause();
    el.removeAttribute('src');
    try {
      el.load();
    } catch {
      /* ignore */
    }
  }
  audio.restoreAfterVideo();
});
</script>

<template>
  <div
    v-if="def"
    class="expansion-overlay"
    :class="[`is-${def.aspect}`, `is-${def.id}`, { 'is-archive': state.expansionMode === 'archive' }]"
    :style="{ '--exp-accent': def.accent, '--exp-soft': def.accentSoft }"
    role="dialog"
    aria-modal="true"
    :aria-label="`番外插曲：${def.title}`"
  >
    <div class="exp-atmosphere" aria-hidden="true">
      <i></i><i></i><i></i>
      <span class="exp-watermark">{{ String(def.order).padStart(2, '0') }}</span>
    </div>

    <div class="exp-stage">
      <section class="exp-copy">
        <div class="exp-topline">
          <span class="exp-brand">MOO PICTURES · 牛主任的互联网现场</span>
          <span class="exp-count">{{ String(def.order).padStart(2, '0') }} / {{ String(total).padStart(2, '0') }}</span>
        </div>
        <div class="exp-chapter">番外插曲 · 主线穿插节点 · {{ def.chapter }}</div>
        <h1 class="exp-title">{{ def.title }}</h1>
        <p class="exp-subtitle">{{ def.subtitle }}</p>
        <p class="exp-lead"><span>“</span>{{ def.leadIn }}</p>
        <p class="exp-reaction">{{ def.reaction }}</p>
        <div class="exp-notes">
          <span class="exp-note-chip">{{ def.clipLabel }}</span>
          <span class="exp-note-chip exp-note-soft">原剧情一字不动</span>
          <span class="exp-note-chip exp-note-soft">原帖文案照录</span>
        </div>
      </section>

      <section class="exp-post" :class="[`is-${def.aspect}`, `is-${def.id}`]">
        <header class="exp-post-head">
          <img class="exp-avatar" src="/assets/images/phone/douyin/avatar.webp" alt="" draggable="false" />
          <div class="exp-user">
            <b>@{{ def.account }}</b>
            <small>{{ def.postMeta }}</small>
          </div>
          <span class="exp-app-tag">抖音 · 原帖影像</span>
        </header>

        <div class="exp-player" :class="[`is-${def.aspect}`, { 'is-playing': playing }]">
          <video
            ref="videoEl"
            :src="def.video"
            :poster="def.poster"
            playsinline
            preload="none"
            :controls="started"
            @play="onPlay"
            @pause="onPause"
            @ended="onEnded"
          ></video>
          <div v-if="!started || ended" class="exp-play-cover">
            <button type="button" class="exp-play-btn" :aria-label="ended ? '重播视频' : '播放视频'" @click="playVideo">
              <span class="exp-play-icon" :class="{ replay: ended }"><i></i></span>
              <b>{{ ended ? '再看一遍' : '点击播放原片' }}</b>
              <small>{{ def.clipLabel }}</small>
            </button>
          </div>
          <div v-if="playing" class="exp-live-dot"><i></i>正在播放</div>
        </div>

        <div v-if="def.caption" class="exp-caption">
          <span class="exp-caption-user">@{{ def.account }}</span>
          <span class="exp-caption-text">{{ def.caption }}</span>
        </div>
        <div v-else class="exp-caption is-empty">
          <span class="exp-empty-mark">原帖未配文案</span>
          <span>只有这一版原声。</span>
        </div>

        <p v-if="playError" class="exp-play-error" role="alert">{{ playError }}</p>
      </section>
    </div>

    <footer class="exp-footer">
      <button type="button" class="exp-finish-btn" @click="finishExpansion">
        <span class="exp-finish-arrow">←</span>
        {{ state.expansionMode === 'story' ? '收起手机 · 回到原剧情' : '返回扩展包列表' }}
      </button>
      <span class="exp-foot-note">
        {{
          state.expansionMode === 'story'
            ? '播完或直接收起都不影响选项、数值与结局；后续可在 结局图鉴 → 番外扩展包 重看'
            : '已解锁 · 原帖文案按抓取记录原样显示；原帖无文案时保持为空'
        }}
      </span>
    </footer>
  </div>
</template>
