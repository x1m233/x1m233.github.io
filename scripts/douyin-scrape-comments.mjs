// 遍历已登录的抖音主页作品页，点击“评论”标签、展开回复、滚动加载，收集评论 DOM 与 API JSON。
// 依赖 douyin-login-watch.mjs 保持的 Chrome（CDP 9333）与 douyin-data/profile_posts.json
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
const context = browser.contexts()[0];
const posts = JSON.parse(fs.readFileSync('douyin-data/profile_posts.json', 'utf8'));
fs.mkdirSync('douyin-data/works', { recursive: true });

const only = process.argv[2] ? process.argv[2].split(',') : null;

function flattenComments(obj, out = []) {
  if (Array.isArray(obj)) {
    for (const it of obj) flattenComments(it, out);
  } else if (obj && typeof obj === 'object') {
    if (
      typeof obj.text === 'string' &&
      obj.cid &&
      obj.user &&
      typeof obj.user.nickname === 'string'
    ) {
      out.push({
        cid: String(obj.cid),
        text: obj.text,
        nickname: obj.user.nickname,
        uid: obj.user.uid || '',
        create_time: obj.create_time || 0,
        digg_count: obj.digg_count || 0,
        ip_label: obj.ip_label || '',
        reply_total: obj.reply_comment_total || 0,
        reply_to_username: obj.reply_to_username || '',
        is_author_liked: !!obj.is_author_digged,
        user_digged: obj.user_digged || 0,
        image_list: obj.image_list ? obj.image_list.length : 0,
      });
      // 内嵌回复预览
      if (Array.isArray(obj.reply_comment)) flattenComments(obj.reply_comment, out);
    } else {
      for (const [k, v] of Object.entries(obj)) {
        if (k === 'user' || k === 'author') continue;
        if (v && typeof v === 'object') flattenComments(v, out);
      }
    }
  }
  return out;
}

for (const p of posts) {
  const id = p.aweme_id;
  if (only && !only.includes(id)) continue;
  const outFile = path.join('douyin-data/works', `${id}.json`);
  if (fs.existsSync(outFile)) {
    console.log('[skip existing]', id);
    continue;
  }
  const type = p.aweme_type === 68 ? 'note' : 'video';
  const url = `https://www.douyin.com/${type}/${id}`;
  console.log('\n=== scraping', id, '|', (p.desc || '').replace(/\n/g, ' ').slice(0, 50), '===');
  const page = await context.newPage();
  const captured = [];
  page.on('response', (resp) => {
    const u = resp.url();
    if (u.includes('/aweme/v1/web/comment/list')) captured.push({ u, resp });
  });
  const rec = { id, url, desc: p.desc || '', create_time: p.create_time, stats: p.statistics || {}, domComments: [], pageText: '', api: [], flat: [], error: null };
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(4500);
    // 关闭可能的引导浮层（若有）
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(400);
    const tab = page.getByText(/评论\s*\(\s*\d+\s*\)/).first();
    if ((await tab.count().catch(() => 0)) > 0) {
      await tab.click({ timeout: 5000 }).catch((e) => console.log('  tab click err', e.message.slice(0, 80)));
    } else {
      console.log('  no comment tab found (maybe no comments)');
    }
    await page.waitForTimeout(2500);

    // 展开回复 + 滚动加载
    for (let round = 0; round < 5; round++) {
      let clicked = 0;
      const expand = page.getByText(/展开\s*\d+\s*条回复/);
      const en = await expand.count().catch(() => 0);
      for (let i = 0; i < en; i++) {
        await expand.nth(i).click({ timeout: 1200 }).catch(() => {});
        clicked++;
        await page.waitForTimeout(350);
      }
      const items = page.locator('[data-e2e="comment-item"]');
      const countBefore = await items.count().catch(() => 0);
      if (countBefore > 0) await items.last().scrollIntoViewIfNeeded({ timeout: 1500 }).catch(() => {});
      await page.mouse.move(1120, 520).catch(() => {});
      await page.mouse.wheel(0, 1300).catch(() => {});
      await page.waitForTimeout(1100 + clicked * 250);
      const countAfter = await items.count().catch(() => 0);
      const end = await page.getByText('暂时没有更多评论').count().catch(() => 0);
      if (clicked === 0 && countAfter === countBefore && (end > 0 || round >= 2)) break;
    }

    rec.domComments = await page
      .locator('[data-e2e="comment-item"]')
      .evaluateAll((els) => els.map((el) => el.innerText))
      .catch(() => []);
    rec.pageText = await page.locator('body').innerText().catch(() => '');
    await page.screenshot({ path: `screenshots/douyin-work-${id}.png` }).catch(() => {});

    const seen = new Map();
    for (const { u, resp } of captured) {
      try {
        const j = await resp.json();
        rec.api.push({ url: u.replace('https://www.douyin.com', ''), data: j });
        const flat = flattenComments(j, []);
        for (const c of flat) seen.set(c.cid, c);
      } catch (e) {
        console.log('  json err', e.message.slice(0, 80));
      }
    }
    rec.flat = [...seen.values()];
    console.log(`  domComments=${rec.domComments.length} apiFlat=${rec.flat.length} apiPages=${rec.api.length}`);
    for (const c of rec.flat) {
      console.log(`   - [${c.nickname}] ${c.text.replace(/\n/g, ' / ')} (赞${c.digg_count}, ${c.ip_label}, 回复${c.reply_total})`);
    }
  } catch (e) {
    rec.error = String(e && e.message ? e.message : e);
    console.log('  ERROR', rec.error.slice(0, 200));
  }
  fs.writeFileSync(outFile, JSON.stringify(rec, null, 2));
  await page.close().catch(() => {});
  await new Promise((r) => setTimeout(r, 1200));
}
console.log('\nALL DONE');
process.exit(0);
