// GitHub Pages 静态版验收：首页与标题素材、本地存档、刷新后继续游戏、无云端 API 请求。
// 用法：URL=https://x1m233.github.io/ node scripts/verify-pages.mjs
import { chromium } from 'playwright-core';

const url = process.env.URL || 'https://x1m233.github.io/';
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const notes = [];
const failures = [];
const assert = (ok, msg) => {
  if (!ok) failures.push(msg);
  notes.push(`${ok ? '✓' : '✗'} ${msg}`);
};

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
const page = await context.newPage();
page.setDefaultTimeout(18000);
const apiCalls = [];
page.on('request', (r) => {
  try {
    const u = new URL(r.url());
    if (u.pathname === '/api' || u.pathname.startsWith('/api/')) apiCalls.push(u.pathname);
  } catch {
    /* ignore malformed probe URL */
  }
});
page.on('response', (r) => {
  if (r.status() >= 400) failures.push(`HTTP ${r.status()} ${r.url()}`);
});
page.on('requestfailed', (r) => {
  const err = r.failure()?.errorText || '';
  // 媒体元素切页时浏览器会主动中止未完成的预载，不算资源失败。
  if (err === 'net::ERR_ABORTED' && /\.(mp3|mp4|wav)$/i.test(r.url())) return;
  failures.push(`FAILED ${r.url()} ${err}`);
});
page.on('pageerror', (e) => failures.push(`PAGEERROR ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') failures.push(`CONSOLE ${m.text()} @ ${m.location().url}`);
});

try {
  // 静态版验收聚焦游玩与存档；开场动画由 verify-intro.mjs 单独覆盖。
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem('moo-vn:intro-seen:v1', '1');
    } catch {
      /* ignore */
    }
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.locator('.title-screen .e-title-main').waitFor({ state: 'visible' });
  await page.waitForFunction(() => {
    const img = document.querySelector('.e-frame img');
    return !!img && img.complete && img.naturalWidth > 0;
  });
  assert(await page.getByRole('button', { name: /开始新故事/ }).isVisible(), 'title page and main menu are visible');
  assert((await page.locator('.title-screen').innerText()).replace(/\s+/g, '').includes('牛之恋'), 'CJK title typography rendered');

  await page.getByRole('button', { name: /开始新故事/ }).click();
  await page.locator('.name-panel input').fill('测试同学');
  await page.getByRole('button', { name: /就叫这个名字/ }).click();
  await page.locator('.game-screen').waitFor({ state: 'visible' });
  const playerName = await page.evaluate(() => {
    const raw = localStorage.getItem('moo-vn:profile');
    return raw ? JSON.parse(raw).name : null;
  });
  assert(playerName === '测试同学', `new game starts and stores the player name (${playerName})`);

  await page.locator('.game-top .pill-btn', { hasText: '菜单' }).click();
  await page.locator('.menu-item', { hasText: '存档' }).click();
  await page.locator('.save-panel').waitFor({ state: 'visible' });
  const tabs = await page.locator('.save-panel .tab-btn').allInnerTexts();
  assert(tabs.length === 1 && tabs[0].trim() === '本地', `static build shows local saves only (${JSON.stringify(tabs)})`);
  await page.locator('.save-panel .save-card').first().click();
  await page.waitForFunction(() => !!localStorage.getItem('moo-vn:save:1'));
  const savedName = await page.evaluate(() => {
    const raw = localStorage.getItem('moo-vn:save:1');
    return raw ? JSON.parse(raw).playerName : null;
  });
  assert(savedName === '测试同学', 'manual local save writes the current progress to slot 1');

  await page.locator('.save-panel .close-btn').click();
  await page.locator('.game-top .pill-btn', { hasText: '菜单' }).click();
  await page.locator('.menu-item', { hasText: '设置' }).click();
  await page.locator('.settings-panel').waitFor({ state: 'visible' });
  const about = (await page.locator('.settings-panel .about-line').innerText()).replace(/\s+/g, ' ').trim();
  assert(about.includes('本地存档') && !about.includes('云端存档码'), `settings describes static storage accurately (${about})`);
  await page.locator('.settings-panel .close-btn').click();

  // 刷新后“继续游戏”可用，验证 localStorage 进度不是只在内存里。
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('.e-btn-continue').waitFor({ state: 'visible' });
  assert(await page.locator('.e-btn-continue').isEnabled(), 'continue button is enabled after reload');
  await page.locator('.e-btn-continue').click();
  await page.locator('.game-screen').waitFor({ state: 'visible' });
  assert(apiCalls.length === 0, `static mode sends no /api requests (${apiCalls.join(', ') || 'none'})`);
} catch (e) {
  failures.push(`FATAL ${e instanceof Error ? e.message : String(e)}`);
} finally {
  await browser.close();
}

console.log(notes.join('\n'));
if (failures.length) {
  console.error('\nFAILURES:');
  for (const f of failures) console.error('  ' + f);
  process.exit(1);
}
console.log(`\n✓ GitHub Pages static build verified: ${url}`);
