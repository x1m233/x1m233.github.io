// 素材优化后的页面加载验证：标题页 / UI Demo 总览 / 18 个 Demo 页 / 游戏内手机流程
// 用法：URL=http://127.0.0.1:8787/ node scripts/verify-assets.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const url = process.env.URL || 'http://127.0.0.1:8787/';
const base = url.endsWith('/') ? url : url + '/';
const outDir = path.resolve('screenshots');
fs.mkdirSync(outDir, { recursive: true });
const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});
const failures = [];
function watch(page, label) {
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(`[${label}] HTTP ${r.status()} ${r.url()}`);
  });
  page.on('requestfailed', (r) => {
    const err = r.failure()?.errorText || '';
    // 手机面板关闭时，浏览器可能中止尚未缓冲完的 <video> 预加载，属正常现象
    if (err === 'net::ERR_ABORTED' && /\.(mp4|webm)$/i.test(r.url())) return;
    failures.push(`[${label}] FAILED ${r.url()} ${err}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') failures.push(`[${label}] CONSOLE ${m.text()}`);
  });
  page.on('pageerror', (e) => failures.push(`[${label}] PAGEERROR ${e.message}`));
}

async function imgReport(page, selector = 'img') {
  return page.evaluate((sel) => {
    return [...document.querySelectorAll(sel)].map((im) => ({
      src: im.getAttribute('src') || '',
      ok: im.complete && im.naturalWidth > 0,
      w: im.naturalWidth,
      h: im.naturalHeight,
      loading: im.getAttribute('loading') || '',
    }));
  }, selector);
}

/* ---------- 1. 标题页（手机视口） ---------- */
const mobile = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
  userAgent: MOBILE_UA,
});
await mobile.addInitScript(() => {
  try {
    localStorage.setItem(
      'moo-vn:profile',
      JSON.stringify({
        name: '',
        endings: [],
        cgs: [],
        achievements: [],
        settings: { textSpeed: 0, autoDelay: 800, bgmVolume: 0, sfxVolume: 0, showStats: true, displayMode: 'auto' },
      }),
    );
  } catch {}
});
const titlePage = await mobile.newPage();
watch(titlePage, 'title');
await titlePage.goto(base, { waitUntil: 'networkidle' });
await titlePage.waitForTimeout(600);
const titleImgs = await imgReport(titlePage);
console.log('title images:', titleImgs.map((i) => `${i.ok ? 'OK' : 'BROKEN'} ${i.w}x${i.h} ${i.loading || 'eager'} ${i.src}`).join('\n  '));
if (!titleImgs.length || titleImgs.some((i) => !i.ok)) failures.push('[title] image not fully loaded');
await titlePage.screenshot({ path: path.join(outDir, 'assets-title-mobile.png') });

/* ---------- 2. UI Demo 总览（桌面视口，滚到底触发 lazy） ---------- */
const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, locale: 'zh-CN' });
const gallery = await desktop.newPage();
watch(gallery, 'gallery');
await gallery.goto(base + 'ui-demos/', { waitUntil: 'networkidle' });
await gallery.waitForTimeout(400);
const cardCount = await gallery.locator('.card').count();
console.log('gallery cards:', cardCount);
if (cardCount !== 18) failures.push(`[gallery] expected 18 cards, got ${cardCount}`);
for (let y = 0; y <= 2400; y += 500) {
  await gallery.evaluate((v) => window.scrollTo(0, v), y);
  await gallery.waitForTimeout(160);
}
await gallery.waitForTimeout(600);
await gallery.evaluate(() => window.scrollTo(0, 0));
await gallery.waitForTimeout(200);
const thumbImgs = await imgReport(gallery, '.thumb img');
const brokenThumbs = thumbImgs.filter((i) => !i.ok);
console.log('gallery thumbs loaded:', `${thumbImgs.length - brokenThumbs.length}/${thumbImgs.length}`, 'dims:', [...new Set(thumbImgs.map((i) => `${i.w}x${i.h}`))].join(', '));
if (thumbImgs.length !== 18 || brokenThumbs.length) failures.push('[gallery] thumbnails not fully loaded');
const shotStats = await gallery.evaluate(() => {
  const es = performance.getEntriesByType('resource').filter((e) => /\/ui-demos\/assets\/shots\/.*\.webp/.test(e.name));
  return { n: es.length, transfer: es.reduce((s, e) => s + (e.transferSize || 0), 0), encoded: es.reduce((s, e) => s + (e.encodedBodySize || 0), 0) };
});
console.log('gallery shot network:', `files=${shotStats.n}, encoded=${(shotStats.encoded / 1024).toFixed(1)}KB, transfer=${(shotStats.transfer / 1024).toFixed(1)}KB`);
if (shotStats.encoded > 700 * 1024) failures.push(`[gallery] shot payload too large: ${(shotStats.encoded / 1024).toFixed(1)}KB`);
await gallery.screenshot({ path: path.join(outDir, 'assets-gallery-desktop.png') });

/* ---------- 3. 18 个独立 Demo 页 ---------- */
const letters = 'abcdefghijklmnopqr'.split('');
let demoImgs = 0;
for (const ch of letters) {
  const p = await desktop.newPage();
  watch(p, `demo-${ch}`);
  await p.goto(`${base}ui-demos/${ch}.html`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(180);
  const imgs = await imgReport(p);
  const broken = imgs.filter((i) => !i.ok);
  demoImgs += imgs.length;
  if (broken.length) failures.push(`[demo-${ch}] broken images: ${broken.map((b) => b.src).join(', ')}`);
  await p.close();
}
console.log('demo pages checked:', letters.length, 'images checked:', demoImgs);

/* ---------- 4. 游戏内流程（走到前 2 个手机事件即可覆盖动态图片加载） ---------- */
const play = await mobile.newPage();
watch(play, 'game');
await play.goto(base, { waitUntil: 'networkidle' });
await play.waitForTimeout(400);
await play.getByRole('button', { name: /开始新故事/ }).click();
await play.waitForTimeout(220);
await play.locator('.name-panel input').fill('素材测试');
await play.getByRole('button', { name: /就叫这个名字/ }).click();
await play.waitForTimeout(300);
const phonesSeen = [];
for (let i = 0; i < 500 && phonesSeen.length < 2; i++) {
  const phone = play.locator('.phone-overlay');
  if (await phone.isVisible().catch(() => false)) {
    const pid = await phone.getAttribute('data-phone-id');
    if (!phonesSeen.includes(pid)) {
      phonesSeen.push(pid);
      console.log('game phone:', pid, 'imgs:', (await imgReport(play, '.phone-overlay img')).map((x) => `${x.ok ? 'OK' : 'BROKEN'}:${x.w}x${x.h}`).join(' '));
      if (pid === 'p_shoe_chat') await play.screenshot({ path: path.join(outDir, 'assets-game-shoe-chat.png') });
    }
    if (await play.locator('.phone-result').isVisible().catch(() => false)) {
      await play.locator('.phone-result .phone-action-btn.primary').click();
      await play.waitForTimeout(100);
      continue;
    }
    if (!(await play.locator('.phone-overlay .phone-actions').first().isVisible().catch(() => false))) {
      const wxBar = play.locator('.phone-overlay .wx-inputbar').first();
      if (await wxBar.count()) await wxBar.click();
      else {
        const dyBar = play.locator('.phone-overlay .dy-comment-bar').first();
        if (await dyBar.count()) await dyBar.click();
      }
      await play.waitForTimeout(220);
    }
    const firstAction = play.locator('.phone-overlay .phone-actions .phone-action-btn').first();
    if (await firstAction.count()) await firstAction.click();
    await play.waitForTimeout(220);
    continue;
  }
  if (await play.locator('.choice-panel').isVisible().catch(() => false)) {
    await play.locator('.choice-btn').first().click();
    await play.waitForTimeout(100);
    continue;
  }
  if (await play.locator('.ending-screen').isVisible().catch(() => false)) break;
  await play.keyboard.press('Space');
  await play.waitForTimeout(24);
}
console.log('game phones reached:', phonesSeen.join(', '));
if (!phonesSeen.includes('p_prologue') || !phonesSeen.includes('p_shoe_chat')) failures.push('[game] did not reach first two phone events');

await browser.close();
if (failures.length) {
  console.error('\nFAILURES:');
  for (const f of failures) console.error('  ' + f);
  process.exit(1);
}
console.log('\n✓ assets & pages verified:', base);
