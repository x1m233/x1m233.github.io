<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { AFTERWORDS, findAfterword } from '../engine/afterwords';
import { config } from '../engine/useGame';

const props = defineProps<{ endingId: string }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const afterword = computed(() => findAfterword(props.endingId));
const ending = computed(() => config.endings.find((e) => e.id === props.endingId) ?? null);
const order = computed(() => AFTERWORDS.findIndex((a) => a.endingId === props.endingId) + 1);

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault();
    emit('close');
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div class="afterword-mask" @click.self="emit('close')">
    <article
      v-if="afterword"
      class="afterword-panel"
      :style="{ '--aw-accent': afterword.accent }"
      role="dialog"
      aria-modal="true"
      :aria-label="`结局后日谈：${afterword.title}`"
    >
      <div class="aw-top">
        <div class="aw-kicker">AFTERWORD · 结局后日谈 {{ String(order).padStart(2, '0') }} / {{ AFTERWORDS.length }}</div>
        <button type="button" class="close-btn" aria-label="关闭后日谈" @click="emit('close')">✕</button>
      </div>
      <div class="aw-ending">
        <span>{{ ending?.title || afterword.endingId }}</span>
        <i></i>
        <small>{{ afterword.time }}</small>
      </div>
      <h2 class="aw-title">{{ afterword.title }}</h2>
      <div class="aw-divider"><span>♥</span></div>
      <div class="aw-body">
        <p v-for="(paragraph, i) in afterword.paragraphs" :key="i">{{ paragraph }}</p>
      </div>
      <div class="aw-foot">
        <span class="aw-stamp">后日谈</span>
        <p>原结局不改 · 这只是后来发生的一点点事。</p>
        <button type="button" class="aw-close-btn" @click="emit('close')">收起后日谈</button>
      </div>
    </article>
  </div>
</template>
