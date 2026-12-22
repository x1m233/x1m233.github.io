<script setup lang="ts">
import { computed, ref } from 'vue';
import { config, openExpansionHub, profile, ui } from '../engine/useGame';
import { AFTERWORDS } from '../engine/afterwords';
import { EXAM_SIZE, getExamGrade } from '../engine/niuExam';
import { QUOTE_COLLECTION } from '../engine/quotes';
import { serverFeaturesEnabled } from '../engine/runtime';
import AfterwordModal from './AfterwordModal.vue';

type TabId = 'endings' | 'cgs' | 'achievements' | 'quotes' | 'afterwords';

const tabs: { id: TabId; label: string }[] = [
  { id: 'endings', label: '结局' },
  { id: 'cgs', label: 'CG' },
  { id: 'achievements', label: '隐藏任务' },
  { id: 'quotes', label: '牛言牛语' },
  { id: 'afterwords', label: '后日谈' },
];

const ROUTE_ORDER = ['暧昧线', '恋爱线', '拒绝线', '养鱼线', '兄弟线', '吃瓜线', '隐藏线'];

const tab = ref<TabId>('endings');
const activeRoute = ref('all');
const selectedAfterwordId = ref<string | null>(null);

const endingRows = computed(() =>
  config.endings.map((e) => ({
    ...e,
    route: e.route || '其他',
    unlocked: profile.endings.includes(e.id),
  })),
);
const routeGroups = computed(() => {
  const names = Array.from(new Set(endingRows.value.map((e) => e.route)));
  names.sort((a, b) => {
    const ai = ROUTE_ORDER.indexOf(a);
    const bi = ROUTE_ORDER.indexOf(b);
    return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
  });
  return names.map((route) => {
    const items = endingRows.value.filter((e) => e.route === route);
    return {
      route,
      total: items.length,
      unlocked: items.filter((e) => e.unlocked).length,
    };
  });
});
const filteredEndingRows = computed(() =>
  activeRoute.value === 'all'
    ? endingRows.value
    : endingRows.value.filter((e) => e.route === activeRoute.value),
);
const cgRows = computed(() =>
  Object.entries(config.cgs).map(([id, c]) => ({ id, ...c, unlocked: profile.cgs.includes(id) })),
);
const achRows = computed(() =>
  config.achievements.map((a) => ({ ...a, unlocked: profile.achievements.includes(a.id) })),
);
const quoteRows = computed(() =>
  QUOTE_COLLECTION.map((q) => ({ ...q, unlocked: profile.quotes.includes(q.id) })),
);
const endingUnlockedCount = computed(() => endingRows.value.filter((e) => e.unlocked).length);
const afterwordRows = computed(() =>
  AFTERWORDS.map((a, idx) => {
    const ending = config.endings.find((e) => e.id === a.endingId);
    return {
      ...a,
      code: `ENDING ${String(idx + 1).padStart(2, '0')}`,
      endingTitle: ending?.title || a.endingId,
      unlocked: profile.endings.includes(a.endingId),
    };
  }),
);
const examUnlocked = computed(() => endingUnlockedCount.value > 0);
const examGrade = computed(() => (profile.examAttempts > 0 ? getExamGrade(profile.examBest, EXAM_SIZE) : null));

function kindLabel(kind?: string): string {
  if (kind === 'good') return 'GOOD END';
  if (kind === 'normal') return 'NORMAL END';
  if (kind === 'bad') return 'BAD END';
  if (kind === 'hidden') return 'HIDDEN';
  return 'ENDING';
}

function count(key: TabId): string {
  if (key === 'endings') return `${endingUnlockedCount.value} / ${endingRows.value.length}`;
  if (key === 'cgs') return `${cgRows.value.filter((r) => r.unlocked).length} / ${cgRows.value.length}`;
  if (key === 'achievements') return `${achRows.value.filter((r) => r.unlocked).length} / ${achRows.value.length}`;
  if (key === 'quotes') return `${quoteRows.value.filter((r) => r.unlocked).length} / ${quoteRows.value.length}`;
  return `${afterwordRows.value.filter((r) => r.unlocked).length} / ${afterwordRows.value.length}`;
}

function close(): void {
  ui.showGallery = false;
}

function openExpansion(): void {
  openExpansionHub();
}

