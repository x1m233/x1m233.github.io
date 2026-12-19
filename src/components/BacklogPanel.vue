<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import { state, ui } from '../engine/useGame';

const listEl = ref<HTMLDivElement | null>(null);

const entries = computed(() => {
  const list = state.history.map((h) => ({ name: h.name, text: h.text }));
  if (state.current) list.push({ name: state.current.name, text: state.current.text });
  return list;
});

onMounted(() => {
  nextTick(() => {
    if (listEl.value) listEl.value.scrollTop = listEl.value.scrollHeight;
  });
});
</script>

<template>
  <div class="modal-mask" @click.self.stop="ui.showBacklog = false">
    <div class="modal-panel sheet-panel backlog-panel" @click.stop>
      <div class="modal-head">
        <div>
          <div class="modal-eyebrow">LOG</div>
          <h2 class="modal-title">对话回看</h2>
        </div>
        <button class="close-btn" @click.stop="ui.showBacklog = false">✕</button>
      </div>
      <div ref="listEl" class="backlog-list">
        <div v-if="entries.length === 0" class="empty-hint">还没有可回看的内容。</div>
        <div
          v-for="(h, i) in entries"
          :key="i"
          class="backlog-item"
          :class="{ narration: !h.name }"
        >
          <div v-if="h.name" class="backlog-name">{{ h.name }}</div>
          <div class="backlog-text">{{ h.text }}</div>
        </div>
      </div>
    </div>
  </div>
</template>
