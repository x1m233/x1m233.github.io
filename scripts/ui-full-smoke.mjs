// 正式剧本全流程冒烟：手机界面 + 数值/黑料 + 两条主线到结局（E10 隐藏 / E04 当众处刑）
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const url = process.env.URL || 'http://127.0.0.1:8787/';
const outDir = path.resolve('screenshots');
fs.mkdirSync(outDir, { recursive: true });
const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});
const allErrors = [];

async function runScenario({ name, playerName, phoneSeq, phoneActions, choiceSeq, expectEnding, shots = {}, extraChecks = null }) {
  console.log(`\n=== scenario: ${name} ===`);
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
    userAgent: MOBILE_UA,
  });
  await context.addInitScript(() => {
    try {
      const profile = {
        name: '',
        endings: [],
        cgs: [],
        achievements: [],
        settings: { textSpeed: 0, autoDelay: 800, bgmVolume: 0, sfxVolume: 0, showStats: true, displayMode: 'auto' },
      };
      localStorage.setItem('moo-vn:profile', JSON.stringify(profile));
    } catch {}
  });
  const page = await context.newPage();
  const errs = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push('CONSOLE: ' + m.text());
  });
  page.on('pageerror', (e) => errs.push('PAGEERROR: ' + e.message));

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /开始新故事/ }).click();
  await page.waitForTimeout(250);
  await page.locator('.name-panel input').fill(playerName);
  await page.getByRole('button', { name: /就叫这个名字/ }).click();
  await page.waitForTimeout(300);

  const shot = async (file) => {
    await page.waitForTimeout(180);
    await page.screenshot({ path: path.join(outDir, file + '.png') });
    console.log('  screenshot', file);
  };

  const phonesSeen = [];
  const choiceQueue = [...choiceSeq];
  let steps = 0;
  let ending = '';

  // 交互选项默认收起：聊天点输入条，抖音详情点底部评论条，才会弹出选项抽屉/面板
  async function revealPhoneActions() {
    if (await page.locator('.phone-overlay .phone-actions').first().isVisible().catch(() => false)) return;
    const wxBar = page.locator('.phone-overlay .wx-inputbar').first();
    if (await wxBar.count()) {
      await wxBar.click();
      await page.waitForTimeout(180);
      return;
    }
    const dyBar = page.locator('.phone-overlay .dy-comment-bar').first();
    if (await dyBar.count()) {
      await dyBar.click();
      await page.waitForTimeout(220);
    }
  }

  while (steps++ < 1500) {
    if (await page.locator('.ending-screen').isVisible().catch(() => false)) {
      ending = (await page.locator('.ending-screen .ending-title').innerText().catch(() => '')).trim();
      break;
    }
    const phone = page.locator('.phone-overlay');
    if (await phone.isVisible().catch(() => false)) {
      const pid = await phone.getAttribute('data-phone-id');
      if (!pid) throw new Error('phone overlay without data-phone-id');
      if (!phonesSeen.includes(pid)) {
        const expect = phoneSeq[phonesSeen.length];
        if (expect !== pid) throw new Error(`phone sequence mismatch: got ${pid}, expected ${expect}`);
        phonesSeen.push(pid);
        console.log('  phone:', pid);
        if (shots[pid]) await shot(shots[pid]);
        if (pid === 'p_shoe_chat') {
          const v = page.locator('.phone-overlay video').first();
          if ((await v.count()) === 0) throw new Error('shoe video element missing');
          console.log('  video src:', await v.getAttribute('src'));
        }
        if (extraChecks && extraChecks.onPhoneEnter) await extraChecks.onPhoneEnter(page, pid);
      }
      const resultVisible = await page.locator('.phone-result').isVisible().catch(() => false);
      if (resultVisible) {
        if (extraChecks && extraChecks.onPhoneResult) await extraChecks.onPhoneResult(page, pid, shot);
        await page.locator('.phone-result .phone-action-btn.primary').click();
        await page.waitForTimeout(90);
        continue;
      }
      await revealPhoneActions();
      if (!(await page.locator('.phone-actions .phone-action-btn').first().isVisible().catch(() => false))) {
        throw new Error(`phone ${pid}: interaction trigger did not reveal action options`);
      }
      const actionText = phoneActions[pid];
      if (!actionText) throw new Error('no planned action for phone ' + pid);
      const btn = page.locator('.phone-actions .phone-action-btn', { hasText: actionText }).first();
      if ((await btn.count()) === 0) {
        throw new Error(`phone ${pid}: no action matching "${actionText}"`);
      }
      await btn.click();
      await page.waitForTimeout(150);
      continue;
    }

    if (await page.locator('.choice-panel').isVisible().catch(() => false)) {
      const expected = choiceQueue.shift();
      if (!expected) throw new Error('unexpected choice');
      const btn = page.locator('.choice-btn', { hasText: expected }).first();
      if ((await btn.count()) === 0) {
        const avail = await page.locator('.choice-btn').allInnerTexts();
        throw new Error(`choice option not found: "${expected}"; available: ${avail.join(' | ')}`);
      }
      console.log(`  choice: ${expected}`);
      await page.waitForTimeout(120);
      await btn.click();
      await page.waitForTimeout(150);
      continue;
    }

    // 用空格推进对话：点击屏幕中部可能点到人物立绘（触发“戳一戳”而不是推进）
    await page.keyboard.press('Space');
    await page.waitForTimeout(32);
  }

  if (!ending) throw new Error('did not reach ending within step limit');
  console.log(`  ending: ${ending}; phones=${phonesSeen.length}; steps=${steps}`);
  if (choiceQueue.length) throw new Error('unused choice plan entries: ' + choiceQueue.map(String).join(' | '));
  if (expectEnding && !ending.includes(expectEnding)) throw new Error(`expected ending ${expectEnding}, got ${ending}`);
  if (shots.ending) await shot(shots.ending);
  if (extraChecks && extraChecks.final) await extraChecks.final(page, ending);
  if (errs.length) allErrors.push(...errs.map((e) => `[${name}] ${e}`));
  await context.close();
  return ending;
}

