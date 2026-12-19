<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { config, phoneChoose, phoneContinue, state } from '../engine/useGame';

const post = computed(() => (state.phoneId ? config.phonePosts?.[state.phoneId] ?? null : null));
const result = computed(() => state.phoneResult);
const isDyDetail = computed(() => post.value?.app === 'douyin' && !!post.value?.image);
const isChat = computed(() => post.value?.app === 'chat');
const showComments = ref(false);
const liked = ref(false);
const favorited = ref(false);
const chatScrollEl = ref<HTMLElement | null>(null);
const videoEls = ref<Array<HTMLVideoElement | null>>([]);
const playingVideo = ref(-1);
const replyOpen = ref(false);
const selectedAction = ref(-1);

watch(
  () => state.phoneId,
  () => {
    showComments.value = false;
    liked.value = false;
    favorited.value = false;
    playingVideo.value = -1;
    videoEls.value = [];
    replyOpen.value = false;
    selectedAction.value = -1;
    nextTick(() => {
      const el = chatScrollEl.value;
      if (!el) return;
      // 微信一对一聊天默认停在最新消息；转发的聊天截图从顶部开始看
      el.scrollTop = state.phoneId === 'p_shoe_chat' ? el.scrollHeight : 0;
    });
  },
  { immediate: true, flush: 'post' },
);

const appLabel = computed(() => {
  if (post.value?.app === 'douyin') return '抖音';
  if (post.value?.app === 'moments') return '朋友圈';
  return '微信';
});

/* ------------------------- 微信聊天视图 ------------------------- */

type WxSide = 'in' | 'out';
interface WxAvatar {
  img?: string;
  char?: string;
  bg?: string;
}
interface WxShotLine {
  side: WxSide;
  text: string;
}
interface WxShot {
  title: string;
  lines: WxShotLine[];
}
interface WxItem {
  key: string;
  kind: 'text' | 'video' | 'shots';
  side: WxSide;
  sender: string;
  text?: string;
  video?: string;
  videoLabel?: string;
  shots?: WxShot[];
  showName: boolean;
  avatar: WxAvatar;
}

const WX_CLOCK: Record<string, string> = {
  p_shoe_chat: '22:47',
  p_ch1_brag: '22:58',
  p_ch2_multi: '12:26',
  p_ch3_curse: '17:46',
  p_ch4_plan: '12:30',
};

const AVATARS: Record<string, WxAvatar> = {
  牛皓轩: { img: '/assets/images/title/e_hero.webp' },
  小杨: { char: '杨', bg: '#7d9a8c' },
  阿凯: { char: '凯', bg: '#7c8fae' },
  兄弟A: { char: 'A', bg: '#b28a62' },
  兄弟B: { char: 'B', bg: '#8c7faa' },
  对方: { char: '对', bg: '#c18d9a' },
  我: { char: '我', bg: '#8a9a86' },
};

const KNOWN_SENDERS = ['牛皓轩', '小杨', '阿凯', '兄弟A', '兄弟B', '对方'];

function avatarFor(sender: string): WxAvatar {
  return AVATARS[sender] ?? { char: Array.from(sender)[0] ?? '?', bg: '#9a8f8a' };
}

function parseWxSender(line: string): { sender: string; text: string } | null {
  const m = line.match(/^\s*\[?([^\[\]：:\n]{1,8})\]?\s*[：:]\s*([\s\S]*)$/);
  if (!m) return null;
  const name = m[1].trim();
  if (!KNOWN_SENDERS.includes(name)) return null;
  return { sender: name, text: m[2].trim() };
}

const wxTitle = computed(() => (post.value?.chatTitle || post.value?.account || '微信').replace(/（(?:转发)?截图）$/, ''));

const isGroup = computed(() => /群|（\d+人）/.test(post.value?.chatTitle ?? ''));

/** 截图是从谁的手机里截的：牛哥群聊截图以牛皓轩为“我”，小杨转发截图以小杨为“我” */
const selfName = computed(() => {
  const id = state.phoneId;
  if (id === 'p_ch1_brag' || id === 'p_ch4_plan') return '牛皓轩';
  if (id === 'p_ch3_curse') return '小杨';
  return '我';
});

