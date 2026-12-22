<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue';
import TitleScreen from './components/TitleScreen.vue';
import GameScreen from './components/GameScreen.vue';
import SettingsPanel from './components/SettingsPanel.vue';
import SaveLoadPanel from './components/SaveLoadPanel.vue';
import OpeningIntro from './components/OpeningIntro.vue';
import WatchDanmaku from './components/WatchDanmaku.vue';
import { deviceKind, layout, profile, state, ui } from './engine/useGame';
import { initOpening, opening } from './engine/opening';

// 性能优化：结局页、图鉴、扩展包、牛学测试与分享卡 Canvas 都在真正打开时才加载，
// 首次打开标题页/开场不再下载这些按需模块。
const EndingScreen = defineAsyncComponent(() => import('./components/EndingScreen.vue'));
const GalleryPanel = defineAsyncComponent(() => import('./components/GalleryPanel.vue'));
const ExpansionHub = defineAsyncComponent(() => import('./components/ExpansionHub.vue'));
const ExpansionInterlude = defineAsyncComponent(() => import('./components/ExpansionInterlude.vue'));
const NiuExam = defineAsyncComponent(() => import('./components/NiuExam.vue'));
const MoreModesHub = defineAsyncComponent(() => import('./components/MoreModesHub.vue'));
const PhoneArchaeology = defineAsyncComponent(() => import('./components/PhoneArchaeology.vue'));

initOpening(profile.settings.performanceMode);

const showingEnding = computed(
  () => state.screen === 'game' && state.mode === 'ending' && state.endingId !== null,
);

const deviceClass = computed(() => [
  'layout-' + layout.value,
  deviceKind === 'mobile' ? 'is-mobile' : 'is-desktop',
]);
</script>

<template>
  <div class="app-backdrop">
    <div class="device" :class="[deviceClass, { 'with-stats': state.screen === 'game' && profile.settings.showStats }]">
      <TitleScreen
        v-if="state.screen === 'title'"
        :intro-active="opening.active"
        :intro-phase="opening.phase"
        :intro-assets-ready="opening.assetsWarm"
      />
      <EndingScreen v-else-if="showingEnding" />
      <GameScreen v-else />
      <SettingsPanel v-if="ui.showSettings" />
      <GalleryPanel v-if="ui.showGallery" />
      <SaveLoadPanel v-if="ui.showSaveLoad" />
      <ExpansionHub v-if="ui.showExpansionHub" />
      <NiuExam v-if="ui.showExam" @close="ui.showExam = false" />
      <MoreModesHub v-if="ui.showMoreModes" />
      <PhoneArchaeology v-if="ui.showPhoneArch" @close="ui.showPhoneArch = false" />
      <OpeningIntro v-if="opening.active" />
      <ExpansionInterlude v-if="state.expansionId" />
      <WatchDanmaku v-if="profile.settings.xiaoyangWatch" />
      <Transition name="toast">
        <div v-if="ui.toast" :key="ui.toastSeq" class="toast">{{ ui.toast }}</div>
      </Transition>
    </div>
  </div>
</template>
