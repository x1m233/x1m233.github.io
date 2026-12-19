<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { config, profile, state } from '../engine/useGame';

const emit = defineEmits<{ (e: 'typed'): void }>();

const shown = ref(0);
let timer: number | undefined;

const chars = computed(() => Array.from(state.current?.text ?? ''));
const isTyping = computed(() => shown.value < chars.value.length);
const speakerName = computed(() => state.current?.name ?? '');
const speakerColor = computed(() => {
  const id = state.current?.speaker;
  return id ? config.characters[id]?.color : undefined;
});

function stopTimer(): void {
  if (timer !== undefined) {
    window.clearInterval(timer);
    timer = undefined;
  }
}

function finishTyping(): void {
  stopTimer();
  const total = chars.value.length;
  if (shown.value >= total) return;
  shown.value = total;
  emit('typed');
}

function startTyping(): void {
  stopTimer();
  const total = chars.value.length;
  shown.value = 0;
  if (state.skip || profile.settings.textSpeed <= 0 || total === 0) {
    shown.value = total;
    emit('typed');
    return;
  }
  timer = window.setInterval(() => {
    shown.value = Math.min(total, shown.value + 1);
    if (shown.value >= total) {
      stopTimer();
      emit('typed');
    }
  }, Math.max(6, profile.settings.textSpeed));
}

watch(
  () => state.current,
  () => startTyping(),
  { immediate: true },
);

watch(
  () => state.skip,
  (skip) => {
    if (skip && isTyping.value) finishTyping();
  },
);

watch(
  () => profile.settings.textSpeed,
  () => {
    if (state.current) startTyping();
  },
);

onBeforeUnmount(stopTimer);

defineExpose({ isTyping, finishTyping });
</script>

<template>
  <div
    class="dialogue-box"
    :style="speakerColor ? { '--accent': speakerColor } : undefined"
  >
    <div v-if="speakerName" class="speaker-tag">
      <span class="speaker-dot"></span>{{ speakerName }}
    </div>
    <div class="dialogue-text" :class="{ narration: !speakerName }">
      {{ chars.slice(0, shown).join('') }}<span v-if="isTyping" class="caret"></span>
    </div>
    <div v-if="!isTyping" class="next-indicator" aria-hidden="true">▼</div>
  </div>
</template>
