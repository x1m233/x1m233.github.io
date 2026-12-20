<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  advance,
  backToTitle,
  bgSrcFor,
  cgSrcFor,
  choose,
  config,
  currentPhase,
  profile,
  state,
  toast,
  ui,
} from '../engine/useGame';
import DialogueBox from './DialogueBox.vue';
import ChoicePanel from './ChoicePanel.vue';
import PhonePanel from './PhonePanel.vue';
import BacklogPanel from './BacklogPanel.vue';

const showMenu = ref(false);
const dialogueRef = ref<any>(null);
const fxShake = ref(false);
const fxFlash = ref(false);

/* 点击牛哥立绘的即时表情反应 */
const pokeExpr = ref<string | null>(null);
const pokeTick = ref(0);
const pokeIndex = ref(0);
const POKE_POOL = [
  'smirk',
  'annoyed',
  'awkward',
  'shock',
  'confused',
  'smile',
  'intense',
  'soft',
  'serious',
  'cold',
  'wronged',
  'defeated',
  'angry',
  'rage',
  'cry',
  'default',
];

let autoTimer: number | undefined;
let shakeTimer: number | undefined;
let flashTimer: number | undefined;

const bgSrc = computed(() => bgSrcFor(state.bg));
const cgSrc = computed(() => cgSrcFor(state.cg));

function displayExpr(cid: string, expr: string): string {
  if (cid === 'niu' && pokeExpr.value) return pokeExpr.value;
  return expr;
}

function spriteKey(cid: string, expr: string): string {
  return cid === 'niu' ? `${displayExpr(cid, expr)}-${pokeTick.value}` : expr;
}

function onSpriteClick(cid: string): void {
  if (cid !== 'niu' || modalVisible()) return;
  const current = pokeExpr.value ?? state.sprites.niu?.expr ?? '';
  let next = current;
  let guard = 0;
  while (next === current && guard < POKE_POOL.length) {
    next = POKE_POOL[pokeIndex.value % POKE_POOL.length];
    pokeIndex.value++;
    guard++;
  }
  pokeExpr.value = next;
  pokeTick.value++;
}

function spriteSrc(cid: string, expr: string): string {
  const ch = config.characters[cid];
  if (!ch) return '';
  return (
    ch.expressions[expr] ??
    (ch.defaultExpr ? ch.expressions[ch.defaultExpr] : undefined) ??
    Object.values(ch.expressions)[0] ??
    ''
  );
}

/* ---------- 自动播放 / 快进 ---------- */

function clearAutoTimer(): void {
  if (autoTimer !== undefined) {
    window.clearTimeout(autoTimer);
    autoTimer = undefined;
  }
}

function scheduleAuto(): void {
  clearAutoTimer();
  if (state.mode !== 'say' || !(state.auto || state.skip)) return;
  const d = dialogueRef.value;
  if (d?.isTyping) return;
  const delay = state.skip ? 55 : profile.settings.autoDelay;
  autoTimer = window.setTimeout(() => {
    if (state.mode === 'say' && (state.auto || state.skip)) {
      const dd = dialogueRef.value;
      if (dd && !dd.isTyping) advance();
    }
  }, delay);
}

function onTyped(): void {
  scheduleAuto();
}

function toggleAuto(): void {
  state.auto = !state.auto;
  if (state.auto) state.skip = false;
  clearAutoTimer();
  if (state.auto) {
    const d = dialogueRef.value;
    if (d && !d.isTyping) scheduleAuto();
  }
}

function toggleSkip(): void {
  state.skip = !state.skip;
  if (state.skip) state.auto = false;
  clearAutoTimer();
  if (state.skip) {
    const d = dialogueRef.value;
    if (d?.isTyping) d.finishTyping();
    else scheduleAuto();
  }
}

watch(
  () => state.mode,
  (m) => {
    if (m !== 'say') clearAutoTimer();
  },
);

watch(
  () => state.current,
  () => {
    clearAutoTimer();
    pokeExpr.value = null;
  },
);

watch(
  () => state.sprites.niu?.expr,
  () => {
    pokeExpr.value = null;
  },
);

