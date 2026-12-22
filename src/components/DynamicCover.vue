<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps<{
  ready: boolean;
  paused: boolean;
}>();

const INTERVAL = 4300;
const slides = [
  {
    src: '/assets/images/title/e_hero.webp',
    quote: '“她说让我继续追。”',
    by: '—— 牛皓轩 · 自我攻略第 37 天',
    cls: 'is-hero',
  },
  {
    src: '/assets/intro/images/vsign_portrait.webp',
    quote: '“这个夏天，他当男主。”',
    by: '——《牛之恋》· 自封男主角',
    cls: 'is-vsign',
  },
  {
    src: '/assets/intro/images/mirror_reality.webp',
    quote: '“蓝光氛围感？对镜。”',
    by: '—— 现实校验 · 真实素材',
    cls: 'is-mirror',
  },
];

const index = ref(0);
let timer: number | undefined;

function stop(): void {
  if (timer !== undefined) {
    window.clearInterval(timer);
    timer = undefined;
  }
}

function start(): void {
  stop();
  if (props.paused || !props.ready) return;
  timer = window.setInterval(() => {
    index.value = (index.value + 1) % slides.length;
  }, INTERVAL);
}

watch(
  () => [props.paused, props.ready] as const,
  ([paused]) => {
    if (paused) {
      stop();
      index.value = 0;
    } else {
      start();
    }
  },
);

onMounted(start);
onBeforeUnmount(stop);
</script>

<template>
  <div class="dyn-cover" :class="[`slide-${index}`, { 'is-paused': paused, 'is-ready': ready }]">
    <template v-if="ready">
      <img
        v-for="(slide, i) in slides"
        :key="slide.src"
        class="dyn-cover-slide"
        :class="[slide.cls, { active: i === index }]"
        :src="slide.src"
        alt=""
        draggable="false"
        decoding="async"
        :loading="i === 0 ? 'eager' : 'lazy'"
      />
    </template>
    <div class="dyn-cover-scan" aria-hidden="true"></div>
    <div class="dyn-cover-shine" aria-hidden="true"></div>

    <div class="dyn-live-badge" aria-hidden="true">
      <i></i><span>{{ paused ? '封面' : '动态封面' }}</span><b>{{ paused ? 'STATIC' : 'ON AIR' }}</b>
    </div>
    <div class="dyn-cover-dots" aria-hidden="true">
      <i
        v-for="(_, i) in slides"
        :key="i"
        :class="{ active: i === index }"
        :style="{ '--dyn-duration': `${INTERVAL}ms` }"
      ></i>
    </div>

    <Transition name="dyn-caption" mode="out-in">
      <div v-if="ready" :key="index" class="dyn-cover-caption">
        <div class="dyn-quote">{{ slides[index]!.quote }}</div>
        <span class="dyn-by">{{ slides[index]!.by }}</span>
      </div>
    </Transition>
  </div>
</template>
