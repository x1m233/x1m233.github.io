<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { audio } from '../engine/audio';
import { EXAM_SIZE, getExamGrade } from '../engine/niuExam';
import { PHONE_CLUE_COUNT, isPhoneClue } from '../engine/phoneClues';
import {
  closeMoreModes,
  openExamFromModes,
  openExpansionHub,
  openPhoneArchaeology,
  profile,
  toast,
  ui,
  updateSettings,
} from '../engine/useGame';

const foundCount = computed(() => new Set(profile.phoneClues.filter(isPhoneClue)).size);
const examTitle = computed(() =>
  profile.examAttempts > 0 ? `${profile.examBest}/${EXAM_SIZE} · ${getExamGrade(profile.examBest, EXAM_SIZE).title}` : '还没考过',
);

function close(): void {
  audio.playSfx('click');
  closeMoreModes();
}

function toggleWatch(): void {
  const next = !profile.settings.xiaoyangWatch;
  updateSettings({ xiaoyangWatch: next });
  audio.playSfx('click');
  toast(next ? '小杨陪看已开启：继续游戏或重走故事，名场面会有新弹幕' : '小杨陪看已关闭');
}

function goPhone(): void {
  audio.playSfx('click');
  openPhoneArchaeology();
}

function goExam(): void {
  audio.playSfx('click');
  openExamFromModes();
}

function goExpansion(): void {
  audio.playSfx('click');
  openExpansionHub();
}

function goGallery(): void {
  audio.playSfx('click');
  ui.showMoreModes = false;
  ui.showGallery = true;
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault();
    close();
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div class="mm-mask" @click.self="close">
    <section class="mm-panel" role="dialog" aria-modal="true" aria-label="更多模式">
      <header class="mm-head">
        <div>
          <div class="mm-kicker">MORE MODES <i>·</i> 玩法中心 <b>v1.4</b></div>
          <h2>更多模式</h2>
          <p>主线之外，换几种方式拆穿牛主任。</p>
        </div>
        <button type="button" class="close-btn" aria-label="关闭更多模式" @click="close">✕</button>
      </header>

      <div class="mm-grid">
        <article class="mm-card mm-watch" :class="{ 'is-on': profile.settings.xiaoyangWatch }">
          <div class="mm-card-top">
            <span class="mm-icon">杨</span>
            <div class="mm-title-wrap"><h3>小杨陪看弹幕</h3><small>WATCH ALONG</small></div>
            <em class="mm-tag new">NEW</em>
          </div>
          <p>开启后，小杨和阿凯会在经典名场面飘过新吐槽。原剧情、选项、变量与存档完全不变，随时可关。</p>
          <div class="mm-card-foot">
            <span class="mm-state" :class="{ on: profile.settings.xiaoyangWatch }"><i></i>{{ profile.settings.xiaoyangWatch ? '陪看中 · 继续或重走故事' : '当前未开启' }}</span>
            <button type="button" class="mm-action mm-toggle" :class="{ on: profile.settings.xiaoyangWatch }" :aria-pressed="profile.settings.xiaoyangWatch" @click="toggleWatch">
              {{ profile.settings.xiaoyangWatch ? '关闭陪看' : '开启陪看' }}
            </button>
          </div>
        </article>

        <article class="mm-card mm-phone">
          <div class="mm-card-top">
            <span class="mm-icon">机</span>
            <div class="mm-title-wrap"><h3>牛主任的手机考古</h3><small>PHONE ARCHAEOLOGY</small></div>
            <em class="mm-tag new">NEW</em>
          </div>
          <p>翻开他没锁屏的手机：8 个 App、20 条线索，从官宣计划 v17 到凌晨两点的搜索记录，一条条手动找。</p>
          <div class="mm-card-foot">
            <span class="mm-state"><i></i>已发现 {{ foundCount }} / {{ PHONE_CLUE_COUNT }}</span>
            <button type="button" class="mm-action" @click="goPhone">{{ foundCount > 0 ? '继续考古' : '开始考古' }} <span>→</span></button>
          </div>
        </article>

        <article class="mm-card mm-exam">
          <div class="mm-card-top">
            <span class="mm-icon">考</span>
            <div class="mm-title-wrap"><h3>牛学水平测试</h3><small>NIU STUDIES EXAM</small></div>
            <em class="mm-tag">v1.3</em>
          </div>
          <p>30 题题库随机抽 12 题，五类牛学知识当场判卷。成绩诊断书可存图，答错自动进错题本。</p>
          <div class="mm-card-foot">
            <span class="mm-state"><i></i>历史最佳 {{ examTitle }}</span>
            <button type="button" class="mm-action" @click="goExam">去考试 <span>→</span></button>
          </div>
        </article>

        <article class="mm-card mm-expansion">
          <div class="mm-card-top">
            <span class="mm-icon">片</span>
            <div class="mm-title-wrap"><h3>番外扩展包</h3><small>REAL CLIPS · 3 段</small></div>
            <em class="mm-tag">v1.2</em>
          </div>
          <p>《牛主任的互联网现场》三段真实影像回看：篮球原片、蓝青色深夜原声、Phigros 高难营业实录。</p>
          <div class="mm-card-foot">
            <span class="mm-state"><i></i>已解锁 {{ profile.expansions.length }} / 3 段</span>
            <button type="button" class="mm-action" @click="goExpansion">去回看 <span>→</span></button>
          </div>
        </article>
      </div>

      <footer class="mm-foot">
        <div class="mm-collection-links">
          <button type="button" @click="goGallery"><span>结局图鉴 · 后日谈</span><small>已解锁 {{ profile.endings.length }} / 10 个结局</small></button>
        </div>
        <span class="mm-foot-note">入口都在这里 · 不占主线 · 不改原结局</span>
      </footer>
    </section>
  </div>
</template>
