// 抓取抖音账号「历历在目」的全部视频并下载到本地，同时下载所有作品的图片素材。
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const posts = JSON.parse(fs.readFileSync('douyin-data/profile_posts.json', 'utf8'));
const videoDir = path.resolve('douyin-data/videos');
const imageDir = path.resolve('douyin-data/images');
fs.mkdirSync(videoDir, { recursive: true });
fs.mkdirSync(imageDir, { recursive: true });

async function download(url, dest, referer = 'https://www.douyin.com/') {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Referer: referer, Accept: '*/*' },
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url.slice(0, 80)}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
  return buf.length;
}

// 1) 下载所有图片作品的原图
console.log('== downloading images ==');
for (const p of posts) {
  if (p.aweme_type !== 68 || !Array.isArray(p.images)) continue;
  for (let i = 0; i < p.images.length; i++) {
    const img = p.images[i];
    const list = img?.url_list || [];
    const out = path.join(imageDir, `${p.aweme_id}_${String(i + 1).padStart(2, '0')}.jpg`);
    if (fs.existsSync(out) && fs.statSync(out).size > 1024) {
      console.log('skip', path.basename(out));
      continue;
    }
    let ok = false;
    for (const u of list.slice(0, 3)) {
      try {
        const size = await download(u, out);
        console.log('ok', path.basename(out), size);
        ok = true;
        break;
      } catch (e) {
        console.log('fail', path.basename(out), e.message.slice(0, 80));
      }
    }
    if (!ok) console.log('ALL FAIL', p.aweme_id, i + 1);
  }
}

// 2) 抓取视频详情接口，拿到最新视频地址并下载
console.log('== downloading videos ==');
const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--disable-blink-features=AutomationControlled', '--lang=zh-CN', '--mute-audio'],
});
const context = await browser.newContext({
  locale: 'zh-CN',
  userAgent: UA,
  viewport: { width: 1280, height: 900 },
});

for (const p of posts) {
  if (p.aweme_type !== 0) continue;
  const id = p.aweme_id;
  const outVideo = path.join(videoDir, `${id}.mp4`);
  const outMeta = path.join(videoDir, `${id}.json`);
  if (fs.existsSync(outVideo) && fs.statSync(outVideo).size > 100 * 1024) {
    console.log('skip existing video', id);
    continue;
  }
  const page = await context.newPage();
  let detail = null;
  page.on('response', async (resp) => {
    if (resp.url().includes('/aweme/v1/web/aweme/detail/')) {
      try {
        const j = await resp.json();
        if (j?.aweme_detail) detail = j.aweme_detail;
      } catch {}
    }
  });
  console.log('open video page', id);
  await page.goto(`https://www.douyin.com/video/${id}`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch((e) => console.log('goto err', e.message.slice(0, 100)));
  for (let i = 0; i < 12 && !detail; i++) await page.waitForTimeout(1000);
  await page.close().catch(() => {});
  if (!detail) {
    console.log('NO DETAIL for', id);
    continue;
  }
  const v = detail.video || {};
  fs.writeFileSync(outMeta, JSON.stringify({ aweme_id: id, desc: detail.desc, duration: v.duration, video: v }, null, 2));
  // 选最高码率可播放地址
  const brs = v.bit_rate || [];
  const candidates = [];
  for (const b of brs) {
    const u = b?.play_addr_h264?.url_list?.[0] || b?.play_addr?.url_list?.[0];
    if (u) candidates.push({ url: u, size: b.play_addr?.data_size || b.play_addr_h264?.data_size || 0, br: b.bit_rate || 0, gear: b.gear_name });
  }
  const h264 = v.play_addr_h264?.url_list?.[0] || v.play_addr?.url_list?.[0];
  if (h264) candidates.push({ url: h264, size: v.play_addr?.data_size || 0, br: 999999, gear: 'play_addr' });
  candidates.sort((a, b) => b.br - a.br);
  console.log('candidates', candidates.map((c) => `${c.gear}/${c.br}/${c.size}`).join(', '));
  let done = false;
  for (const c of candidates) {
    try {
      const size = await download(c.url, outVideo);
      console.log('VIDEO OK', id, size, c.gear);
      done = true;
      break;
    } catch (e) {
      console.log('video fail', c.gear, e.message.slice(0, 100));
    }
  }
  if (!done) console.log('VIDEO FAIL', id);
}
await browser.close();
console.log('ALL DONE');
