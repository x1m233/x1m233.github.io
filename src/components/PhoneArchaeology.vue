<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { audio } from '../engine/audio';
import {
  PHONE_APPS,
  PHONE_CLUE_COUNT,
  findPhoneApp,
  isPhoneClue,
  type ClueBlock,
  type PhoneClue,
} from '../engine/phoneClues';
import { persistProfile, profile, toast } from '../engine/useGame';

const emit = defineEmits<{ (e: 'close'): void }>();

const activeAppId = ref<string | null>(null);
const activeClueId = ref<string | null>(null);
const latestReaction = ref('');
const latestTitle = ref('');
const newlyFound = ref(false);
const screenEl = ref<HTMLElement | null>(null);

const activeApp = computed(() => findPhoneApp(activeAppId.value));
const activeClue = computed<PhoneClue | null>(
  () => activeApp.value?.items.find((item) => item.id === activeClueId.value) ?? null,
);
const foundIds = computed(() => new Set(profile.phoneClues.filter(isPhoneClue)));
const foundCount = computed(() => foundIds.value.size);
const progress = computed(() => Math.round((foundCount.value / PHONE_CLUE_COUNT) * 100));
const allFound = computed(() => foundCount.value === PHONE_CLUE_COUNT);

function appFoundCount(appId: string): number {
  const app = findPhoneApp(appId);
  return app ? app.items.filter((item) => foundIds.value.has(item.id)).length : 0;
}

function scrollScreenTop(): void {
  void nextTick(() => {
    if (screenEl.value) screenEl.value.scrollTop = 0;
  });
}

function openApp(id: string): void {
  activeAppId.value = id;
  activeClueId.value = null;
  newlyFound.value = false;
  audio.playSfx('click');
  scrollScreenTop();
}

function openClue(item: PhoneClue): void {
  const isNew = !profile.phoneClues.includes(item.id);
  if (isNew) {
    profile.phoneClues.push(item.id);
    persistProfile();
    audio.playSfx('chime');
    if (profile.phoneClues.filter(isPhoneClue).length === PHONE_CLUE_COUNT) {
      toast('手机考古 20 / 20 全部找齐！他删了，但没完全删');
    }
  } else {
    audio.playSfx('click');
  }
  newlyFound.value = isNew;
  activeClueId.value = item.id;
  latestTitle.value = item.title;
  latestReaction.value = cleanReaction(item.reaction);
  scrollScreenTop();
}

function goBack(): void {
  audio.playSfx('click');
  if (activeClueId.value) {
    activeClueId.value = null;
    newlyFound.value = false;
  } else if (activeAppId.value) {
    activeAppId.value = null;
  } else {
    emit('close');
  }
  scrollScreenTop();
}

function close(): void {
  emit('close');
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return;
  e.preventDefault();
  goBack();
}

function blockKey(block: ClueBlock, index: number): string {
  return `${block.type}-${index}`;
}

