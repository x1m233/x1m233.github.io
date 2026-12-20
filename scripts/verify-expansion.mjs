// v1.2 番外扩展包验收：三段真实视频、主线三个锚点自动穿插、剧情/数值不变、
// BGM 自动压低与恢复、结局图鉴内的扩展包直看入口、已解锁持久化、设置可关闭插层。
// 用法：先启动本地服务，再 node scripts/verify-expansion.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const url = process.env.URL || 'http://127.0.0.1:8791/';
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = path.resolve('screenshots', 'v12');
fs.mkdirSync(outDir, { recursive: true });
const story = JSON.parse(fs.readFileSync(path.resolve('src/generated/story.json'), 'utf8'));

const notes = [];
const failures = [];
const assert = (ok, msg) => {
  if (!ok) failures.push(msg);
  notes.push(`${ok ? '✓' : '✗'} ${msg}`);
};

const CASES = [
  {
    id: 'basketball',
    title: '热爱可抵岁月漫长',
    caption: '热爱可抵岁月漫长。',
    anchor: '当晚，他发了一条打球视频。',
    nextLine: '晚上十点半',
    duration: 14.28,
    width: 720,
    height: 1280,
  },
  {
    id: 'lyrics',
    title: '四周越热闹越孤零零',
    caption: '',
    anchor: '他懂什么了？他连烟都不会点。别笑了，呛着了。',
    nextLine: '这，就是牛牛的自我修养',
    duration: 15,
    width: 1564,
    height: 720,
  },
  {
    id: 'phigros',
    title: '让时间倒流吧',
    caption: '让时间倒流吧#phigros #流量',
    anchor: '反正也不怎么玩了。',
    nextLine: '他居然真的卖了',
    duration: 12,
    width: 1564,
    height: 720,
  },
];

for (const item of CASES) {
  const idx = story.code.findIndex((ins) => ins.op === 'say' && ins.text.includes(item.anchor));
  item.anchorIndex = idx;
  if (idx < 0) failures.push(`anchor not found in compiled story: ${item.id}`);
}

