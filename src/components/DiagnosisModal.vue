<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { buildDiagnosis, buildShareText } from '../engine/diagnosis';
import { renderDiagnosisCard } from '../engine/shareCard';
import { config, profile, state, toast } from '../engine/useGame';

const emit = defineEmits<{ (e: 'close'): void }>();

const ending = computed(() => config.endings.find((e) => e.id === state.endingId) ?? null);
const report = computed(() =>
  ending.value
    ? buildDiagnosis(config, profile, ending.value, state.vars, state.playerName)
    : null,
);
const imageUrl = ref('');
const errorMsg = ref('');
const copied = ref(false);
let copiedTimer: number | undefined;

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') emit('close');
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown);
  // 先让弹窗骨架绘出来，再同步生成 Canvas，避免点击后看起来没反应。
  await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
  try {
    if (!report.value) throw new Error('结局数据不存在');
    imageUrl.value = renderDiagnosisCard(report.value);
  } catch (e) {
    errorMsg.value = (e as Error).message || '诊断书生成失败';
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  if (copiedTimer !== undefined) window.clearTimeout(copiedTimer);
});

function saveImage(): void {
  if (!imageUrl.value || !report.value) return;
  const link = document.createElement('a');
  link.href = imageUrl.value;
  link.download = `牛之恋-${report.value.endingId}-结局诊断书.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  toast('图片已生成；若浏览器未弹出下载，可长按图片保存或直接截图');
}

async function copyShareText(): Promise<void> {
  if (!report.value) return;
  const text = buildShareText(report.value);
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      throw new Error('clipboard unavailable');
    }
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (!ok) throw new Error('copy fallback failed');
    } catch {
      toast('复制失败，请截图或长按图片保存');
      return;
    }
  }
  copied.value = true;
  toast('诊断文案已复制，可以直接发给同学');
  if (copiedTimer !== undefined) window.clearTimeout(copiedTimer);
  copiedTimer = window.setTimeout(() => {
    copied.value = false;
    copiedTimer = undefined;
  }, 2400);
}
</script>

<template>
  <div class="diagnosis-mask" @click.self="emit('close')">
    <div class="diagnosis-modal" role="dialog" aria-modal="true" aria-label="结局诊断书">
      <div class="diagnosis-head">
        <div>
          <div class="modal-eyebrow">ENDING REPORT</div>
          <h2 class="modal-title">结局诊断书</h2>
        </div>
        <button class="close-btn" type="button" aria-label="关闭诊断书" @click="emit('close')">✕</button>
      </div>
      <div class="diagnosis-scroll">
        <div v-if="errorMsg" class="diagnosis-error">
          <p>{{ errorMsg }}</p>
          <p>可以直接截图下面的文字摘要，或关闭后重试。</p>
        </div>
        <img
          v-else-if="imageUrl"
          class="diagnosis-image"
          :src="imageUrl"
          :alt="`牛之恋结局诊断书：${report?.endingTitle || ''}，本局称号 ${report?.badge || ''}`"
          draggable="false"
        />
        <div v-else class="diagnosis-loading">
          <div class="diagnosis-dots"><i></i><i></i><i></i></div>
          <span>正在给牛主任写诊断意见…</span>
        </div>
        <p v-if="report" class="diagnosis-caption">
          {{ report.badge }} · {{ report.verdict }}
        </p>
      </div>
      <p class="diagnosis-save-tip">手机：长按图片保存，或直接截图分享 · 电脑：点「保存图片」下载 PNG</p>
      <div class="diagnosis-actions">
        <button class="btn btn-primary" type="button" :disabled="!imageUrl" @click="saveImage">保存图片</button>
        <button class="btn btn-paper" type="button" :disabled="!report" @click="copyShareText">
          {{ copied ? '已复制 ✓' : '复制文案' }}
        </button>
      </div>
    </div>
  </div>
</template>