/* ---------- 点击推进 ---------- */

function modalVisible(): boolean {
  return showMenu.value || ui.showBacklog || ui.showSaveLoad || ui.showSettings || ui.showGallery || !!state.expansionId;
}

function onScreenClick(): void {
  if (modalVisible()) return;
  if (state.mode !== 'say') return;
  const d = dialogueRef.value;
  if (!d) return;
  if (d.isTyping) {
    d.finishTyping();
    return;
  }
  clearAutoTimer();
  advance();
}

function onKeydown(e: KeyboardEvent): void {
  const el = e.target as HTMLElement | null;
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    onScreenClick();
  } else if (e.code === 'Escape' && showMenu.value) {
    showMenu.value = false;
  }
}

/* ---------- 菜单 ---------- */

function openMenu(): void {
  showMenu.value = true;
}

function openFromMenu(mode: 'save' | 'load'): void {
  showMenu.value = false;
  ui.saveLoadMode = mode;
  ui.showSaveLoad = true;
}

function openBacklog(): void {
  showMenu.value = false;
  ui.showBacklog = true;
}

function openSettings(): void {
  showMenu.value = false;
  ui.showSettings = true;
}

function onExit(): void {
  showMenu.value = false;
  backToTitle();
  toast('进度已自动保存');
}

/* ---------- 心绪面板 ---------- */

const statRows = computed(() =>
  Object.entries(config.vars)
    .filter(([, def]) => !!def.label && def.visible !== false && typeof def.initial === 'number')
    .map(([key, def]) => {
      const raw = Number(state.vars[key] ?? def.initial ?? 0);
      const max = typeof def.max === 'number' && def.max > 0 ? def.max : Math.max(100, raw);
      const clamped = Math.max(0, Math.min(max, raw));
      return {
        key,
        label: def.label as string,
        valueLabel: key === 'evidence_count' ? `${clamped} / ${max}` : String(clamped),
        percent: Math.round((clamped / max) * 100),
      };
    }),
);

const phaseNow = computed(() => currentPhase());

/* ---------- 画面特效 ---------- */

watch(
  () => state.fxSeq,
  () => {
    if (state.fxKind === 'shake') {
      fxShake.value = false;
      window.requestAnimationFrame(() => {
        fxShake.value = true;
        if (shakeTimer !== undefined) window.clearTimeout(shakeTimer);
        shakeTimer = window.setTimeout(() => {
          fxShake.value = false;
        }, 560);
      });
    } else if (state.fxKind === 'flash') {
      fxFlash.value = true;
      if (flashTimer !== undefined) window.clearTimeout(flashTimer);
      flashTimer = window.setTimeout(() => {
        fxFlash.value = false;
      }, 620);
    }
  },
);

