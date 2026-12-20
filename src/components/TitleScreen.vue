<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import { config, continueGame, openExpansionHub, profile, startNew, ui } from '../engine/useGame';
import { audio } from '../engine/audio';
import { loadAuto } from '../engine/storage';
import type { OpeningPhase } from '../engine/opening';

const props = defineProps<{
  introActive?: boolean;
  introPhase?: OpeningPhase;
  introAssetsReady?: boolean;
}>();

const hasSave = ref(false);
const nameInput = ref('');
const nameInputEl = ref<HTMLInputElement | null>(null);
const titleChars = computed(() => Array.from(config.meta.title || '牛之恋'));
const totalEndings = computed(() => config.endings.length);
const endingCount = computed(() => {
  const known = new Set(config.endings.map((e) => e.id));
  return new Set(profile.endings.filter((id) => known.has(id))).size;
});

onMounted(() => {
  hasSave.value = loadAuto() !== null;
  if (!props.introActive) {
    // 无开场直接进大厅（本会话已看过/减少动态）：自动尝试播放，拦截时第一次点击解锁。
    audio.playBgm('title');
  }
});

// 开场期间先让出带宽给开场真实素材；关键素材就绪后由 OpeningIntro 通知再挂载标题大图。
const warmTitleAssets = computed(() => !props.introActive || !!props.introAssetsReady);

const bridgeClass = computed(() => {
  if (!props.introActive) return '';
  if (props.introPhase === 'title') return 'intro-title-only intro-title-center';
  if (props.introPhase === 'flight') return 'intro-title-only intro-in-flight';
  if (props.introPhase === 'landed') return 'intro-title-only intro-in-flight intro-landed';
  // 开场覆盖期间让标题页完全退出绘制与动画调度，只保留 DOM 供稍后精确测量字标。
  return 'intro-undercover';
});

function onStartClick(): void {
  audio.unlock();
  nameInput.value = profile.name || '';
  ui.showNamePrompt = true;
  nextTick(() => {
    window.setTimeout(() => nameInputEl.value?.focus(), 120);
  });
}

function confirmName(): void {
  audio.unlock();
  startNew(nameInput.value);
}

function cancelName(): void {
  ui.showNamePrompt = false;
}

function onContinue(): void {
  audio.unlock();
  if (!continueGame()) hasSave.value = false;
}

function openGallery(): void {
  audio.unlock();
  ui.showGallery = true;
}

function openSettings(): void {
  audio.unlock();
  ui.showSettings = true;
}

function openLoad(): void {
  audio.unlock();
  ui.saveLoadMode = 'load';
  ui.showSaveLoad = true;
}

function onExpansionClick(): void {
  audio.unlock();
  openExpansionHub();
}
</script>

<template>
  <div class="screen title-screen e-title" :class="bridgeClass">
    <!-- 背景氛围 -->
    <div class="e-bg" aria-hidden="true">
      <div class="e-glow"></div>
      <div class="e-big-heart">♥</div>
      <span class="e-petal p1"></span>
      <span class="e-petal p2"></span>
      <span class="e-petal p3"></span>
      <span class="e-petal p4"></span>
    </div>

    <header class="e-top">
      <div class="e-brand">MOO · CAMPUS STORY</div>
      <div class="e-tag">乙女游戏 · 校园心动篇 <b>／ CASE 0520</b></div>
    </header>

    <section class="e-copy">
      <div class="e-eyebrow"><i></i>乙女游戏 · 校园心动篇章</div>
      <h1 class="e-title-main" :aria-label="config.meta.title || '牛之恋'">
        <span
          v-for="(ch, i) in titleChars"
          :key="i"
          :class="i === 0 ? 'e-t-niu' : i === titleChars.length - 1 ? 'e-t-lian' : 'e-t-zhi'"
          >{{ ch }}</span
        >
        <span class="e-title-dot">✦</span>
      </h1>
      <div class="e-subrow">
        <span class="e-rule"></span>
        <span class="e-subtitle">{{ config.meta.subtitle || '校园心动物语' }}</span>
        <span class="e-rule"></span>
      </div>
      <p class="e-tagline">——他说是心动，你说是不熟。</p>
      <p class="e-lede">你只是顺手帮他捡了个球，他连孩子名字都快想好了。<br /><b>欢迎来到他的个人脑补剧场。</b></p>

      <nav class="e-menu" aria-label="主菜单">
        <button class="e-btn-start" type="button" @click="onStartClick">
          <span>开始新故事</span><small>从序章开始</small>
        </button>
        <button class="e-btn-continue" type="button" :disabled="!hasSave" @click="onContinue">
          <span>继续游戏</span><small>{{ hasSave ? '继续上次进度' : '暂无存档' }}</small>
        </button>
        <button class="e-dlc-launch" type="button" @click="onExpansionClick">
          <span class="e-dlc-flag">NEW · 番外扩展包</span>
          <span class="e-dlc-copy">
            <b>牛主任的互联网现场</b>
            <small>3 段真实影像 · 已通关也能直接看</small>
          </span>
          <span class="e-dlc-arrow" aria-hidden="true">▶</span>
        </button>
        <div class="e-mini-links">
          <button type="button" @click="openLoad">读档</button><i>·</i>
          <button type="button" @click="openGallery">结局图鉴</button><i>·</i>
          <button type="button" @click="openSettings">设置</button>
        </div>
        <div class="e-progress">已解锁结局 <b>{{ endingCount }}</b> / {{ totalEndings }}</div>
      </nav>
    </section>

    <section class="e-visual" aria-hidden="true">
      <div class="e-rose-glow"></div>
      <div class="e-halo"></div>
      <span class="e-heart h1">♥</span><span class="e-heart h2">♥</span><span class="e-heart h3">♥</span
      ><span class="e-heart h4">♥</span><span class="e-heart h5">♥</span>

      <div class="e-dossier">
        <div class="e-d-head"><span class="e-seal">证</span>黑料相册<b>05 / 05</b></div>
        <div class="e-d-row">兄弟群吹牛截图</div>
        <div class="e-d-row">多线聊骚 · “在吗睡了吗”</div>
        <div class="e-d-row">小号意淫日记 · 轩少不emo</div>
        <div class="e-d-row">破防嘴臭 · “给脸不要脸”</div>
        <div class="e-d-foot">全部到齐，可以照镜子了。</div>
      </div>

      <div class="e-frame-wrap">
        <div class="e-ribbon">自封男主角<b>·</b>牛皓轩</div>
        <div class="e-frame">
          <div class="e-frame-inner">
            <img v-if="warmTitleAssets" src="/assets/images/title/e_hero.webp" alt="" draggable="false" fetchpriority="high" decoding="async" />
            <span class="e-corner-star cs1">✦</span><span class="e-corner-star cs2">♡</span
            ><span class="e-corner-star cs3">✧</span>
            <div class="e-frame-caption">
              <div class="e-quote">“她说让我继续追。”</div>
              <span class="e-by">—— 牛皓轩 · 自我攻略第 37 天</span>
            </div>
          </div>
        </div>
      </div>

      <div class="e-mini-polaroid">
        <img v-if="warmTitleAssets" src="/assets/images/title/e_polaroid.webp" alt="" draggable="false" loading="lazy" decoding="async" /><span>第 1 天</span>
      </div>

      <div class="e-progress-card">
        <div class="e-pt"><span>他的恋爱进度</span><b>99%</b></div>
        <div class="e-bar"><i></i></div>
        <div class="e-p2"><span>她的实际态度</span><b>不熟</b></div>
      </div>

      <div class="e-bubble b1">？</div>
      <div class="e-bubble b2 alt">没绷住</div>
      <div class="e-bubble b3">谁问你了</div>
      <div class="e-bubble b4">牛主任又开始了</div>
    </section>

    <!-- 起名弹窗：沿用原逻辑，皮肤改成 E 的酒红玫瑰金 -->
    <Transition name="fade">
      <div v-if="ui.showNamePrompt" class="modal-mask" @click.self="cancelName">
        <form class="modal-panel name-panel" @submit.prevent="confirmName" @click.stop>
          <div class="modal-eyebrow">PLAYER</div>
          <h2 class="modal-title">你叫什么名字？</h2>
          <p class="modal-desc">
            这个名字会出现在{{ config.characters[config.lead || '']?.name || '他' }}的台词里。每一局都可以重新输入。
          </p>
          <input
            ref="nameInputEl"
            v-model="nameInput"
            class="text-input"
            type="text"
            maxlength="12"
            :placeholder="config.player.defaultName"
            autocomplete="off"
            enterkeyhint="done"
          />
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" @click="cancelName">再想想</button>
            <button type="submit" class="btn btn-primary">就叫这个名字</button>
          </div>
        </form>
      </div>
    </Transition>
  </div>