function openExam(): void {
  if (!examUnlocked.value) return;
  ui.showExam = true;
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

      <button
        class="gallery-exam-entry"
        :class="{ 'is-locked': !examUnlocked }"
        type="button"
        :disabled="!examUnlocked"
        @click="openExam"
      >
        <span class="gallery-exam-seal">考</span>
        <span class="gallery-exp-copy">
          <b>牛学水平测试 <em>v1.3 NEW</em></b>
          <small v-if="examUnlocked">
            {{
              profile.examAttempts > 0
                ? `历史最佳 ${profile.examBest}/${EXAM_SIZE} · ${examGrade?.title}`
                : '12 题随机抽 · 成绩诊断书 + 错题本解析'
            }}
          </small>
          <small v-else>先通关任意一个结局，再来参加牛学考试</small>
        </span>
        <span class="gallery-exp-arrow" aria-hidden="true">{{ examUnlocked ? '▶' : '锁' }}</span>
      </button>

      <button class="gallery-expansion-entry" type="button" @click="openExpansion">
        <span class="gallery-exp-flag">NEW</span>
        <span class="gallery-exp-copy">
          <b>番外扩展包 · 牛主任的互联网现场</b>
          <small>3 段真实影像 · 已通关也能直接看</small>
        </span>
        <span class="gallery-exp-arrow" aria-hidden="true">▶</span>
      </button>

      <!-- 结局：路线线索图 + 未解锁提示 -->
      <div v-if="tab === 'endings'" class="gallery-endings-wrap">
        <div class="route-map">
          <div class="route-map-head">
            <span>ENDING MAP · 结局线索图</span>
            <small>点路线筛选</small>
          </div>
          <div class="route-chips">
            <button
              type="button"
              class="route-chip"
              :class="{ active: activeRoute === 'all' }"
              @click="activeRoute = 'all'"
            >
              <span>全部路线</span><b>{{ endingUnlockedCount }}/{{ endingRows.length }}</b>
            </button>
            <button
              v-for="g in routeGroups"
              :key="g.route"
              type="button"
              class="route-chip"
              :class="{ active: activeRoute === g.route, done: g.unlocked >= g.total }"
              @click="activeRoute = g.route"
            >
              <span>{{ g.route }}</span><b>{{ g.unlocked }}/{{ g.total }}</b><i v-if="g.unlocked >= g.total">✓</i>
            </button>
          </div>
          <p class="route-map-tip">每条路都通向牛主任的不同下场。未解锁的结局先看「线索」。</p>
        </div>

        <div class="gallery-list">
          <div
            v-for="e in filteredEndingRows"
            :key="e.id"
            class="gallery-item ending-gallery-item"
            :class="{ locked: !e.unlocked }"
          >
            <div class="gallery-item-top">
              <span class="badge" :class="e.hidden ? 'hidden' : e.kind || 'normal'">
                {{ e.hidden && !e.unlocked ? 'HIDDEN' : kindLabel(e.kind) }}
              </span>
              <span class="route-tag">{{ e.route }}</span>
            </div>
            <template v-if="e.unlocked">
              <div class="gallery-title">{{ e.title }}</div>
              <div v-if="e.quote" class="gallery-quote">{{ e.quote }}</div>
              <div v-if="e.desc" class="gallery-desc">{{ e.desc }}</div>
              <button type="button" class="ending-afterword-link" @click="selectedAfterwordId = e.id">阅读后日谈 <span>→</span></button>
            </template>
            <template v-else>
              <div class="gallery-locked-text">？？？</div>
              <div class="ending-clue"><em>线索</em>{{ e.hint || '继续选择，牛主任会给你答案。' }}</div>
            </template>
          </div>
          <div v-if="filteredEndingRows.length === 0" class="empty-hint">还没有结局数据。</div>
        </div>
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
      <div v-else-if="tab === 'achievements'" class="gallery-list">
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

      <!-- 名场面 / 牛言牛语 -->
      <div v-else-if="tab === 'quotes'" class="gallery-list quote-gallery-list">
        <div class="quote-intro">
          <span>牛言牛语 · 名场面收录</span>
          <small>在剧情或手机里亲眼看到那句话，就会自动收进这里。</small>
        </div>
        <div
          v-for="(q, idx) in quoteRows"
          :key="q.id"
          class="gallery-item quote-item"
          :class="{ locked: !q.unlocked }"
        >
          <div class="gallery-item-top">
            <span class="badge" :class="q.unlocked ? 'normal' : 'hidden'">NO. {{ String(idx + 1).padStart(2, '0') }}</span>
            <span v-if="q.unlocked" class="quote-source">{{ q.source }}</span>
          </div>
          <template v-if="q.unlocked">
            <div class="quote-text">{{ q.quote }}</div>
            <div class="quote-stamp">已收录 · 牛主任语录</div>
          </template>
          <template v-else>
            <div class="gallery-locked-text">？？？</div>
            <div class="ending-clue"><em>线索</em>{{ q.hint }}</div>
          </template>
        </div>
      </div>

      <!-- 结局后日谈 -->
      <div v-else class="gallery-list afterword-gallery-list">
        <div class="afterword-intro">
          <span>结局后日谈 · 后来呢</span>
          <small>打通对应结局就解锁一小段后续。老玩家直接读，不用重走主线；原结局不变。</small>
        </div>
        <button
          v-for="a in afterwordRows"
          :key="a.endingId"
          type="button"
          class="afterword-card"
          :class="{ locked: !a.unlocked }"
          :disabled="!a.unlocked"
          :style="{ '--aw-accent': a.accent }"
          @click="a.unlocked && (selectedAfterwordId = a.endingId)"
        >
          <span class="aw-card-no">{{ a.code }}</span>
          <template v-if="a.unlocked">
            <b class="aw-card-title">{{ a.title }}</b>
            <small>{{ a.endingTitle }} · {{ a.time }}</small>
            <span class="aw-card-read">阅读后日谈 <i>→</i></span>
          </template>
          <template v-else>
            <b class="aw-card-title is-locked">？？？</b>
            <small>达成 {{ a.code }} 后解锁这段后来</small>
            <span class="aw-card-read is-locked">尚未解锁</span>
          </template>
        </button>
      </div>

      <p class="hint-line gallery-foot">
        {{
          serverFeaturesEnabled
            ? '收藏与存档保存在当前浏览器；换设备时用云端存档码接着玩。'
            : '收藏与存档保存在当前浏览器；GitHub Pages 静态版不提供跨设备存档码。'
        }}
      </p>
    </div>
    <AfterwordModal v-if="selectedAfterwordId" :ending-id="selectedAfterwordId" @close="selectedAfterwordId = null" />
  </div>
</template>