const phoneSeq = [
  'p_prologue',
  'p_shoe_chat',
  'p_ch1_brag',
  'p_ch2_post',
  'p_ch2_multi',
  'p_ch3_post',
  'p_ch3_curse',
  'p_ch3_small',
  'p_ch4_plan',
];

// ---------- 场景 A：隐藏结局 E10 全流程 ----------
await runScenario({
  name: 'E10 现实之镜（隐藏线）',
  playerName: '小测',
  phoneSeq,
  phoneActions: {
    p_prologue: '截图存档',
    p_shoe_chat: '先不回，截图发给小杨',
    p_ch1_brag: '截图存进黑料夹',
    p_ch2_post: '截图发给小杨',
    p_ch2_multi: '截图存证',
    p_ch3_post: '截图发给小杨',
    p_ch3_curse: '把截图存进黑料夹',
    p_ch3_small: '截图存证',
    p_ch4_plan: '截图存证',
  },
  choiceSeq: [
    '戳破他',
    '国庆我已经有约了',
    '看见了，不想回',
    '没看，我在玩手机',
    '整理证据',
    '什么都不做',
    '照镜子',
  ],
  expectEnding: 'E10',
  shots: {
    p_prologue: 'full-a-01-phone-prologue',
    p_shoe_chat: 'full-a-02-phone-shoe',
    p_ch3_curse: 'full-a-03-phone-curse',
    p_ch3_small: 'full-a-04-phone-small',
    p_ch4_plan: 'full-a-05-phone-plan',
    ending: 'full-a-06-ending-E10',
  },
  extraChecks: {
    async onPhoneResult(page, pid, shot) {
      if (pid === 'p_ch4_plan') {
        const hud = await page.locator('.phone-hud').innerText();
        console.log('  HUD after evidence⑤:', hud.replace(/\n/g, ' '));
        if (!/黑料\s*5/.test(hud)) throw new Error('expected 黑料 5 after evidence⑤, HUD=' + hud);
        await shot('full-a-05b-phone-evidence5');
      }
    },
    async final(page, ending) {
      const txt = await page.locator('.ending-screen').innerText();
      console.log('  ending screen last lines:', txt.split('\n').filter(Boolean).slice(-3).join(' / '));
      if (!txt.includes('已收集结局')) throw new Error('ending screen missing collection line');
    },
  },
});

// ---------- 场景 B：当众处刑 E04（滚线·公开处刑） ----------
await runScenario({
  name: 'E04 当众处刑（让他滚线）',
  playerName: '小测二号',
  phoneSeq,
  phoneActions: {
    p_prologue: '划走',
    p_shoe_chat: '认真帮他挑',
    p_ch1_brag: '算了',
    p_ch2_post: '划走',
    p_ch2_multi: '只回一个',
    p_ch3_post: '划走',
    p_ch3_curse: '只看看',
    p_ch3_small: '继续往下翻',
    p_ch4_plan: '静观其变',
  },
  choiceSeq: [
    '礼貌但冷淡',
    '国庆我已经有约了',
    '“？”',
    '挺……精神的',
    '替他找理由',
    '什么都不做',
    '让他滚',
    '公开处刑',
  ],
  expectEnding: 'E04',
  shots: { ending: 'full-b-ending-E04' },
});

await browser.close();
if (allErrors.length) {
  console.error('\n浏览器错误:');
  for (const e of allErrors) console.error(' ', e);
  process.exit(1);
}
console.log('\n✓ 全流程冒烟测试通过：E10 隐藏结局 + E04 当众处刑');
