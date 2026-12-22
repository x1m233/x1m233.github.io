// v1.3 验收：牛学水平测试（随机组卷/答对答错解析/错题本持久化/历史最佳）、
// 成绩诊断书 PNG/复制/下载、十个结局后日谈解锁阅读、图鉴入口、手机排版、按需加载性能。
// 用法：先启动本地服务，再 node scripts/verify-v13.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import {
  EXAM_CATEGORIES,
  EXAM_QUESTIONS,
  EXAM_SIZE,
  buildExamPaper,
  evaluateExam,
  getExamGrade,
} from '../src/engine/niuExam.ts';
import { AFTERWORDS } from '../src/engine/afterwords.ts';

const url = process.env.URL || 'http://127.0.0.1:8791/';
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = path.resolve('screenshots', 'v13');
fs.mkdirSync(outDir, { recursive: true });
const story = JSON.parse(fs.readFileSync(path.resolve('src/generated/story.json'), 'utf8'));

const notes = [];
const failures = [];
const assert = (ok, msg) => {
  if (!ok) failures.push(msg);
  notes.push(`${ok ? '✓' : '✗'} ${msg}`);
};

/* ---------------- 1. 纯逻辑：题库 / 随机组卷 / 等级诊断 ---------------- */
{
  assert(EXAM_QUESTIONS.length === 30, `question bank has 30 questions (${EXAM_QUESTIONS.length})`);
  const ids = new Set(EXAM_QUESTIONS.map((q) => q.id));
  assert(ids.size === 30, 'all question ids are unique');
  for (const cat of EXAM_CATEGORIES) {
    assert(EXAM_QUESTIONS.filter((q) => q.category === cat).length === 6, `category ${cat} has 6 questions`);
  }
  const valid = EXAM_QUESTIONS.every(
    (q) =>
      q.options.length === 4 &&
      q.answer >= 0 &&
      q.answer < q.options.length &&
      new Set(q.options).size === 4 &&
      q.explanation.length > 15,
  );
  assert(valid, 'every question has 4 unique options, valid answer index and an explanation');

  const qmap = new Map(EXAM_QUESTIONS.map((q) => [q.id, q]));
  const paper = buildExamPaper(() => 0.314159);
  assert(paper.length === EXAM_SIZE && new Set(paper.map((q) => q.id)).size === EXAM_SIZE, 'seeded exam paper has 12 unique questions');
  assert(EXAM_CATEGORIES.every((cat) => paper.filter((q) => q.category === cat).length >= 2), 'every exam paper covers all five categories with at least two questions');
  const perfect = evaluateExam(paper.map((q) => ({ questionId: q.id, selected: q.answer })));
  assert(perfect.correct === 12 && perfect.accuracy === 100 && perfect.maxStreak === 12 && perfect.wrongIds.length === 0, 'all-correct answers score 12/12 with 100% and a 12 streak');
  assert(perfect.grade.title === '牛学博士后', `perfect score gets 牛学博士后 (${perfect.grade.title})`);
  const zero = evaluateExam(paper.map((q) => ({ questionId: q.id, selected: (q.answer + 1) % 4 })));
  assert(zero.correct === 0 && zero.wrongIds.length === 12 && zero.grade.title === '反滤镜特级教师', 'all-wrong answers score 0/12 and get 反滤镜特级教师');
  const nine = evaluateExam(paper.map((q, i) => ({ questionId: q.id, selected: i < 9 ? q.answer : (q.answer + 1) % 4 })));
  assert(nine.correct === 9 && nine.grade.title === '护短科主任' && nine.categories.reduce((n, c) => n + c.total, 0) === 12, '9/12 gets 护短科主任 and category totals sum to 12');
  assert(getExamGrade(10).title === '牛学教授' && getExamGrade(6).title === '牛学在读研究生' && getExamGrade(4).title === '正常人类观察员', 'all intermediate grade thresholds are correct');
  assert(new Set(AFTERWORDS.map((a) => a.endingId)).size === 10 && AFTERWORDS.every((a) => a.paragraphs.length >= 3), 'ten endings each have a multi-paragraph afterword');
}

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-features=Translate'],
});