const wxClock = computed(() => {
  const t = post.value?.time ?? '';
  const m = t.match(/\b([01]?\d|2[0-3]):[0-5]\d\b/);
  if (m) return m[0].padStart(5, '0');
  return WX_CLOCK[state.phoneId ?? ''] ?? '21:36';
});

const wxTimeLabel = computed(() => {
  const t = post.value?.time ?? '';
  return /\d{1,2}:\d{2}/.test(t) ? t : wxClock.value;
});

/** 底部输入条的右侧提示：点一下输入条才展开回复选项 */
const wxInputTip = computed(() => {
  if (result.value !== null) return '';
  return replyOpen.value ? '（点击可收起）' : '（点击才能交互）';
});
const wxInputPlaceholder = computed(() => (replyOpen.value ? '选择一条回复…' : '发消息…'));
const resultImage = computed(() => {
  const i = selectedAction.value;
  if (i < 0) return '';
  return post.value?.actions?.[i]?.resultImage ?? '';
});

const wxItems = computed<WxItem[]>(() => {
  const p = post.value;
  if (!p || p.app !== 'chat') return [];
  const items: WxItem[] = [];
  let n = 0;
  const self = selfName.value;
  const group = isGroup.value;

  const pushText = (sender: string, text: string): void => {
    const side: WxSide = sender === self ? 'out' : 'in';
    items.push({
      key: `wx-${n++}`,
      kind: 'text',
      side,
      sender,
      text: text.trim(),
      showName: group && side === 'in',
      avatar: avatarFor(sender),
    });
  };

  for (const m of p.messages ?? []) {
    const raw = (m.text ?? '').trim();
    if (m.video) {
      items.push({
        key: `wx-${n++}`,
        kind: 'video',
        side: 'in',
        sender: '牛皓轩',
        video: m.video,
        videoLabel: m.videoLabel,
        showName: false,
        avatar: avatarFor('牛皓轩'),
      });
      continue;
    }

    // 小杨发来的匿名投稿：渲染成她发来的聊天截图卡片
    if (state.phoneId === 'p_ch2_multi' && raw.startsWith('【投稿')) {
      const lines = raw.split(/\r?\n/);
      const title = (lines.shift() ?? '').trim();
      const conv: WxShotLine[] = [];
      for (const line of lines) {
        const parsed = parseWxSender(line);
        if (!parsed) continue;
        conv.push({ side: parsed.sender === '对方' ? 'out' : 'in', text: parsed.text });
      }
      items.push({
        key: `wx-${n++}`,
        kind: 'shots',
        side: 'in',
        sender: '小杨',
        shots: [{ title, lines: conv }],
        showName: group && self !== '小杨',
        avatar: avatarFor('小杨'),
      });
      continue;
    }

    if (m.from === 'him') {
      pushText('牛皓轩', raw);
      continue;
    }
    if (m.from === 'me') {
      pushText('我', raw);
      continue;
    }

    // system：可能是一段带多个发送者的转发记录，也可能是群聊里无署名的整段文字
    const lines = raw.split(/\r?\n/);
    if (!lines.length) continue;
    const parsedLines = lines.map(parseWxSender);
    if (parsedLines.every((x): x is { sender: string; text: string } => x !== null)) {
      for (const pr of parsedLines) pushText(pr.sender, pr.text);
    } else if (group) {
      // 牛哥作战群里的“作战计划”等无署名长消息，就是牛皓轩自己发的
      pushText(self, raw);
    } else {
      pushText('小杨', raw);
    }
  }
  return items;
});

function setVideoEl(el: unknown, index: number): void {
  videoEls.value[index] = (el as HTMLVideoElement | null) ?? null;
}

function playVideo(index: number, ev: MouseEvent): void {
  const v = videoEls.value[index];
  if (!v) return;
  ev.stopPropagation();
  videoEls.value.forEach((el, j) => {
    if (el && j !== index) el.pause();
  });
  playingVideo.value = index;
  void v.play().catch(() => {
    playingVideo.value = -1;
  });
}

