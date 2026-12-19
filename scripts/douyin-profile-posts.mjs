import { chromium } from 'playwright-core';
import fs from 'node:fs';
const PROFILE_URL = 'https://www.douyin.com/user/MS4wLjABAAAAzwcM9PyYyCHc15bNwB1-5qfD5i6tuyOhqYgvnBOHDzqu7qMniHKX5C3SQkVZw3Sr';
const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
const context = browser.contexts()[0];
const page = await context.newPage();
const hits = [];
page.on('response', (resp) => {
  const u = resp.url();
  if (u.includes('/aweme/v1/web/aweme/post/')) hits.push(resp);
});
await page.goto(PROFILE_URL, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch((e) => console.log('goto err', e.message));
await page.waitForTimeout(7000);
for (let i = 0; i < 4; i++) {
  await page.mouse.wheel(0, 1600);
  await page.waitForTimeout(1500);
}
console.log('hits', hits.length);
let all = [];
for (const r of hits) {
  try {
    const j = await r.json();
    console.log('keys', Object.keys(j));
    const list = j.aweme_list || [];
    console.log('list len', list.length, 'has_more', j.has_more, 'max_cursor', j.max_cursor);
    all.push(...list);
  } catch (e) {
    console.log('json err', e.message);
  }
}
// 去重
const map = new Map();
for (const a of all) map.set(a.aweme_id, a);
const out = [...map.values()];
fs.writeFileSync('douyin-data/profile_posts.json', JSON.stringify(out, null, 2));
console.log('unique awemes', out.length);
for (const a of out) {
  const stats = a.statistics || {};
  console.log(a.aweme_id, a.aweme_type, a.create_time, JSON.stringify(a.desc), 'digg', stats.digg_count, 'comment', stats.comment_count, 'collect', stats.collect_count, 'share', stats.share_count);
  console.log('   video?', !!a.video, 'images?', a.images ? a.images.length : 0, 'duration', a.video?.duration, 'cover', !!(a.video?.cover || a.video?.origin_cover));
}
console.log('sample keys of first:', out[0] ? Object.keys(out[0]).join(',') : 'none');
await page.close();
process.exit(0);
