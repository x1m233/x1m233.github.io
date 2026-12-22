<script setup lang="ts">
import { removeWatchBullet, state } from '../engine/useGame';
</script>

<template>
  <div class="watch-layer" aria-hidden="true">
    <div
      v-for="b in state.watchBullets"
      :key="b.id"
      class="watch-bullet"
      :class="[`tone-${b.tone}`, `lane-${b.lane}`]"
      :style="{ '--watch-duration': `${b.duration}ms` }"
      @animationend="removeWatchBullet(b.id)"
    >
      <span class="watch-avatar">{{ b.speaker === '小杨' ? '杨' : b.speaker === '阿凯' ? '凯' : '弹' }}</span>
      <b class="watch-speaker">{{ b.speaker }}</b>
      <span class="watch-text">{{ b.text }}</span>
    </div>
  </div>
</template>
