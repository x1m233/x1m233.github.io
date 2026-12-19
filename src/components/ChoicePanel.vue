<script setup lang="ts">
const props = defineProps<{
  choices: { text: string; label: string }[];
}>();

const emit = defineEmits<{ (e: 'choose', index: number): void }>();
</script>

<template>
  <div class="choice-panel" @click.stop>
    <div class="choice-eyebrow">YOUR ANSWER</div>
    <div class="choice-title">该你回答了</div>
    <div class="choice-list">
      <button
        v-for="(c, i) in props.choices"
        :key="i"
        class="choice-btn"
        @click.stop="emit('choose', i)"
      >
        <span class="choice-num">{{ String(i + 1).padStart(2, '0') }}</span>
        <span class="choice-text">{{ c.text }}</span>
        <span class="choice-arrow">→</span>
      </button>
    </div>
  </div>
</template>
