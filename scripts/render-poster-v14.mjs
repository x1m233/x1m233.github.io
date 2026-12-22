// 用 Chromium 把 poster/update-v1.4.html 渲染成 1080×1920 的 v1.4 更新海报。
// 用法：node scripts/render-poster-v14.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const html = path.resolve(root, 'poster', 'update-v1.4.html');
const target = path.resolve(root, 'poster', '牛之恋-v1.4-更新海报.png');
const publicCopy = path.resolve(root, 'public', 'poster-v1.4.png');
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await chromium.launch({ executablePath: chromePath, headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('[poster-v1.4] PAGEERROR', e.message));
  page.on('requestfailed', (r) => console.error('[poster-v1.4] FAILED', r.url(), r.failure()?.errorText || ''));
  await page.goto(pathToFileURL(html).href, { waitUntil: 'load' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.images).map((img) =>
        img.complete ? Promise.resolve() : new Promise((ok) => { img.onload = ok; img.onerror = ok; }),
      ),
    );
  });
  const audit = await page.evaluate(() => {
    const box = (s) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const selectors = '.kicker,h1,.hero-sub,.hero-desc,.hero-tags,.hero-quote,.cover-sticker,.reel-caption,.phone-kicker,.phone-title,.phone-lead,.pclue-copy b,.pclue-copy small,.phone-note,.duo-title,.duo-tag,.duo-desc,.danmaku-demo,.duo-foot,.mode-chip,.cta-top,.url,.footer-tip,.foot-pill,.node-line';
    const overflowText = [...document.querySelectorAll(selectors)].map((el) => ({
      cls: el.className || el.tagName,
      txt: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 42),
      cw: el.clientWidth,
      sw: el.scrollWidth,
      ch: el.clientHeight,
      sh: el.scrollHeight,
    })).filter((x) => x.sw > x.cw + 1 || x.sh > x.ch + 1);
    const overflowEls = Array.from(document.querySelectorAll('.poster *')).filter((el) => {
      const r = el.getBoundingClientRect();
      const decorative = el.classList.contains('watermark') || el.classList.contains('orb') || el.classList.contains('reel-glow') || el.classList.contains('reel-ring') || el.classList.contains('phone-glow');
      return r.width > 0 && r.height > 0 && (r.left < -1 || r.right > 1081 || r.top < -1 || r.bottom > 1921) && !decorative;
    }).map((el) => `${el.className || el.tagName}:${Math.round(el.getBoundingClientRect().left)},${Math.round(el.getBoundingClientRect().top)},${Math.round(el.getBoundingClientRect().right)},${Math.round(el.getBoundingClientRect().bottom)}`).slice(0, 20);
    return {
      images: Array.from(document.images).map((img) => ({ src: img.getAttribute('src'), ok: img.complete && img.naturalWidth > 0, w: img.naturalWidth, h: img.naturalHeight })),
      boxes: {
        hero: box('.hero'), heroCopy: box('.hero-copy'), reel: box('.cover-reel'), front: box('.cover-front'),
        phoneFeature: box('.phone-feature'), phoneShot: box('.phone-shot'), phoneCopy: box('.phone-copy'),
        duo: box('.duo'), watch: box('.duo-card.watch'), modes: box('.duo-card.modes'), footer: box('.footer'),
      },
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
