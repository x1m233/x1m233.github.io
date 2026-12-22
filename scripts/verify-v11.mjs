// v1.1 体验升级验收：性能模式、脑内雷达、选择即时反馈、手机事件反馈、
// 牛言牛语自动收录、图鉴路线图和结局诊断书（PNG / 文案 / 下载）。
// 用法：先启动本地服务，再 node scripts/verify-v11.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const url = process.env.URL || 'http://127.0.0.1:8791/';
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = path.resolve('screenshots', 'v11');
fs.mkdirSync(outDir, { recursive: true });

const story = JSON.parse(fs.readFileSync(path.resolve('src/generated/story.json'), 'utf8'));
const endingIndex = (id) => story.code.findIndex((ins) => ins.op === 'ending' && ins.id === id);

const notes = [];
const failures = [];
const assert = (ok, msg) => {
  if (!ok) failures.push(msg);
  notes.push(`${ok ? '✓' : '✗'} ${msg}`);
};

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

const visible = (page, sel) => page.locator(sel).first().isVisible().catch(() => false);

async function handlePhone(page) {
  for (let step = 0; step < 8; step++) {
    if (!(await visible(page, '.phone-overlay'))) return;
    const resultBtn = page.locator('.phone-overlay .phone-result .phone-action-btn.primary, .phone-overlay .dy-result .phone-action-btn.primary').first();
    if (await resultBtn.isVisible().catch(() => false)) {
      await resultBtn.click();
      await page.waitForTimeout(130);
      continue;
    }
    const action = page.locator('.phone-overlay .phone-actions .phone-action-btn:not(.primary)').first();
    if (!(await action.isVisible().catch(() => false))) {
      const opener = page.locator('.phone-overlay .dy-comment-bar, .phone-overlay .wx-inputbar').first();
      if (await opener.isVisible().catch(() => false)) {
        await opener.click();
        await page.waitForTimeout(130);
        continue;
      }
    }
    if (await action.isVisible().catch(() => false)) {
      await action.click();
      await page.waitForTimeout(160);
      continue;
    }
    break;
  }
}

async function advanceTo(page, selector, max = 360, autoPhone = true) {
  for (let i = 0; i < max; i++) {
    if (await visible(page, selector)) return true;
    if (autoPhone && (await visible(page, '.phone-overlay'))) {
      await handlePhone(page);
      continue;
    }
    await page.keyboard.press('Space');
    await page.waitForTimeout(38);
  }
  return visible(page, selector);
}

