<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { audio } from '../engine/audio';
import { renderExamCard } from '../engine/examCard';
import {
  EXAM_QUESTIONS,
  EXAM_SIZE,
  answerLetter,
  buildExamPaper,
  buildExamShareText,
  evaluateExam,
  findExamQuestion,
  getExamGrade,
  type ExamAnswer,
  type ExamQuestion,
  type ExamReport,
} from '../engine/niuExam';
import { persistProfile, profile, toast } from '../engine/useGame';

const emit = defineEmits<{ (e: 'close'): void }>();
type Stage = 'intro' | 'quiz' | 'result' | 'wrongbook';

const stage = ref<Stage>('intro');
const returnStage = ref<'intro' | 'result'>('intro');
const paper = ref<ExamQuestion[]>([]);
const index = ref(0);
const selected = ref<number | null>(null);
const answers = ref<ExamAnswer[]>([]);
const report = ref<ExamReport | null>(null);
const wasNewBest = ref(false);
const imageUrl = ref('');
const errorMsg = ref('');
const busyImage = ref(false);
const copied = ref(false);
const panelEl = ref<HTMLElement | null>(null);
let copiedTimer: number | undefined;
let disposed = false;

const current = computed(() => paper.value[index.value] ?? null);
const currentCorrect = computed(() => {
  if (!current.value || selected.value === null) return false;
  return selected.value === current.value.answer;
});
const isLast = computed(() => index.value >= paper.value.length - 1);
const progress = computed(() => {
  if (!paper.value.length) return 0;
  return Math.round(((index.value + (selected.value !== null ? 1 : 0)) / paper.value.length) * 100);
});
const correctSoFar = computed(
  () =>
    answers.value.filter((a) => {
      const q = findExamQuestion(a.questionId);
      return !!q && a.selected === q.answer;
    }).length,
);
const streakNow = computed(() => {
  let streak = 0;
  for (let i = answers.value.length - 1; i >= 0; i--) {
    const a = answers.value[i]!;
    const q = findExamQuestion(a.questionId);
    if (!q || a.selected !== q.answer) break;
    streak++;
  }
  return streak;
});
const wrongCount = computed(() => profile.examWrong.filter((id) => !!findExamQuestion(id)).length);
const wrongQuestions = computed(() =>
  profile.examWrong
    .map((id) => findExamQuestion(id))
    .filter((q): q is ExamQuestion => !!q),
);
const bestGrade = computed(() => (profile.examAttempts > 0 ? getExamGrade(profile.examBest, EXAM_SIZE) : null));

// 切换答题/成绩/错题本时回到弹层顶部，避免继承上一个页面的滚动位置。
watch(stage, () => {
  void nextTick(() => {
    if (panelEl.value) panelEl.value.scrollTop = 0;
  });
});

function startExam(): void {
  paper.value = buildExamPaper(Math.random);
  index.value = 0;
  selected.value = null;
  answers.value = [];
  report.value = null;
  imageUrl.value = '';
  errorMsg.value = '';
  busyImage.value = false;
  copied.value = false;
  wasNewBest.value = false;
  stage.value = 'quiz';
  audio.playSfx('click');
}

function choose(optionIndex: number): void {
  const q = current.value;
  if (!q || selected.value !== null) return;
  selected.value = optionIndex;
  answers.value.push({ questionId: q.id, selected: optionIndex });
  audio.playSfx(optionIndex === q.answer ? 'chime' : 'moo');
}

function nextQuestion(): void {
  if (selected.value === null) return;
  if (!isLast.value) {
    index.value++;
    selected.value = null;
    audio.playSfx('click');
    return;
  }
  finishExam();
}

