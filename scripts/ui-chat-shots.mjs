// 手机界面视觉/交互回归：沿 E10 隐藏线走一遍，检查微信聊天与抖音互动抽屉
// 用法：MODE=mobile|desktop URL=http://127.0.0.1:8787/ node scripts/ui-chat-shots.mjs
// 可选：STOP_AT=p_shoe_chat FIRST_ONLY=1 TEST_VIDEO=1
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const url = process.env.URL || 'http://127.0.0.1:8787/';
const mode = process.env.MODE || 'mobile';
const stopAt = process.env.STOP_AT || '';
const firstOnly = process.env.FIRST_ONLY === '1';
const outDir = path.resolve('screenshots');
fs.mkdirSync(outDir, { recursive: true });

const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

const mobile = mode === 'mobile';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});
const context = await browser.newContext(
  mobile
    ? {
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        locale: 'zh-CN',
        userAgent: MOBILE_UA,
      }
    : {
        viewport: { width: 1280, height: 720 },
        deviceScaleFactor: 1,
        locale: 'zh-CN',
      },
);
await context.addInitScript(() => {
  try {
    localStorage.setItem(
      'moo-vn:profile',
      JSON.stringify({
        name: '',
        endings: [],
        cgs: [],
        achievements: [],
        settings: { textSpeed: 0, autoDelay: 800, bgmVolume: 0, sfxVolume: 0, showStats: true, displayMode: 'auto' },
      }),
    );
  } catch {}
});
const page = await context.newPage();
const errs = [];
page.on('console', (m) => {
  if (m.type() === 'error') errs.push('CONSOLE: ' + m.text());
});
page.on('pageerror', (e) => errs.push('PAGEERROR: ' + e.message));

await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(400);
await page.getByRole('button', { name: /开始新故事/ }).click();
await page.waitForTimeout(200);
await page.locator('.name-panel input').fill('小测');
await page.getByRole('button', { name: /就叫这个名字/ }).click();
await page.waitForTimeout(250);

const shot = async (name) => {
  await page.waitForTimeout(260);
  const file = path.join(outDir, `${name}.png`);
  await page.screenshot({ path: file });
  console.log('  screenshot', path.relative(process.cwd(), file));
};

const phoneActions = {
  p_prologue: '截图存档',
  p_shoe_chat: '认真帮他挑',
  p_ch1_brag: '截图存进黑料夹',
  p_ch2_post: '截图发给小杨',
  p_ch2_multi: '截图存证',
  p_ch3_post: '截图发给小杨',
  p_ch3_curse: '把截图存进黑料夹',
  p_ch3_small: '截图存证',
  p_ch4_plan: '截图存证',
};
const choiceSeq = ['戳破他', '国庆我已经有约了', '看见了，不想回', '没看，我在玩手机', '整理证据', '什么都不做', '照镜子'];
const chatIds = new Set(['p_shoe_chat', 'p_ch1_brag', 'p_ch2_multi', 'p_ch3_curse', 'p_ch4_plan']);
// 只有带图片的抖音详情页（app=douyin 且有 image）才走 dy-detail / 底部评论条交互
const dyIds = new Set(['p_prologue', 'p_ch2_post', 'p_ch3_post']);
const wantChatResultShot = new Set(['p_shoe_chat', 'p_ch2_multi', 'p_ch3_curse', 'p_ch4_plan']);
const wantDyResultShot = new Set(['p_prologue']);
const seen = new Set();
const choiceQueue = [...choiceSeq];

async function metrics() {
  return page.evaluate(() => {
    const q = (s) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };
    return {
      shell: q('.phone-shell'),
      status: q('.wx-statusbar') || q('.phone-status'),
      nav: q('.wx-nav') || q('.dy-topbar'),
      scroll: q('.wx-chat-scroll'),
      reply: q('.wx-reply-area') || q('.dy-action-sheet'),
      input: q('.wx-inputbar') || q('.dy-comment-bar'),
      hud: q('.wx-gamefoot') || q('.dy-hud'),
      evidence: q('.phone-shell > .phone-evidence'),
      pageScrollW: document.documentElement.scrollWidth,
      pageClientW: document.documentElement.clientWidth,
    };
  });
}

