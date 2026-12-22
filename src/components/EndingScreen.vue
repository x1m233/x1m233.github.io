<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  backToTitle,
  bgSrcFor,
  cgSrcFor,
  config,
  openMoreModes,
  profile,
  startNew,
  state,
  titleImageFor,
  ui,
} from '../engine/useGame';
import { audio } from '../engine/audio';
import DiagnosisModal from './DiagnosisModal.vue';
import AfterwordModal from './AfterwordModal.vue';

const ending = computed(() => config.endings.find((e) => e.id === state.endingId) ?? null);
const endingIndex = computed(() => config.endings.findIndex((e) => e.id === state.endingId));
const showDiagnosis = ref(false);
const showAfterword = ref(false);

onMounted(() => {
  // 结局片尾曲：无论从哪条线抵达，都用同一首温暖的钢琴为故事收尾。
  audio.playBgm('ending');
});

const bgSrc = computed(() => {
  if (state.cg) return cgSrcFor(state.cg);
  if (state.bg) return bgSrcFor(state.bg);
  return titleImageFor();
});

const unlockedEndings = computed(
  () => config.endings.filter((e) => profile.endings.includes(e.id)).length,
);

const kindText = computed(() => {
  const k = ending.value?.kind;
  if (k === 'hidden') return 'HIDDEN ENDING · 隐藏结局';
  if (k === 'good') return 'GOOD ENDING';
  if (k === 'bad') return 'BAD ENDING';
  if (k === 'normal') return 'NORMAL ENDING';
  return 'ENDING';
});

function again(): void {
  audio.unlock();
  startNew(state.playerName);
}

function toTitle(): void {
  backToTitle();
}

function openGallery(): void {
  ui.showGallery = true;
}

function openModes(): void {
  audio.unlock();
  openMoreModes();
}
</script>

<template>
  <div class="screen ending-screen">
    <img class="ending-bg" :src="bgSrc || ''" alt="" draggable="false" loading="lazy" decoding="async" />
    <div class="ending-shade"></div>
    <div class="ending-content">
      <div class="ending-card">
        <template v-if="ending">
          <div class="ending-eyebrow">
            ENDING {{ String(Math.max(0, endingIndex) + 1).padStart(2, '0') }} /
            {{ String(config.endings.length).padStart(2, '0') }}
          </div>
          <div class="ending-kind" :class="ending.kind">{{ kindText }}</div>
          <h1 class="ending-title">{{ ending.title }}</h1>
          <p v-if="ending.quote" class="ending-quote">{{ ending.quote }}</p>
          <p v-if="ending.desc" class="ending-desc">{{ ending.desc }}</p>
        </template>
        <template v-else>
          <div class="ending-eyebrow">ENDING</div>
          <h1 class="ending-title">THE END</h1>
          <p class="ending-desc">故事暂时停在了这里。</p>
        </template>

        <div class="ending-foot">
          已收集结局 {{ unlockedEndings }} / {{ config.endings.length }}
          <span v-if="unlockedEndings >= config.endings.length && config.endings.length > 0">
            · 全部收集完成
          </span>
        </div>

        <div class="ending-actions">
          <button v-if="ending" class="btn btn-primary" @click="showDiagnosis = true">领取结局诊断书</button>
          <button class="btn ending-more-btn" @click="openModes">
            <span class="ending-more-seal">多</span>
            <span class="ending-more-copy"><b>更多模式</b><small>小杨陪看 · 手机考古 · 牛学测试</small></span>
            <i aria-hidden="true">→</i>
          </button>
          <div class="ending-pair">
            <button class="btn btn-paper" @click="again">再走一遍</button>
            <button class="btn btn-paper" @click="toTitle">回到标题</button>
          </div>
        </div>
        <div class="ending-link-row">
          <button v-if="ending" class="btn btn-ghost" @click="showAfterword = true">阅读后日谈</button>
          <button class="btn btn-ghost" @click="openGallery">查看图鉴</button>
        </div>
      </div>
    </div>
    <DiagnosisModal v-if="showDiagnosis && ending" @close="showDiagnosis = false" />
    <AfterwordModal v-if="showAfterword && ending" :ending-id="ending.id" @close="showAfterword = false" />
  </div>
</template>