onMounted(() => {
  window.addEventListener('keydown', onKeydown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  clearAutoTimer();
  if (shakeTimer !== undefined) window.clearTimeout(shakeTimer);
  if (flashTimer !== undefined) window.clearTimeout(flashTimer);
});
</script>

<template>
  <div class="screen game-screen" :class="{ 'anim-shake': fxShake }" @click="onScreenClick">
    <div class="stage-bg">
      <Transition name="bg">
        <img v-if="bgSrc" :key="state.bg || ''" class="bg-img" :src="bgSrc" alt="" draggable="false" decoding="async" fetchpriority="high" />
        <div v-else key="fallback" class="bg-fallback"></div>
      </Transition>
      <div class="bg-grade"></div>
      <Transition name="fade">
        <img v-if="cgSrc" class="cg-img" :src="cgSrc" alt="" draggable="false" loading="lazy" decoding="async" />
      </Transition>
    </div>

    <div v-show="!state.cg" class="sprites">
      <TransitionGroup name="sprite">
        <div
          v-for="(sp, cid) in state.sprites"
          :key="String(cid)"
          class="sprite"
          :class="['at-' + sp.at, { clickable: String(cid) === 'niu' }]"
          @click.stop="onSpriteClick(String(cid))"
        >
          <img
            :key="spriteKey(String(cid), sp.expr)"
            :src="spriteSrc(String(cid), displayExpr(String(cid), sp.expr))"
            :alt="config.characters[String(cid)]?.name || String(cid)"
            draggable="false"
          />
        </div>
      </TransitionGroup>
    </div>
    <div class="vignette"></div>

    <header class="game-top">
      <button class="round-btn" aria-label="返回标题" title="返回标题" @click.stop="onExit">‹</button>
      <div class="chapter-chip">{{ state.chapter || config.meta.title }}</div>
      <div class="top-actions">
        <button class="pill-btn" :class="{ active: state.auto }" @click.stop="toggleAuto">自动</button>
        <button class="pill-btn" :class="{ active: state.skip }" @click.stop="toggleSkip">快进</button>
        <button class="pill-btn" @click.stop="openMenu">菜单</button>
      </div>
    </header>

    <div v-if="profile.settings.showStats" class="stats-hud">
      <div class="stats-title"><span>牛主任 · 脑内雷达</span><i>LIVE</i></div>
      <div v-for="row in statRows" :key="row.key" class="stats-row" :data-stat="row.key">
        <div class="stats-row-head"><span>{{ row.label }}</span><b>{{ row.valueLabel }}</b></div>
        <div class="stats-bar"><i :style="{ width: row.percent + '%' }"></i></div>
      </div>
      <div v-if="phaseNow" class="stats-phase">当前阶段 · {{ phaseNow.name }}</div>
    </div>

    <div class="dialogue-layer">
      <Transition name="feedback-pop" mode="out-in">
        <div
          v-if="ui.feedback"
          :key="ui.feedback.id"
          class="self-feedback"
          :style="{ '--feedback-accent': ui.feedback.accent }"
          role="status"
          aria-live="polite"
        >
          <div class="sf-head">
            <span class="sf-live"><i></i>牛皓轩 · 脑内护短播报</span>
            <span v-if="ui.feedback.phase" class="sf-phase">{{ ui.feedback.phase }}</span>
          </div>
          <div class="sf-title">{{ ui.feedback.title }}</div>
          <div class="sf-deltas">
            <span v-for="d in ui.feedback.deltas" :key="d.key" :class="{ minus: d.amount < 0 }">
              {{ d.label }} <b>{{ d.amount > 0 ? '+' : '' }}{{ d.amount }}</b>
            </span>
          </div>
        </div>
      </Transition>
      <DialogueBox v-if="state.mode === 'say'" ref="dialogueRef" @typed="onTyped" />
      <ChoicePanel v-else-if="state.mode === 'choice'" :choices="state.choices" @choose="choose" />
    </div>

    <div
      v-if="state.chapterCard && state.mode !== 'choice'"
      :key="state.chapterCard || ''"
      class="chapter-card"
    >
      <div class="chapter-card-inner">
        <div class="chapter-card-line"></div>
        <div class="chapter-card-text">{{ state.chapterCard }}</div>
      </div>
    </div>

    <div v-if="fxFlash" class="flash-overlay"></div>

    <PhonePanel v-if="state.mode === 'phone'" />

    <Transition name="fade">
      <div v-if="showMenu" class="modal-mask" @click.self.stop="showMenu = false">
        <div class="modal-panel menu-panel" @click.stop>
          <div class="modal-head">
            <div>
              <div class="modal-eyebrow">MENU</div>
              <h2 class="modal-title">菜单</h2>
            </div>
            <button class="close-btn" @click.stop="showMenu = false">✕</button>
          </div>
          <div class="menu-grid">
            <button class="menu-item" @click.stop="openFromMenu('save')"><span>存档</span><small>SAVE</small></button>
            <button class="menu-item" @click.stop="openFromMenu('load')"><span>读档</span><small>LOAD</small></button>
            <button class="menu-item" @click.stop="openBacklog"><span>回看</span><small>LOG</small></button>
            <button class="menu-item" @click.stop="openSettings"><span>设置</span><small>SETTINGS</small></button>
          </div>
          <button class="btn btn-ghost menu-exit" @click.stop="onExit">返回标题（进度已自动保存）</button>
        </div>
      </div>
    </Transition>

    <BacklogPanel v-if="ui.showBacklog" />
  </div>
</template>