try {
  /* ------------------------- 1. 性能模式 + 脑内雷达 + 即时反馈 ------------------------- */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
    const page = await context.newPage();
    page.setDefaultTimeout(18000);
    watch(page, 'desktop');
    await context.addInitScript(() => {
      try {
        localStorage.setItem(
          'moo-vn:profile',
          JSON.stringify({
            name: '测试同学',
            settings: { performanceMode: true, showStats: true },
          }),
        );
      } catch {
        /* ignore */
      }
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.title-screen .e-title-main').waitFor({ state: 'visible' });

    const perfInfo = await page.evaluate(() => ({
      perf: document.documentElement.classList.contains('moo-perf'),
      opening: !!document.querySelector('.opening'),
      petal: getComputedStyle(document.querySelector('.e-title .e-petal')).display,
    }));
    assert(perfInfo.perf && !perfInfo.opening, 'performance mode auto-skips the cinematic opening');
    assert(perfInfo.petal === 'none', 'performance mode hides floating title decorations');

    await page.locator('.e-mini-links button', { hasText: '设置' }).click();
    const perfToggle = page.locator('.settings-panel button[aria-label="性能模式"]');
    assert((await perfToggle.getAttribute('aria-checked')) === 'true', 'settings shows performance mode enabled');
    assert((await page.locator('.settings-panel .performance-row').innerText()).includes('旧手机 / 微信推荐'), 'performance guidance targets WeChat / older phones');
    await perfToggle.click();
    assert((await page.evaluate(() => document.documentElement.classList.contains('moo-perf'))) === false, 'turning performance mode off restores full effects immediately');
    await perfToggle.click();
    const savedPerf = await page.evaluate(() => JSON.parse(localStorage.getItem('moo-vn:profile') || '{}').settings?.performanceMode);
    assert(savedPerf === true, 'performance mode preference is persisted');

    // 手动重看时暂时豁免零动画，保证开场分镜仍正常。
    await page.locator('.opening-replay-btn').click();
    await page.locator('.op-curtain.is-live').waitFor({ timeout: 12000 });
    const replayInfo = await page.evaluate(() => ({
      playing: document.documentElement.classList.contains('moo-perf-playing'),
      duration: getComputedStyle(document.querySelector('.emblem-heart')).animationDuration,
    }));
    assert(replayInfo.playing && replayInfo.duration !== '0.001ms', 'manual replay keeps full opening animation even in performance mode');
    await page.locator('.op-skip').click();
    await page.locator('.opening').waitFor({ state: 'detached', timeout: 6000 });
    assert(await page.evaluate(() => !document.documentElement.classList.contains('moo-perf-playing') && document.documentElement.classList.contains('moo-perf')), 'performance mode resumes after manual opening closes');

    await page.getByRole('button', { name: /开始新故事/ }).click();
    await page.locator('.name-panel input').fill('测试同学');
    await page.getByRole('button', { name: /就叫这个名字/ }).click();
    await page.locator('.game-screen').waitFor({ state: 'visible' });
    assert(await advanceTo(page, '.choice-panel'), 'first choice reached');
    await page.locator('.choice-btn', { hasText: '微笑不语' }).click();
    const activeFeedback = page.locator('.self-feedback:not(.feedback-pop-leave-active)');
    await activeFeedback.waitFor({ state: 'visible' });
    const feedback1 = (await activeFeedback.last().innerText()).replace(/\s+/g, ' ');
    assert(feedback1.includes('咬钩') && feedback1.includes('脑补浓度 +3') && feedback1.includes('养鱼值 +1'), `choice triggers named brain-feedback (${feedback1})`);
    const hud = page.locator('.stats-hud');
    assert((await hud.locator('.stats-row').count()) === 8, 'brain radar now shows all eight stats');
    const hudText = (await hud.innerText()).replace(/\s+/g, ' ');
    assert(hudText.includes('牛主任 · 脑内雷达') && hudText.includes('脑补浓度') && hudText.includes('兄弟值') && hudText.includes('吃瓜值'), 'brain radar uses the playful stat names');
    const backdrop = await hud.evaluate((el) => getComputedStyle(el).backdropFilter);
    assert(backdrop === 'none', `performance mode removes backdrop blur (${backdrop})`);
    await page.screenshot({ path: path.join(outDir, 'desktop-feedback-stats.png') });

    // 看到「她心里有我」那一句时，牛言牛语自动入库。
    let hasQ04 = false;
    for (let i = 0; i < 12 && !hasQ04; i++) {
      await page.keyboard.press('Space');
      await page.waitForTimeout(90);
      hasQ04 = await page.evaluate(() => {
        try {
          return JSON.parse(localStorage.getItem('moo-vn:profile') || '{}').quotes?.includes('q04') === true;
        } catch {
          return false;
        }
      });
    }
    assert(hasQ04, 'seeing an iconic line auto-collects 牛言牛语 q04');
    assert((await page.locator('.toast').innerText().catch(() => '')).includes('牛言牛语收录'), 'collection triggers a lightweight toast');

    // 推进到深夜选鞋微信，点“吐槽”验证手机事件结束后补播脑内反馈。
    assert(await advanceTo(page, '.phone-overlay', 460), 'phone event reached');
    await page.locator('.wx-inputbar').click();
    await page.locator('.wx-actions .phone-action-btn', { hasText: '吐槽：' }).click();
    await page.locator('.wx-result').waitFor({ state: 'visible' });
    assert((await activeFeedback.count()) === 0, 'phone result stays clean; stat feedback is deferred until phone closes');
    await page.locator('.wx-result .phone-action-btn.primary').click();
    await activeFeedback.waitFor({ state: 'visible' });
    const feedback2 = (await activeFeedback.last().innerText()).replace(/\s+/g, ' ');
    assert(feedback2.includes('破防了，但还在脑补她爱我') && feedback2.includes('破防值 +5') && feedback2.includes('脑补浓度 +3'), `phone choice announces its own mixed feedback (${feedback2})`);

    // 回标题打开新版图鉴。
    await page.locator('.game-top .round-btn').click();
    await page.locator('.title-screen .e-title-main').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: '结局图鉴' }).click();
    await page.locator('.gallery-panel').waitFor({ state: 'visible' });
    const tabs = (await page.locator('.gallery-panel .tab-btn').allInnerTexts()).map((t) => t.replace(/\s+/g, ''));
    assert(tabs.length === 5 && tabs.some((t) => t.includes('牛言牛语')) && tabs.some((t) => t.includes('后日谈')), `gallery exposes 牛言牛语 and later-added tabs (${tabs.join(' | ')})`);
    assert((await page.locator('.route-chip').count()) === 8, 'ending clue map renders 全部 + seven routes');
    assert((await page.locator('.ending-gallery-item.locked .ending-clue').first().innerText()).includes('线索'), 'locked endings now show directional clues');
    await page.screenshot({ path: path.join(outDir, 'gallery-route-map.png') });
    await page.locator('.route-chip', { hasText: '拒绝线' }).click();
    const rejectItems = page.locator('.ending-gallery-item');
    assert((await rejectItems.count()) === 2 && (await rejectItems.allInnerTexts()).every((t) => t.includes('拒绝线')), 'clicking a route chip filters the ending list');

    await page.locator('.gallery-panel .tab-btn', { hasText: '牛言牛语' }).click();
    assert((await page.locator('.quote-item').count()) === 16, 'quote collection lists all 16 entries');
    const quoteTexts = await page.locator('.quote-item:not(.locked)').allInnerTexts();
    assert(quoteTexts.some((t) => t.includes('心里有我')), 'collected quote is readable in the gallery');
    assert((await page.locator('.quote-item.locked').first().innerText()).includes('线索'), 'uncollected quotes show a hint without spoiling the line');
    await page.screenshot({ path: path.join(outDir, 'gallery-quotes.png') });
    await context.close();
  }

  /* ------------------------- 1b. 手机竖屏：设置、反馈与脑内雷达排版 ------------------------- */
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
        localStorage.setItem('moo-vn:profile', JSON.stringify({ name: '手机同学', settings: { performanceMode: true, showStats: true } }));
      } catch {
        /* ignore */
      }
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.title-screen .e-title-main').waitFor({ state: 'visible' });
    await page.locator('.e-mini-links button', { hasText: '设置' }).click();
    await page.locator('.performance-row').scrollIntoViewIfNeeded();
    await page.waitForTimeout(180);
    const perfBox = await page.locator('.performance-row').boundingBox();
    assert(!!perfBox && perfBox.x >= 0 && perfBox.x + perfBox.width <= 390, 'mobile settings: performance row fits inside 390px viewport');
    await page.screenshot({ path: path.join(outDir, 'mobile-settings-performance.png') });
    await page.locator('.settings-panel .close-btn').click();

    await page.getByRole('button', { name: /开始新故事/ }).click();
    await page.locator('.name-panel input').fill('手机同学');
    await page.getByRole('button', { name: /就叫这个名字/ }).click();
    await page.locator('.game-screen').waitFor({ state: 'visible' });
    assert(await advanceTo(page, '.choice-panel'), 'mobile: first choice reached');
    await page.locator('.choice-btn', { hasText: '微笑不语' }).click();
    const activeFeedback = page.locator('.self-feedback:not(.feedback-pop-leave-active)');
    await activeFeedback.waitFor({ state: 'visible' });
    await page.waitForTimeout(320);
    const sheet = await page.evaluate(() => ({
      vw: window.innerWidth,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      feedback: (() => {
        const r = document.querySelector('.self-feedback')?.getBoundingClientRect();
        return r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null;
      })(),
      dialogue: (() => {
        const r = document.querySelector('.dialogue-box')?.getBoundingClientRect();
        return r ? { top: r.top, bottom: r.bottom } : null;
      })(),
      hud: (() => {
        const r = document.querySelector('.stats-hud')?.getBoundingClientRect();
        return r ? { left: r.left, right: r.right, bottom: r.bottom } : null;
      })(),
    }));
    assert(sheet.overflow <= 0, `mobile: no horizontal overflow (${sheet.overflow}px)`);
    assert(!!sheet.feedback && sheet.feedback.left >= 8 && sheet.feedback.right <= sheet.vw - 8, 'mobile: brain-feedback card stays inside viewport');
    assert(!!sheet.feedback && !!sheet.dialogue && sheet.feedback.bottom <= sheet.dialogue.top + 2, 'mobile: brain-feedback card stacks above dialogue without covering it');
    assert(!!sheet.hud && sheet.hud.right < sheet.vw && sheet.hud.bottom < 400, 'mobile: eight-stat brain radar fits without crowding the dialogue area');
    await page.screenshot({ path: path.join(outDir, 'mobile-feedback-stats.png') });
    await context.close();
  }

  /* ------------------------- 2. 结局诊断书（E04 / E10） ------------------------- */
  for (const endingId of ['e04', 'e10']) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
      locale: 'zh-CN',
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    watch(page, endingId);
    const snapshot = {
      version: 1,
      savedAt: Date.now(),
      playerName: '小林',
      pc: endingIndex(endingId),
      vars: {
        delusion: endingId === 'e10' ? 86 : 68,
        breakdown: endingId === 'e10' ? 74 : 52,
        clarity: endingId === 'e10' ? 98 : 91,
        fish: 20,
        soft: 10,
        buddy: 0,
        melon: 2,
        evidence_count: endingId === 'e10' ? 5 : 4,
        ev1: true,
        ev2: true,
        ev3: true,
        ev4: true,
        ev5: endingId === 'e10',
      },
      bg: 'plaza_day',
      sprites: {},
      bgm: null,
      cg: null,
      chapter: '第五章 · 终局',
      history: [],
      preview: { name: '旁白', text: '故事来到了终局。', chapter: '第五章 · 终局' },
    };
    await context.addInitScript(
      ({ snapshot, endingId }) => {
        try {
          sessionStorage.setItem('moo-vn:intro-seen:v1', '1');
          localStorage.setItem('moo-vn:profile', JSON.stringify({ name: '小林', settings: { performanceMode: true } }));
          localStorage.setItem('moo-vn:auto', JSON.stringify(snapshot));
          localStorage.removeItem(`moo-vn:save:${endingId}`);
        } catch {
          /* ignore */
        }
      },
      { snapshot, endingId },
    );
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.e-btn-continue').waitFor({ state: 'visible' });
    await page.locator('.e-btn-continue').click();
    await page.locator('.ending-screen').waitFor({ state: 'visible' });
    const title = await page.locator('.ending-title').innerText();
    assert(title.includes(endingId === 'e04' ? '当众处刑' : '小丑竟是我自己'), `${endingId}: ending screen renders (${title})`);
    const quoteStored = await page.evaluate((id) => JSON.parse(localStorage.getItem('moo-vn:profile') || '{}').quotes?.includes(id) === true, endingId === 'e04' ? 'q15' : 'q16');
    assert(quoteStored, `${endingId}: ending unlocks its 牛言牛语 quote`);

    await page.getByRole('button', { name: '领取结局诊断书' }).click();
    await page.locator('.diagnosis-modal').waitFor({ state: 'visible' });
    await page.locator('.diagnosis-image').waitFor({ state: 'visible' });
    await page.waitForFunction(() => {
      const img = document.querySelector('.diagnosis-image');
      return !!img && img.complete && img.naturalWidth === 1080 && img.naturalHeight === 1440;
    });
    const caption = await page.locator('.diagnosis-caption').innerText();
    const expectedBadge = endingId === 'e04' ? '公开处刑执行官' : '鉴牛宗师';
    assert(caption.includes(expectedBadge), `${endingId}: diagnosis uses the right badge (${expectedBadge})`);
    const dataUrl = await page.locator('.diagnosis-image').getAttribute('src');
    const png = Buffer.from(dataUrl.split(',')[1], 'base64');
    const pngPath = path.join(outDir, `diagnosis-card-${endingId}.png`);
    fs.writeFileSync(pngPath, png);
    assert(png.length > 30000 && png[0] === 0x89 && png[1] === 0x50, `${endingId}: generated PNG is valid (${Math.round(png.length / 1024)} KB)`);
    if (endingId === 'e04') {
      await page.screenshot({ path: path.join(outDir, 'mobile-diagnosis-modal.png') });
      await page.getByRole('button', { name: '复制文案' }).click();
      await page.waitForTimeout(250);
      const copyResult = await page.evaluate(async () => {
        let text = '';
        try {
          if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
            text = await navigator.clipboard.readText();
          }
        } catch {
          /* HTTP 非安全上下文没有异步剪贴板，读取会失败；改看降级复制后的按钮状态 */
        }
        return {
          text,
          buttonText: document.querySelector('.diagnosis-actions .btn-paper')?.textContent || '',
          toastText: document.querySelector('.toast')?.textContent || '',
        };
      });
      const copiedReadable = copyResult.text.includes('《牛之恋》结局诊断书') && copyResult.text.includes('公开处刑执行官') && copyResult.text.includes('牛皓轩当前状态：魔怔');
      const copiedFallback = copyResult.buttonText.includes('已复制') && copyResult.toastText.includes('诊断文案已复制');
      assert(copiedReadable || copiedFallback, `copy button copies the diagnosis via Clipboard API or HTTP fallback (${copiedReadable ? 'clipboard text' : copyResult.buttonText.trim()})`);
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 8000 }),
        page.getByRole('button', { name: '保存图片', exact: true }).click(),
      ]);
      assert(download.suggestedFilename() === '牛之恋-e04-结局诊断书.png', `save button downloads a named PNG (${download.suggestedFilename()})`);
    }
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
console.log(`\n✓ v1.1 upgrade verified: ${url}`);