async function finishExam(): Promise<void> {
  const result = evaluateExam(answers.value);
  const previousBest = profile.examBest;
  report.value = result;
  wasNewBest.value = result.correct > previousBest;
  profile.examAttempts += 1;
  profile.examBest = Math.max(previousBest, result.correct);
  for (const id of result.wrongIds) {
    if (!profile.examWrong.includes(id)) profile.examWrong.push(id);
  }
  persistProfile();
  stage.value = 'result';
  imageUrl.value = '';
  errorMsg.value = '';
  busyImage.value = true;
  await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
  if (disposed) return;
  try {
    imageUrl.value = renderExamCard(result, {
      playerName: profile.name || '匿名牛学考生',
      attemptNo: profile.examAttempts,
      bestScore: profile.examBest,
      wrongBookCount: wrongCount.value,
    });
  } catch (e) {
    errorMsg.value = (e as Error).message || '成绩诊断书生成失败';
  } finally {
    busyImage.value = false;
  }
}

function openWrongbook(from: 'intro' | 'result'): void {
  returnStage.value = from;
  stage.value = 'wrongbook';
  audio.playSfx('click');
}

function backFromWrongbook(): void {
  stage.value = returnStage.value;
  audio.playSfx('click');
}

function saveImage(): void {
  if (!imageUrl.value || !report.value) return;
  const link = document.createElement('a');
  link.href = imageUrl.value;
  link.download = `牛之恋-牛学诊断书-${report.value.grade.title}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  toast('成绩诊断书已生成；若浏览器未弹出下载，可长按图片保存或直接截图');
}

async function copyReport(): Promise<void> {
  if (!report.value) return;
  const text = buildExamShareText(report.value, profile.name || '匿名牛学考生', {
    attemptNo: profile.examAttempts,
    bestScore: profile.examBest,
  });
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      throw new Error('clipboard unavailable');
    }
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (!ok) throw new Error('copy fallback failed');
    } catch {
      toast('复制失败，请截图或长按成绩图保存');
      return;
    }
  }
  copied.value = true;
  toast('成绩文案已复制，快发给同学对答案');
  if (copiedTimer !== undefined) window.clearTimeout(copiedTimer);
  copiedTimer = window.setTimeout(() => {
    copied.value = false;
    copiedTimer = undefined;
  }, 2400);
}

function close(): void {
  emit('close');
}

function onMaskClick(): void {
  if (stage.value !== 'quiz') close();
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return;
  if (stage.value === 'quiz') return;
  e.preventDefault();
  close();
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => {
  disposed = true;
  window.removeEventListener('keydown', onKeydown);
  if (copiedTimer !== undefined) window.clearTimeout(copiedTimer);
});
</script>

<template>
  <div class="exam-mask" @click.self="onMaskClick">
    <div ref="panelEl" class="exam-panel" :class="`stage-${stage}`" role="dialog" aria-modal="true" aria-label="牛学水平测试">
      <header class="exam-topbar">
        <div>
          <div class="exam-eyebrow">NIU STUDIES EXAM <i>·</i> v1.3</div>
          <h2 class="exam-title">牛学水平测试</h2>
        </div>
        <button type="button" class="close-btn" aria-label="关闭牛学水平测试" @click="close">✕</button>
      </header>

      <!-- 首页 -->
      <section v-if="stage === 'intro'" class="exam-intro">
        <div class="exam-crest" aria-hidden="true">
          <span>牛学</span>
          <small>LEVEL TEST</small>
        </div>
        <h3>你有多懂牛主任的脑回路？</h3>
        <p class="exam-lead">
          从原剧情、手机考古、十个结局和真实影像里随机抽
          <b>{{ EXAM_SIZE }} 道题</b>。答对得分，答错当场解析，并自动收进错题本。
        </p>

        <div class="exam-stat-row">
          <div class="exam-stat is-best">
            <small>历史最佳</small>
            <b v-if="profile.examAttempts > 0">{{ profile.examBest }}<em>/{{ EXAM_SIZE }}</em></b>
            <b v-else>—</b>
            <span>{{ bestGrade ? bestGrade.title : '还没考过' }}</span>
          </div>
          <div class="exam-stat">
            <small>已测试</small>
            <b>{{ profile.examAttempts }}<em>次</em></b>
            <span>每次随机抽题</span>
          </div>
          <div class="exam-stat">
            <small>错题本</small>
            <b>{{ wrongCount }}<em>题</em></b>
            <span>{{ wrongCount ? '可随时复习解析' : '答错自动收录' }}</span>
          </div>
        </div>

        <div class="exam-actions">
          <button type="button" class="btn btn-primary exam-main-btn" @click="startExam">
            <span>开始测试</span><small>{{ EXAM_SIZE }} 题 · 约 3 分钟</small>
          </button>
          <button type="button" class="exam-ghost-btn" @click="openWrongbook('intro')">
            <span>错题本 / 解析</span><b>{{ wrongCount }}</b>
          </button>
        </div>
        <p class="exam-note">题库 {{ EXAM_QUESTIONS.length }} 题 · 五大分类随机组卷 · 只更新考试成绩与错题本，不碰主线存档</p>
      </section>

      <!-- 答题 -->
      <section v-else-if="stage === 'quiz' && current" class="exam-quiz">
        <div class="exam-quiz-top">
          <span class="exam-step">QUESTION <b>{{ String(index + 1).padStart(2, '0') }}</b> / {{ paper.length }}</span>
          <div class="exam-badges">
            <span class="exam-cat">{{ current.category }}</span>
            <span class="exam-diff">{{ current.difficulty }}</span>
          </div>
        </div>
        <div class="exam-progress"><i :style="{ width: progress + '%' }"></i></div>
        <div class="exam-meta-row">
          <span>已答对 <b>{{ correctSoFar }}</b></span>
          <span>当前连对 <b>{{ streakNow }}</b></span>
        </div>

        <div class="exam-card" :data-qid="current.id">
          <div class="exam-qno">Q{{ String(index + 1).padStart(2, '0') }}</div>
          <h3 class="exam-question">{{ current.prompt }}</h3>
          <div class="exam-options">
            <button
              v-for="(option, i) in current.options"
              :key="i"
              type="button"
              class="exam-option"
              :class="{
                selected: selected === i,
                correct: selected !== null && i === current.answer,
                wrong: selected === i && i !== current.answer,
                dim: selected !== null && selected !== i && i !== current.answer,
              }"
              :disabled="selected !== null"
              @click="choose(i)"
            >
              <span class="exam-opt-letter">{{ answerLetter(i) }}</span>
              <span class="exam-opt-text">{{ option }}</span>
              <span v-if="selected !== null && i === current.answer" class="exam-opt-mark">✓</span>
              <span v-else-if="selected === i" class="exam-opt-mark">✗</span>
            </button>
          </div>

          <Transition name="fade">
            <div v-if="selected !== null" class="exam-feedback" :class="currentCorrect ? 'is-correct' : 'is-wrong'">
              <div class="exam-feedback-head">
                <b>{{ currentCorrect ? '✓ 牛学认证 · 答对了' : '✗ 滤镜碎裂 · 答错了' }}</b>
                <span v-if="!currentCorrect">正确答案 {{ answerLetter(current.answer) }} · {{ current.options[current.answer] }}</span>
              </div>
              <p class="exam-explanation"><em>解析</em>{{ current.explanation }}</p>
              <blockquote v-if="current.quote">{{ current.quote }}</blockquote>
            </div>
          </Transition>
        </div>

        <div class="exam-nav">
          <button type="button" class="exam-quit-link" @click="close">退出测试</button>
          <button type="button" class="btn btn-primary exam-next-btn" :disabled="selected === null" @click="nextQuestion">
            {{ isLast ? '生成成绩诊断书' : '下一题 →' }}
          </button>
        </div>
      </section>

      <!-- 成绩诊断书 -->
      <section
        v-else-if="stage === 'result' && report"
        class="exam-result"
        :style="{ '--grade-accent': report.grade.accent }"
      >
        <div class="exam-result-head">
          <div>
            <div class="exam-result-eyebrow">EXAM REPORT · 成绩诊断书</div>
            <h3>{{ report.grade.title }}</h3>
            <small>{{ report.grade.en }}</small>
          </div>
          <div class="exam-result-score">
            <b>{{ report.correct }}</b><span>/ {{ report.total }}</span>
          </div>
        </div>
        <div class="exam-result-badges">
          <span v-if="wasNewBest" class="is-new">NEW · 历史新高</span>
          <span>正确率 {{ report.accuracy }}%</span>
          <span>最高连对 {{ report.maxStreak }} 题</span>
          <span>本次错题 {{ report.wrongIds.length }} 题</span>
        </div>
        <div class="exam-report-scroll">
          <div v-if="busyImage" class="exam-loading">
            <div class="diagnosis-dots"><i></i><i></i><i></i></div>
            <span>正在给成绩诊断书盖章…</span>
          </div>
          <img
            v-else-if="imageUrl"
            class="exam-card-image"
            :src="imageUrl"
            :alt="`牛学水平测试成绩诊断书：${report.grade.title}，答对 ${report.correct} / ${report.total} 题`"
            draggable="false"
          />
          <div v-else class="exam-error">{{ errorMsg || '成绩诊断书生成失败' }}</div>
        </div>
        <p class="exam-save-tip">手机：长按图片保存或直接截图 · 电脑：点「保存成绩图」下载 PNG</p>
        <div class="exam-result-actions">
          <button type="button" class="btn btn-primary" :disabled="!imageUrl" @click="saveImage">保存成绩图</button>
          <button type="button" class="btn btn-paper" :disabled="!report" @click="copyReport">{{ copied ? '已复制 ✓' : '复制成绩文案' }}</button>
        </div>
        <div class="exam-result-links">
          <button type="button" @click="openWrongbook('result')">错题本 · 含本次解析 <b>{{ wrongCount }}</b></button>
          <i>·</i>
          <button type="button" @click="startExam">再测一次</button>
          <i>·</i>
          <button type="button" @click="close">返回图鉴</button>
        </div>
      </section>

      <!-- 错题本 -->
      <section v-else-if="stage === 'wrongbook'" class="exam-wrongbook">
        <div class="wrong-head">
          <button type="button" class="exam-back-btn" @click="backFromWrongbook">← 返回</button>
          <div>
            <span>WRONG BOOK · 错题本</span>
            <b>{{ wrongCount }} 道待复习</b>
          </div>
        </div>
        <p class="wrong-lead">答错过的题会一直留在这里。正确答案和牛主任脑内解析都给你讲透，下次别再被他的滤镜骗到。</p>

        <div v-if="wrongQuestions.length" class="wrong-list">
          <article v-for="(q, idx) in wrongQuestions" :key="q.id" class="wrong-item" :data-cat="q.category">
            <div class="wrong-item-top">
              <span class="wrong-badge">NO.{{ String(idx + 1).padStart(2, '0') }}</span>
              <span class="wrong-cat">{{ q.category }} · {{ q.difficulty }}</span>
            </div>
            <h4>{{ q.prompt }}</h4>
            <div class="wrong-answer">
              <span>正确答案</span>
              <b>{{ answerLetter(q.answer) }}. {{ q.options[q.answer] }}</b>
            </div>
            <p class="wrong-explanation"><em>牛主任脑内解析</em>{{ q.explanation }}</p>
            <blockquote v-if="q.quote">{{ q.quote }}</blockquote>
          </article>
        </div>
        <div v-else class="wrong-empty">
          <div class="wrong-empty-mark">满</div>
          <h4>错题本还是空的</h4>
          <p>要么你还没考过，要么牛主任的脑回路已经被你拿捏了。去考一次试试。</p>
          <button type="button" class="btn btn-primary" @click="startExam">开始测试</button>
        </div>
      </section>
    </div>
  </div>
</template>
