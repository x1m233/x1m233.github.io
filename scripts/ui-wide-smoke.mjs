// 桌面横屏冒烟测试：1440×900 桌面视口，自动进入横屏 16:9 舞台，
// 检查横版标题/背景素材、隐藏结局、设置里强制竖屏/横屏切换。
// 用法: 先启动本地服务（npm start），再 node scripts/ui-wide-smoke.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const url = process.env.URL || 'http://127.0.0.1:8787/';
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const outDir = path.resolve('screenshots');
fs.mkdirSync(outDir, { recursive: true });

const errors = [];
const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  locale: 'zh-CN',
});
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push('CONSOLE: ' + msg.text());
});
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));

const shot = async (name) => {
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(outDir, name + '.png') });
  console.log('screenshot', name);
};
const visible = (sel) => page.locator(sel).first().isVisible().catch(() => false);

async function advanceTo(sel, max = 180) {
  for (let i = 0; i < max; i++) {
    if (await visible(sel)) return true;
    await page.mouse.click(720, 300);
    await page.waitForTimeout(60);
  }
  return await visible(sel);
}

async function pick(text) {
  if (!(await advanceTo('.choice-panel'))) throw new Error('没有等到选项: ' + text);
  await page.locator('.choice-btn', { hasText: text }).first().click();
  await page.waitForTimeout(140);
}

await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(700);

if (!(await visible('.device.layout-landscape'))) throw new Error('桌面端没有自动进入横屏布局');
const titleSrc = await page.locator('.title-bg').getAttribute('src');
if (!titleSrc || !titleSrc.includes('title_wide.svg')) throw new Error('横屏标题背景不对: ' + titleSrc);
await shot('wide-01-title');

await page.getByRole('button', { name: /开始新故事/ }).click();
await page.waitForTimeout(300);
await page.locator('.name-panel input').fill('阿哞');
await page.getByRole('button', { name: /就叫这个名字/ }).click();
await page.waitForTimeout(2600);
await shot('wide-02-dialogue');
const bgSrc = await page.locator('.bg-img').getAttribute('src');
if (!bgSrc || !bgSrc.includes('_wide.svg')) throw new Error('横屏背景没有切到横版素材: ' + bgSrc);

if (!(await advanceTo('.choice-panel'))) throw new Error('没有等到第一个选项');
await shot('wide-03-choice');
await page.locator('.choice-btn', { hasText: '你在这儿等我' }).first().click();
await page.waitForTimeout(1300);
await shot('wide-04-sprite');

await pick('帮我拿一半');
await pick('我帮你捡');
await pick('那本笔记本上');
await pick('牛皓轩，我喜欢你');

if (!(await advanceTo('.ending-screen'))) throw new Error('没有进入隐藏结局');
await page.waitForTimeout(900);
await shot('wide-05-ending');

// 回到标题 → 设置 → 强制竖屏 → 强制横屏
await page.getByRole('button', { name: '回到标题' }).click();
await page.waitForTimeout(450);
await page.getByRole('button', { name: '设置', exact: true }).click();
await page.waitForTimeout(300);
await page.locator('.settings-panel .mode-btn', { hasText: '竖屏' }).click();
await page.waitForTimeout(450);
if (!(await visible('.device.layout-portrait'))) throw new Error('切换到竖屏没有生效');
const portraitTitle = await page.locator('.title-bg').getAttribute('src');
if (!portraitTitle || portraitTitle.includes('_wide')) {
  throw new Error('竖屏标题背景没有切回: ' + portraitTitle);
}
await shot('wide-06-forced-portrait');

await page.locator('.settings-panel .mode-btn', { hasText: '横屏' }).click();
await page.waitForTimeout(450);
if (!(await visible('.device.layout-landscape'))) throw new Error('切换到横屏没有生效');
await shot('wide-07-forced-landscape');

await page.locator('.settings-panel .close-btn').click();
await browser.close();

if (errors.length) {
  console.error('浏览器错误:');
  for (const e of errors) console.error(' ', e);
  process.exit(1);
}
console.log('✓ 桌面横屏冒烟测试通过');