function watch(page, label) {
  page.on('pageerror', (e) => failures.push(`[${label}] PAGEERROR ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(`[${label}] HTTP ${r.status()} ${r.url()}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') failures.push(`[${label}] CONSOLE ${m.text()}`);
  });
}

async function answerPaper(page, mode, qmap, onFirst) {
  for (let i = 0; i < EXAM_SIZE; i++) {
    const card = page.locator('.exam-card[data-qid]');
    await card.waitFor({ state: 'visible' });
    const qid = await card.getAttribute('data-qid');
    const q = qmap.get(qid);
    if (!q) throw new Error(`unknown question id ${qid}`);
    const pick = mode === 'correct' ? q.answer : (q.answer + 1) % q.options.length;
    await page.locator('.exam-option').nth(pick).click();
    await page.locator('.exam-feedback').waitFor({ state: 'visible' });
    if (i === 0) {
      if (mode === 'correct') {
        const fb = await page.locator('.exam-feedback').innerText();
        assert(fb.includes('答对了') && fb.includes('解析'), 'correct answer immediately shows 牛学认证 + explanation');
        assert((await card.getAttribute('data-qid')) === q.id, 'quiz DOM exposes question id for deterministic verification');
      } else {
        const fb = await page.locator('.exam-feedback').innerText();
        assert(fb.includes('答错了') && fb.includes('正确答案') && fb.includes('解析'), 'wrong answer shows 滤镜碎裂 + correct answer + explanation');
      }
      await onFirst(page, q, pick);
    }
    await page.locator('.exam-next-btn').click();
    if (i < EXAM_SIZE - 1) await page.waitForTimeout(70);
  }
}