</template>

<style>
/* ============================================================
   正式版标题页 · 方案 E「A+B 混血 · 甜皮烂芯黑红版」
   所有选择器都以 .e-title / .e-* 命名，避免影响游戏内界面
   ============================================================ */

.title-screen.e-title {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  isolation: isolate;
  container-type: inline-size;
  cursor: default;
  color: #fff1e5;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB',
    'Microsoft YaHei UI', 'Microsoft YaHei', 'Noto Sans SC', sans-serif;
  background:
    radial-gradient(48% 70% at 80% 44%, rgba(128, 29, 55, 0.58) 0%, rgba(87, 18, 37, 0.32) 38%, rgba(19, 7, 13, 0) 72%),
    radial-gradient(40% 54% at 8% 2%, rgba(107, 25, 50, 0.42) 0%, rgba(19, 7, 13, 0) 72%),
    radial-gradient(42% 48% at 52% 108%, rgba(228, 114, 130, 0.18) 0%, rgba(19, 7, 13, 0) 70%),
    linear-gradient(124deg, #100509 0%, #190911 44%, #2b0d1a 100%);
}

/* 细金网点 */
.title-screen.e-title::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  opacity: 0.55;
  background-image: radial-gradient(rgba(246, 214, 174, 0.16) 1px, transparent 1.25px);
  background-size: 7px 7px;
  mask-image: linear-gradient(105deg, rgba(0, 0, 0, 0.15), #000 58%, rgba(0, 0, 0, 0.45));
  -webkit-mask-image: linear-gradient(105deg, rgba(0, 0, 0, 0.15), #000 58%, rgba(0, 0, 0, 0.45));
}

/* 纸感颗粒 */
.title-screen.e-title::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 40;
  pointer-events: none;
  opacity: 0.24;
  mix-blend-mode: soft-light;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.65'/%3E%3C/svg%3E");
}

.e-title .e-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.e-title .e-glow {
  position: absolute;
  right: -8%;
  top: -16%;
  width: 58%;
  height: 84%;
  border-radius: 50%;
  background: radial-gradient(ellipse at center, rgba(255, 142, 164, 0.28) 0%, rgba(228, 79, 116, 0.15) 34%, rgba(19, 7, 13, 0) 70%);
  filter: blur(18px);
}

.e-title .e-big-heart {
  position: absolute;
  right: 16%;
  top: 6%;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 72vh;
  line-height: 1;
  color: rgba(255, 127, 156, 0.055);
  transform: rotate(-8deg);
  pointer-events: none;
  user-select: none;
}

.e-title .e-petal {
  position: absolute;
  width: 13px;
  height: 19px;
  border-radius: 70% 0 70% 0;
  background: linear-gradient(135deg, #ffb1a6, #d45b78);
  opacity: 0.55;
  animation: e-drift 8s ease-in-out infinite alternate;
}

.e-title .e-petal.p1 { top: 13%; left: 45%; transform: rotate(30deg); }
.e-title .e-petal.p2 { top: 74%; left: 6%; transform: rotate(-18deg); width: 10px; height: 15px; opacity: 0.45; animation-delay: -2s; }
.e-title .e-petal.p3 { top: 9%; right: 6%; transform: rotate(65deg); width: 11px; height: 16px; opacity: 0.6; animation-delay: -4s; }
.e-title .e-petal.p4 { top: 84%; right: 32%; transform: rotate(115deg); width: 8px; height: 12px; opacity: 0.45; animation-delay: -1s; }

@keyframes e-drift {
  from { translate: 0 0; }
  to { translate: 9px -11px; }
}

.e-title .e-top {
  position: absolute;
  left: 6.6%;
  right: 5.2%;
  top: 4.7%;
  z-index: 30;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.32em;
  color: #b48d96;
}

.e-title .e-brand {
  display: inline-flex;
  align-items: center;
  gap: 11px;
}

.e-title .e-brand::before {
  content: '';
  width: 8px;
  height: 8px;
  border: 1px solid #e4b276;
  transform: rotate(45deg);
  display: inline-block;
  box-shadow: 0 0 0 3px rgba(228, 178, 118, 0.12);
}

.e-title .e-tag {
  color: #c7a3ab;
  letter-spacing: 0.22em;
  font-weight: 600;
  white-space: nowrap;
}

.e-title .e-tag b {
  color: #f6d6ae;
  font-weight: 700;
  letter-spacing: 0.12em;
  margin-left: 6px;
}

.e-title .e-copy {
  position: absolute;
  left: 6.6%;
  top: 11.7%;
  z-index: 10;
  width: 47cqw;
  max-width: 640px;
}

.e-title .e-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 14px 6px 12px;
  border-radius: 999px;
  background: rgba(255, 241, 229, 0.055);
  border: 1px solid rgba(228, 178, 118, 0.36);
  color: #f3d8d8;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.19em;
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.e-title .e-eyebrow i {
  width: 6px;
  height: 6px;
  border-radius: 50% 50% 50% 0;
  background: #ff7f9c;
  transform: rotate(-45deg);
  display: inline-block;
  box-shadow: 0 0 8px rgba(255, 127, 156, 0.8);
}

.e-title .e-title-main {
  display: flex;
  align-items: baseline;
  margin: 2.1% 0 0 -0.06em;
  font-weight: 900;
  line-height: 0.82;
  white-space: nowrap;
  user-select: none;
}

.e-title .e-t-niu {
  font-family: 'Microsoft YaHei UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif;
  font-weight: 900;
  letter-spacing: -0.075em;
  font-size: clamp(122px, 14.3cqw, 210px);
  color: transparent;
  -webkit-background-clip: text;
  background-clip: text;
  background-image: linear-gradient(160deg, #fffaf2 0%, #ffe5d7 38%, #f3b4b9 76%, #e8869a 100%);
  filter: drop-shadow(0 10px 34px rgba(0, 0, 0, 0.55)) drop-shadow(4px 4px 0 rgba(228, 79, 116, 0.72));
  position: relative;
  z-index: 1;
}

.e-title .e-t-zhi,
.e-title .e-t-lian {
  font-family: 'KaiTi', 'STKaiti', 'Kaiti SC', 'STSong', 'Songti SC', 'Microsoft YaHei', serif;
  font-weight: 700;
  font-size: clamp(78px, 9.2cqw, 138px);
  letter-spacing: -0.02em;
  color: transparent;
  -webkit-background-clip: text;
  background-clip: text;
  background-image: linear-gradient(150deg, #ffe7cc 0%, #ffb1a6 35%, #ff7894 72%, #e4577a 100%);
  filter: drop-shadow(0 6px 22px rgba(228, 79, 116, 0.35));
  margin-left: -0.045em;
  transform: translateY(-0.06em);
  position: relative;
  z-index: 0;
}

.e-title .e-t-lian { margin-left: -0.01em; }

.e-title .e-title-dot {
  align-self: flex-start;
  margin: 0.1em 0 0 0.14em;
  font-family: Georgia, serif;
  font-size: clamp(22px, 2.4cqw, 36px);
  color: #f6d6ae;
  text-shadow: 0 0 16px rgba(228, 178, 118, 0.55);
  transform: rotate(11deg);
  display: inline-block;
}

.e-title .e-subrow {
  display: flex;
  align-items: center;
  gap: 13px;
  margin-top: 1.25%;
  width: min(26cqw, 320px);
}

.e-title .e-rule {
  height: 1px;
  flex: 1;
  background: linear-gradient(90deg, rgba(228, 178, 118, 0), rgba(228, 178, 118, 0.8));
}

.e-title .e-rule:last-child {
  background: linear-gradient(90deg, rgba(228, 178, 118, 0.8), rgba(228, 178, 118, 0));
}

.e-title .e-subtitle {
  font-size: clamp(16px, 1.48cqw, 21px);
  font-weight: 700;
  letter-spacing: 0.34em;
  padding-left: 0.34em;
  color: #f4dfd7;
  white-space: nowrap;
}

.e-title .e-tagline {
  margin: 1.05% 0 0;
  font-family: 'KaiTi', 'STKaiti', 'Kaiti SC', serif;
  font-size: clamp(16px, 1.48cqw, 21px);
  color: #ff9eae;
  letter-spacing: 0.06em;
  transform: rotate(-1.2deg);
  transform-origin: left center;
  width: fit-content;
  text-shadow: 0 0 18px rgba(255, 127, 156, 0.22);
}

.e-title .e-lede {
  margin: 2% 0 2.3%;
  font-size: clamp(12.5px, 1.02cqw, 14.5px);
  line-height: 1.95;
  color: #c8a3ab;
  letter-spacing: 0.035em;
}

.e-title .e-lede b { color: #ffe1d7; font-weight: 700; }

.e-title .e-menu {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  width: min(29.5cqw, 372px);
}

.e-title .e-btn-start {
  position: relative;
  width: 100%;
  height: clamp(56px, 8.1cqh, 74px);
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 26px 0 30px;
  overflow: hidden;
  background: linear-gradient(135deg, #ffa39a 0%, #ff708d 40%, #e8476f 100%);
  color: #fff;
  font-size: clamp(17px, 1.45cqw, 21px);
  font-weight: 800;
  letter-spacing: 0.1em;
  box-shadow: 0 18px 40px rgba(232, 71, 111, 0.34), inset 0 1px 0 rgba(255, 240, 224, 0.55), 0 0 0 1px rgba(246, 214, 174, 0.35);
  transition: transform 0.22s ease, box-shadow 0.22s ease, filter 0.22s ease;
  cursor: pointer;
}

.e-title .e-btn-start::after {
  content: '';
  position: absolute;
  top: 0;
  left: -70%;
  width: 40%;
  height: 100%;
  transform: skewX(-22deg);
  background: linear-gradient(90deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.32), rgba(255, 255, 255, 0));
  animation: e-shine 4.8s ease-in-out infinite;
}

@keyframes e-shine {
  0%, 55% { left: -70%; }
  86%, 100% { left: 132%; }
}

.e-title .e-btn-start:hover {
  transform: translateY(-2px);
  filter: brightness(1.05);
  box-shadow: 0 22px 46px rgba(232, 71, 111, 0.45), inset 0 1px 0 rgba(255, 240, 224, 0.6), 0 0 0 1px rgba(246, 214, 174, 0.5);
}

.e-title .e-btn-start:active { transform: translateY(0); }

.e-title .e-btn-start small {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.36em;
  opacity: 0.8;
}

.e-title .e-btn-continue {
  width: 100%;
  height: clamp(44px, 6.1cqh, 56px);
  margin-top: 1.1%;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 26px 0 30px;
  background: rgba(255, 241, 229, 0.065);
  border: 1px solid rgba(246, 214, 174, 0.25);
  color: #f1d8d3;
  font-size: clamp(13.5px, 1.12cqw, 16px);
  font-weight: 700;
  letter-spacing: 0.08em;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  transition: background 0.2s ease, transform 0.2s ease, border-color 0.2s ease;
  cursor: pointer;
}

.e-title .e-btn-continue:hover:not(:disabled) {
  background: rgba(255, 241, 229, 0.115);
  border-color: rgba(246, 214, 174, 0.45);
  transform: translateY(-1px);
}

.e-title .e-btn-continue:disabled {
  opacity: 0.45;
  cursor: default;
}

.e-title .e-btn-continue small {
  font-size: 11px;
  font-weight: 500;
  color: #b0919a;
  letter-spacing: 0.05em;
}

.e-title .e-mini-links {
  display: flex;
  align-items: center;
  gap: 11px;
  margin: 1.6% 0 0 12px;
  font-size: 12px;
  color: #bd9aa3;
}

.e-title .e-mini-links button {
  transition: color 0.18s ease;
  letter-spacing: 0.08em;
  cursor: pointer;
  background: none;
  border: 0;
  padding: 2px 0;
}

.e-title .e-mini-links button:hover { color: #f6d6ae; }
.e-title .e-mini-links i { opacity: 0.4; font-style: normal; }

.e-title .e-progress {
  margin: 1.1% 0 0 12px;
  font-size: 10.5px;
  letter-spacing: 0.1em;
  color: #9b7b84;
}

.e-title .e-progress b { color: #f6d6ae; font-weight: 800; }

/* ---------- 右侧：玫瑰金画框 ---------- */
.e-title .e-visual {
  position: absolute;
  right: 0;
  top: 0;
  width: 54cqw;
  height: 100%;
  z-index: 5;
  pointer-events: none;
}

.e-title .e-rose-glow {
  position: absolute;
  right: 4%;
  top: 9%;
  width: 36%;
  height: 68%;
  background: radial-gradient(ellipse at center, rgba(255, 127, 156, 0.34) 0%, rgba(228, 79, 116, 0.12) 44%, rgba(19, 7, 13, 0) 72%);
  filter: blur(20px);
}

.e-title .e-halo {
  position: absolute;
  right: 1.5%;
  top: 2%;
  width: 42%;
  aspect-ratio: 1;
  border-radius: 50%;
  border: 1px solid rgba(228, 178, 118, 0.28);
  box-shadow: 0 0 0 22px rgba(228, 178, 118, 0.035), 0 0 0 64px rgba(228, 178, 118, 0.022);
}

.e-title .e-halo::before {
  content: '';
  position: absolute;
  inset: 8%;
  border-radius: 50%;
  border: 1px dashed rgba(246, 214, 174, 0.19);
}

.e-title .e-frame-wrap {
  position: absolute;
  right: 8.6%;
  top: 10.6%;
  width: clamp(248px, 26.2cqw, 396px);
  aspect-ratio: 0.79;
  transform: rotate(-1.5deg);
  z-index: 5;
  filter: drop-shadow(0 34px 50px rgba(0, 0, 0, 0.62)) drop-shadow(0 0 32px rgba(255, 127, 156, 0.16));
}

.e-title .e-frame {
  position: relative;
  width: 100%;
  height: 100%;
  padding: clamp(7px, 0.62cqw, 10px);
  border-radius: 46% 46% 25px 25px / 31% 31% 25px 25px;
  background: linear-gradient(145deg, #fbe5c8 0%, #e5b175 24%, #a96053 52%, #5f2a38 78%, #d9a076 100%);
  box-shadow: inset 0 0 0 1px rgba(255, 250, 235, 0.55), inset 0 0 0 4px rgba(73, 25, 37, 0.55);
}

.e-title .e-frame-inner {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 45% 45% 18px 18px / 30% 30% 18px 18px;
  background: #2a1420;
  box-shadow: inset 0 0 0 2px rgba(30, 10, 18, 0.85);
}

.e-title .e-frame-inner img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  object-position: 51% 29%;
  filter: saturate(0.9) contrast(1.03) brightness(0.9) sepia(0.08);
  user-select: none;
}

.e-title .e-frame-inner::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(255, 187, 180, 0.1) 0%, rgba(22, 8, 13, 0) 30%, rgba(22, 8, 13, 0.12) 58%, rgba(16, 6, 10, 0.88) 100%);
  pointer-events: none;
}

.e-title .e-frame-caption {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 3;
  padding: 0 clamp(16px, 1.8cqw, 26px) clamp(15px, 2cqh, 21px);
}

.e-title .e-frame-caption .e-quote {
  font-family: 'KaiTi', 'STKaiti', 'Kaiti SC', serif;
  font-weight: 700;
  font-size: clamp(18px, 1.55cqw, 23px);
  letter-spacing: 0.04em;
  color: #fff4e8;
  text-shadow: 0 2px 14px rgba(0, 0, 0, 0.65);
}

.e-title .e-frame-caption .e-by {
  display: block;
  margin-top: 5px;
  font-size: 10px;
  letter-spacing: 0.17em;
  color: #e8c6af;
  font-weight: 600;
}

.e-title .e-corner-star {
  position: absolute;
  z-index: 4;
  font-family: Georgia, serif;
  color: #f6d6ae;
  text-shadow: 0 0 12px rgba(228, 178, 118, 0.7);
}

.e-title .cs1 { top: 12%; left: 9%; font-size: 17px; transform: rotate(-15deg); }
.e-title .cs2 { top: 21%; right: 10%; font-size: 21px; color: #ffe3d6; text-shadow: 0 0 12px rgba(255, 127, 156, 0.8); transform: rotate(12deg); }
.e-title .cs3 { bottom: 27%; left: 8%; font-size: 13px; opacity: 0.9; }

.e-title .e-ribbon {
  position: absolute;
  left: 50%;
  top: -17px;
  transform: translateX(-50%) rotate(-2.5deg);
  z-index: 7;
  background: linear-gradient(180deg, #3a1320, #1d0811);
  border: 1px solid rgba(246, 214, 174, 0.48);
  color: #f6d6ae;
  padding: 5px 13px;
  border-radius: 4px;
  font-family: 'STSong', 'Songti SC', 'SimSun', serif;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.13em;
  white-space: nowrap;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.4);
}

.e-title .e-ribbon b { color: #ff9bb0; font-weight: 700; margin: 0 3px; }

.e-title .e-mini-polaroid {
  position: absolute;
  left: 13.2%;
  top: 62%;
  z-index: 7;
  width: clamp(90px, 8cqw, 122px);
  padding: 6px 6px 24px;
  background: #fff5e9;
  transform: rotate(-8deg);
  box-shadow: 0 16px 32px rgba(0, 0, 0, 0.55);
  border-radius: 2px;
}

.e-title .e-mini-polaroid img {
  width: 100%;
  aspect-ratio: 1 / 1.03;
  display: block;
  object-fit: cover;
  object-position: 46% 26%;
  border-radius: 1px;
  filter: saturate(0.86) contrast(1.03) sepia(0.06);
  user-select: none;
}

.e-title .e-mini-polaroid span {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 4px;
  text-align: center;
  font-family: 'KaiTi', 'STKaiti', serif;
  font-weight: 700;
  font-size: 11px;
  color: #6e3645;
}

.e-title .e-mini-polaroid::before {
  content: '';
  position: absolute;
  top: -10px;
  left: 50%;
  width: 44px;
  height: 18px;
  transform: translateX(-50%) rotate(4deg);
  background: rgba(228, 178, 118, 0.78);
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.25);
}

.e-title .e-bubble {
  position: absolute;
  z-index: 9;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 16px 16px 16px 4px;
  background: rgba(23, 8, 15, 0.7);
  border: 1px solid rgba(246, 214, 174, 0.32);
  color: #ffe6df;
  font-size: clamp(11px, 0.96cqw, 13.5px);
  font-weight: 700;
  letter-spacing: 0.04em;
  white-space: nowrap;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.35);
}

.e-title .e-bubble::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #ff7f9c;
  box-shadow: 0 0 8px rgba(255, 127, 156, 0.8);
  flex: 0 0 auto;
}

.e-title .e-bubble.alt { border-radius: 16px 16px 4px 16px; }
.e-title .e-bubble.b1 { top: 8.8%; right: 1.1%; transform: rotate(3deg); font-size: clamp(16px, 1.45cqw, 21px); padding: 3px 14px; }
.e-title .e-bubble.b2 { top: 37.5%; left: 1.2%; transform: rotate(-2.5deg); }
.e-title .e-bubble.b3 { bottom: 23.5%; right: 0.6%; transform: rotate(2deg); }
.e-title .e-bubble.b4 { bottom: 4.1%; right: 4.4%; transform: rotate(-2deg); }

.e-title .e-dossier {
  position: absolute;
  left: 1%;
  top: 12.8%;
  z-index: 9;
  width: clamp(156px, 14.4cqw, 210px);
  padding: 11px 12px 10px;
  border-radius: 14px;
  background: rgba(23, 8, 15, 0.68);
  border: 1px solid rgba(246, 214, 174, 0.28);
  box-shadow: 0 18px 36px rgba(0, 0, 0, 0.38);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  transform: rotate(-3.2deg);
  color: #f3dfd7;
}

.e-title .e-d-head {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #f6d6ae;
  padding-bottom: 7px;
  border-bottom: 1px solid rgba(246, 214, 174, 0.18);
}

.e-title .e-d-head .e-seal {
  width: 19px;
  height: 19px;
  border-radius: 50%;
  display: inline-grid;
  place-items: center;
  background: linear-gradient(135deg, #ffb1a6, #e4577a);
  color: #2a0c18;
  font-family: 'KaiTi', serif;
  font-size: 12px;
  font-weight: 700;
  box-shadow: 0 0 10px rgba(255, 127, 156, 0.35);
}

.e-title .e-d-head b { margin-left: auto; font-size: 11px; letter-spacing: 0.04em; color: #ffb0c0; }

.e-title .e-d-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  font-size: 10.5px;
  line-height: 1.45;
  color: #d7b8b9;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.e-title .e-d-row::before { content: '✓'; color: #ff7f9c; font-size: 9px; font-weight: 800; flex: 0 0 auto; }

.e-title .e-d-foot {
  margin-top: 8px;
  font-family: 'KaiTi', 'STKaiti', serif;
  font-size: 12px;
  color: #ffb1a6;
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.e-title .e-progress-card {
  position: absolute;
  right: 1%;
  bottom: 11.8%;
  z-index: 9;
  width: clamp(150px, 13cqw, 188px);
  padding: 9px 11px;
  border-radius: 13px;
  background: rgba(23, 8, 15, 0.66);
  border: 1px solid rgba(246, 214, 174, 0.24);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 14px 30px rgba(0, 0, 0, 0.35);
  transform: rotate(2.2deg);
}

.e-title .e-pt {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: #dab9bb;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.e-title .e-pt b { color: #ffb1a6; }

.e-title .e-bar {
  height: 3px;
  border-radius: 3px;
  background: rgba(255, 241, 229, 0.13);
  margin-top: 6px;
  overflow: hidden;
}

.e-title .e-bar i {
  display: block;
  height: 100%;
  width: 99%;
  background: linear-gradient(90deg, #ffb1a6, #ff7894);
  border-radius: 3px;
  box-shadow: 0 0 8px rgba(255, 127, 156, 0.6);
}

.e-title .e-p2 {
  margin-top: 7px;
  display: flex;
  justify-content: space-between;
  font-size: 9.5px;
  color: #a9858e;
}

.e-title .e-p2 b { color: #e9d0c9; }

.e-title .e-heart {
  position: absolute;
  z-index: 6;
  font-family: Georgia, serif;
  color: #ff7f9c;
  text-shadow: 0 0 18px rgba(255, 127, 156, 0.5);
  user-select: none;
}

.e-title .e-heart.h1 { top: 10%; right: 39%; font-size: 22px; transform: rotate(-16deg); color: rgba(255, 241, 229, 0.82); text-shadow: 0 0 18px rgba(255, 127, 156, 0.55); }
.e-title .e-heart.h2 { top: 46%; right: 36.2%; font-size: 13px; transform: rotate(14deg); color: #f6d6ae; text-shadow: 0 0 12px rgba(228, 178, 118, 0.6); }
.e-title .e-heart.h3 { bottom: 8%; left: 29%; font-size: 17px; transform: rotate(-10deg); color: rgba(255, 241, 229, 0.7); }
.e-title .e-heart.h4 { top: 32%; left: 30%; font-size: 12px; transform: rotate(20deg); color: #ff7f9c; }
.e-title .e-heart.h5 { bottom: 16%; right: 23%; font-size: 12px; color: #f6d6ae; transform: rotate(11deg); }

/* ---------- 起名弹窗的 E 皮肤 ---------- */
.e-title .modal-mask {
  background: radial-gradient(620px 460px at 50% 42%, rgba(120, 32, 54, 0.26), transparent 70%), rgba(8, 3, 8, 0.78);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  z-index: 60;
}

.e-title .modal-panel {
  background: linear-gradient(160deg, #2c0e1a 0%, #1b0710 100%);
  color: #fff1e5;
  border: 1px solid rgba(246, 214, 174, 0.35);
  border-radius: 24px;
  box-shadow: 0 34px 80px rgba(0, 0, 0, 0.62), inset 0 0 0 1px rgba(255, 255, 255, 0.04);
}

.e-title .modal-eyebrow { color: #f0b29c; letter-spacing: 0.24em; }
.e-title .modal-title {
  color: #fff1e5;
  font-family: 'STSong', 'Songti SC', 'SimSun', 'Microsoft YaHei', serif;
  letter-spacing: 0.06em;
  font-weight: 700;
}
.e-title .modal-desc { color: #d8b8b9; }
.e-title .modal-desc::first-letter { color: #ff9eae; }

.e-title .text-input {
  background: rgba(255, 241, 229, 0.07);
  border: 1px solid rgba(246, 214, 174, 0.32);
  border-radius: 12px;
  color: #fff4ea;
  caret-color: #ff8fa6;
}

.e-title .text-input::placeholder { color: #b98e94; }

.e-title .text-input:focus {
  border-color: rgba(255, 143, 166, 0.85);
  box-shadow: 0 0 0 4px rgba(255, 127, 156, 0.16);
}

.e-title .modal-actions { gap: 9px; }

.e-title .modal-actions .btn {
  flex-direction: row;
  border-radius: 999px;
  padding: 11px 18px;
  font-size: 13.5px;
  font-weight: 800;
  letter-spacing: 0.06em;
  border: 0;
  cursor: pointer;
  transition: transform 0.18s ease, filter 0.18s ease;
}

.e-title .modal-actions .btn:hover { transform: translateY(-1px); filter: brightness(1.06); }

.e-title .modal-actions .btn-ghost {
  background: rgba(255, 241, 229, 0.06);
  color: #f3d6cc;
  border: 1px solid rgba(246, 214, 174, 0.3);
}

.e-title .modal-actions .btn-primary {
  background: linear-gradient(135deg, #ffa39a 0%, #ff708d 45%, #e8476f 100%);
  color: #fff;
  box-shadow: 0 10px 24px rgba(232, 71, 111, 0.35);
}

/* ============================================================
   竖屏（手机 / 设置里强制竖屏）
   ============================================================ */
.device.layout-portrait .title-screen.e-title {
  overflow-y: auto;
  overflow-x: hidden;
  padding-bottom: 26px;
}

.device.layout-portrait .e-title .e-top {
  position: absolute;
  left: 20px;
  right: 20px;
  top: 20px;
  font-size: 9.5px;
  gap: 8px;
  letter-spacing: 0.22em;
}

.device.layout-portrait .e-title .e-tag { display: none; }

.device.layout-portrait .e-title .e-copy {
  position: relative;
  left: auto;
  top: auto;
  width: auto;
  max-width: none;
  padding: 64px 22px 0;
}

.device.layout-portrait .e-title .e-eyebrow { font-size: 10px; padding: 5px 11px; }

.device.layout-portrait .e-title .e-title-main { margin-top: 16px; }

.device.layout-portrait .e-title .e-t-niu { font-size: clamp(112px, 35cqw, 170px); }
.device.layout-portrait .e-title .e-t-zhi,
.device.layout-portrait .e-title .e-t-lian { font-size: clamp(74px, 22cqw, 108px); }
.device.layout-portrait .e-title .e-title-dot { font-size: 24px; }

.device.layout-portrait .e-title .e-subrow { width: 220px; margin-top: 8px; gap: 10px; }
.device.layout-portrait .e-title .e-subtitle { font-size: 16px; }
.device.layout-portrait .e-title .e-tagline { font-size: 17px; margin-top: 8px; }
.device.layout-portrait .e-title .e-lede { font-size: 13px; line-height: 1.85; margin: 14px 0 16px; }

.device.layout-portrait .e-title .e-menu { width: 100%; }
.device.layout-portrait .e-title .e-btn-start { height: 58px; font-size: 18px; padding: 0 22px; }
.device.layout-portrait .e-title .e-btn-continue { height: 48px; font-size: 15px; margin-top: 10px; padding: 0 22px; }
.device.layout-portrait .e-title .e-mini-links { margin: 14px 0 0 10px; font-size: 12px; }
.device.layout-portrait .e-title .e-progress { margin: 10px 0 0 10px; font-size: 10px; }

.device.layout-portrait .e-title .e-visual {
  position: relative;
  right: auto;
  top: auto;
  width: 100%;
  height: 62vh;
  min-height: 430px;
  margin-top: 6px;
}

.device.layout-portrait .e-title .e-frame-wrap {
  right: 10cqw;
  top: 5%;
  width: min(59cqw, 260px);
}

.device.layout-portrait .e-title .e-halo { right: -26cqw; top: -12vh; width: 105cqw; }
.device.layout-portrait .e-title .e-rose-glow { right: -10cqw; top: 0; width: 100cqw; }
.device.layout-portrait .e-title .e-dossier { left: 1.5cqw; top: 1%; width: 146px; padding: 8px 9px 7px; }
.device.layout-portrait .e-title .e-dossier .e-d-head { font-size: 10px; padding-bottom: 5px; gap: 5px; }
.device.layout-portrait .e-title .e-dossier .e-d-head .e-seal { width: 17px; height: 17px; font-size: 11px; }
.device.layout-portrait .e-title .e-dossier .e-d-row { font-size: 8.8px; margin-top: 4px; gap: 4px; }
.device.layout-portrait .e-title .e-d-foot { font-size: 10.5px; margin-top: 6px; }
.device.layout-portrait .e-title .e-frame-caption { padding: 0 12px 18px; }
.device.layout-portrait .e-title .e-frame-caption .e-quote { font-size: 16px; letter-spacing: 0.02em; line-height: 1.45; }
.device.layout-portrait .e-title .e-frame-caption .e-by { font-size: 8.5px; letter-spacing: 0.1em; margin-top: 4px; }
.device.layout-portrait .e-title .e-progress-card { right: 1cqw; top: auto; bottom: 18%; width: 156px; }
.device.layout-portrait .e-title .e-mini-polaroid { left: 8cqw; top: 55%; width: 90px; }
.device.layout-portrait .e-title .e-bubble.b1 { top: 0; right: 2cqw; }
.device.layout-portrait .e-title .e-bubble.b2 { top: 39%; left: 1cqw; }
.device.layout-portrait .e-title .e-bubble.b3 { bottom: 8%; right: 1cqw; }
.device.layout-portrait .e-title .e-bubble.b4 { display: none; }
.device.layout-portrait .e-title .e-heart { display: none; }
.device.layout-portrait .e-title .e-ribbon { font-size: 9.5px; padding: 4px 10px; white-space: nowrap; }

@media (prefers-reduced-motion: reduce) {
  .e-title .e-btn-start::after,
  .e-title .e-petal { animation: none; }
}

/* ============================================================
   方案 R · 复古游戏菜单（正式采用）
   布局不动，只把控件改成老牌 galgame 的菜单感：
   - 主按钮：平涂玫瑰 + 细描边 + 小菱形指示，无渐变无扫光
   - 次按钮与页脚：暗色平涂、细线框、低饱和
   - 气泡 / 卡片：去毛玻璃与发光，改为实色 + 1px 线
   ============================================================ */

.e-title .e-top { letter-spacing: 0.12em; font-weight: 700; color: #a9868e; }
.e-title .e-tag { letter-spacing: 0.06em; font-weight: 600; color: #c3a0a8; }
.e-title .e-tag b { display: none; }

/* 眉标：纯文字 + 小方块 */
.e-title .e-eyebrow {
  padding: 0;
  border: 0;
  border-radius: 0;
  background: none;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  color: #f0cdbd;
  font-weight: 700;
  letter-spacing: 0.1em;
}
.e-title .e-eyebrow i {
  width: 5px;
  height: 5px;
  border-radius: 1px;
  background: #e4577a;
  box-shadow: none;
  transform: rotate(45deg);
}

/* 主按钮：平涂玫瑰 + 细描边 */
.e-title .e-btn-start {
  height: clamp(52px, 7cqh, 62px);
  border-radius: 4px;
  padding: 0 22px 0 20px;
  gap: 10px;
  justify-content: flex-start;
  background: #d94d6d;
  color: #fff7ef;
  font-size: clamp(17px, 1.4cqw, 20px);
  font-weight: 700;
  letter-spacing: 0.06em;
  border: 1px solid rgba(255, 239, 226, 0.42);
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 239, 226, 0.18);
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
}
.e-title .e-btn-start::before {
  content: '';
  width: 7px;
  height: 7px;
  background: #fff2e6;
  transform: rotate(45deg);
  flex: 0 0 auto;
  opacity: 0.9;
}
.e-title .e-btn-start::after { display: none; }
.e-title .e-btn-start small {
  margin-left: auto;
  font-size: 11.5px;
  font-weight: 500;
  letter-spacing: 0.02em;
  opacity: 0.68;
}
.e-title .e-btn-start:hover {
  transform: none;
  filter: none;
  background: #e55c7b;
  border-color: rgba(255, 239, 226, 0.7);
}
.e-title .e-btn-start:active {
  transform: translateY(1px);
  box-shadow: 0 1px 0 rgba(0, 0, 0, 0.42);
}

/* 次按钮：暗色平涂细框 */
.e-title .e-btn-continue {
  height: clamp(42px, 5.4cqh, 48px);
  margin-top: 9px;
  border-radius: 4px;
  padding: 0 22px 0 20px;
  background: rgba(18, 7, 11, 0.55);
  border: 1px solid rgba(246, 214, 174, 0.28);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  color: #ecd7ce;
  font-size: clamp(13.5px, 1.08cqw, 15px);
  font-weight: 600;
  letter-spacing: 0.05em;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.e-title .e-btn-continue:hover:not(:disabled) {
  background: rgba(255, 241, 229, 0.09);
  border-color: rgba(246, 214, 174, 0.55);
  color: #fff4ea;
  transform: none;
}
.e-title .e-btn-continue:disabled { opacity: 0.55; }
.e-title .e-btn-continue small {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.02em;
  color: #a98b93;
}

/* 小链接：老式菜单条 */
.e-title .e-mini-links {
  margin: 12px 0 0 -8px;
  gap: 0;
  font-size: 12.5px;
  letter-spacing: 0.02em;
  color: #cbabb1;
}
.e-title .e-mini-links button {
  padding: 6px 9px;
  border-radius: 3px;
  border: 1px solid transparent;
  letter-spacing: 0.04em;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.e-title .e-mini-links button:hover {
  color: #fff1e5;
  background: rgba(255, 241, 229, 0.07);
  border-color: rgba(246, 214, 174, 0.26);
}
.e-title .e-mini-links i {
  width: 1px;
  height: 10px;
  background: rgba(246, 214, 174, 0.22);
  overflow: hidden;
  text-indent: -99px;
  font-size: 0;
  align-self: center;
}
.e-title .e-progress {
  margin: 8px 0 0 2px;
  font-size: 11.5px;
  letter-spacing: 0.02em;
  color: #9e8088;
}
.e-title .e-progress b { color: #e8c6af; font-weight: 700; }

/* 气泡：实色小条，无模糊无光点 */
.e-title .e-bubble {
  border-radius: 4px;
  background: rgba(20, 8, 13, 0.88);
  border: 1px solid rgba(246, 214, 174, 0.26);
  color: #f5e1d8;
  font-weight: 600;
  letter-spacing: 0.02em;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  box-shadow: none;
}
.e-title .e-bubble::before {
  width: 5px;
  height: 5px;
  border-radius: 1px;
  background: #e4577a;
  box-shadow: none;
}
.e-title .e-bubble.alt { border-radius: 4px; }
.e-title .e-bubble.b1 {
  background: #d94d6d;
  border-color: rgba(255, 239, 226, 0.4);
  color: #fff7ef;
}
.e-title .e-bubble.b1::before { background: #fff2e6; }

/* 黑料卡：实色细框 */
.e-title .e-dossier {
  border-radius: 3px;
  background: rgba(20, 8, 13, 0.9);
  border: 1px solid rgba(246, 214, 174, 0.24);
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.35);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  transform: rotate(-1.6deg);
}
.e-title .e-d-head .e-seal {
  border-radius: 2px;
  background: #d94d6d;
  color: #fff7ef;
  box-shadow: none;
  font-weight: 700;
}
.e-title .e-d-head { border-bottom-color: rgba(246, 214, 174, 0.16); }

/* 进度卡：实色细框 + 平涂条 */
.e-title .e-progress-card {
  border-radius: 3px;
  background: rgba(20, 8, 13, 0.86);
  border: 1px solid rgba(246, 214, 174, 0.22);
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.35);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  transform: rotate(1.2deg);
}
.e-title .e-bar { height: 4px; border-radius: 1px; }
.e-title .e-bar i { border-radius: 1px; background: #d94d6d; box-shadow: none; }

.e-title .e-heart,
.e-title .e-corner-star,
.e-title .e-title-dot,
.e-title .e-tagline { text-shadow: none; }

@media (prefers-reduced-motion: reduce) {
  .e-title .e-btn-start,
  .e-title .e-btn-continue { transition: none; }
}
</style>
