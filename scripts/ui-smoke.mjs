// UI 冒烟测试：用系统 Chrome 无头跑一遍「标题 → 起名 → 选项 → 隐藏结局 → 图鉴 → 存档/云存档码」。
// 用法: 先启动本地服务 (npm start)，再 node scripts/ui-smoke.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const url = process.env.URL || 'http://127.0.0.1:8787/';
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = path.resolve('screenshots');
fs.mkdirSync(outDir, { recursive: true });
// 手机 UA：让「自动」画面模式稳定命中竖屏
const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

const errors = [];
const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
  userAgent: MOBILE_UA,
});
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push('CONSOLE: ' + msg.text());
});
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));

const shot = async (name) => {
  await page.waitForTimeout(180);
  await page.screenshot({ path: path.join(outDir, name + '.png') });
  console.log('screenshot', name);
};
const visible = (sel) => page.locator(sel).first().isVisible().catch(() => false);

async function advanceTo(sel, max = 160) {
  for (let i = 0; i < max; i++) {
    if (await visible(sel)) return true;
    await page.mouse.click(195, 330);
    await page.waitForTimeout(60);
  }
  return await visible(sel);
}

async function toChoiceAndPick(text) {
  const ok = await advanceTo('.choice-panel');
  if (!ok) throw new Error('没有等到选项: ' + text);
  const btn = page.locator('.choice-btn', { hasText: text }).first();
  await btn.click();
  await page.waitForTimeout(120);
}

await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
await shot('01-title');

await page.getByRole('button', { name: /开始新故事/ }).click();
await page.waitForTimeout(300);
await page.locator('.name-panel input').fill('小林');
await shot('02-name');

await page.getByRole('button', { name: /就叫这个名字/ }).click();
await page.waitForTimeout(350);
await shot('03-start-card');
await page.waitForTimeout(2400);
await shot('04-dialogue');

await toChoiceAndPick('你在这儿等我');
await page.waitForTimeout(1400);
await shot('04b-sprite');
await toChoiceAndPick('帮我拿一半');
await toChoiceAndPick('我帮你捡');

// 天台隐藏选项
let ok = await advanceTo('.choice-panel');
if (!ok) throw new Error('没有等到天台选项');
await shot('05-choice-rooftop');
const secretChoice = page.locator('.choice-btn', { hasText: '那本笔记本上' });
if ((await secretChoice.count()) === 0) throw new Error('隐藏选项没有出现（好感/便签条件未满足）');
await secretChoice.first().click();
await page.waitForTimeout(120);

// 最终隐藏选项
ok = await advanceTo('.choice-panel');
if (!ok) throw new Error('没有等到最终选项');
await shot('06-choice-final');
const hiddenFinal = page.locator('.choice-btn', { hasText: '牛皓轩，我喜欢你' });
if ((await hiddenFinal.count()) === 0) throw new Error('隐藏结局选项没有出现');
await hiddenFinal.first().click();
await page.waitForTimeout(120);

ok = await advanceTo('.ending-screen');
if (!ok) throw new Error('没有进入结局画面');
await page.waitForTimeout(900);
await shot('07-ending-secret');

// 图鉴
await page.getByRole('button', { name: '查看图鉴' }).click();
await page.waitForTimeout(300);
await shot('08-gallery-endings');
await page.locator('.gallery-panel .tab-btn', { hasText: 'CG' }).click();
await page.waitForTimeout(300);
await shot('09-gallery-cgs');
await page.locator('.gallery-panel .tab-btn', { hasText: '隐藏任务' }).click();
await page.waitForTimeout(300);
await shot('10-gallery-tasks');
await page.locator('.gallery-panel .close-btn').click();
await page.waitForTimeout(250);

// 回标题 → 继续
await page.getByRole('button', { name: '回到标题' }).click();
await page.waitForTimeout(400);
await shot('11-title-continued');
const continueBtn = page.getByRole('button', { name: /继续/ }).first();
if (await continueBtn.isDisabled()) throw new Error('回到标题后「继续」按钮不可用');
await continueBtn.click();
await page.waitForTimeout(500);
if (!(await visible('.game-screen'))) throw new Error('继续游戏失败');
await shot('12-resumed');

// 菜单 → 存档
await page.locator('.game-top .pill-btn', { hasText: '菜单' }).click();
await page.waitForTimeout(250);
await shot('13-menu');
await page.locator('.menu-item', { hasText: '存档' }).click();
await page.waitForTimeout(300);
await shot('14-save-panel');
await page.locator('.save-card').first().click();
await page.waitForTimeout(350);
await shot('15-save-done');

// 云存档码
await page.locator('.save-panel .tab-btn', { hasText: '云端存档码' }).click();
await page.waitForTimeout(200);
await page.getByRole('button', { name: '上传当前进度' }).click();
await page.locator('.code-box').waitFor({ state: 'visible', timeout: 8000 });
await page.waitForTimeout(250);
const code = await page.locator('.code-box .code-input').inputValue();
if (!/^[A-Z0-9]{8}$/.test(code)) throw new Error('云存档码异常: ' + code);
await shot('16-cloud-code');
console.log('cloud code:', code);

// 回看
await page.locator('.save-panel .close-btn').click();
await page.waitForTimeout(200);
await page.locator('.game-top .pill-btn', { hasText: '菜单' }).click();
await page.waitForTimeout(150);
await page.locator('.menu-item', { hasText: '回看' }).click();
await page.waitForTimeout(300);
if (!(await visible('.backlog-panel'))) throw new Error('回看面板没有打开');
await shot('17-backlog');
await page.locator('.backlog-panel .close-btn').click();

// 设置
await page.locator('.game-top .pill-btn', { hasText: '菜单' }).click();
await page.waitForTimeout(150);
await page.locator('.menu-item', { hasText: '设置' }).click();
await page.waitForTimeout(300);
if (!(await visible('.settings-panel'))) throw new Error('设置面板没有打开');
await page.locator('.settings-panel .toggle').click();
await page.waitForTimeout(200);
await shot('18-settings');
await page.locator('.settings-panel .close-btn').click();
await page.waitForTimeout(250);
await shot('19-stats-hud');

// 新设备（全新 localStorage）：从标题页用云端存档码读档
const context2 = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'zh-CN',
  userAgent: MOBILE_UA,
});
const page2 = await context2.newPage();
page2.on('pageerror', (err) => errors.push('PAGEERROR2: ' + err.message));
await page2.goto(url, { waitUntil: 'networkidle' });
await page2.waitForTimeout(600);
await page2.locator('.title-row .btn', { hasText: '读档' }).click();
await page2.waitForTimeout(300);
await page2.locator('.save-panel .tab-btn', { hasText: '云端存档码' }).click();
await page2.locator('.save-panel .code-input').fill(code);
await page2.waitForTimeout(150);
await page2.getByRole('button', { name: '读取', exact: true }).click();
await page2.locator('.game-screen').waitFor({ state: 'visible', timeout: 8000 });
await page2.waitForTimeout(600);
await page2.screenshot({ path: path.join(outDir, '20-cloud-load-resumed.png') });
console.log('screenshot 20-cloud-load-resumed');
await context2.close();

await browser.close();

if (errors.length) {
  console.error('浏览器错误:');
  for (const e of errors) console.error(' ', e);
  process.exit(1);
}
console.log('✓ UI 冒烟测试通过');
