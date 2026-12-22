// 用 Chromium 把 poster/update-v1.3.html 渲染成 1080×1920 的 v1.3 分享海报。
// 用法：node scripts/render-poster-v13.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const html = path.resolve(root, 'poster', 'update-v1.3.html');
const target = path.resolve(root, 'poster', '牛之恋-v1.3-更新海报.png');
const publicCopy = path.resolve(root, 'public', 'poster-v1.3.png');
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await chromium.launch({ executablePath: chromePath, headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('[poster-v1.3] PAGEERROR', e.message));
  page.on('requestfailed', (r) => console.error('[poster-v1.3] FAILED', r.url(), r.failure()?.errorText || ''));
  await page.goto(pathToFileURL(html).href, { waitUntil: 'load' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images).map((img) => (img.complete ? Promise.resolve() : new Promise((ok) => { img.onload = ok; img.onerror = ok; }))));
  });
  const audit = await page.evaluate(() => {
    const box = (s) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const overflowText = [...document.querySelectorAll('.hero-sub,.hero-tags,.hero-quote,.sec-head,.step-title,.step-desc,.grade,.side-title,.side-desc,.side-chip,.entry-banner,.cta-top,.url,.footer-tip,.foot-pill,.node-line,.card-under')].map((el) => ({
      cls: el.className || el.tagName,
      txt: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 42),
      cw: el.clientWidth,
      sw: el.scrollWidth,
      ch: el.clientHeight,
      sh: el.scrollHeight,
    })).filter((x) => x.sw > x.cw + 1 || x.sh > x.ch + 1);
    const overflowEls = Array.from(document.querySelectorAll('.poster *')).filter((el) => {
      const r = el.getBoundingClientRect();
      const decorative = el.classList.contains('watermark') || el.classList.contains('orb') || el.classList.contains('card-glow') || el.classList.contains('card-shadow');
      return r.width > 0 && r.height > 0 && (r.left < -1 || r.right > 1081 || r.top < -1 || r.bottom > 1921) && !decorative;
    }).map((el) => `${el.className || el.tagName}:${Math.round(el.getBoundingClientRect().left)},${Math.round(el.getBoundingClientRect().top)},${Math.round(el.getBoundingClientRect().right)},${Math.round(el.getBoundingClientRect().bottom)}`).slice(0, 16);
    return {
      images: Array.from(document.images).map((img) => ({ src: img.getAttribute('src'), ok: img.complete && img.naturalWidth > 0, w: img.naturalWidth, h: img.naturalHeight })),
      boxes: { hero: box('.hero'), heroCopy: box('.hero-copy'), card: box('.card-stack'), steps: box('.steps'), grades: box('.grades'), sides: box('.sides'), entry: box('.entry-banner'), footer: box('.footer') },
      overflowText,
      overflowEls,
    };
  });
  console.log(JSON.stringify(audit, null, 2));
  await page.screenshot({ path: target, type: 'png' });
  fs.copyFileSync(target, publicCopy);
  console.log(`saved ${target} (${fs.statSync(target).size} bytes)`);
  console.log(`copied ${publicCopy}`);
} finally {
  await browser.close();
}
