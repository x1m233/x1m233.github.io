import { chromium } from 'playwright-core';
import fs from 'node:fs';
const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
const context = browser.contexts()[0];
const target = process.argv[2] || 'https://www.douyin.com/note/7720159050779981194';
const page = await context.newPage();
const seen = [];
page.on('response', async (resp) => {
  const u = resp.url();
  if (/comment/.test(u)) {
    seen.push({ url: u.slice(0, 300), status: resp.status() });
    try {
      const t = await resp.text();
      const name = 'douyin-data/_comment_resp_' + Date.now() + '.json';
      fs.writeFileSync(name, t);
    } catch {}
  }
});
await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch((e) => console.log('goto err', e.message));
await page.waitForTimeout(5000);
// click 评论 tab
const tab = page.getByText(/^评论\s*\(?\d*\)?$/).first();
console.log('tab count', await page.getByText(/评论\(/).count());
await page.getByText(/评论\(/).first().click().catch((e) => console.log('click err', e.message));
await page.waitForTimeout(4000);
const text = await page.locator('body').innerText();
console.log('--- text after click (slice around 评论) ---');
const idx = text.indexOf('评论(');
console.log(text.slice(Math.max(0, idx - 300), idx + 3000));
for (const sel of ['[data-e2e="comment-item"]', '[data-e2e*="comment"]', '.comment-item', '[class*="comment-item"]']) {
  console.log(sel, await page.locator(sel).count().catch(() => -1));
}
const html = await page.evaluate(() => {
  const el = document.querySelector('[data-e2e="comment-item"]') || document.querySelector('[class*="comment"]');
  return el ? el.outerHTML.slice(0, 3000) : 'no element';
}).catch((e) => 'ERR ' + e.message);
console.log('--- sample comment html ---');
console.log(html);
console.log('--- comment responses ---');
console.log(seen);
await page.screenshot({ path: 'screenshots/douyin-comments-inspect.png' });
await page.close();
process.exit(0);
