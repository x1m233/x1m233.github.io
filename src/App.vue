<script setup lang="ts">
import { computed } from 'vue';
import TitleScreen from './components/TitleScreen.vue';
import GameScreen from './components/GameScreen.vue';
import EndingScreen from './components/EndingScreen.vue';
import SettingsPanel from './components/SettingsPanel.vue';
import GalleryPanel from './components/GalleryPanel.vue';
import SaveLoadPanel from './components/SaveLoadPanel.vue';
import OpeningIntro from './components/OpeningIntro.vue';
import ExpansionHub from './components/ExpansionHub.vue';
import ExpansionInterlude from './components/ExpansionInterlude.vue';
import { deviceKind, layout, profile, state, ui } from './engine/useGame';
import { initOpening, opening } from './engine/opening';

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
      <OpeningIntro v-if="opening.active" />
      <ExpansionInterlude v-if="state.expansionId" />
      <Transition name="toast">
        <div v-if="ui.toast" :key="ui.toastSeq" class="toast">{{ ui.toast }}</div>
      </Transition>
    </div>
  </div>
</template>
