import { chromium } from 'playwright-core';
import fs from 'node:fs';
const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
const context = browser.contexts()[0];
const target = process.argv[2] || 'https://www.douyin.com/note/7720159050779981194';
const page = await context.newPage();
const seen = [];
page.on('response', async (resp) => {
  const u = resp.url();
  if (/comment|aweme\/detail|iteminfo|note\/detail|web\/aweme/.test(u)) {
    seen.push({ url: u.slice(0, 220), status: resp.status(), ct: resp.headers()['content-type'] || '' });
  }
});
await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch((e) => console.log('goto err', e.message));
await page.waitForTimeout(6000);
console.log('URL', page.url());
console.log('TITLE', await page.title());
const text = await page.locator('body').innerText().catch(() => '');
fs.writeFileSync('douyin-data/_inspect_video.txt', text);
console.log(text.slice(0, 5000));
console.log('--- seen responses ---');
console.log(seen.slice(0, 40));
for (const sel of ['[data-e2e="comment-item"]', '[data-e2e*="comment"]', '.comment-item', '[class*="comment"]']) {
  console.log(sel, await page.locator(sel).count().catch(() => -1));
}
await page.screenshot({ path: 'screenshots/douyin-video-inspect.png', fullPage: false });
await page.close();
process.exit(0);