const SENTINEL = {
  delusion: 42,
  breakdown: 18,
  clarity: 77,
  fish: 9,
  soft: 6,
  buddy: 3,
  melon: 4,
  evidence_count: 2,
  ev1: true,
  ev2: false,
  ev3: false,
  ev4: false,
  ev5: false,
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

const audioProbe = () => {
  const NativeAudio = window.Audio;
  window.__audios = [];
  window.Audio = class extends NativeAudio {
    constructor(...args) {
      super(...args);
      window.__audios.push(this);
    }
  };
};

const bgmState = (page) =>
  page.evaluate(() => {
    const list = window.__audios.filter((x) => /pyramid_song\.mp3/.test(x.currentSrc || x.src));
    const a = list.find((x) => !x.paused) || list[list.length - 1];
    return a ? { paused: a.paused, volume: Number(a.volume.toFixed(3)), t: a.currentTime } : null;
  });

async function waitTypingDone(page) {
  await page.locator('.dialogue-box .next-indicator').waitFor({ state: 'visible', timeout: 9000 });
}

try {
  /* ---------------- 1. 三段插曲：从真实主线锚点自动插入，再从原下一句继续 ---------------- */
  for (const item of CASES) {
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
    watch(page, item.id);
    const snapshot = {
      version: 1,
      savedAt: Date.now(),
      playerName: '测试同学',
      pc: item.anchorIndex,
      vars: { ...SENTINEL },
      bg: 'corridor_sunset',
      sprites: {},
      bgm: 'campus_day',
      cg: null,
      chapter: `番外验收 · ${item.id}`,
      history: [],
      preview: { name: '旁白', text: item.anchor, chapter: `番外验收 · ${item.id}` },
    };
    await context.addInitScript(
      ({ snapshot }) => {
        try {
          sessionStorage.setItem('moo-vn:intro-seen:v1', '1');
          localStorage.setItem(
            'moo-vn:profile',
            JSON.stringify({ name: '测试同学', settings: { performanceMode: false, expansionInterludes: true } }),
          );
          localStorage.setItem('moo-vn:auto', JSON.stringify(snapshot));
        } catch {
          /* ignore */
        }
      },
      { snapshot },
    );
    await context.addInitScript(audioProbe);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.opening').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
    await page.locator('.e-btn-continue').waitFor({ state: 'visible' });
    await page.locator('.e-btn-continue').click();
    await page.locator('.game-screen').waitFor({ state: 'visible' });
    await waitTypingDone(page);
    const anchorShown = await page.locator('.dialogue-box .dialogue-text').innerText();
    assert(anchorShown.includes(item.anchor.slice(0, 12)), `${item.id}: seeded original anchor line displays before insertion`);
    assert((await page.locator('.expansion-overlay').count()) === 0, `${item.id}: no premature insertion while anchor line is still on screen`);

    await page.waitForFunction(
      () => {
        const a = window.__audios.find((x) => /pyramid_song\.mp3/.test(x.currentSrc || x.src) && !x.paused);
        return !!a && a.currentTime > 0.02;
      },
      null,
      { timeout: 8000 },
    );
    const bgmBefore = await bgmState(page);
    assert(bgmBefore && bgmBefore.volume === 0.5, `${item.id}: story BGM plays at normal 50% before video (${bgmBefore?.volume})`);

    await page.keyboard.press('Space');
    await page.locator('.expansion-overlay').waitFor({ state: 'visible' });
    assert((await page.locator('.expansion-overlay').getAttribute('class')).includes(`is-${item.id}`), `${item.id}: correct interlude opens immediately after anchor line`);
    assert((await page.locator('.exp-title').innerText()).includes(item.title), `${item.id}: interlude title is correct`);
    assert((await page.locator('.exp-finish-btn').innerText()).includes('回到原剧情'), `${item.id}: story mode offers return-to-original-story action`);
    const unlocked = await page.evaluate((id) => JSON.parse(localStorage.getItem('moo-vn:profile') || '{}').expansions?.includes(id) === true, item.id);
    assert(unlocked, `${item.id}: opening the interlude records it in profile.expansions`);
    const captionTexts = await page.locator('.exp-caption-text').allInnerTexts();
    if (item.caption) {
      assert(captionTexts.length === 1 && captionTexts[0] === item.caption, `${item.id}: original caption is copied verbatim (${JSON.stringify(captionTexts[0])})`);
    } else {
      assert(captionTexts.length === 0 && (await page.locator('.exp-caption.is-empty').innerText()).includes('原帖未配文案'), `${item.id}: empty original caption stays empty and is labelled honestly`);
    }
    if (item.id === 'basketball') {
      await page.screenshot({ path: path.join(outDir, 'mobile-story-basketball.png') });
    }

    await page.locator('.exp-play-btn').click();
    await page.waitForFunction(
      () => {
        const v = document.querySelector('.exp-player video');
        return !!v && v.readyState >= 2 && !v.paused && v.currentTime > 0.28;
      },
      null,
      { timeout: 15000 },
    );
    const videoInfo = await page.evaluate(() => {
      const v = document.querySelector('.exp-player video');
      return {
        duration: v.duration,
        w: v.videoWidth,
        h: v.videoHeight,
        t: v.currentTime,
        paused: v.paused,
        controls: v.controls,
        error: v.error?.message || '',
      };
    });
    assert(Math.abs(videoInfo.duration - item.duration) < 0.15, `${item.id}: real MP4 metadata loads (${videoInfo.duration.toFixed(2)}s, expected ${item.duration}s)`);
    assert(videoInfo.w === item.width && videoInfo.h === item.height, `${item.id}: decoded dimensions ${videoInfo.w}×${videoInfo.h}`);
    assert(!videoInfo.paused && videoInfo.t > 0.28 && !videoInfo.error, `${item.id}: video actually plays after tapping (t=${videoInfo.t.toFixed(2)}s)`);
    assert(videoInfo.controls, `${item.id}: native playback controls appear after start`);
    if (item.id === 'basketball') {
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(outDir, 'mobile-story-basketball-playing.png') });
    }
    const bgmDucked = await bgmState(page);
    assert(bgmDucked && !bgmDucked.paused && Math.abs(bgmDucked.volume - 0.06) < 0.006, `${item.id}: BGM ducks to 12% while real video audio plays (${bgmDucked?.volume})`);
    await page.evaluate(() => document.querySelector('.exp-player video').pause());
    await page.waitForTimeout(180);
    const bgmRestored = await bgmState(page);
    assert(bgmRestored && Math.abs(bgmRestored.volume - 0.5) < 0.006, `${item.id}: pausing video restores BGM to 50% (${bgmRestored?.volume})`);

    await page.locator('.exp-finish-btn').click();
    await page.locator('.expansion-overlay').waitFor({ state: 'detached' });
    await page.locator('.dialogue-box').waitFor({ state: 'visible' });
    await waitTypingDone(page);
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem('moo-vn:auto') || '{}'));
    assert((after.preview?.text || '').includes(item.nextLine), `${item.id}: original story resumes at its untouched next line (${after.preview?.text?.slice(0, 24)}…)`);
    const varsUnchanged = Object.entries(SENTINEL).every(([k, v]) => after.vars?.[k] === v);
    assert(varsUnchanged, `${item.id}: all original route variables remain byte-for-byte unchanged after interlude`);
    const shownAfter = await page.locator('.dialogue-box .dialogue-text').innerText();
    assert(shownAfter.includes(item.nextLine), `${item.id}: resumed dialogue is visible to the player`);
    await context.close();
  }

  /* ---------------- 2. 结局图鉴内直看扩展包（已通关玩家不用重走主线） ---------------- */
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
    const page = await context.newPage();
    page.setDefaultTimeout(18000);
    watch(page, 'archive');
    await context.addInitScript(() => {
      try {
        sessionStorage.setItem('moo-vn:intro-seen:v1', '1');
        if (!localStorage.getItem('moo-vn:profile')) {
          localStorage.setItem('moo-vn:profile', JSON.stringify({ name: '老玩家', settings: { performanceMode: true } }));
        }
      } catch {
        /* ignore */
      }
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.title-screen .e-title-main').waitFor({ state: 'visible' });
    assert((await page.locator('.e-dlc-launch').count()) === 0, 'title page no longer exposes an expansion-pack button');
    await page.getByRole('button', { name: '结局图鉴' }).click();
    await page.locator('.gallery-panel').waitFor({ state: 'visible' });
    const galleryEntry = page.locator('.gallery-expansion-entry');
    assert(await galleryEntry.isVisible(), '结局图鉴 now contains the expansion-pack entry');
    assert((await galleryEntry.innerText()).includes('已通关也能直接看'), 'gallery entry tells returning players they can watch directly');
    await page.screenshot({ path: path.join(outDir, 'desktop-gallery-entry.png') });
    await galleryEntry.click();
    await page.locator('.expansion-hub-panel').waitFor({ state: 'visible' });
    assert((await page.locator('.hub-card').count()) === 3, 'expansion hub lists all three real-video interludes');
    const cardsText = (await page.locator('.hub-card').allInnerTexts()).join('\n');
    assert(cardsText.includes('热爱可抵岁月漫长。') && cardsText.includes('让时间倒流吧#phigros #流量') && cardsText.includes('原帖未配文案'), 'hub previews each original caption verbatim, including empty caption');
    await page.screenshot({ path: path.join(outDir, 'desktop-expansion-hub.png') });
    await page.locator('.hub-card.is-basketball').click();
    await page.locator('.expansion-overlay').waitFor({ state: 'visible' });
    assert((await page.locator('.exp-finish-btn').innerText()).includes('返回扩展包列表'), 'archive playback is standalone and does not enter main story');
    assert((await page.locator('.game-screen').count()) === 0, 'opening archive from title does not start or load a game save');
    await page.screenshot({ path: path.join(outDir, 'desktop-expansion-basketball.png') });
    await page.locator('.exp-finish-btn').click();
    await page.locator('.expansion-hub-panel').waitFor({ state: 'visible' });
    assert((await page.locator('.expansion-hub-progress').innerText()).includes('已解锁 1 / 3'), 'returning from interlude updates unlocked progress');
    assert((await page.locator('.hub-card.is-basketball').innerText()).includes('已解锁 · 可重看'), 'watched interlude is marked as rewatchable');
    await page.locator('.expansion-hub-head .close-btn').click();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '结局图鉴' }).click();
    await page.locator('.gallery-expansion-entry').click();
    await page.locator('.expansion-hub-panel').waitFor({ state: 'visible' });
    assert((await page.locator('.expansion-hub-progress').innerText()).includes('已解锁 1 / 3'), 'unlocked expansion persists after reload');
    await page.locator('.hub-card.is-lyrics').click();
    await page.locator('.expansion-overlay').waitFor({ state: 'visible' });
    await page.screenshot({ path: path.join(outDir, 'desktop-expansion-lyrics.png') });
    await page.locator('.exp-finish-btn').click();
    await page.locator('.hub-card.is-phigros').click();
    await page.locator('.expansion-overlay').waitFor({ state: 'visible' });
    await page.screenshot({ path: path.join(outDir, 'desktop-expansion-phigros.png') });
    await context.close();
  }

  /* ---------------- 3. 设置在关闭插层后原剧情直接通过，不播视频 ---------------- */
  {
    const item = CASES[0];
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'zh-CN' });
    const page = await context.newPage();
    page.setDefaultTimeout(18000);
    watch(page, 'disabled');
    const snapshot = {
      version: 1,
      savedAt: Date.now(),
      playerName: '测试同学',
      pc: item.anchorIndex,
      vars: { ...SENTINEL },
      bg: 'corridor_sunset',
      sprites: {},
      bgm: null,
      cg: null,
      chapter: '关闭插层验收',
      history: [],
      preview: { name: '旁白', text: item.anchor },
    };
    await context.addInitScript(
      ({ snapshot }) => {
        try {
          localStorage.setItem('moo-vn:profile', JSON.stringify({ settings: { performanceMode: true, expansionInterludes: false } }));
          localStorage.setItem('moo-vn:auto', JSON.stringify(snapshot));
        } catch {
          /* ignore */
        }
      },
      { snapshot },
    );
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('.e-btn-continue').click();
    await waitTypingDone(page);
    await page.keyboard.press('Space');
    await page.locator('.dialogue-box').waitFor({ state: 'visible' });
    await waitTypingDone(page);
    assert((await page.locator('.expansion-overlay').count()) === 0, 'with interludes disabled, anchor passes without opening any overlay');
    const after = await page.evaluate(() => JSON.parse(localStorage.getItem('moo-vn:auto') || '{}'));
    assert((after.preview?.text || '').includes(item.nextLine), 'disabled mode goes straight to the untouched next original line');
    assert(Object.entries(SENTINEL).every(([k, v]) => after.vars?.[k] === v), 'disabled mode leaves original variables untouched');

    // 同时确认切换开关可用并持久化。
    await page.locator('.game-top .round-btn').click();
    await page.locator('.e-mini-links button', { hasText: '设置' }).click();
    const toggle = page.locator('button[aria-label="主线插入番外视频"]');
    assert((await toggle.getAttribute('aria-checked')) === 'false', 'settings exposes a persisted toggle for in-story interludes');
    await toggle.click();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('moo-vn:profile') || '{}').settings?.expansionInterludes);
    assert(stored === true, 'turning the interlude toggle back on is saved');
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
console.log(`\n✓ v1.2 expansion pack verified: ${url}`);
