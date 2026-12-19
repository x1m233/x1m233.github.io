<script setup lang="ts">
import { computed, ref } from 'vue';
import { config, profile, ui } from '../engine/useGame';

type TabId = 'endings' | 'cgs' | 'achievements';

const tabs: { id: TabId; label: string }[] = [
  { id: 'endings', label: '结局' },
  { id: 'cgs', label: 'CG' },
  { id: 'achievements', label: '隐藏任务' },
];

const tab = ref<TabId>('endings');

const endingRows = computed(() =>
  config.endings.map((e) => ({ ...e, unlocked: profile.endings.includes(e.id) })),
);
const cgRows = computed(() =>
  Object.entries(config.cgs).map(([id, c]) => ({ id, ...c, unlocked: profile.cgs.includes(id) })),
);
const achRows = computed(() =>
  config.achievements.map((a) => ({ ...a, unlocked: profile.achievements.includes(a.id) })),
);

function kindLabel(kind?: string): string {
  if (kind === 'good') return 'GOOD END';
  if (kind === 'normal') return 'NORMAL END';
  if (kind === 'bad') return 'BAD END';
  if (kind === 'hidden') return 'HIDDEN';
  return 'ENDING';
}

function count(key: TabId): string {
  if (key === 'endings') {
    return `${endingRows.value.filter((r) => r.unlocked).length} / ${endingRows.value.length}`;
  }
  if (key === 'cgs') {
    return `${cgRows.value.filter((r) => r.unlocked).length} / ${cgRows.value.length}`;
  }
  return `${achRows.value.filter((r) => r.unlocked).length} / ${achRows.value.length}`;
}

function close(): void {
  ui.showGallery = false;
}
</script>

<template>
  <div class="modal-mask" @click.self="close">
    <div class="modal-panel gallery-panel" @click.stop>
      <div class="modal-head">
        <div>
          <div class="modal-eyebrow">COLLECTION</div>
          <h2 class="modal-title">收藏图鉴</h2>
        </div>
        <button class="close-btn" @click="close">✕</button>
      </div>

      <div class="tab-row">
        <button
          v-for="t in tabs"
          :key="t.id"
          class="tab-btn"
          :class="{ active: tab === t.id }"
          @click="tab = t.id"
        >
          {{ t.label }}<span class="tab-count">{{ count(t.id) }}</span>
        </button>
      </div>

      <!-- 结局 -->
      <div v-if="tab === 'endings'" class="gallery-list">
        <div
          v-for="e in endingRows"
          :key="e.id"
          class="gallery-item"
          :class="{ locked: !e.unlocked }"
        >
          <div class="gallery-item-top">
            <span class="badge" :class="e.hidden ? 'hidden' : e.kind || 'normal'">
              {{ e.hidden && !e.unlocked ? 'HIDDEN' : kindLabel(e.kind) }}
            </span>
          </div>
          <template v-if="e.unlocked">
            <div class="gallery-title">{{ e.title }}</div>
            <div v-if="e.quote" class="gallery-quote">{{ e.quote }}</div>
            <div v-if="e.desc" class="gallery-desc">{{ e.desc }}</div>
          </template>
          <template v-else>
            <div class="gallery-locked-text">？？？</div>
            <div class="gallery-desc">尚未解锁。</div>
          </template>
        </div>
        <div v-if="endingRows.length === 0" class="empty-hint">还没有结局数据。</div>
      </div>

      <!-- CG -->
      <div v-else-if="tab === 'cgs'" class="gallery-list">
        <div
          v-for="c in cgRows"
          :key="c.id"
          class="gallery-item"
          :class="{ locked: !c.unlocked }"
        >
          <img v-if="c.unlocked" class="cg-thumb" :src="c.src" :alt="c.title" draggable="false" loading="lazy" decoding="async" />
          <div v-else class="cg-locked">？ ？ ？</div>
          <template v-if="c.unlocked">
            <div class="gallery-title">{{ c.title }}</div>
            <div v-if="c.desc" class="gallery-desc">{{ c.desc }}</div>
          </template>
          <template v-else>
            <div class="gallery-locked-text">？？？</div>
            <div class="gallery-desc">尚未解锁。</div>
          </template>
        </div>
        <div v-if="cgRows.length === 0" class="empty-hint">还没有 CG。</div>
      </div>

      <!-- 隐藏任务 -->
      <div v-else class="gallery-list">
        <div
          v-for="a in achRows"
          :key="a.id"
          class="gallery-item"
          :class="{ locked: !a.unlocked }"
        >
          <template v-if="a.unlocked">
            <div class="gallery-item-top"><span class="badge hidden">任务</span></div>
            <div class="gallery-title">{{ a.title }}</div>
            <div v-if="a.desc" class="gallery-desc">{{ a.desc }}</div>
          </template>
          <template v-else>
            <div class="gallery-item-top">
              <span class="badge" :class="a.hidden ? 'hidden' : 'normal'">
                {{ a.hidden ? 'HIDDEN' : 'TASK' }}
              </span>
            </div>
            <div class="gallery-locked-text">{{ a.hidden ? '？？？' : a.title }}</div>
            <div class="gallery-desc">
              {{ a.hidden ? '隐藏任务 · 达成特定条件后解锁。' : '尚未达成。' }}
            </div>
          </template>
        </div>
        <div v-if="achRows.length === 0" class="empty-hint">还没有隐藏任务。</div>
      </div>

      <p class="hint-line gallery-foot">收藏与存档保存在当前浏览器；换设备时用云端存档码接着玩。</p>
    </div>
  </div>
</template>
