// 15 秒开场动画的本地/线上验收：双端逐镜截图、字标 FLIP、音频开声同步、频次/跳过/重播/降级。
// 用法：URL=http://127.0.0.1:8791/ node scripts/verify-intro.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const url = process.env.URL || 'http://127.0.0.1:8791/';
const outDir = path.resolve('screenshots', 'intro');
fs.mkdirSync(outDir, { recursive: true });
const captureScreenshots = process.env.CAPTURE !== '0';
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  // 主验收浏览器模拟普通手机浏览器：未交互时拦截有声自动播放，验证自动开声失败后的回退与首次点击解锁。
  args: ['--mute-audio', '--disable-features=Translate', '--autoplay-policy=document-user-activation-required'],
});
const failures = [];
const notes = [];
const assert = (ok, msg) => {
  if (!ok) failures.push(msg);
  notes.push(`${ok ? '✓' : '✗'} ${msg}`);
};

function watch(page, label) {
  const expectBlocked = label.includes('fallback');
  page.on('response', (r) => {
    if (r.status() >= 400 && !expectBlocked) failures.push(`[${label}] HTTP ${r.status()} ${r.url()}`);
  });
  page.on('requestfailed', (r) => {
    if (expectBlocked) return;
    const err = r.failure()?.errorText || '';
    // 媒体 preload 在切页/重载时被浏览器中止、以及被浏览器拒绝的自动播放探测属正常现象。
    if (err === 'net::ERR_ABORTED' && /\.(mp3|mp4|webm|wav)$/i.test(r.url())) return;
    failures.push(`[${label}] FAILED ${r.url()} ${err}`);
  });
  page.on('pageerror', (e) => failures.push(`[${label}] PAGEERROR ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !(expectBlocked && m.text().includes('Failed to load resource'))) {
      failures.push(`[${label}] CONSOLE ${m.text()}`);
    }
  });
}

const initProbe = () => {
  const NativeAudio = window.Audio;
  window.__audios = [];
  window.__audioPlayLog = [];
  window.Audio = class extends NativeAudio {
    constructor(...args) {
      super(...args);
      window.__audios.push(this);
    }
  };
  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    window.__audioPlayLog.push({ src: this.currentSrc || this.src, at: Date.now() });
    return origPlay.apply(this, arguments);
  };
};

// 在“自动播放被拦截”的验收上下文里模拟普通手机浏览器：第一次用户手势前，未静音的媒体 play() 直接抛 NotAllowedError。
const initGestureGate = () => {
  let activated = false;
  const activate = () => { activated = true; };
  window.addEventListener('pointerdown', activate, true);
  window.addEventListener('mousedown', activate, true);
  window.addEventListener('touchstart', activate, true);
  window.addEventListener('keydown', activate, true);
  const nativePlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!activated && this.tagName === 'AUDIO' && !this.muted) {
      return Promise.reject(new DOMException('Playback blocked until user gesture', 'NotAllowedError'));
    }
    return nativePlay.apply(this, arguments);
  };
};

async function openPage(contextOpts, label, setup) {
  const context = await browser.newContext({ locale: 'zh-CN', ...contextOpts });
  await context.addInitScript(initGestureGate);
  await context.addInitScript(initProbe);
  const page = await context.newPage();
  if (!captureScreenshots) page.screenshot = async () => {};
  watch(page, label);
  if (setup) await setup(page);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  return { context, page };
}

async function audio(page) {
  return page.evaluate(() =>
    window.__audios
      .map((a) => ({
        src: (a.currentSrc || a.src || '').split('/').pop(),
        paused: a.paused,
        t: Number(a.currentTime.toFixed(2)),
        dur: Number.isFinite(a.duration) ? Number(a.duration.toFixed(2)) : null,
        vol: Number(a.volume.toFixed(2)),
      }))
      .filter((a) => /\.(mp3|wav)/i.test(a.src)),
  );
}
const pick = (arr, part) => arr.find((a) => a.src.includes(part));
const state = (page) =>
  page.evaluate(() => {
    const op = document.querySelector('.opening');
    const title = document.querySelector('.title-screen');
    const word = document.querySelector('.title-screen .e-title-main');
    const host = (op ?? document.querySelector('.device'))?.getBoundingClientRect();
    const wr = word?.getBoundingClientRect();
    const cs = (sel) => {
      const el = document.querySelector(sel);
      return el ? getComputedStyle(el) : null;
    };
    return {
      opening: op ? op.className : null,
      title: title ? title.className : null,
      titlePointer: title ? getComputedStyle(title).pointerEvents : null,
      titleVisible: wr ? wr.width > 0 && wr.height > 0 : false,
      wordRect: wr && host ? { x: wr.x - host.x, y: wr.y - host.y, w: wr.width, h: wr.height } : null,
      host: host ? { x: host.x, y: host.y, w: host.width, h: host.height } : null,
      topOpacity: cs('.title-screen .e-top')?.opacity,
      visualOpacity: cs('.title-screen .e-visual')?.opacity,
      menuOpacity: cs('.title-screen .e-menu')?.opacity,
      scene: [...(op?.classList ?? [])].find((c) => c.startsWith('scene-')) ?? null,
      openingGone: !op,
      soundOn: op?.classList.contains('sound-on') ?? false,
      storedSeen: (() => {
        try { return sessionStorage.getItem('moo-vn:intro-seen:v1'); } catch { return null; }
      })(),
    };
  });

async function waitLive(page) {
  await page.waitForSelector('.op-curtain.is-live', { timeout: 9000 });
  await page.waitForFunction(() => !!document.querySelector('.opening')?.dataset.startedAt, null, { timeout: 3000 });
  // 用页面自身的 performance 时间轴，避免远端首屏/截图耗时让 Node 端计时漂移。
  return page.evaluate(() => Number(document.querySelector('.opening')?.dataset.startedAt || 0));
}

async function runTimeline(label, contextOpts, plan) {
  const { context, page } = await openPage(contextOpts, label);
  const t0 = await waitLive(page);
  const sleepTo = async (ms) => {
    const now = await page.evaluate(() => performance.now());
    const wait = t0 + ms - now;
    if (wait > 0) await page.waitForTimeout(wait);
  };
  // 开始实时监测并执行计划中的动作/截图。
  await plan({ page, sleepTo, t0 });
  await context.close();
}

const rectErr = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.w - b.w), Math.abs(a.h - b.h));

/* ============================ 1. 电脑横屏 + 声音/FLIP ============================ */
let desktopFinalRect = null;
let desktopTargetInfo = null;
await runTimeline('desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, async ({ page, sleepTo }) => {
  await sleepTo(300);
  const s0 = await state(page);
  assert(s0.scene === 'scene-curtain', 'desktop: curtain is the first shot');
  const a0 = await audio(page);
  assert(a0.every((a) => a.paused), 'autoplay blocked by browser: default-on attempt falls back to paused UI before gesture');
  assert(!!pick(a0, 'love_conquers_intro.mp3') && !!pick(a0, 'sneaky_snitch.mp3'), 'preload: opening track elements exist immediately (first 192KB clip has highest audio priority)');
  assert(!a0.some((a) => /carefree|life_of_riley|heartwarming/i.test(a.src)), 'old title/in-game BGM files are no longer loaded');
  await page.screenshot({ path: path.join(outDir, 'desktop-0300-overture.png') });

  await sleepTo(1250);
  assert((await state(page)).scene === 'scene-dream', 'desktop: enters dream sequence');
  await page.locator('.op-sound').click();
  await page.waitForTimeout(180);
  const aClick = await audio(page);
  const lovePlaying = pick(aClick, 'love_conquers_intro.mp3');
  assert(aClick.some((a) => a.src.includes('love_conquers_intro') && !a.paused), 'click-to-sound starts Love Conquers immediately');
  assert(lovePlaying.t > 0.8 && lovePlaying.t < 2.3, `sound joins mid-cue instead of restarting (currentTime=${lovePlaying.t})`);
  assert(Math.abs(lovePlaying.vol - 0.5) < 0.001, `opening music plays at 50% volume (vol=${lovePlaying.vol})`);
  assert((await state(page)).soundOn, 'sound pill reflects ON state');
  assert(!aClick.some((a) => a.src === 'heartbeat.wav'), 'first score is not interrupted by layered heartbeat SFX');
  await page.screenshot({ path: path.join(outDir, 'desktop-1250-hero.png') });

  await sleepTo(3720);
  const videoState = await page.evaluate(() => {
    const v = document.querySelector('.op-dream video');
    return v ? { ready: v.readyState, paused: v.paused, t: Number(v.currentTime.toFixed(2)), w: v.videoWidth, h: v.videoHeight } : null;
  });
  const desktopStill = await page.locator('.op-dream .blue-fallback').count();
  assert(
    (videoState && videoState.ready >= 2 && videoState.w === 1264 && videoState.h === 600) || desktopStill === 1,
    `blue shot: real H.264 clip or approved still fallback (${JSON.stringify(videoState)}, still=${desktopStill})`,
  );
  const atDream = await audio(page);
  const loveAtBlue = pick(atDream, 'love_conquers_intro');
  assert(loveAtBlue.t > 1.2 && loveAtBlue.paused === false, `Love Conquers is playing in sync during the blue shot (currentTime=${loveAtBlue.t})`);
  assert(pick(atDream, 'sneaky_snitch.mp3').paused, 'Sneaky Snitch not started before the reversal');
  assert(atDream.some((a) => a.src === 'pyramid_song.mp3' && a.paused), 'new lobby/game BGM is preheated and silent while the opening owns the stage');
  await page.screenshot({ path: path.join(outDir, 'desktop-3720-blue.png') });

  await sleepTo(5850);
  assert((await state(page)).scene === 'scene-dream', 'desktop: third dream shot still on screen');
  await page.screenshot({ path: path.join(outDir, 'desktop-5850-vsign.png') });

  await sleepTo(6980);
  const glitchAudio = await audio(page);
  const glitchLove = pick(glitchAudio, 'love_conquers_intro');
  const glitchSneaky = pick(glitchAudio, 'sneaky_snitch.mp3');
  assert(glitchLove.paused, 'record stop: Love Conquers paused at the glitch');
  assert(!glitchSneaky.paused, 'Sneaky Snitch takes over after the glitch');
  assert(Math.abs(glitchSneaky.vol - 0.3) < 0.001, `second score is quieter than the first: 30% instead of 50% (vol=${glitchSneaky.vol})`);
  assert(Math.abs(glitchLove.vol - 0.5) < 0.001, `first score keeps its 50% volume after the handoff (vol=${glitchLove.vol})`);
  assert((await state(page)).scene === 'scene-glitch', 'desktop: glitch scene active');
  assert(glitchAudio.some((a) => a.src === 'record_stop.wav') || (await page.evaluate(() => window.__audioPlayLog.some((x) => /record_stop\.wav/.test(x.src)))), 'record-stop SFX triggered');
  await page.screenshot({ path: path.join(outDir, 'desktop-6980-glitch.png') });

  await sleepTo(8080);
  await page.screenshot({ path: path.join(outDir, 'desktop-8080-roast-1.png') });
  assert((await state(page)).scene === 'scene-roast', 'desktop: roast fast-cut begins');
  await sleepTo(9120);
  await page.screenshot({ path: path.join(outDir, 'desktop-9120-roast-2.png') });
  await sleepTo(10140);
  await page.screenshot({ path: path.join(outDir, 'desktop-10140-roast-3.png') });
  await sleepTo(11640);
  const aVerdict = await audio(page);
  const verdictSneaky = pick(aVerdict, 'sneaky_snitch.mp3');
  assert(!verdictSneaky.paused, 'Sneaky Snitch drives the roast + verdict');
  assert(Math.abs(verdictSneaky.vol - 0.3) < 0.001, `second score stays at 30% through the roast + verdict (vol=${verdictSneaky.vol})`);
  const verdictText = (await page.locator('.op-verdict .v3').innerText()).replace(/\s+/g, '');
  assert(verdictText === '嘉豪🤣🤣🤣', `verdict punchline is updated (got "${verdictText}")`);
  const lovePlayCalls = await page.evaluate(() => window.__audioPlayLog.filter((x) => /love_conquers_intro\.mp3/.test(x.src)).length);
  assert(lovePlayCalls <= 2 && aVerdict.every((a) => a.src !== 'heartbeat.wav'), `first score: only the blocked auto attempt + one manual start, zero heartbeat SFX (play calls=${lovePlayCalls})`);
  await page.screenshot({ path: path.join(outDir, 'desktop-11640-verdict.png') });

  await sleepTo(12750);
  const hold = await state(page);
  desktopTargetInfo = hold;
  assert(hold.title?.includes('intro-title-only'), 'title page is in shared-wordmark bridge state');
  assert(Number(hold.topOpacity) < 0.02 && Number(hold.visualOpacity) < 0.02 && Number(hold.menuOpacity) < 0.02, 'title-only stage hides every other title-page element');
  assert(hold.wordRect && hold.host, 'wordmark geometry measurable');
  if (hold.wordRect && hold.host) {
    const cx = hold.wordRect.x + hold.wordRect.w / 2;
    const cy = hold.wordRect.y + hold.wordRect.h / 2;
    assert(Math.abs(cx - hold.host.w * 0.5) < 3, `wordmark is horizontally centered at title hold (cx=${cx.toFixed(1)})`);
    assert(Math.abs(cy - hold.host.h * 0.46) < 4, `wordmark is vertically centered at title hold (cy=${cy.toFixed(1)})`);
  }
  await page.screenshot({ path: path.join(outDir, 'desktop-12750-title-center.png') });

  await sleepTo(13480);
  let sawMidReveal = false;
  try {
    await page.waitForFunction(
      () => {
        const ts = document.querySelector('.title-screen');
        if (!ts?.classList.contains('intro-in-flight') || ts.classList.contains('intro-landed')) return false;
        const top = Number.parseFloat(getComputedStyle(document.querySelector('.title-screen .e-top')).opacity);
        const menu = Number.parseFloat(getComputedStyle(document.querySelector('.title-screen .e-menu')).opacity);
        return top > 0.01 && menu < 0.98;
      },
      null,
      { timeout: 1600 },
    );
    sawMidReveal = true;
  } catch {
    sawMidReveal = false;
  }
  const flight = await state(page);
  assert(flight.opening?.includes('is-bridge') && flight.title?.includes('intro-in-flight'), 'mid-flight: actual title element is flying above revealing title page');
  assert(sawMidReveal && Number(flight.topOpacity) > 0.005 && Number(flight.menuOpacity) < 0.999, `title page elements reveal progressively behind the flying wordmark (top=${flight.topOpacity}, menu=${flight.menuOpacity})`);
  if (hold.wordRect && flight.wordRect) {
    const moving = Math.abs(flight.wordRect.w - hold.wordRect.w) > 5 || Math.abs(flight.wordRect.x - hold.wordRect.x) > 5;
    assert(moving, 'wordmark bounding box moves/scales during FLIP');
  }
  await page.screenshot({ path: path.join(outDir, 'desktop-13620-flight.png') });

  await sleepTo(14485);
  const landed = await state(page);
  assert(landed.opening?.includes('is-landed'), 'landing: overlay marked landed and lets title page take pointer events');
  assert(landed.titlePointer === 'auto', 'title page accepts interaction immediately on landing');
  assert(!!landed.title?.includes('intro-title-only'), 'landed still uses same real wordmark before bridge class removal');
  const aLanded = await audio(page);
  const lobby = pick(aLanded, 'pyramid_song.mp3');
  assert(lobby && !lobby.paused, `landing: supplied lobby track starts playing (t=${lobby?.t})`);
  assert(!aLanded.some((a) => a.src === 'sneaky_snitch.mp3' && !a.paused), 'landing: opening Sneaky Snitch has stopped');
  assert(!aLanded.some((a) => /carefree/i.test(a.src)), 'landing: legacy Carefree theme is gone');
  assert(landed.wordRect, 'landed wordmark rect available');
  await page.screenshot({ path: path.join(outDir, 'desktop-14485-landed.png') });

  await page.waitForSelector('.opening', { state: 'detached', timeout: 3000 });
  const finalState = await state(page);
  desktopFinalRect = finalState.wordRect;
  assert(finalState.openingGone && finalState.title === 'screen title-screen e-title', '15.0s: overlay removed, original title page restored');
  assert(finalState.storedSeen === '1', 'session marked intro as seen');
  // 远端音频可能比动画慢半拍拿到首批数据：等它真正开始走秒，再验证标题页上仍在播放。
  await page
    .waitForFunction(
      (prev) => {
        const list = window.__audios.filter((x) => /pyramid_song\.mp3/.test(x.src || '') && !x.paused);
        return list.some((a) => a.currentTime > Math.max(0.05, prev + 0.03));
      },
      lobby.t,
      { timeout: 8000 },
    )
    .catch(() => {});
  const afterFifteen = pick(await audio(page), 'pyramid_song.mp3');
  assert(afterFifteen && !afterFifteen.paused && afterFifteen.t >= 0.05 && afterFifteen.t >= lobby.t, `after 15.0s: lobby track keeps playing as the opening layer unmounts (t=${afterFifteen?.t})`);
  assert(Math.abs(afterFifteen.vol - 0.5) < 0.01, `lobby track returns to its normal 50% volume rather than keeping the quieter score gain (vol=${afterFifteen.vol})`);
  assert(finalState.wordRect && landed.wordRect && rectErr(finalState.wordRect, landed.wordRect) < 0.8, `FLIP lands precisely on real title rect (max delta ${(finalState.wordRect && landed.wordRect ? rectErr(finalState.wordRect, landed.wordRect) : -1).toFixed(2)}px)`);
  await page.screenshot({ path: path.join(outDir, 'desktop-15200-title-final.png') });

  const playsBefore = await page.evaluate(() => window.__audioPlayLog.length);
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900);
  const reloaded = await state(page);
  assert(reloaded.openingGone, 'same-session refresh does not replay intro');
  const playsReload = await page.evaluate(() => window.__audioPlayLog.length);
  assert(playsReload >= 0 && playsBefore > 0, `audio play log intact before refresh (${playsBefore} calls)`);

  // 设置里「重看开场」→ 再跳过
  await page.locator('.e-mini-links button', { hasText: '设置' }).click();
  await page.waitForSelector('.opening-replay-btn');
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(outDir, 'desktop-settings-replay.png') });
  await page.locator('.opening-replay-btn').click();
  await page.waitForSelector('.op-curtain.is-live', { timeout: 6000 });
  const replay = await state(page);
  assert(replay.opening && replay.title?.includes('intro-title-only') === false, 'settings → replay restarts intro from curtain');
  await page.waitForTimeout(450);
  await page.locator('.op-skip').click();
  await page.waitForTimeout(350);
  assert((await state(page)).openingGone, 'skip button ends intro and restores title');
});

/* ============================ 2. 手机竖屏逐镜 ============================ */
let mobileFinalRect = null;
let mobileLandedRect = null;
let mobileTarget = null;
await runTimeline('mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: MOBILE_UA }, async ({ page, sleepTo }) => {
  await sleepTo(300);
  assert((await state(page)).scene === 'scene-curtain', 'mobile: curtain is first shot');
  assert((await audio(page)).every((a) => a.paused), 'mobile: silent auto-start before gesture');
  await page.screenshot({ path: path.join(outDir, 'mobile-0300-overture.png') });
  await sleepTo(1420);
  await page.screenshot({ path: path.join(outDir, 'mobile-1420-hero.png') });
  assert((await state(page)).scene === 'scene-dream', 'mobile: enters dream');
  await sleepTo(3820);
  await page.screenshot({ path: path.join(outDir, 'mobile-3820-blue.png') });
  const mv = await page.evaluate(() => {
    const v = document.querySelector('.op-dream video');
    return v ? { paused: v.paused, ready: v.readyState, t: Number(v.currentTime.toFixed(2)), w: v.videoWidth, h: v.videoHeight } : null;
  });
  const mobileStill = await page.locator('.op-dream .blue-fallback').count();
  assert(
    (mv && mv.w === 1264 && mv.h === 600) || mobileStill === 1,
    `mobile blue shot: real clip layout or approved still fallback (${JSON.stringify(mv)}, still=${mobileStill})`,
  );
  await sleepTo(5920);
  await page.screenshot({ path: path.join(outDir, 'mobile-5920-vsign.png') });
  await sleepTo(7080);
  await page.screenshot({ path: path.join(outDir, 'mobile-7080-glitch.png') });
  await sleepTo(8160);
  await page.screenshot({ path: path.join(outDir, 'mobile-8160-roast-1.png') });
  await sleepTo(9160);
  await page.screenshot({ path: path.join(outDir, 'mobile-9160-roast-2.png') });
  await sleepTo(10180);
  await page.screenshot({ path: path.join(outDir, 'mobile-10180-roast-3.png') });
  await sleepTo(11620);
  await page.screenshot({ path: path.join(outDir, 'mobile-11620-verdict.png') });
  await sleepTo(12750);
  await page.screenshot({ path: path.join(outDir, 'mobile-12750-title-center.png') });
  const hold = await state(page);
  mobileTarget = hold;
  assert(hold.wordRect && hold.host, 'mobile: wordmark geometry measurable');
  if (hold.wordRect && hold.host) {
    const cx = hold.wordRect.x + hold.wordRect.w / 2;
    assert(Math.abs(cx - hold.host.w * 0.5) < 3, `mobile: wordmark centered at title hold (cx=${cx.toFixed(1)})`);
    assert(hold.wordRect.w < hold.host.w * 0.98, 'mobile: enlarged wordmark still fits inside portrait frame');
  }
  await sleepTo(13560);
  await page.screenshot({ path: path.join(outDir, 'mobile-13560-flight.png') });
  await sleepTo(13920);
  await page.screenshot({ path: path.join(outDir, 'mobile-13920-flight-late.png') });
  await sleepTo(14480);
  await page.screenshot({ path: path.join(outDir, 'mobile-14480-landed.png') });
  const landed = await state(page);
  mobileLandedRect = landed.wordRect;
  assert(landed.opening?.includes('is-landed'), 'mobile: landed state');
  assert(landed.titlePointer === 'auto', 'mobile: title interactive at landing');
  await page.waitForSelector('.opening', { state: 'detached', timeout: 3000 });
  await page.screenshot({ path: path.join(outDir, 'mobile-15250-title-final.png') });
  const finalState = await state(page);
  mobileFinalRect = finalState.wordRect;
  assert(finalState.openingGone, 'mobile: overlay removed after natural finish');
  assert(mobileLandedRect && mobileFinalRect && rectErr(mobileLandedRect, mobileFinalRect) < 0.8, `mobile: FLIP lands precisely (max delta ${(mobileLandedRect && mobileFinalRect ? rectErr(mobileLandedRect, mobileFinalRect) : -1).toFixed(2)}px)`);
  assert(!!(mobileTarget?.wordRect && mobileFinalRect && mobileTarget.wordRect.w > mobileFinalRect.w + 8), 'mobile: centered title hold is visibly larger than final wordmark');
  // 自动开声被拦截且用户未点任何按钮：大厅曲保持待命暂停，第一次点击开始按钮时才解锁。
  const aFinal = await audio(page);
  assert(!aFinal.some((a) => /carefree/i.test(a.src)), 'mobile: legacy Carefree theme absent');
  assert(aFinal.every((a) => a.paused), 'mobile: blocked autoplay leaves all audio paused before first gesture');
  assert(!!pick(aFinal, 'pyramid_song.mp3'), 'mobile: supplied lobby track was preheated and is waiting for unlock');
  await page.locator('.e-btn-start').click();
  await page.waitForTimeout(220);
  const aAfter = await audio(page);
  assert(aAfter.some((a) => a.src === 'pyramid_song.mp3' && !a.paused), 'mobile: first title click unlocks the supplied lobby track');
});

/* ============================ 3. 跳过 / 开声后静音 / 降级 ============================ */
{
  const { context, page } = await openPage({ viewport: { width: 1024, height: 700 } }, 'skip');
  await waitLive(page);
  await page.waitForTimeout(320);
  await page.locator('.op-sound').click();
  await page.waitForTimeout(180);
  assert(!pick(await audio(page), 'love_conquers_intro').paused, 'skip-test: sound on');
  await page.locator('.op-sound').click();
  await page.waitForTimeout(100);
  assert(pick(await audio(page), 'love_conquers_intro').paused, 'sound pill toggles intro audio back to muted');
  await page.locator('.op-sound').click();
  await page.waitForTimeout(120);
  const resumed = pick(await audio(page), 'love_conquers_intro');
  assert(resumed && !resumed.paused && resumed.t > 0.25, `re-enable resumes at matching cue (t=${resumed?.t})`);
  await page.locator('.op-skip').click();
  await page.waitForTimeout(350);
  const skipped = await state(page);
  assert(skipped.openingGone && skipped.title === 'screen title-screen e-title', 'skip restores complete title page immediately');
  assert(skipped.storedSeen === '1', 'skip marks the session as seen');
  const aSkip = await audio(page);
  const lobbyAfterSkip = pick(aSkip, 'pyramid_song.mp3');
  assert(lobbyAfterSkip && !lobbyAfterSkip.paused, `skip while sound is on: supplied lobby track fades in on title (t=${lobbyAfterSkip?.t})`);
  assert(aSkip.every((a) => a.paused || a.src === 'pyramid_song.mp3'), 'skip: opening tracks stop, lobby track is the only music left playing');
  await context.close();
}

// Escape 跳过
{
  const { context, page } = await openPage({ viewport: { width: 1024, height: 700 } }, 'escape');
  await waitLive(page);
  await page.waitForTimeout(350);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  assert((await state(page)).openingGone, 'Esc skips intro');
  await context.close();
}

// prefers-reduced-motion：不自动播放动效，直接标题页
{
  const { context, page } = await openPage({ viewport: { width: 1024, height: 700 }, reducedMotion: 'reduce' }, 'reduced');
  await page.waitForTimeout(700);
  const s = await state(page);
  assert(s.openingGone && s.title === 'screen title-screen e-title', 'prefers-reduced-motion skips motion intro and shows title directly');
  await context.close();
}

// 视频失败 → 同一镜用静态蓝光画面降级，仍正常完成
{
  const { context, page } = await openPage({ viewport: { width: 1440, height: 900 } }, 'video-fallback', async (p) => {
    await p.route('**/blue_moment.mp4', (route) => route.abort());
  });
  await waitLive(page);
  await page.waitForTimeout(3800);
  const fb = await page.evaluate(() => ({
    scene: [...document.querySelector('.opening').classList].find((c) => c.startsWith('scene-')),
    video: !!document.querySelector('.op-dream video'),
    fallback: !!document.querySelector('.op-dream .blue-fallback'),
  }));
  assert(fb.scene === 'scene-dream' && !fb.video && fb.fallback, `video missing: falls back to still at the same beat (${JSON.stringify(fb)})`);
  await page.screenshot({ path: path.join(outDir, 'desktop-video-fallback.png') });
  await page.locator('.op-skip').click();
  await context.close();
}

// 关键图片失败 → 不播半残动画，直接落到标题页
{
  const { context, page } = await openPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: MOBILE_UA }, 'image-fallback', async (p) => {
    await p.route('**/hero_portrait.webp', (route) => route.abort());
  });
  await page.waitForTimeout(2200);
  const s = await state(page);
  assert(s.openingGone && s.title === 'screen title-screen e-title', 'critical image missing: skip directly to intact title, never half-broken intro');
  await context.close();
}

/* ============================ 4. 自动开声允许的设备 + 大厅/游戏内新曲 ============================ */
{
  const autoBrowser = await chromium.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'],
  });
  const context = await autoBrowser.newContext({ viewport: { width: 1024, height: 700 }, locale: 'zh-CN' });
  await context.addInitScript(initProbe);
  const page = await context.newPage();
  if (!captureScreenshots) page.screenshot = async () => {};
  watch(page, 'autoplay-allowed');
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await waitLive(page);
  await page.waitForTimeout(750);
  const autoAudio = await audio(page);
  const autoLove = pick(autoAudio, 'love_conquers_intro.mp3');
  assert(!!autoLove && !autoLove.paused, `autoplay allowed: opening starts unmuted by default without any click (${JSON.stringify(autoLove)})`);
  assert(!!autoLove && Math.abs(autoLove.vol - 0.5) < 0.001, `autoplay allowed: opening default volume is 50% (vol=${autoLove?.vol})`);
  assert((await state(page)).soundOn, 'autoplay allowed: pill already shows sound-on state');
  const autoLoveCalls = await page.evaluate(() => window.__audioPlayLog.filter((x) => /love_conquers_intro\.mp3/.test(x.src)).length);
  assert(autoLoveCalls === 1, `autoplay allowed: first score is started exactly once, never retried or seeked mid-play (calls=${autoLoveCalls})`);

  await page.waitForSelector('.opening', { state: 'detached', timeout: 22000 });
  // 远端首字节可能慢：只要求「已在播放并在合理时间内开始走秒」，不在固定 500ms 上卡网络延迟。
  await page
    .waitForFunction(
      () => {
        const a = window.__audios.find((x) => /pyramid_song\.mp3/.test(x.src || ''));
        return !!a && !a.paused && a.currentTime > 0.05;
      },
      null,
      { timeout: 7000 },
    )
    .catch(() => {});
  const lobbyAudio = await audio(page);
  const autoLobby = pick(lobbyAudio, 'pyramid_song.mp3');
  assert(!!autoLobby && !autoLobby.paused && autoLobby.t >= 0.05, `autoplay allowed: supplied lobby track starts automatically after intro (t=${autoLobby?.t})`);
  assert(!!autoLobby && Math.abs(autoLobby.vol - 0.5) < 0.01, `fresh profile: lobby music defaults to 50% (vol=${autoLobby?.vol})`);
  assert(!lobbyAudio.some((a) => /sneaky_snitch|love_conquers_intro|carefree/i.test(a.src) && !a.paused), 'lobby: only supplied track plays; opening tracks stopped');

  // 进入正文：开场/大厅停止，游戏内背景音乐换成同一首用户提供的曲子。
  await page.locator('.e-btn-start').click();
  await page.locator('.name-panel input').fill('音乐测试');
  await page.getByRole('button', { name: /就叫这个名字/ }).click();
  await page.waitForTimeout(800);
  await page
    .waitForFunction(
      () => {
        const list = window.__audios.filter((x) => /pyramid_song\.mp3/.test(x.src || '') && !x.paused);
        return list.some((a) => a.currentTime > 0.05);
      },
      null,
      { timeout: 7000 },
    )
    .catch(() => {});
  const gameAudio = await audio(page);
  const gameMusic = gameAudio.find((a) => a.src === 'pyramid_song.mp3' && !a.paused);
  assert(!!gameMusic && !gameMusic.paused, `in-game: gameplay BGM is now the supplied pyramid song (${JSON.stringify(gameMusic)})`);
  const playingMp3 = gameAudio.filter((a) => /\.mp3$/i.test(a.src) && !a.paused).map((a) => a.src);
  assert(playingMp3.length > 0 && playingMp3.every((s) => s === 'pyramid_song.mp3'), `in-game: no old BGM is used anywhere in gameplay (${playingMp3.join(', ')})`);
  assert(!gameAudio.some((a) => /carefree|life_of_riley|heartwarming/i.test(a.src)), 'in-game: retired BGM files are not requested');
  const savedVolume = await page.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('moo-vn:profile') || '{}').settings?.bgmVolume; } catch { return null; }
  });
  assert(savedVolume === 0.5, `fresh profile saved default bgmVolume=50% (got ${savedVolume})`);
  await page.screenshot({ path: path.join(outDir, 'autoplay-lobby-into-game.png') });
  await autoBrowser.close();
}

/* ============================ 汇总 ============================ */
if (desktopFinalRect && mobileFinalRect) {
  notes.push(`ℹ desktop final title rect: x=${desktopFinalRect.x.toFixed(1)} y=${desktopFinalRect.y.toFixed(1)} w=${desktopFinalRect.w.toFixed(1)} h=${desktopFinalRect.h.toFixed(1)}`);
  notes.push(`ℹ mobile  final title rect: x=${mobileFinalRect.x.toFixed(1)} y=${mobileFinalRect.y.toFixed(1)} w=${mobileFinalRect.w.toFixed(1)} h=${mobileFinalRect.h.toFixed(1)}`);
  if (desktopTargetInfo?.host) notes.push(`ℹ desktop host: ${JSON.stringify(desktopTargetInfo.host)}`);
  if (mobileTarget?.host) notes.push(`ℹ mobile host: ${JSON.stringify(mobileTarget.host)}`);
}
await browser.close();
console.log(notes.join('\n'));
if (failures.length) {
  console.error('\nFAILURES:');
  for (const f of failures) console.error('  ' + f);
  process.exit(1);
}
console.log(`\n✓ intro verified: ${url}`);
