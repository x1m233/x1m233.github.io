import { chromium } from 'playwright-core';
import fs from 'node:fs';
const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
const contexts = browser.contexts();
console.log('contexts', contexts.length);
for (const ctx of contexts) {
  const pages = ctx.pages();
  console.log('pages', pages.length);
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    console.log('--- page', i, p.url());
    const text = await p.locator('body').innerText().catch((e) => 'ERR ' + e.message);
    console.log(text.slice(0, 4000));
    await p.screenshot({ path: `screenshots/douyin-inspect-${i}.png` }).catch(() => {});
    const links = await p.locator('a').evaluateAll((els) => els.map((a) => ({ text: (a.innerText || '').trim().slice(0, 60), href: a.href })).filter((x) => x.href && (x.href.includes('/video/') || x.href.includes('/note/')))).catch(() => []);
    console.log('video links:', JSON.stringify(links, null, 2).slice(0, 4000));
  }
}
fs.writeFileSync('douyin-data/inspect.txt', 'ok');
// 注意：不关闭 browser，保持登录会话
process.exit(0);