async function pressTrigger(pid) {
  const triggerSel = chatIds.has(pid) ? '.phone-overlay .wx-inputbar' : '.phone-overlay .dy-comment-bar';
  const tipText = await page
    .locator(`${triggerSel} .wx-input-tip, ${triggerSel} .dy-input-tip`)
    .first()
    .innerText()
    .catch(() => '');
  console.log('  trigger tip:', JSON.stringify(tipText));
  if (!tipText.includes('点击才能交互')) {
    throw new Error(`${pid}: missing “点击才能交互” tip, got "${tipText}"`);
  }
  await page.locator(triggerSel).first().click();
  await page.waitForTimeout(260);
}

for (let steps = 0; steps < 2000; steps++) {
  if (steps % 200 === 0) {
    const pid = await page.evaluate(
      () => document.querySelector('.phone-overlay')?.getAttribute('data-phone-id') ?? null,
    );
    console.log('  step', steps, 'phone=', pid, 'choice=', await page.locator('.choice-panel').isVisible().catch(() => false));
  }
  if (await page.locator('.ending-screen').isVisible().catch(() => false)) {
    const title = await page.locator('.ending-screen .ending-title').innerText().catch(() => '');
    console.log('ending:', title.replace(/\n/g, ' ').trim());
    break;
  }

  const phone = page.locator('.phone-overlay');
  if (await phone.isVisible().catch(() => false)) {
    const pid = await phone.getAttribute('data-phone-id');
    const isChat = chatIds.has(pid);
    const isDy = dyIds.has(pid);

    if ((isChat || isDy) && !seen.has(pid)) {
      seen.add(pid);
      console.log(isChat ? 'chat:' : 'douyin:', pid);
      await page.waitForTimeout(pid === 'p_shoe_chat' ? 500 : 300);

      // 1) 默认状态：交互选项必须收起，只显示输入条/评论条上的“（点击才能交互）”
      const hiddenBefore = !(await page.locator('.phone-overlay .phone-actions').first().isVisible().catch(() => false));
      console.log('  actions before trigger:', hiddenBefore ? 'hidden' : 'VISIBLE(!)');
      if (!hiddenBefore) throw new Error(`${pid}: action options should be hidden before clicking the trigger`);
      await shot(`${isChat ? 'wx' : 'dy'}-${mode}-${pid}-closed`);
      console.log('  closed metrics', JSON.stringify(await metrics()));

      // 选鞋视频：在闭合状态的聊天里点击封面播放，再暂停
      if (pid === 'p_shoe_chat' && process.env.TEST_VIDEO === '1') {
        await page.locator('.wx-video-card').first().click();
        await page.waitForTimeout(700);
        const vs = await page.evaluate(() => {
          const v = document.querySelector('.wx-video-card video');
          return {
            paused: v?.paused,
            currentTime: v ? Number(v.currentTime.toFixed(2)) : null,
            controls: v?.controls,
            playingClass: !!document.querySelector('.wx-video-card.playing'),
            coverVisible: !!document.querySelector('.wx-video-cover'),
          };
        });
        console.log('  video state', JSON.stringify(vs));
        await shot(`wx-${mode}-p_shoe_chat-playing`);
        if (vs.paused !== false || !vs.controls || !vs.playingClass || vs.coverVisible) {
          throw new Error('video did not enter playing state');
        }
        await page.evaluate(() => document.querySelector('.wx-video-card video')?.pause());
        await page.waitForTimeout(150);
        const afterPause = await page.evaluate(() => ({
          coverVisible: !!document.querySelector('.wx-video-cover'),
          playingClass: !!document.querySelector('.wx-video-card.playing'),
        }));
        console.log('  video after pause', JSON.stringify(afterPause));
        if (!afterPause.coverVisible || afterPause.playingClass) {
          throw new Error('video cover did not return after pause');
        }
      }

      // 2) 点击输入条/评论条后，选项才出现
      await pressTrigger(pid);
      const visibleAfter = await page.locator('.phone-overlay .phone-actions').first().isVisible().catch(() => false);
      console.log('  actions after trigger:', visibleAfter ? 'visible' : 'HIDDEN(!)');
      if (!visibleAfter) throw new Error(`${pid}: action options did not appear after trigger click`);
      if (isChat) {
        // 再点一次输入条可以收起；再点一次重新展开
        await page.locator('.phone-overlay .wx-inputbar').first().click();
        await page.waitForTimeout(160);
        const collapsed = !(await page.locator('.phone-overlay .phone-actions').first().isVisible().catch(() => false));
        console.log('  second tap collapses:', collapsed ? 'yes' : 'NO(!)');
        if (!collapsed) throw new Error(`${pid}: tapping the input bar again should collapse reply options`);
        await page.locator('.phone-overlay .wx-inputbar').first().click();
        await page.waitForTimeout(200);
      }
      await shot(`${isChat ? 'wx' : 'dy'}-${mode}-${pid}`);
      console.log('  open metrics', JSON.stringify(await metrics()));

      if (stopAt === pid && firstOnly) {
        await browser.close();
        process.exit(errs.length ? 1 : 0);
      }
    }

    const resultVisible = await page.locator('.phone-result').isVisible().catch(() => false);
    if (resultVisible) {
      if (isChat && wantChatResultShot.has(pid)) {
        await shot(`wx-${mode}-${pid}-result`);
      } else if (isDy && wantDyResultShot.has(pid)) {
        await shot(`dy-${mode}-${pid}-result`);
      }
      if (pid === 'p_shoe_chat') {
        const hasImg = await page.locator('.phone-result .wx-result-image').isVisible().catch(() => false);
        console.log('  shoe answer image visible:', hasImg);
        if (!hasImg) throw new Error('shoe chat result image missing');
      }
      await page.locator('.phone-result .phone-action-btn.primary').click();
      await page.waitForTimeout(70);
      continue;
    }

    // 兜底：若选项尚未展开，按对应界面触发一次
    if (!(await page.locator('.phone-overlay .phone-actions').first().isVisible().catch(() => false))) {
      const wxBar = page.locator('.phone-overlay .wx-inputbar').first();
      if (await wxBar.count()) {
        await wxBar.click();
        await page.waitForTimeout(200);
      } else {
        const dyBar = page.locator('.phone-overlay .dy-comment-bar').first();
        if (await dyBar.count()) {
          await dyBar.click();
          await page.waitForTimeout(240);
        }
      }
    }

    const actionText = phoneActions[pid];
    const btn = page.locator('.phone-actions .phone-action-btn', { hasText: actionText }).first();
    if ((await btn.count()) === 0) throw new Error(`phone ${pid}: no action matching "${actionText}"`);
    await btn.click();
    await page.waitForTimeout(180);
    continue;
  }

  if (await page.locator('.choice-panel').isVisible().catch(() => false)) {
    const expected = choiceQueue.shift();
    if (!expected) throw new Error('unexpected choice');
    const btn = page.locator('.choice-btn', { hasText: expected }).first();
    if ((await btn.count()) === 0) {
      throw new Error(`choice not found: "${expected}"; available: ` + (await page.locator('.choice-btn').allInnerTexts()).join(' | '));
    }
    await btn.click();
    await page.waitForTimeout(80);
    continue;
  }

  // 用空格推进：点击画面中部可能点到人物立绘（会触发戳一戳而不是推进对话）
  await page.keyboard.press('Space');
  await page.waitForTimeout(28);
}

await browser.close();
if (errs.length) {
  console.error('browser errors:', errs);
  process.exit(1);
}
console.log('done. seen:', [...seen].join(', '));