function cleanReaction(text: string): string {
  return text.replace(/^(小杨|阿凯|我)[:：]\s*/, '');
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div class="pa-overlay" @click.self="close">
    <div class="pa-shell" role="dialog" aria-modal="true" aria-label="牛主任的手机考古">
      <header class="pa-head">
        <div class="pa-head-copy">
          <div class="pa-kicker">PHONE ARCHAEOLOGY <i>·</i> v1.4 NEW MODE</div>
          <h2>牛主任的手机考古</h2>
        </div>
        <div class="pa-head-right">
          <div class="pa-head-progress">
            <span>已发现 <b>{{ foundCount }}</b> / {{ PHONE_CLUE_COUNT }}</span>
            <div class="pa-head-bar"><i :style="{ width: progress + '%' }"></i></div>
          </div>
          <button type="button" class="close-btn" aria-label="关闭手机考古" @click="close">✕</button>
        </div>
      </header>

      <div class="pa-body">
        <aside class="pa-aside">
          <div class="pa-side-badge"><span>v1.4</span> 独立支线玩法</div>
          <h3>{{ activeClue ? '你又翻到了一条。' : activeApp ? activeApp.name : '他以为删干净了。' }}</h3>
          <p class="pa-lead">
            备忘录、小号草稿、兄弟群、搜索记录、回收站……<b>8 个 App，20 条线索</b>，全在这部没锁屏的手机里。
          </p>
          <ol class="pa-howto">
            <li><b>01</b><span>在手机桌面选一个 App</span></li>
            <li><b>02</b><span>点开里面的线索，自动收录</span></li>
            <li><b>03</b><span>看小杨在考古笔记里拆穿他</span></li>
          </ol>

          <div class="pa-latest" :class="{ 'is-empty': !latestReaction }">
            <div class="pa-latest-head"><span class="pa-latest-avatar">杨</span><label>小杨的考古笔记</label><i v-if="latestReaction">LATEST</i></div>
            <strong v-if="latestReaction">{{ latestTitle }}</strong>
            <p>{{ latestReaction || '先随便点开一个 App。他现在还不知道。' }}</p>
          </div>

          <div v-if="allFound" class="pa-complete">
            <span class="pa-complete-stamp">齐</span>
            <div><b>20 / 20 · 全部找齐</b><small>他删了，但没完全删。手机考古大师，就是你。</small></div>
          </div>
          <p class="pa-safe">原剧情、变量、结局与旧存档完全不受影响；找到的线索永久保存在本机。</p>
        </aside>

        <div class="pa-phone-wrap">
          <div
            class="pa-phone"
            :style="{ '--pa-accent': activeApp?.accent || '#ffd08a', '--pa-accent2': activeApp?.accent2 || '#ff7d9a' }"
          >
            <div class="pa-notch" aria-hidden="true"></div>
            <div class="pa-status" aria-hidden="true">
              <span>23:12</span>
              <span class="pa-status-icons">5G <i></i><i></i><i></i> 88%</span>
            </div>

            <div ref="screenEl" class="pa-screen">
              <!-- 桌面 -->
              <template v-if="!activeApp">
                <div class="pa-home-widget">
                  <div class="pa-widget-top"><span class="pa-widget-avatar">牛</span><div><b>轩少不emo</b><small>暂无个性签名 · 他觉得这样很神秘</small></div></div>
                  <p>今日运势：<b>她心里有我</b></p>
                  <div class="pa-widget-bar"><i></i></div>
                  <small>脑补电量 99% · 现实信号 1%</small>
                </div>
                <div class="pa-home-label"><span>他的 App</span><small>点开看看</small></div>
                <div class="pa-app-grid">
                  <button
                    v-for="app in PHONE_APPS"
                    :key="app.id"
                    type="button"
                    class="pa-app-btn"
                    :data-app="app.id"
                    :style="{ '--app-accent': app.accent, '--app-accent2': app.accent2 }"
                    @click="openApp(app.id)"
                  >
                    <span class="pa-app-icon">{{ app.icon }}</span>
                    <span class="pa-app-name">{{ app.name }}</span>
                    <small :class="{ 'is-done': appFoundCount(app.id) === app.items.length }">{{ appFoundCount(app.id) }} / {{ app.items.length }}</small>
                  </button>
                </div>
                <p class="pa-home-hint">没有锁屏密码。毕竟他觉得没人敢翻。</p>
              </template>

              <!-- App 列表 -->
              <template v-else-if="activeApp && !activeClue">
                <div class="pa-app-head">
                  <button type="button" class="pa-back" aria-label="返回手机桌面" @click="goBack">‹</button>
                  <div class="pa-app-heading"><b>{{ activeApp.name }}</b><small>{{ activeApp.subtitle }}</small></div>
                  <span class="pa-app-count">{{ appFoundCount(activeApp.id) }} / {{ activeApp.items.length }}</span>
                </div>
                <div class="pa-clue-list">
                  <button
                    v-for="item in activeApp.items"
                    :key="item.id"
                    type="button"
                    class="pa-clue-row"
                    :class="{ 'is-found': foundIds.has(item.id) }"
                    :data-clue="item.id"
                    @click="openClue(item)"
                  >
                    <span class="pa-clue-dot">{{ foundIds.has(item.id) ? '✓' : '!' }}</span>
                    <span class="pa-clue-copy"><b>{{ item.title }}</b><small>{{ item.subtitle }}</small></span>
                    <span class="pa-clue-arrow">{{ foundIds.has(item.id) ? '已收录' : '查看' }} ›</span>
                  </button>
                </div>
                <p class="pa-list-hint">每点开一条就会自动收录，重复查看不会重复计数。</p>
              </template>

              <!-- 线索详情 -->
              <template v-else-if="activeApp && activeClue">
                <div class="pa-detail-head">
                  <button type="button" class="pa-back" aria-label="返回线索列表" @click="goBack">‹</button>
                  <span>{{ activeApp.name }}</span>
                  <em v-if="newlyFound" class="pa-new-stamp">NEW · 新收录</em>
                  <em v-else class="pa-old-stamp">已收录</em>
                </div>
                <div class="pa-detail-title">
                  <h4>{{ activeClue.title }}</h4>
                  <small>{{ activeClue.subtitle }}</small>
                </div>
                <div class="pa-blocks">
                  <template v-for="(block, i) in activeClue.blocks" :key="blockKey(block, i)">
                    <div v-if="block.type === 'text'" class="pa-block-text">
                      <label v-if="block.label">{{ block.label }}</label>
                      <p>{{ block.text }}</p>
                    </div>
                    <div v-else-if="block.type === 'bubble'" class="pa-bubble-row" :class="{ mine: block.mine }">
                      <span class="pa-bubble-from">{{ block.from }}</span>
                      <p>{{ block.text }}</p>
                    </div>
                    <div v-else-if="block.type === 'query'" class="pa-query">
                      <span class="pa-query-icon">搜</span><p>{{ block.text }}</p><small v-if="block.time">{{ block.time }}</small>
                    </div>
                    <div v-else-if="block.type === 'stat'" class="pa-stat">
                      <span>{{ block.label }}</span><b>{{ block.value }}</b>
                    </div>
                    <figure v-else-if="block.type === 'image'" class="pa-figure">
                      <img :src="block.src" alt="" draggable="false" />
                      <figcaption v-if="block.caption">{{ block.caption }}</figcaption>
                    </figure>
                  </template>
                </div>
                <div class="pa-reaction">
                  <div class="pa-reaction-head"><span>杨</span><b>小杨 · 考古笔记</b></div>
                  <p>{{ cleanReaction(activeClue.reaction) }}</p>
                </div>
                <button type="button" class="pa-back-app-btn" @click="goBack">← 继续翻 {{ activeApp.name }}</button>
              </template>
            </div>

            <div class="pa-home-indicator" aria-hidden="true"></div>
          </div>
          <div class="pa-phone-shadow" aria-hidden="true"></div>
        </div>
      </div>

      <footer class="pa-foot">
        <span>{{ activeClue ? '已自动收录到考古笔记' : activeApp ? '点一条线索，看小杨怎么吐槽' : '先选一个 App，开始翻他的手机' }}</span>
        <button type="button" @click="close">收起手机</button>
      </footer>
    </div>
  </div>
</template>
