// 探测抖音主页登录状态 / 页面内容。使用持久化 context，登录后 cookie 会保留在 .douyin-profile
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';

const url = process.argv[2] || 'https://www.douyin.com/user/MS4wLjABAAAAzwcM9PyYyCHc15bNwB1-5qfD5i6tuyOhqYgvnBOHDzqu7qMniHKX5C3SQkVZw3Sr';
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const userDataDir = path.resolve('.douyin-profile');
fs.mkdirSync(userDataDir, { recursive: true });
fs.mkdirSync(path.resolve('screenshots'), { recursive: true });

const context = await chromium.launchPersistentContext(userDataDir, {
  executablePath: chromePath,
  headless: true,
  viewport: { width: 1280, height: 950 },
  locale: 'zh-CN',
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  args: ['--disable-blink-features=AutomationControlled', '--lang=zh-CN'],
});

const page = context.pages()[0] ?? (await context.newPage());
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch((e) => console.log('goto err', e.message));
await page.waitForTimeout(7000);

console.log('URL:', page.url());
console.log('TITLE:', await page.title());
const body = await page.locator('body').innerText().catch(() => '');
console.log('--- BODY TEXT (first 5000) ---');
console.log(body.slice(0, 5000));
console.log('--- END BODY ---');
console.log('links:', await page.locator('a').count(), 'imgs:', await page.locator('img').count(), 'canvas:', await page.locator('canvas').count());
const qr = page.locator('img[src*="qrcode"], img[src*="qr"], canvas').first();
if (await qr.count().catch(() => 0)) {
  await qr.screenshot({ path: 'screenshots/douyin-qr.png' }).catch((e) => console.log('qr shot err', e.message));
  console.log('possible QR/canvas saved');
}
await page.screenshot({ path: 'screenshots/douyin-probe.png' });
await context.close();