try {
  /* ---------------- 2. 桌面：图鉴入口 → 满分答卷 → 成绩诊断书 → 再考零分 → 错题本 ---------------- */
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: 'zh-CN',
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const page = await context.newPage();
    page.setDefaultTimeout(18000);
    watch(page, 'desktop');
    const loadedScripts = new Set();
    page.on('request', (r) => {
      const u = r.url();
      if (u.endsWith('.js')) loadedScripts.add(u.split('/').pop() || '');
    });
    await context.addInitScript(() => {
      try {
        sessionStorage.setItem('moo-vn:intro-seen:v1', '1');
        if (!localStorage.getItem('moo-vn:profile')) {
          localStorage.setItem(
            'moo-vn:profile',
            JSON.stringify({ name: '小林', endings: ['e01', 'e04', 'e10'], settings: { performanceMode: false } }),
          );
        }
      } catch {
        /* ignore */
      }
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.title-screen .e-title-main').waitFor({ state: 'visible' });
    await page.waitForTimeout(250);
    assert(![...loadedScripts].some((f) => /^NiuExam-|^EndingScreen-|^GalleryPanel-|^ExpansionHub-/.test(f)), `initial title loads no exam/ending/gallery/expansion chunks (${[...loadedScripts].filter((f) => f.startsWith('index-')).join(', ')})`);
    assert((await page.locator('.e-dlc-launch').count()) === 0, 'title page stays clean with no v1.3 entry button');

    await page.getByRole('button', { name: '结局图鉴' }).click();
    await page.locator('.gallery-panel').waitFor({ state: 'visible' });
    await page.waitForTimeout(280);
    assert([...loadedScripts].some((f) => f.startsWith('GalleryPanel-')), 'gallery chunk loads on demand when 结局图鉴 opens');
    assert(![...loadedScripts].some((f) => f.startsWith('NiuExam-')), 'exam chunk is still NOT loaded just because gallery is open');
    const tabs = (await page.locator('.gallery-panel .tab-btn').allInnerTexts()).map((t) => t.replace(/\s+/g, ''));
    assert(tabs.length === 5 && tabs.some((t) => t.includes('后日谈')), `gallery now has five tabs incl 后日谈 (${tabs.join(' | ')})`);
    const examEntry = page.locator('.gallery-exam-entry');
    assert(await examEntry.isVisible(), 'gallery shows the v1.3 牛学水平测试 entry');
    assert((await examEntry.innerText()).includes('v1.3 NEW') && !(await examEntry.isDisabled()), 'exam entry is enabled for players with at least one ending');
    await page.screenshot({ path: path.join(outDir, 'desktop-gallery-v13.png') });

    await examEntry.click();
    await page.locator('.exam-panel').waitFor({ state: 'visible' });
    assert([...loadedScripts].some((f) => f.startsWith('NiuExam-')), 'exam chunk loads only after the exam button is clicked');
    await page.waitForTimeout(220);
    const intro = await page.locator('.exam-panel').innerText();
    assert(intro.includes('你有多懂牛主任的脑回路') && intro.includes('还没考过') && intro.includes('题库 30 题'), 'exam intro shows rules, 30-question bank and fresh-profile state');
    await page.screenshot({ path: path.join(outDir, 'desktop-exam-intro.png') });

    // 空错题本。
    await page.locator('.exam-ghost-btn').click();
    assert((await page.locator('.wrong-empty').innerText()).includes('错题本还是空的'), 'opening empty 错题本 shows an explanatory empty state');
    await page.locator('.exam-back-btn').click();
    await page.locator('.exam-intro').waitFor({ state: 'visible' });

    const qmap = new Map(EXAM_QUESTIONS.map((q) => [q.id, q]));
    await page.locator('.exam-main-btn').click();
    await page.locator('.exam-card[data-qid]').waitFor({ state: 'visible' });
    assert((await page.locator('.exam-card').count()) === 1 && (await page.locator('.exam-option').count()) === 4, 'quiz screen shows one question with four options');
    await page.screenshot({ path: path.join(outDir, 'desktop-exam-question.png') });

    await answerPaper(page, 'correct', qmap, async (p, q) => {
      await p.screenshot({ path: path.join(outDir, 'desktop-exam-correct-feedback.png') });
    });

    await page.locator('.exam-result').waitFor({ state: 'visible' });
    await page.locator('.exam-card-image').waitFor({ state: 'visible' });
    await page.waitForFunction(() => {
      const img = document.querySelector('.exam-card-image');
      return !!img && img.complete && img.naturalWidth === 1080 && img.naturalHeight === 1440;
    });
    const perfectTitle = await page.locator('.exam-result-head h3').innerText();
    assert(perfectTitle === '牛学博士后', `perfect run shows grade 牛学博士后 (${perfectTitle})`);
    assert((await page.locator('.exam-result-score').innerText()).replace(/\s+/g, '') === '12/12', 'result header shows 12/12');
    assert((await page.locator('.exam-result-badges').innerText()).includes('历史新高'), 'first perfect score gets 历史新高 badge');
    let dataUrl = await page.locator('.exam-card-image').getAttribute('src');
    const perfectPng = Buffer.from(dataUrl.split(',')[1], 'base64');
    fs.writeFileSync(path.join(outDir, 'exam-card-perfect.png'), perfectPng);
    assert(perfectPng.length > 50000 && perfectPng[0] === 0x89 && perfectPng[1] === 0x50, `perfect-score PNG is valid (${Math.round(perfectPng.length / 1024)} KB)`);
    await page.screenshot({ path: path.join(outDir, 'desktop-exam-result-perfect.png') });
    let prof = await page.evaluate(() => JSON.parse(localStorage.getItem('moo-vn:profile') || '{}'));
    assert(prof.examBest === 12 && prof.examAttempts === 1 && Array.isArray(prof.examWrong) && prof.examWrong.length === 0, 'profile persists examBest=12, attempts=1 and empty wrong book after perfect run');

    await page.getByRole('button', { name: '复制成绩文案', exact: true }).click();
    await page.waitForTimeout(220);
    const copyResult = await page.evaluate(async () => {
      let text = '';
      try {
        if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') text = await navigator.clipboard.readText();
      } catch {
        /* HTTP 非安全上下文会拦截异步剪贴板；检查降级复制后的界面状态 */
      }
      return {
        text,
        buttonText: document.querySelector('.exam-result-actions .btn-paper')?.textContent || '',
        toastText: document.querySelector('.toast')?.textContent || '',
      };
    });
    const copyReadable = copyResult.text.includes('《牛之恋》牛学水平测试 · 成绩诊断书') && copyResult.text.includes('考生：小林') && copyResult.text.includes('成绩：12 / 12（正确率 100%）') && copyResult.text.includes('牛学等级：牛学博士后') && copyResult.text.includes('分类表现：脑内滤镜');
    const copyFallback = copyResult.buttonText.includes('已复制') && copyResult.toastText.includes('成绩文案已复制');
    assert(copyReadable || copyFallback, `copy writes full exam report text via Clipboard API or HTTP fallback (${copyReadable ? 'clipboard text' : copyResult.buttonText.trim()})`);
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 8000 }),
      page.locator('.exam-result-actions .btn-primary').click(),
    ]);
    assert(download.suggestedFilename() === '牛之恋-牛学诊断书-牛学博士后.png', `save exam card downloads named PNG (${download.suggestedFilename()})`);

    // 第二次故意全错：历史最佳保留，错题本持久收录。
    await page.locator('.exam-result-links button', { hasText: '再测一次' }).click();
    await page.locator('.exam-card[data-qid]').waitFor({ state: 'visible' });
    await answerPaper(page, 'wrong', qmap, async (p) => {
      await p.screenshot({ path: path.join(outDir, 'desktop-exam-wrong-feedback.png') });
    });
    await page.locator('.exam-result').waitFor({ state: 'visible' });
    await page.locator('.exam-card-image').waitFor({ state: 'visible' });
    await page.waitForFunction(() => {
      const img = document.querySelector('.exam-card-image');
      return !!img && img.complete && img.naturalWidth === 1080;
    });
    const zeroTitle = await page.locator('.exam-result-head h3').innerText();
    assert(zeroTitle === '反滤镜特级教师', `second all-wrong run shows humorous bottom grade (${zeroTitle})`);
    assert((await page.locator('.exam-result-score').innerText()).replace(/\s+/g, '') === '0/12', 'second run shows 0/12');
    dataUrl = await page.locator('.exam-card-image').getAttribute('src');
    const zeroPng = Buffer.from(dataUrl.split(',')[1], 'base64');
    fs.writeFileSync(path.join(outDir, 'exam-card-zero.png'), zeroPng);
    prof = await page.evaluate(() => JSON.parse(localStorage.getItem('moo-vn:profile') || '{}'));
    assert(prof.examBest === 12 && prof.examAttempts === 2 && prof.examWrong.length === 12, `second run keeps best 12/12, attempts=2 and stores 12 wrong questions (${prof.examWrong.length})`);

    await page.locator('.exam-result-links button', { hasText: '错题本' }).click();
    await page.locator('.wrong-list').waitFor({ state: 'visible' });
    const wrongItems = page.locator('.wrong-item');
    assert((await wrongItems.count()) === 12, '错题本 lists all 12 missed questions from the all-wrong run');
    const scrollTop = await page.locator('.exam-panel').evaluate((el) => el.scrollTop);
    assert(scrollTop === 0, `switching from result to 错题本 resets popup scroll to top (scrollTop=${scrollTop})`);
    const firstWrong = (await wrongItems.first().innerText()).replace(/\s+/g, ' ');
    assert(firstWrong.includes('正确答案') && firstWrong.includes('牛主任脑内解析'), 'wrong-book item contains correct answer and full brain explanation');
    await page.screenshot({ path: path.join(outDir, 'desktop-wrongbook-top.png') });

    await page.locator('.exam-back-btn').click();
    await page.locator('.exam-result').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: '关闭牛学水平测试' }).click();
    await page.locator('.gallery-panel').waitFor({ state: 'visible' });
    await page.waitForTimeout(180);
    const examEntryAfter = (await page.locator('.gallery-exam-entry').innerText()).replace(/\s+/g, ' ');
    assert(examEntryAfter.includes('历史最佳 12/12 · 牛学博士后'), `gallery entry now shows persisted best grade (${examEntryAfter})`);

    /* -------- 2b. 结局后日谈：图鉴列表 + 阅读弹层 -------- */
    await page.locator('.gallery-panel .tab-btn', { hasText: '后日谈' }).click();
    await page.locator('.afterword-gallery-list').waitFor({ state: 'visible' });
    const awCards = page.locator('.afterword-card');
    assert((await awCards.count()) === 10, '后日谈 tab lists all ten endings');
    assert((await page.locator('.afterword-card:not(.locked)').count()) === 3, 'only endings already achieved unlock their afterword (3/10)');
    const unlockedAw = (await page.locator('.afterword-card:not(.locked)').allInnerTexts()).join('\n');
    assert(unlockedAw.includes('进度条 100%，进度还是 0%') && unlockedAw.includes('PDF 的售后服务') && unlockedAw.includes('照完镜子以后'), 'unlocked afterwords match e01/e04/e10');
    const lockedAw = (await page.locator('.afterword-card.locked').first().innerText()).replace(/\s+/g, ' ');
    assert(lockedAw.includes('？？？') && lockedAw.includes('达成 ENDING 02 后解锁') && !lockedAw.includes('带刺的糖'), 'locked afterwords do not spoil the ending title or afterword');
    await page.screenshot({ path: path.join(outDir, 'desktop-afterwords-tab.png') });
    await page.locator('.afterword-card:not(.locked)').first().click();
    await page.locator('.afterword-panel').waitFor({ state: 'visible' });
    const aw = page.locator('.afterword-panel');
    assert((await aw.locator('.aw-title').innerText()).includes('进度条 100%'), 'clicking unlocked afterword opens the readable 后来呢 panel');
    assert((await aw.locator('.aw-body p').count()) === 3, 'afterword reader shows three full paragraphs');
    assert((await aw.innerText()).includes('暧昧永动机，今日依旧满负荷运转'), 'afterword body text is complete and readable');
    await page.screenshot({ path: path.join(outDir, 'desktop-afterword-reader.png') });
    await page.locator('.aw-close-btn').click();
    await page.locator('.afterword-panel').waitFor({ state: 'detached' });

    // 结局卡片上也应有阅读后日谈入口。
    await page.locator('.gallery-panel .tab-btn', { hasText: '结局' }).click();
    await page.locator('.ending-gallery-item:not(.locked)').first().waitFor({ state: 'visible' });
    assert((await page.locator('.ending-afterword-link').count()) === 3, 'each unlocked ending card offers a direct 阅读后日谈 link');
    await page.locator('.ending-afterword-link').nth(1).click();
    await page.locator('.afterword-panel').waitFor({ state: 'visible' });
    assert((await page.locator('.aw-title').innerText()).includes('PDF 的售后服务'), 'ending-card afterword link opens the matching ending epilogue');
    await page.getByRole('button', { name: '关闭后日谈' }).click();
    await page.locator('.afterword-panel').waitFor({ state: 'detached' });

    // 刷新后最佳成绩和错题本仍在。
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.title-screen .e-title-main').waitFor({ state: 'visible' });
    prof = await page.evaluate(() => JSON.parse(localStorage.getItem('moo-vn:profile') || '{}'));
    assert(prof.examBest === 12 && prof.examAttempts === 2 && prof.examWrong?.length === 12, 'best score, attempts and wrong book persist across a real page reload');
    await context.close();
  }

  /* ---------------- 3. 持久化 + 未通关锁定 + 手机竖屏排版 ---------------- */
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'zh-CN',
      userAgent:
        'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
    });
    const page = await context.newPage();
    page.setDefaultTimeout(18000);
    watch(page, 'mobile');
    await context.addInitScript(() => {
      try {
        sessionStorage.setItem('moo-vn:intro-seen:v1', '1');
        if (!localStorage.getItem('moo-vn:profile')) {
          localStorage.setItem(
            'moo-vn:profile',
            JSON.stringify({
              name: '手机同学',
              endings: ['e04'],
              examBest: 9,
              examAttempts: 3,
              examWrong: ['brain-smile', 'phone-diary-seconds'],
              settings: { performanceMode: true },
            }),
          );
        }
      } catch {
        /* ignore */
      }
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.title-screen .e-title-main').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: '结局图鉴' }).click();
    await page.locator('.gallery-panel').waitFor({ state: 'visible' });
    await page.waitForTimeout(350);
    const entryText = (await page.locator('.gallery-exam-entry').innerText()).replace(/\s+/g, ' ');
    assert(entryText.includes('历史最佳 9/12 · 护短科主任'), 'saved best score and grade survive a fresh page load');
    const entryBox = await page.locator('.gallery-exam-entry').boundingBox();
    assert(!!entryBox && entryBox.x >= 0 && entryBox.x + entryBox.width <= 390, 'mobile: exam entry fits inside 390px viewport');
    await page.locator('.gallery-exam-entry').click();
    await page.locator('.exam-panel').waitFor({ state: 'visible' });
    await page.waitForTimeout(180);
    const introStats = (await page.locator('.exam-stat-row').innerText()).replace(/\s+/g, ' ');
    assert(introStats.includes('9/12') && introStats.includes('护短科主任') && introStats.includes('3次') && introStats.includes('2题'), 'exam intro restores best score, grade, attempts and wrong-book count');
    const layoutInfo = await page.evaluate(() => ({
      vw: innerWidth,
      overflow: document.documentElement.scrollWidth - innerWidth,
      panel: (() => {
        const r = document.querySelector('.exam-panel')?.getBoundingClientRect();
        return r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null;
      })(),
    }));
    assert(layoutInfo.overflow <= 0 && !!layoutInfo.panel && layoutInfo.panel.left >= 8 && layoutInfo.panel.right <= layoutInfo.vw - 8, 'mobile: exam modal fits viewport with no horizontal overflow');
    await page.screenshot({ path: path.join(outDir, 'mobile-exam-intro.png') });

    // 手机答题界面。
    await page.locator('.exam-main-btn').click();
    await page.locator('.exam-card[data-qid]').waitFor({ state: 'visible' });
    const qmap = new Map(EXAM_QUESTIONS.map((q) => [q.id, q]));
    const qid = await page.locator('.exam-card').getAttribute('data-qid');
    const q = qmap.get(qid);
    await page.locator('.exam-option').nth(q.answer).click();
    await page.locator('.exam-feedback').waitFor({ state: 'visible' });
    const quizLayout = await page.evaluate(() => {
      const panel = document.querySelector('.exam-panel')?.getBoundingClientRect();
      const fb = document.querySelector('.exam-feedback')?.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        panelRight: panel?.right,
        fbRight: fb?.right,
        vw: innerWidth,
      };
    });
    assert(quizLayout.overflow <= 0 && quizLayout.fbRight <= quizLayout.vw, 'mobile: quiz options and explanation panel stay within viewport');
    await page.screenshot({ path: path.join(outDir, 'mobile-exam-feedback.png') });

    // 手机错题本（已有两条历史错题）。
    await page.getByRole('button', { name: '关闭牛学水平测试' }).click();
    await page.locator('.gallery-exam-entry').click();
    await page.locator('.exam-ghost-btn').click();
    await page.locator('.wrong-list').waitFor({ state: 'visible' });
    assert((await page.locator('.wrong-item').count()) === 2, 'mobile: persisted wrong-book shows its two stored questions');
    await page.screenshot({ path: path.join(outDir, 'mobile-wrongbook.png') });
    await page.locator('.exam-back-btn').click();
    await page.getByRole('button', { name: '关闭牛学水平测试' }).click();

    // 手机后日谈。
    await page.locator('.gallery-panel .tab-btn', { hasText: '后日谈' }).click();
    await page.locator('.afterword-card:not(.locked)').first().click();
    await page.locator('.afterword-panel').waitFor({ state: 'visible' });
    const awBox = await page.locator('.afterword-panel').boundingBox();
    assert(!!awBox && awBox.x >= 0 && awBox.x + awBox.width <= 390, 'mobile: afterword reader fits 390px viewport');
    assert((await page.locator('.aw-title').innerText()).includes('PDF 的售后服务'), 'mobile: matching afterword opens for the unlocked e04 ending');
    await page.screenshot({ path: path.join(outDir, 'mobile-afterword-e04.png') });
    await context.close();
  }

  /* ---------------- 4. 新玩家：未通关时测试入口锁定；通关后结局页可直接读后日谈 ---------------- */
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'zh-CN' });
    const page = await context.newPage();
    page.setDefaultTimeout(18000);
    watch(page, 'fresh');
    await context.addInitScript(() => {
      try {
        sessionStorage.setItem('moo-vn:intro-seen:v1', '1');
        localStorage.setItem('moo-vn:profile', JSON.stringify({ settings: { performanceMode: true } }));
      } catch {
        /* ignore */
      }
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.title-screen .e-title-main').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: '结局图鉴' }).click();
    await page.locator('.gallery-panel').waitFor({ state: 'visible' });
    await page.waitForTimeout(200);
    const lockedEntry = page.locator('.gallery-exam-entry');
    assert(await lockedEntry.isDisabled(), 'fresh profile: exam entry is locked before any ending');
    assert((await lockedEntry.innerText()).includes('先通关任意一个结局'), 'locked exam entry explains how to unlock');
    await page.locator('.gallery-panel .tab-btn', { hasText: '后日谈' }).click();
    assert((await page.locator('.afterword-card.locked').count()) === 10, 'fresh profile: all ten afterwords are locked');
    await context.close();
  }

  /* ---------------- 5. 结局页直达对应后日谈（真实结局状态） ---------------- */
  {
    const endingIdx = story.code.findIndex((ins) => ins.op === 'ending' && ins.id === 'e04');
    const snapshot = {
      version: 1,
      savedAt: Date.now(),
      playerName: '小林',
      pc: endingIdx,
      vars: { delusion: 68, breakdown: 52, clarity: 91, fish: 20, soft: 10, buddy: 0, melon: 2, evidence_count: 4 },
      bg: 'plaza_day',
      sprites: {},
      bgm: null,
      cg: null,
      chapter: '第五章 · 终局',
      history: [],
      preview: { name: '旁白', text: '故事来到了终局。', chapter: '第五章 · 终局' },
    };
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN' });
    const page = await context.newPage();
    page.setDefaultTimeout(18000);
    watch(page, 'ending-afterword');
    await context.addInitScript(
      ({ snapshot }) => {
        try {
          sessionStorage.setItem('moo-vn:intro-seen:v1', '1');
          localStorage.setItem('moo-vn:profile', JSON.stringify({ name: '小林', settings: { performanceMode: true } }));
          localStorage.setItem('moo-vn:auto', JSON.stringify(snapshot));
        } catch {
          /* ignore */
        }
      },
      { snapshot },
    );
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.e-btn-continue').click();
    await page.locator('.ending-screen').waitFor({ state: 'visible' });
    const links = (await page.locator('.ending-link-row button').allInnerTexts()).map((t) => t.trim());
    assert(links.includes('阅读后日谈') && links.includes('查看图鉴'), `ending screen offers 阅读后日谈 beside 查看图鉴 (${links.join(' | ')})`);
    await page.getByRole('button', { name: '阅读后日谈' }).click();
    await page.locator('.afterword-panel').waitFor({ state: 'visible' });
    assert((await page.locator('.aw-title').innerText()).includes('PDF 的售后服务'), 'ending-screen shortcut opens this ending\'s afterword immediately');
    await page.getByRole('button', { name: '关闭后日谈' }).click();
    assert((await page.locator('.afterword-panel').count()) === 0, 'afterword closes cleanly back to ending screen');
    await context.close();
  }
} catch (e) {
  failures.push(`FATAL ${e instanceof Error ? e.stack || e.message : String(e)}`);
} finally {
  await browser.close();
}

console.log(notes.join('\n'));
if (failures.length) {
  console.error('\nFAILURES:');
  for (const f of failures) console.error('  ' + f);
  process.exit(1);
}
console.log(`\n✓ v1.3 exam, report, wrong book and afterwords verified: ${url}`);