function onVideoPause(index: number): void {
  if (playingVideo.value === index) playingVideo.value = -1;
}

function videoDuration(label?: string): string {
  const m = label?.match(/(\d+)\s*[″"]/);
  if (!m) return '0:11';
  return `0:${String(Number(m[1])).padStart(2, '0')}`;
}

/* ------------------------- 黑料相册 / HUD ------------------------- */

const evidenceList = computed(() =>
  (config.evidence ?? []).map((e) => ({ ...e, owned: !!state.vars[e.flag] })),
);
const ownedCount = computed(() => evidenceList.value.filter((e) => e.owned).length);

function onAction(i: number): void {
  selectedAction.value = i;
  phoneChoose(i);
  if (isChat.value) {
    nextTick(() => {
      const el = chatScrollEl.value;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }
}
function onContinue(): void {
  phoneContinue();
}

function toggleReply(): void {
  // 已选择回复、正在展示结果时保持面板打开，避免把“收起手机”按钮藏掉
  if (result.value !== null) return;
  replyOpen.value = !replyOpen.value;
  if (replyOpen.value && isChat.value) {
    nextTick(() => {
      const el = chatScrollEl.value;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }
}

function closeActions(): void {
  if (result.value === null) replyOpen.value = false;
}

function fmt(val: unknown): string {
  if (typeof val === 'boolean') return val ? '是' : '否';
  return String(val ?? '0');
}
const hudStats = computed(() => {
  const keys = ['delusion', 'breakdown', 'clarity', 'fish', 'soft', 'evidence_count'];
  return keys.map((k) => ({ key: k, label: config.vars[k]?.label ?? k, value: fmt(state.vars[k]) }));
});
</script>

<template>
  <Transition name="fade">
    <div
      v-if="post"
      class="phone-overlay"
      :class="{ 'wx-overlay': isChat }"
      :data-phone-id="state.phoneId"
      @click.stop
    >
      <div
        class="phone-shell"
        :class="['app-' + post.app, { 'dy-detail': isDyDetail, 'wx-mode': isChat }]"
      >
        <!-- ==================== 微信聊天模式 ==================== -->
        <template v-if="isChat">
          <div class="wx-app">
            <div class="wx-statusbar">
              <span class="wx-clock">{{ wxClock }}</span>
              <span class="wx-status-icons" aria-hidden="true">
                <svg class="wx-sig" viewBox="0 0 18 12">
                  <rect x="0" y="8" width="3" height="4" rx="0.8" />
                  <rect x="5" y="6" width="3" height="6" rx="0.8" />
                  <rect x="10" y="3.5" width="3" height="8.5" rx="0.8" />
                  <rect x="15" y="1" width="3" height="11" rx="0.8" />
                </svg>
                <span class="wx-net">5G</span>
                <svg class="wx-batt" viewBox="0 0 27 13">
                  <rect x="0.7" y="0.7" width="22" height="11.6" rx="3.2" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45" />
                  <rect x="2.5" y="2.5" width="17" height="8" rx="1.8" fill="currentColor" />
                  <path d="M24.5 4.2v4.6c1.2-.4 1.8-1.1 1.8-2.3s-.6-1.9-1.8-2.3z" fill="currentColor" opacity="0.45" />
                </svg>
              </span>
            </div>

            <header class="wx-nav">
              <span class="wx-nav-ico wx-nav-back" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M15 4.5 7.5 12l7.5 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </span>
              <div class="wx-nav-title">{{ wxTitle }}</div>
              <span class="wx-nav-ico wx-nav-more" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <circle cx="5" cy="12" r="1.7" />
                  <circle cx="12" cy="12" r="1.7" />
                  <circle cx="19" cy="12" r="1.7" />
                </svg>
              </span>
            </header>

            <div ref="chatScrollEl" class="wx-chat-scroll">
              <div class="wx-timebar">{{ wxTimeLabel }}</div>

              <div v-for="(m, i) in wxItems" :key="m.key" class="wx-row" :class="m.side">
                <div
                  class="wx-avatar"
                  :style="m.avatar.bg ? { backgroundColor: m.avatar.bg } : undefined"
                  aria-hidden="true"
                >
                  <img v-if="m.avatar.img" :src="m.avatar.img" alt="" draggable="false" decoding="async" />
                  <span v-else>{{ m.avatar.char }}</span>
                </div>

                <div class="wx-col">
                  <div v-if="m.showName" class="wx-sender">{{ m.sender }}</div>

                  <template v-if="m.kind === 'text'">
                    <div class="wx-bubble">{{ m.text }}</div>
                  </template>

                  <template v-else-if="m.kind === 'video'">
                    <div class="wx-video-wrap">
                      <div
                        class="wx-video-card"
                        :class="{ playing: playingVideo === i }"
                        @click="playVideo(i, $event)"
                      >
                        <video
                          :ref="(el) => setVideoEl(el, i)"
                          :src="m.video"
                          preload="auto"
                          playsinline
                          :controls="playingVideo === i"
                          @pause="onVideoPause(i)"
                          @ended="onVideoPause(i)"
                          @click.stop
                        ></video>
                        <div v-if="playingVideo !== i" class="wx-video-cover">
                          <span class="wx-video-play"><i></i></span>
                          <span class="wx-video-dur">{{ videoDuration(m.videoLabel) }}</span>
                        </div>
                      </div>
                      <div v-if="m.videoLabel" class="wx-video-label">{{ m.videoLabel }}</div>
                    </div>
                  </template>

                  <template v-else-if="m.kind === 'shots'">
                    <div v-for="(shot, si) in m.shots || []" :key="si" class="wx-shot">
                      <div class="wx-shot-head">{{ shot.title }}</div>
                      <div class="wx-shot-body">
                        <div
                          v-for="(ln, li) in shot.lines"
                          :key="li"
                          class="wx-shot-line"
                          :class="ln.side"
                        >
                          <div class="wx-shot-bubble">{{ ln.text }}</div>
                        </div>
                      </div>
                    </div>
                  </template>
                </div>
              </div>
            </div>

            <!-- 点底部输入条才展开：回复选项 / 选择后的结果 -->
            <template v-if="replyOpen">
              <div v-if="result === null" class="wx-reply-area">
                <div v-if="post.hint" class="phone-hint wx-reply-hint">
                  <span class="wx-reply-label">回复</span><span>{{ post.hint }}</span>
                </div>
                <div class="phone-actions wx-actions">
                  <button
                    v-for="(a, i) in post.actions || []"
                    :key="i"
                    class="phone-action-btn"
                    :class="a.kind || 'ghost'"
                    type="button"
                    @click.stop="onAction(i)"
                  >
                    {{ a.label }}
                  </button>
                  <button
                    v-if="!(post.actions && post.actions.length)"
                    class="phone-action-btn primary"
                    type="button"
                    @click.stop="onContinue"
                  >
                    收起手机
                  </button>
                </div>
              </div>

              <div v-else class="wx-reply-area wx-result-area">
                <div class="phone-result wx-result">
                  <div class="wx-result-body">
                    <img v-if="resultImage" class="wx-result-image" :src="resultImage" alt="他发来的选鞋截图" loading="lazy" decoding="async" />
                    <div class="phone-result-text">{{ result }}</div>
                  </div>
                  <button class="phone-action-btn primary" type="button" @click.stop="onContinue">
                    收起手机 →
                  </button>
                </div>
              </div>
            </template>

            <div
              class="wx-inputbar"
              :class="{ open: replyOpen }"
              role="button"
              tabindex="0"
              :aria-expanded="replyOpen"
              aria-label="发消息，点击展开回复选项"
              @click.stop="toggleReply"
              @keydown.enter.prevent="toggleReply"
              @keydown.space.prevent="toggleReply"
            >
              <span class="wx-ib-ico wx-ib-voice">
                <svg viewBox="0 0 28 28">
                  <circle cx="14" cy="14" r="12.4" fill="none" stroke="currentColor" stroke-width="1.5" />
                  <path d="M8.8 11.2v5.6h2.9l3.6 3V8.2l-3.6 3H8.8z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
                  <path d="M18.4 11.2a4 4 0 0 1 0 5.6M20.8 8.8a7.4 7.4 0 0 1 0 10.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                </svg>
              </span>
              <div class="wx-input-fake">
                <span class="wx-input-placeholder">{{ wxInputPlaceholder }}</span>
                <span v-if="wxInputTip" class="wx-input-tip">{{ wxInputTip }}</span>
              </div>
              <span class="wx-ib-ico wx-ib-emoji">
                <svg viewBox="0 0 28 28">
                  <circle cx="14" cy="14" r="12.2" fill="none" stroke="currentColor" stroke-width="1.6" />
                  <circle cx="10" cy="12" r="1.3" fill="currentColor" />
                  <circle cx="18" cy="12" r="1.3" fill="currentColor" />
                  <path d="M9.2 16.2c1 2.3 2.6 3.4 4.8 3.4s3.8-1.1 4.8-3.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                </svg>
              </span>
              <span class="wx-ib-ico wx-ib-plus">
                <svg viewBox="0 0 28 28">
                  <circle cx="14" cy="14" r="12.2" fill="none" stroke="currentColor" stroke-width="1.6" />
                  <path d="M14 8.8v10.4M8.8 14h10.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                </svg>
              </span>
            </div>
          </div>

          <div class="wx-gamefoot">
            <div class="phone-hud">
              <span v-for="s in hudStats" :key="s.key">{{ s.label }} <b>{{ s.value }}</b></span>
            </div>
          </div>
        </template>

        <!-- ==================== 抖音 / 朋友圈（原逻辑） ==================== -->
        <template v-else>
          <div class="phone-status">
            <span>{{ post.time || '刚刚' }}</span>
            <span class="phone-status-icons">5G ▮▮▮　87%</span>
          </div>

          <!-- 抖音图文详情页顶部搜索栏 -->
          <template v-if="isDyDetail">
            <div class="dy-topbar">
              <span class="dy-back">‹</span>
              <div class="dy-search">
                <svg class="dy-search-ico" viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-4-4" />
                </svg>
                <span>搜你想看的</span>
              </div>
              <span class="dy-search-btn">搜索</span>
            </div>
            <div class="phone-hud dy-hud">
              <span v-for="s in hudStats" :key="s.key">{{ s.label }} <b>{{ s.value }}</b></span>
            </div>
          </template>

          <div v-else class="phone-app-head">
            <div class="phone-app-title">
              <div class="phone-app-label">{{ appLabel }}</div>
              <div class="phone-account">{{ post.account || post.chatTitle || '历历在目' }}</div>
            </div>
            <div class="phone-hud">
              <span v-for="s in hudStats" :key="s.key">{{ s.label }} <b>{{ s.value }}</b></span>
            </div>
          </div>

          <div class="phone-screen">
            <!-- 抖音图文详情页（全屏沉浸式） -->
            <template v-if="isDyDetail">
              <div class="dy-page">
                <div class="dy-stage">
                  <img class="dy-image" :src="post.image" alt="" decoding="async" fetchpriority="high" />
                  <div class="dy-shade"></div>

                  <div class="dy-rail">
                    <div class="dy-avatar">
                      <img src="/assets/images/phone/douyin/avatar.webp?v=2" alt="历历在目" />
                      <span class="dy-follow">+</span>
                    </div>
                    <button
                      class="dy-rail-item dy-rail-like"
                      :class="{ active: liked }"
                      type="button"
                      :aria-pressed="liked"
                      aria-label="点赞"
                      @click.stop="liked = !liked"
                    >
                      <svg class="dy-ico" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 21.2c-.3 0-.6-.1-.8-.3C7 17.4 2 13.1 2 8.6 2 5.5 4.4 3.2 7.4 3.2c1.8 0 3.5.8 4.6 2.2 1.1-1.4 2.8-2.2 4.6-2.2 3 0 5.4 2.3 5.4 5.4 0 4.5-5 8.8-9.2 12.3-.2.2-.5.3-.8.3z" />
                      </svg>
                      <span>{{ (post.likes ?? 0) + (liked ? 1 : 0) }}</span>
                    </button>
                    <button
                      class="dy-rail-item dy-rail-comment"
                      type="button"
                      aria-label="查看评论"
                      @click.stop="showComments = true"
                    >
                      <svg class="dy-ico" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 3C6.5 3 2 6.7 2 11.2c0 2.6 1.5 4.9 3.9 6.4L5 21l4-1.9c1 .2 2 .4 3 .4 5.5 0 10-3.7 10-8.2S17.5 3 12 3z" />
                      </svg>
                      <span>{{ post.comments?.length ?? 0 }}</span>
                    </button>
                    <button
                      class="dy-rail-item dy-rail-fav"
                      :class="{ active: favorited }"
                      type="button"
                      :aria-pressed="favorited"
                      aria-label="收藏"
                      @click.stop="favorited = !favorited"
                    >
                      <svg class="dy-ico" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3 6.2 20.4l1.1-6.5L2.6 9.3l6.5-.9L12 2.5z" />
                      </svg>
                      <span>{{ favorited ? '已收藏' : '收藏' }}</span>
                    </button>
                    <div class="dy-rail-item dy-record">
                      <div class="dy-disc">♪</div>
                      <span>拍同款</span>
                    </div>
                  </div>

                  <div class="dy-info">
                    <div class="dy-userline">
                      <span class="dy-user">@{{ post.account || '历历在目' }}</span>
                      <span class="dy-tag">图文</span>
                      <span class="dy-date">{{ post.handle || post.time }}</span>
                    </div>
                    <div class="dy-caption">{{ post.text }}<span class="dy-expand">展开</span></div>
                    <div class="dy-music">
                      <span class="dy-music-go">去汽水听 ›</span>
                      <span class="dy-music-name">没你的冬天 - 芒果y/LazyLord/Cookie</span>
                    </div>
                  </div>
                </div>

                <div
                  class="dy-comment-bar"
                  :class="{ open: replyOpen }"
                  role="button"
                  tabindex="0"
                  :aria-expanded="replyOpen"
                  aria-label="点击展开互动选项"
                  @click.stop="toggleReply"
                  @keydown.enter.prevent="toggleReply"
                  @keydown.space.prevent="toggleReply"
                >
                  <div class="dy-comment-input">
                    <span class="dy-comment-placeholder">愿得一牛心，白首不分离。</span>
                    <span class="dy-input-tip">（点击才能交互）</span>
                  </div>
                </div>
              </div>
            </template>

            <!-- 朋友圈 / 其他动态 -->
            <template v-else>
              <div class="feed-card">
                <div class="feed-head">
                  <div class="feed-avatar">牛</div>
                  <div>
                    <div class="feed-name">{{ post.account || '历历在目' }}</div>
                    <div class="feed-time">{{ post.handle || post.time }}</div>
                  </div>
                </div>
                <div class="feed-text">{{ post.text }}</div>
                <div v-if="post.image" class="feed-image-wrap">
                  <img class="feed-image" :src="post.image" alt="" loading="lazy" decoding="async" />
                  <div v-if="post.imageCaption" class="feed-image-caption">{{ post.imageCaption }}</div>
                </div>
                <div class="feed-stats">
                  <span>♡ {{ post.likes ?? 0 }}</span>
                  <span>💬 {{ post.comments?.length ?? 0 }}</span>
                  <span v-if="post.app === 'douyin'">↗ 分享</span>
                </div>
                <div v-if="post.comments && post.comments.length" class="feed-comments">
                  <div v-for="(c, i) in post.comments" :key="i" class="feed-comment">
                    <b>{{ c.name }}</b>{{ c.text }}
                  </div>
                </div>
              </div>
            </template>

            <!-- 非抖音详情页（朋友圈/普通动态）保留页面内交互；抖音详情的交互收进评论条触发的底部抽屉 -->
            <template v-if="!isDyDetail">
              <div v-if="post.hint" class="phone-hint">{{ post.hint }}</div>

              <div v-if="result === null" class="phone-actions">
                <button
                  v-for="(a, i) in post.actions || []"
                  :key="i"
                  class="phone-action-btn"
                  :class="a.kind || 'ghost'"
                  type="button"
                  @click.stop="onAction(i)"
                >
                  {{ a.label }}
                </button>
                <button
                  v-if="!(post.actions && post.actions.length)"
                  class="phone-action-btn primary"
                  type="button"
                  @click.stop="onContinue"
                >
                  收起手机
                </button>
              </div>

              <div v-else class="phone-result">
                <img v-if="resultImage" class="dy-result-image" :src="resultImage" alt="" loading="lazy" decoding="async" />
                <div class="phone-result-text">{{ result }}</div>
                <button class="phone-action-btn primary" type="button" @click.stop="onContinue">
                  收起手机 →
                </button>
              </div>
            </template>
          </div>
        </template>

        <!-- 黑料相册 -->
        <details class="phone-evidence" v-if="evidenceList.length">
          <summary>黑料相册 <span>{{ ownedCount }} / {{ evidenceList.length }}</span></summary>
          <div class="phone-evidence-list">
            <div v-for="e in evidenceList" :key="e.flag" class="ev-row" :class="{ owned: e.owned }">
              <div class="ev-title">{{ e.owned ? e.title : '？？？' }}</div>
              <div v-if="e.owned && e.desc" class="ev-desc">{{ e.desc }}</div>
            </div>
          </div>
        </details>

        <!-- 抖音：点底部评论条后弹出的互动选项抽屉 -->
        <Transition name="fade">
          <div
            v-if="isDyDetail && replyOpen"
            class="dy-action-layer"
            @click.stop.self="closeActions"
          >
            <div class="dy-action-sheet" role="dialog" aria-modal="true" aria-label="互动选项" @click.stop>
              <div class="dy-action-grip"></div>
              <div class="dy-action-head">
                <div class="dy-action-hint">{{ post.hint || '你要怎么做？' }}</div>
                <button
                  v-if="result === null"
                  class="dy-action-close"
                  type="button"
                  aria-label="收起互动选项"
                  @click.stop="closeActions"
                >
                  ✕
                </button>
              </div>
              <div v-if="result === null" class="phone-actions dy-actions">
                <button
                  v-for="(a, i) in post.actions || []"
                  :key="i"
                  class="phone-action-btn"
                  :class="a.kind || 'ghost'"
                  type="button"
                  @click.stop="onAction(i)"
                >
                  {{ a.label }}
                </button>
                <button
                  v-if="!(post.actions && post.actions.length)"
                  class="phone-action-btn primary"
                  type="button"
                  @click.stop="onContinue"
                >
                  收起手机
                </button>
              </div>
              <div v-else class="phone-result dy-result">
                <img v-if="resultImage" class="dy-result-image" :src="resultImage" alt="" loading="lazy" decoding="async" />
                <div class="phone-result-text">{{ result }}</div>
                <button class="phone-action-btn primary" type="button" @click.stop="onContinue">
                  收起手机 →
                </button>
              </div>
            </div>
          </div>
        </Transition>

        <Transition name="fade">
          <div v-if="showComments" class="dy-comment-layer" @click.stop="showComments = false">
            <div class="dy-comment-sheet" @click.stop>
              <div class="dy-comment-sheet-head">
                <span>共 {{ post.comments?.length ?? 0 }} 条评论</span>
                <button
                  class="dy-comment-close"
                  type="button"
                  aria-label="关闭评论"
                  @click.stop="showComments = false"
                >
                  ✕
                </button>
              </div>
              <div v-if="post.comments && post.comments.length" class="dy-comments">
                <div v-for="(c, i) in post.comments" :key="i" class="dy-comment">
                  <b>{{ c.name }}</b>{{ c.text }}
                </div>
              </div>
              <div v-else class="dy-empty">还没有评论</div>
              <div class="dy-sheet-input">愿得一牛心，白首不分离。</div>
            </div>
          </div>
        </Transition>
      </div>
    </div>
  </Transition>
</template>
