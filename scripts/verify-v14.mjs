// v1.4 验收：动态封面轮播/性能模式暂停、主页更多模式入口、结局页更多模式入口、
// 小杨陪看弹幕（普通/性能模式静置、开关、返回标题清理、原文不变）、
// 牛主任的手机考古（8 App / 20 线索全量交互、全部找齐、持久化、手机排版）。
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { PHONE_APPS, PHONE_CLUE_COUNT, isPhoneClue } from '../src/engine/phoneClues.ts';
import { WATCH_COMMENTS, findWatchComment } from '../src/engine/watchComments.ts';

const url = process.env.URL || 'http://127.0.0.1:8791/';
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = path.resolve('screenshots', 'v14');
fs.mkdirSync(outDir, { recursive: true });
const story = JSON.parse(fs.readFileSync(path.resolve('src/generated/story.json'), 'utf8'));

const notes = [];
const failures = [];
const assert = (ok, msg) => {
  if (!ok) failures.push(msg);
  notes.push(`${ok ? '✓' : '✗'} ${msg}`);
};
const cleanReaction = (text) => text.replace(/^(小杨|阿凯|我)[:：]\s*/, '');

/* ---------------- 1. 纯数据：手机考古 & 小杨弹幕词库 ---------------- */
{
  assert(PHONE_APPS.length === 8, `phone archaeology has 8 apps (${PHONE_APPS.length})`);
  const ids = new Set();
  for (const app of PHONE_APPS) for (const item of app.items) ids.add(item.id);
  assert(PHONE_CLUE_COUNT === 20 && ids.size === 20, `phone archaeology has 20 unique clues (${ids.size})`);
  assert([...ids].every(isPhoneClue), 'every clue id validates against the app bank');
  const rich = PHONE_APPS.every(
    (app) =>
      app.items.length >= 2 &&
      app.items.every((item) => item.title && item.subtitle && item.blocks.length > 0 && item.reaction.length > 8),
  );
  assert(rich, 'every app has at least two fully written clues with reactions');
  const types = new Set(PHONE_APPS.flatMap((a) => a.items.flatMap((i) => i.blocks.map((b) => b.type))));
  assert(['text', 'bubble', 'query', 'stat', 'image'].every((t) => types.has(t)), 'phone clue renderer covers all five block types');
  assert(WATCH_COMMENTS.length >= 24, `watch-along bank has 24+ new comments (${WATCH_COMMENTS.length})`);
  const first = findWatchComment('（脑内滤镜）她捡起了我的球。她一定是注意我很久了。');
  assert(!!first && first.speaker === '小杨' && first.text.includes('四十集'), 'watch-along matches the first iconic delusion line with a new Xiao Yang comment');
  assert(findWatchComment('今天天气很好，什么都没发生。') === null, 'watch-along ignores ordinary lines without a match');
  assert(findWatchComment('“上 PDF。”')?.speaker === '小杨', 'watch-along recognizes the PDF catchphrase');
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

async function openModes(page) {
  await page.locator('.e-btn-more-modes').click();
  await page.locator('.mm-panel').waitFor({ state: 'visible' });
  await page.waitForTimeout(120);
}

async function startFreshStory(page, name = '小林') {
  await page.locator('.e-btn-start').click();
  await page.locator('.name-panel input').fill(name);
  await page.getByRole('button', { name: /就叫这个名字/ }).click();
}

try {
  /* ============================================================
     2. 桌面普通模式：动态封面 → 更多模式 → 手机考古 20/20 → 小杨陪看
     ============================================================ */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
    const page = await context.newPage();
    page.setDefaultTimeout(18000);
    watch(page, 'desktop-v14');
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
            JSON.stringify({
              name: '小林',
              endings: ['e01', 'e04', 'e10'],
              examBest: 12,
              examAttempts: 2,
              expansions: ['basketball', 'lyrics'],
              settings: { performanceMode: false },
            }),
          );
        }
      } catch {
        /* ignore */
      }
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.title-screen .e-title-main').waitFor({ state: 'visible' });

    // 动态封面：三张真实封面素材轮播，自动切换且不暂停。
    const cover = page.locator('.dyn-cover');
    await cover.waitFor({ state: 'visible' });
    assert(!(await cover.evaluate((el) => el.classList.contains('is-paused'))), 'normal mode: dynamic cover is running (not paused)');
    assert((await page.locator('.dyn-cover-slide').count()) === 3, 'dynamic cover has three real photo slides');
    await page.waitForFunction(() => {
      const imgs = [...document.querySelectorAll('.dyn-cover-slide')];
      return imgs.length === 3 && imgs.every((img) => img.complete && img.naturalWidth > 100);
    });
    const src0 = await page.locator('.dyn-cover-slide.active').getAttribute('src');
    const label0 = (await page.locator('.dyn-live-badge').innerText()).replace(/\s+/g, ' ');
    assert(src0.includes('e_hero.webp') && label0.includes('动态封面') && label0.includes('ON AIR'), `dynamic cover starts on the hero portrait with live badge (${label0})`);
    assert((await page.locator('.dyn-cover-caption').innerText()).includes('她说让我继续追'), 'slide one shows its own quote and attribution');
    await page.screenshot({ path: path.join(outDir, 'desktop-title-dynamic-slide1.png') });
    await page.waitForFunction((oldSrc) => document.querySelector('.dyn-cover-slide.active')?.getAttribute('src') !== oldSrc, src0, { timeout: 7500 });
    const src1 = await page.locator('.dyn-cover-slide.active').getAttribute('src');
    assert(src1.includes('vsign_portrait.webp'), `dynamic cover auto-advances to slide two (${src1})`);
    await page.waitForFunction(() => (document.querySelector('.dyn-cover-caption')?.textContent || '').includes('这个夏天，他当男主'), null, { timeout: 2500 });
    assert((await page.locator('.dyn-cover-caption').innerText()).includes('这个夏天，他当男主'), 'slide two swaps in its own caption');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(outDir, 'desktop-title-dynamic-slide2.png') });
    await page.waitForFunction((oldSrc) => document.querySelector('.dyn-cover-slide.active')?.getAttribute('src') !== oldSrc, src1, { timeout: 6500 });
    const src2 = await page.locator('.dyn-cover-slide.active').getAttribute('src');
    assert(src2.includes('mirror_reality.webp'), 'dynamic cover cycles to slide three (mirror reality check)');
    await page.waitForFunction(() => (document.querySelector('.dyn-cover-caption')?.textContent || '').includes('蓝光氛围感？对镜'), null, { timeout: 2500 });
    assert((await page.locator('.dyn-cover-caption').innerText()).includes('蓝光氛围感？对镜'), 'slide three caption fits and contrasts the real mirror photo');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(outDir, 'desktop-title-dynamic-slide3.png') });
    assert((await page.locator('.dyn-cover-dots i.active').count()) === 1, 'dynamic cover shows one active progress dot');

    // 主页「更多模式」按钮明显、可见、可点。
    const moreBtn = page.locator('.e-btn-more-modes');
    assert(await moreBtn.isVisible() && (await moreBtn.isEnabled()), 'title page exposes a prominent clickable 更多模式 button');
    const moreText = (await moreBtn.innerText()).replace(/\s+/g, ' ');
    assert(moreText.includes('v1.4') && moreText.includes('更多模式') && moreText.includes('小杨陪看') && moreText.includes('手机考古') && moreText.includes('牛学测试') && moreText.includes('番外影像'), `title 更多模式 button advertises all modes (${moreText})`);
    const moreBox = await moreBtn.boundingBox();
    assert(!!moreBox && moreBox.width >= 300 && moreBox.x >= 0 && moreBox.x + moreBox.width <= 1440, 'title 更多模式 button is full-width and inside viewport');
    assert(![...loadedScripts].some((f) => /^MoreModesHub-|^PhoneArchaeology-|^phoneClues-|^NiuExam-|^GalleryPanel-/.test(f)), 'initial title does not eagerly download mode hub / phone / exam / gallery chunks');
    await moreBtn.click();
    await page.locator('.mm-panel').waitFor({ state: 'visible' });
    assert([...loadedScripts].some((f) => f.startsWith('MoreModesHub-')), 'MoreModesHub chunk loads on demand after clicking 更多模式');
    assert(![...loadedScripts].some((f) => /^PhoneArchaeology-/.test(f)), 'phone archaeology UI chunk remains unloaded until the phone mode is opened (only its small clue-data chunk loads with the hub for the counter)');
    const cards = await page.locator('.mm-card').count();
    const hubText = (await page.locator('.mm-panel').innerText()).replace(/\s+/g, ' ');
    assert(cards === 4 && ['小杨陪看弹幕', '牛主任的手机考古', '牛学水平测试', '番外扩展包'].every((s) => hubText.includes(s)), '更多模式 hub lists four playable modes');
    assert(hubText.includes('已发现 0 / 20') && hubText.includes('历史最佳 12/12 · 牛学博士后') && hubText.includes('已解锁 2 / 3 段'), 'hub reads live phone/exam/expansion progress');
    await page.screenshot({ path: path.join(outDir, 'desktop-more-modes.png') });

    // 入口跳转：牛学测试、扩展包均可从 hub 打开，再返回继续。
    await page.locator('.mm-exam .mm-action').click();
    await page.locator('.exam-panel').waitFor({ state: 'visible' });
    assert((await page.locator('.exam-panel').innerText()).includes('牛学水平测试'), 'hub exam button opens the v1.3 Niu Studies exam');
    await page.getByRole('button', { name: '关闭牛学水平测试' }).click();
    await page.locator('.exam-panel').waitFor({ state: 'detached' });
    await openModes(page);
    await page.locator('.mm-expansion .mm-action').click();
    await page.locator('.expansion-hub-panel').waitFor({ state: 'visible' });
    assert((await page.locator('.expansion-hub-panel').innerText()).includes('牛主任的互联网现场'), 'hub expansion button opens the v1.2 clip archive');
    await page.getByRole('button', { name: '关闭扩展包' }).click();
    await page.locator('.expansion-hub-panel').waitFor({ state: 'detached' });

    // 小杨陪看开关：开启后持久化。
    await openModes(page);
    assert((await page.locator('.mm-watch .mm-state').innerText()).includes('当前未开启'), 'watch-along starts disabled for an old profile');
    await page.locator('.mm-watch .mm-toggle').click();
    await page.waitForTimeout(150);
    assert((await page.locator('.mm-watch .mm-toggle').innerText()).trim() === '关闭陪看' && (await page.locator('.mm-watch .mm-toggle').getAttribute('aria-pressed')) === 'true', 'clicking 开启陪看 turns the mode on');
    assert((await page.locator('.mm-watch .mm-state').innerText()).includes('陪看中'), 'enabled watch card shows 陪看中 state');
    let prof = await page.evaluate(() => JSON.parse(localStorage.getItem('moo-vn:profile') || '{}'));
    assert(prof.settings?.xiaoyangWatch === true, 'xiaoyangWatch preference persists to profile settings');
    await page.screenshot({ path: path.join(outDir, 'desktop-more-modes-watch-on.png') });

    // 手机考古：进入、8 App / 20 线索全部亲手点开。
    await page.locator('.mm-phone .mm-action').click();
    await page.locator('.pa-shell').waitFor({ state: 'visible' });
    assert([...loadedScripts].some((f) => f.startsWith('PhoneArchaeology-')), 'PhoneArchaeology chunk loads on demand when phone mode opens');
    assert((await page.locator('.pa-head-progress').innerText()).replace(/\s+/g, ' ').includes('已发现 0 / 20'), 'phone archaeology starts at 0 / 20');
    assert((await page.locator('.pa-app-btn').count()) === 8, 'phone home screen shows 8 apps');
    assert((await page.locator('.pa-home-widget').innerText()).includes('她心里有我'), 'phone home widget sets the satirical tone');
    await page.waitForTimeout(220);
    await page.screenshot({ path: path.join(outDir, 'desktop-phone-home.png') });

    for (const app of PHONE_APPS) {
      await page.locator(`.pa-app-btn[data-app="${app.id}"]`).click();
      await page.locator('.pa-clue-list').waitFor({ state: 'visible' });
      assert((await page.locator('.pa-clue-row').count()) === app.items.length, `phone app ${app.name} lists ${app.items.length} clues`);
      for (const item of app.items) {
        await page.locator(`[data-clue="${item.id}"]`).click();
        await page.locator('.pa-detail-title h4').waitFor({ state: 'visible' });
        const shownTitle = (await page.locator('.pa-detail-title h4').innerText()).replace(/\s+/g, '');
        assert(shownTitle === item.title.replace(/\s+/g, ''), `clue ${item.id} opens its matching detail title`);
        const reactionShown = (await page.locator('.pa-reaction').innerText()).replace(/\s+/g, '');
        assert(reactionShown.includes(cleanReaction(item.reaction).replace(/\s+/g, '').slice(0, 16)), `clue ${item.id} shows Xiao Yang's archaeology note without duplicate speaker label`);
        if (item.id === 'notes-plan') {
          assert((await page.locator('.pa-new-stamp').innerText()).includes('新收录'), 'newly opened clue gets NEW · 新收录 stamp');
          assert((await page.locator('.pa-block-text').count()) === 3, 'note clue renders all three labelled text blocks');
          await page.screenshot({ path: path.join(outDir, 'desktop-phone-clue-notes.png') });
        }
        if (item.id === 'group-strategy') assert((await page.locator('.pa-bubble-row').count()) === 6, 'bro group clue renders six chat bubbles');
        if (item.id === 'search-midnight') assert((await page.locator('.pa-query').count()) === 6, 'search history clue renders six query rows');
        if (item.id === 'douyin-fans') assert((await page.locator('.pa-stat').count()) === 2, 'creator backend clue renders stat rows');
        if (item.id === 'gallery-burst') {
          await page.waitForFunction(() => {
            const img = document.querySelector('.pa-figure img');
            return !!img && img.complete && img.naturalWidth > 100;
          });
          assert((await page.locator('.pa-figure figcaption').innerText()).includes('第 37 张'), 'gallery clue renders the real photo evidence with caption');
          await page.screenshot({ path: path.join(outDir, 'desktop-phone-clue-gallery.png') });
        }
        await page.locator('.pa-detail-head .pa-back').click();
        await page.locator('.pa-clue-list').waitFor({ state: 'visible' });
      }
      await page.locator('.pa-app-head .pa-back').click();
      await page.locator('.pa-app-grid').waitFor({ state: 'visible' });
    }
    await page.waitForTimeout(200);
    assert((await page.locator('.pa-head-progress').innerText()).replace(/\s+/g, ' ').includes('已发现 20 / 20'), 'opening every clue reaches 20 / 20');
    assert(await page.locator('.pa-complete').isVisible() && (await page.locator('.pa-complete').innerText()).includes('全部找齐'), '20 / 20 shows the archaeology completion badge');
    assert((await page.locator('.pa-app-btn small.is-done').count()) === 8, 'all eight app counters show completed state');
    prof = await page.evaluate(() => JSON.parse(localStorage.getItem('moo-vn:profile') || '{}'));
    assert(Array.isArray(prof.phoneClues) && prof.phoneClues.length === 20 && new Set(prof.phoneClues).size === 20, '20 discovered clue ids persist in profile.phoneClues');
    await page.screenshot({ path: path.join(outDir, 'desktop-phone-complete.png') });

    // 重复查看不重复计数。
    await page.locator('.pa-app-btn[data-app="notes"]').click();
    await page.locator('[data-clue="notes-plan"]').click();
    await page.locator('.pa-detail-title').waitFor({ state: 'visible' });
    assert((await page.locator('.pa-old-stamp').innerText()).includes('已收录') && (await page.locator('.pa-new-stamp').count()) === 0, 'revisiting a known clue shows 已收录 rather than NEW');
    prof = await page.evaluate(() => JSON.parse(localStorage.getItem('moo-vn:profile') || '{}'));
    assert(prof.phoneClues.length === 20, 'revisiting never double-counts phone clues');
    await page.locator('.pa-foot button').click();
    await page.locator('.pa-shell').waitFor({ state: 'detached' });

    // 刷新后：动态封面/更多模式恢复，手机进度仍在。
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('.title-screen .e-title-main').waitFor({ state: 'visible' });
    await openModes(page);
    const hubAfter = (await page.locator('.mm-panel').innerText()).replace(/\s+/g, ' ');
    assert(hubAfter.includes('已发现 20 / 20') && hubAfter.includes('关闭陪看'), 'after reload hub restores phone 20/20 and watch-along ON');
    await page.locator('.mm-phone .mm-action').click();
    await page.locator('.pa-shell').waitFor({ state: 'visible' });
    assert((await page.locator('.pa-head-progress').innerText()).replace(/\s+/g, ' ').includes('已发现 20 / 20'), 'phone archaeology progress survives a real page reload');
    assert((await page.locator('.pa-complete').count()) === 1, 'completion badge is restored after reload');
    await page.locator('.pa-foot button').click();
    await page.locator('.pa-shell').waitFor({ state: 'detached' });

    // 小杨陪看实际弹幕：开新故事，只加弹幕不改剧情。
    await startFreshStory(page, '小林');
    let sawBullet = false;
    for (let i = 0; i < 70; i++) {
      await page.waitForTimeout(230);
      if ((await page.locator('.watch-bullet').count()) > 0) {
        sawBullet = true;
        break;
      }
      await page.keyboard.press('Space');
    }
    assert(sawBullet, 'with watch-along enabled, the first iconic delusion line emits a live bullet during normal play');
    if (sawBullet) {
      const bulletText = (await page.locator('.watch-bullet').first().innerText()).replace(/\s+/g, ' ');
      assert(bulletText.includes('小杨') && bulletText.includes('四十集青春偶像剧'), `bullet carries Xiao Yang avatar/name and the new comment (${bulletText})`);
      const layerStyle = await page.locator('.watch-layer').evaluate((el) => ({ pointer: getComputedStyle(el).pointerEvents, anim: getComputedStyle(el.querySelector('.watch-bullet')).animationName }));
      assert(layerStyle.pointer === 'none' && layerStyle.anim === 'watchFly', 'danmaku layer is click-through and uses the flying animation in normal mode');
      await page.waitForTimeout(700);
      const dialogueNow = (await page.locator('.dialogue-text').innerText()).replace(/\s+/g, ' ');
      assert(dialogueNow.includes('她捡起了我的球') && dialogueNow.includes('她一定是注意我很久了'), 'original dialogue line remains untouched underneath the danmaku');
      await page.screenshot({ path: path.join(outDir, 'desktop-watch-along-danmaku.png') });
    }

    // 返回标题：弹幕清理；可从主页再次关闭陪看。
    await page.locator('.game-top .round-btn[aria-label="返回标题"]').click();
    await page.locator('.title-screen .e-title-main').waitFor({ state: 'visible' });
    await page.waitForFunction(() => document.querySelectorAll('.watch-bullet').length === 0, null, { timeout: 2500 }).catch(() => {});
    assert((await page.locator('.watch-bullet').count()) === 0, 'returning to title clears active danmaku');
    await openModes(page);
    await page.locator('.mm-watch .mm-toggle').click();
    await page.waitForTimeout(150);
    prof = await page.evaluate(() => JSON.parse(localStorage.getItem('moo-vn:profile') || '{}'));
    assert(prof.settings?.xiaoyangWatch === false && (await page.locator('.mm-watch .mm-state').innerText()).includes('当前未开启'), 'turning watch-along off persists and restores 当前未开启');
    await page.locator('.mm-head .close-btn').click();
    await page.locator('.mm-panel').waitFor({ state: 'detached' });
    await context.close();
  }

  /* ============================================================
     3. 手机竖屏 + 性能模式：静态封面、模式面板、手机考古、不飞的静置弹幕
     ============================================================ */
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'zh-CN',
      userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
    });
    const page = await context.newPage();
    page.setDefaultTimeout(18000);
    watch(page, 'mobile-v14');
    await context.addInitScript(() => {
      try {
        sessionStorage.setItem('moo-vn:intro-seen:v1', '1');
        if (!localStorage.getItem('moo-vn:profile')) {
          localStorage.setItem(
            'moo-vn:profile',
            JSON.stringify({ name: '手机同学', endings: ['e04'], phoneClues: ['notes-plan', 'notes-apology'], settings: { performanceMode: true } }),
          );
        }
      } catch {
        /* ignore */
      }
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.title-screen .e-title-main').waitFor({ state: 'visible' });
    await page.waitForTimeout(350);
    const cover = page.locator('.dyn-cover');
    assert(await cover.evaluate((el) => el.classList.contains('is-paused')), 'performance mode: dynamic cover is paused/static');
    const staticLabel = (await page.locator('.dyn-live-badge').innerText()).replace(/\s+/g, ' ');
    assert(staticLabel.includes('封面') && staticLabel.includes('STATIC'), `performance mode cover badge says 封面 STATIC (${staticLabel})`);
    const staticSrc = await page.locator('.dyn-cover-slide.active').getAttribute('src');
    await page.waitForTimeout(4650);
    assert((await page.locator('.dyn-cover-slide.active').getAttribute('src')) === staticSrc && staticSrc.includes('e_hero.webp'), 'performance mode never rotates the cover over a full interval');
    assert((await page.locator('.dyn-cover-shine').evaluate((el) => getComputedStyle(el).display)) === 'none', 'performance mode removes the moving cover sheen');
    const titleLayout = await page.evaluate(() => {
      const btn = document.querySelector('.e-btn-more-modes')?.getBoundingClientRect();
      const menu = document.querySelector('.e-menu')?.getBoundingClientRect();
      return { vw: innerWidth, sw: document.documentElement.scrollWidth, btn: btn ? { l: btn.left, r: btn.right, b: btn.bottom, h: btn.height } : null, menuBottom: menu?.bottom };
    });
    assert(titleLayout.sw <= titleLayout.vw && !!titleLayout.btn && titleLayout.btn.l >= 0 && titleLayout.btn.r <= titleLayout.vw && titleLayout.btn.h >= 48, 'mobile: title 更多模式 button fits 390px viewport with a large tap target');
    assert(titleLayout.menuBottom < 640, `mobile: enlarged title menu still fits above the hero artwork (bottom=${Math.round(titleLayout.menuBottom)}px)`);
    await page.screenshot({ path: path.join(outDir, 'mobile-title-static-cover.png') });

    await page.locator('.e-btn-more-modes').click();
    await page.locator('.mm-panel').waitFor({ state: 'visible' });
    await page.waitForTimeout(150);
    const mmBox = await page.locator('.mm-panel').boundingBox();
    assert(!!mmBox && mmBox.x >= 0 && mmBox.x + mmBox.width <= 390 && mmBox.y >= 0 && mmBox.y + mmBox.height <= 844, 'mobile: 更多模式 panel fits entirely inside 390×844');
    assert((await page.locator('.mm-card').count()) === 4 && (await page.locator('.mm-card').last().isVisible()), 'mobile: all four mode cards are laid out vertically and reachable');
    await page.screenshot({ path: path.join(outDir, 'mobile-more-modes.png') });
    await page.locator('.mm-watch .mm-toggle').click();
    await page.waitForTimeout(120);

    // 手机上的手机考古布局。
    await page.locator('.mm-phone .mm-action').click();
    await page.locator('.pa-shell').waitFor({ state: 'visible' });
    await page.waitForTimeout(200);
    const paInfo = await page.evaluate(() => {
      const shell = document.querySelector('.pa-shell')?.getBoundingClientRect();
      const phone = document.querySelector('.pa-phone')?.getBoundingClientRect();
      return {
        vw: innerWidth,
        vh: innerHeight,
        sw: document.documentElement.scrollWidth,
        shell: shell ? { l: shell.left, r: shell.right, t: shell.top, b: shell.bottom } : null,
        phone: phone ? { l: phone.left, r: phone.right, t: phone.top, b: phone.bottom } : null,
        aside: getComputedStyle(document.querySelector('.pa-aside')).display,
      };
    });
    assert(paInfo.sw <= paInfo.vw && !!paInfo.shell && paInfo.shell.l >= 0 && paInfo.shell.r <= paInfo.vw && paInfo.shell.t >= 0 && paInfo.shell.b <= paInfo.vh, 'mobile: phone archaeology shell fits the viewport with no horizontal overflow');
    assert(!!paInfo.phone && paInfo.phone.l >= 0 && paInfo.phone.r <= paInfo.vw && paInfo.aside === 'none', 'mobile: full phone screen is shown and desktop aside is hidden');
    assert((await page.locator('.pa-head-progress').innerText()).replace(/\s+/g, ' ').includes('已发现 2 / 20'), 'mobile: existing two clues are restored');
    assert((await page.locator('.pa-app-btn').count()) === 8, 'mobile: all eight phone apps render in a 3-column grid');
    await page.screenshot({ path: path.join(outDir, 'mobile-phone-home.png') });
    await page.locator('.pa-app-btn[data-app="notes"]').click();
    await page.locator('[data-clue="notes-plan"]').click();
    await page.locator('.pa-detail-title').waitFor({ state: 'visible' });
    const detailInfo = await page.evaluate(() => {
      const screen = document.querySelector('.pa-screen');
      const r = screen?.getBoundingClientRect();
      return { sw: screen?.scrollWidth, cw: screen?.clientWidth, r: r ? { l: r.left, r: r.right } : null, vw: innerWidth };
    });
    assert(detailInfo.sw <= detailInfo.cw + 1 && !!detailInfo.r && detailInfo.r.l >= 0 && detailInfo.r.r <= detailInfo.vw, 'mobile: phone detail content has no horizontal overflow');
    assert((await page.locator('.pa-reaction').innerText()).includes('改到第十七版'), 'mobile: clue detail renders Xiao Yang reaction inside the phone');
    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(outDir, 'mobile-phone-clue-detail.png') });
    await page.locator('.pa-foot button').click();
    await page.locator('.pa-shell').waitFor({ state: 'detached' });

    // 性能模式下的陪看弹幕：不飞、不闪，静置显示。
    await startFreshStory(page, '手机同学');
    let sawStatic = false;
    for (let i = 0; i < 75; i++) {
      await page.waitForTimeout(220);
      if ((await page.locator('.watch-bullet').count()) > 0) {
        sawStatic = true;
        break;
      }
      await page.keyboard.press('Space');
    }
    assert(sawStatic, 'performance mode: watch-along still emits comments during iconic scenes');
    if (sawStatic) {
      const style = await page.locator('.watch-bullet').first().evaluate((el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return { anim: cs.animationName, transform: cs.transform, left: r.left, right: r.right, vw: innerWidth, txt: el.textContent || '' };
      });
      assert(style.anim === 'none' && style.txt.includes('四十集'), 'performance mode: danmaku is static rather than flying');
      assert(style.left >= 0 && style.right <= style.vw, 'performance mode: static comment stays fully inside the mobile viewport');
      await page.screenshot({ path: path.join(outDir, 'mobile-watch-static.png') });
    }
    await page.locator('.game-top .round-btn[aria-label="返回标题"]').click();
    await page.locator('.title-screen .e-title-main').waitFor({ state: 'visible' });
    await page.waitForFunction(() => document.querySelectorAll('.watch-bullet').length === 0, null, { timeout: 2500 }).catch(() => {});
    assert((await page.locator('.watch-bullet').count()) === 0, 'mobile: returning to title clears watch-along comments');
    await context.close();
  }

  /* ============================================================
     4. 每一周目的结局页：显眼的「更多模式」按钮 + 可从结局页进入并开启陪看
     ============================================================ */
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
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'zh-CN',
    });
    const page = await context.newPage();
    page.setDefaultTimeout(18000);
    watch(page, 'ending-v14');
    await context.addInitScript(
      ({ snapshot }) => {
        try {
          sessionStorage.setItem('moo-vn:intro-seen:v1', '1');
          localStorage.setItem('moo-vn:profile', JSON.stringify({ name: '小林', endings: ['e04'], settings: { performanceMode: true } }));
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
    await page.waitForTimeout(650);
    const more = page.locator('.ending-more-btn');
    assert(await more.isVisible() && (await more.isEnabled()), 'every ending screen shows an enabled 更多模式 button');
    const endMoreText = (await more.innerText()).replace(/\s+/g, ' ');
    assert(endMoreText.includes('更多模式') && endMoreText.includes('小杨陪看') && endMoreText.includes('手机考古') && endMoreText.includes('牛学测试'), `ending 更多模式 button names the new modes (${endMoreText})`);
    const endingLayout = await page.evaluate(() => {
      const card = document.querySelector('.ending-card')?.getBoundingClientRect();
      const btn = document.querySelector('.ending-more-btn')?.getBoundingClientRect();
      return {
        card: card ? { l: card.left, r: card.right, t: card.top, b: card.bottom } : null,
        btn: btn ? { l: btn.left, r: btn.right, t: btn.top, b: btn.bottom, h: btn.height } : null,
        vw: innerWidth,
        vh: innerHeight,
      };
    });
    assert(!!endingLayout.card && endingLayout.card.b <= endingLayout.vh && endingLayout.card.l >= 0 && endingLayout.card.r <= endingLayout.vw, 'mobile: ending card with the new mode button still fits fully inside 844px');
    assert(!!endingLayout.btn && endingLayout.btn.h >= 50 && endingLayout.btn.l >= endingLayout.card.l && endingLayout.btn.r <= endingLayout.card.r, 'ending 更多模式 is a prominent full-width tap target inside the card');
    assert((await page.locator('.ending-link-row button').allInnerTexts()).join('|').includes('阅读后日谈'), 'existing ending afterword shortcut remains available beside the new entry');
    await page.screenshot({ path: path.join(outDir, 'mobile-ending-more-modes.png') });

    await more.click();
    await page.locator('.mm-panel').waitFor({ state: 'visible' });
    assert((await page.locator('.mm-panel').innerText()).includes('更多模式'), 'ending 更多模式 opens the same mode hub');
    await page.locator('.mm-watch .mm-toggle').click();
    await page.waitForTimeout(150);
    const prof = await page.evaluate(() => JSON.parse(localStorage.getItem('moo-vn:profile') || '{}'));
    assert(prof.settings?.xiaoyangWatch === true && (await page.locator('.mm-watch .mm-state').innerText()).includes('陪看中'), 'watch-along can be switched on directly from an ending screen and is saved');
    await page.screenshot({ path: path.join(outDir, 'mobile-ending-more-modes-watch-on.png') });
    await page.locator('.mm-head .close-btn').click();
    await page.locator('.mm-panel').waitFor({ state: 'detached' });
    assert(await page.locator('.ending-screen').isVisible(), 'closing the hub returns to the same ending screen');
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
console.log(`\n✓ v1.4 dynamic cover, more modes hub, Xiao Yang watch-along and phone archaeology verified: ${url}`);
