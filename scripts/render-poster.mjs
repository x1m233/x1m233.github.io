// 用 Chromium 把 poster/update-v1.2.html 渲染成 1080×1920 的分享海报。
// 用法：node scripts/render-poster.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const html = path.resolve(root, 'poster', 'update-v1.2.html');
const target = path.resolve(root, 'poster', '牛之恋-v1.2-更新海报.png');
const publicCopy = path.resolve(root, 'public', 'poster-v1.2.png');
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await chromium.launch({ executablePath: chromePath, headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('[poster] PAGEERROR', e.message));
  page.on('requestfailed', (r) => console.error('[poster] FAILED', r.url(), r.failure()?.errorText || ''));
  await page.goto(pathToFileURL(html).href, { waitUntil: 'load' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images).map((img) => (img.complete ? Promise.resolve() : new Promise((ok) => { img.onload = ok; img.onerror = ok; }))));
  });
  const layout = await page.evaluate(() => ({
    width: document.querySelector('.poster').getBoundingClientRect().width,
    height: document.querySelector('.poster').getBoundingClientRect().height,
    images: Array.from(document.images).map((img) => ({ src: img.getAttribute('src'), ok: img.complete && img.naturalWidth > 0, w: img.naturalWidth, h: img.naturalHeight })),
    overflow: Array.from(document.querySelectorAll('.poster *')).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && (r.left < -1 || r.right > 1081 || r.top < -1 || r.bottom > 1921) && !el.classList.contains('watermark') && !el.classList.contains('glow-orb');
    }).map((el) => `${el.className || el.tagName}:${Math.round(el.getBoundingClientRect().left)},${Math.round(el.getBoundingClientRect().top)},${Math.round(el.getBoundingClientRect().right)},${Math.round(el.getBoundingClientRect().bottom)}`).slice(0, 12),
  }));
  console.log(JSON.stringify(layout, null, 2));
  await page.screenshot({ path: target, type: 'png' });
  fs.copyFileSync(target, publicCopy);
  console.log(`saved ${target} (${fs.statSync(target).size} bytes)`);
  console.log(`copied ${publicCopy}`);
} finally {
  await browser.close();
}
