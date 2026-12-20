<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { EXPANSIONS, type ExpansionDef } from '../engine/expansions';
import { closeExpansionHub, openExpansionFromHub, profile } from '../engine/useGame';

const seen = computed(() => new Set(profile.expansions.filter((id) => EXPANSIONS.some((e) => e.id === id))));
const unlockedCount = computed(() => seen.value.size);

function open(def: ExpansionDef): void {
  openExpansionFromHub(def.id);
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault();
    closeExpansionHub();
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div class="expansion-hub-mask" @click.self="closeExpansionHub">
    <div class="expansion-hub-panel" role="dialog" aria-modal="true" aria-label="番外扩展包：牛主任的互联网现场">
      <div class="expansion-hub-head">
        <div>
          <div class="modal-eyebrow">EXPANSION PACK · 番外扩展包</div>
          <h2 class="expansion-hub-title">牛主任的互联网现场</h2>
          <p class="expansion-hub-sub">3 段真实影像，已经插回原剧情对应节点。已通关也可以从这里直接看，不用重走主线。</p>
        </div>
        <button class="close-btn" type="button" aria-label="关闭扩展包" @click="closeExpansionHub">✕</button>
      </div>

      <div class="expansion-hub-progress">
        <span><i></i>已解锁 {{ unlockedCount }} / {{ EXPANSIONS.length }}</span>
        <small>原剧情与 10 个结局保持不变 · 旧存档兼容</small>
      </div>

      <div class="expansion-hub-list">
        <button
          v-for="def in EXPANSIONS"
          :key="def.id"
          type="button"
          class="hub-card"
          :class="[`is-${def.id}`, { 'is-seen': seen.has(def.id) }]"
          :style="{ '--hub-accent': def.accent, '--hub-soft': def.accentSoft }"
          @click="open(def)"
        >
          <span class="hub-thumb">
            <img :src="def.poster" alt="" draggable="false" loading="lazy" decoding="async" />
            <span class="hub-num">NO.{{ String(def.order).padStart(2, '0') }}</span>
            <span class="hub-play">▶</span>
            <span v-if="!seen.has(def.id)" class="hub-new">NEW</span>
            <span v-else class="hub-seen">已解锁 · 可重看</span>
          </span>
          <span class="hub-info">
            <span class="hub-meta">{{ def.chapter }} · {{ def.subtitle }}</span>
            <strong class="hub-title">{{ def.title }}</strong>
            <span class="hub-blurb">{{ def.hubBlurb }}</span>
            <span v-if="def.caption" class="hub-caption"><em>原文案</em>{{ def.caption }}</span>
            <span v-else class="hub-caption is-empty"><em>原文案</em>（原帖未配文案）</span>
            <span class="hub-cta">打开原帖影像 <i>→</i></span>
          </span>
        </button>
      </div>

      <p class="expansion-hub-foot">
        <span>篮球原片 14″ 全片</span><i>·</i><span>深夜原声 15″</span><i>·</i><span>音游高难片段 12″</span><i>·</i><span>播放时自动压低背景音乐</span>
      </p>
    </div>
  </div>
</template>
