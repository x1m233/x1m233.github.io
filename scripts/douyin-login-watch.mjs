// 打开抖音主页登录弹窗 → 截二维码 → 轮询登录状态；登录后保留浏览器（CDP 9333）供后续抓取。
// 状态写入 .douyin-login-status.json；二维码截图写到 screenshots/douyin-qr.png / douyin-login.png
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const PROFILE_URL =
  'https://www.douyin.com/user/MS4wLjABAAAAzwcM9PyYyCHc15bNwB1-5qfD5i6tuyOhqYgvnBOHDzqu7qMniHKX5C3SQkVZw3Sr';
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const userDataDir = path.resolve('.douyin-profile');
const statusPath = path.resolve('.douyin-login-status.json');
const screenshotsDir = path.resolve('screenshots');
fs.mkdirSync(userDataDir, { recursive: true });
fs.mkdirSync(screenshotsDir, { recursive: true });
fs.mkdirSync(path.resolve('douyin-data'), { recursive: true });

function status(obj) {
  fs.writeFileSync(statusPath, JSON.stringify({ ...obj, time: Date.now() }, null, 2));
  console.log('[status]', JSON.stringify(obj));
}

status({ state: 'launching' });

const context = await chromium.launchPersistentContext(userDataDir, {
  executablePath: chromePath,
  headless: true,
  viewport: { width: 1280, height: 950 },
  locale: 'zh-CN',
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  args: ['--disable-blink-features=AutomationControlled', '--lang=zh-CN', '--remote-debugging-port=9333'],
});

const page = context.pages()[0] ?? (await context.newPage());
await page.goto(PROFILE_URL, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch((e) => console.log('goto err', e.message));
await page.waitForTimeout(6000);

async function snapQr(tag) {
  try {
    await page.screenshot({ path: path.join(screenshotsDir, 'douyin-login.png') });
  } catch (e) {
    console.log('full shot err', e.message);
  }
  try {
    const canvas = page.locator('canvas:visible').first();
    if ((await canvas.count()) > 0) {
      await canvas.screenshot({ path: path.join(screenshotsDir, 'douyin-qr.png') });
      console.log('qr canvas saved', tag);
    } else {
      console.log('no visible canvas', tag);
    }
  } catch (e) {
    console.log('qr shot err', e.message);
  }
}

await snapQr('initial');

async function isLoggedIn() {
  try {
    const cookies = await context.cookies();
    const hit = cookies.find(
      (c) => ['sessionid', 'sessionid_ss', 'sid_tt'].includes(c.name) && c.value && c.value.length > 10,
    );
    return !!hit;
  } catch {
    return false;
  }
}

const already = await isLoggedIn();
if (already) {
  status({ state: 'already_logged_in' });
} else {
  status({ state: 'waiting_login' });
}

let logged = already;
for (let i = 0; !logged && i < 300; i++) {
  await page.waitForTimeout(2000);
  if (await isLoggedIn()) {
    logged = true;
    break;
  }
  // 每 ~50 秒刷新一次截图（二维码可能自动刷新）
  if (i > 0 && i % 25 === 0) await snapQr('refresh-' + i);
}

if (logged) {
  const cookies = await context.cookies();
  status({ state: 'logged_in', cookieNames: cookies.map((c) => c.name) });
  await page.waitForTimeout(3000);
  await page.goto(PROFILE_URL, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch((e) => console.log('goto2 err', e.message));
  await page.waitForTimeout(7000);
  await page.screenshot({ path: path.join(screenshotsDir, 'douyin-loggedin.png') });
  try {
    const text = await page.locator('body').innerText();
    fs.writeFileSync(path.resolve('douyin-data/profile-initial.txt'), text, 'utf8');
    console.log('profile text saved, length', text.length);
  } catch (e) {
    console.log('save text err', e.message);
  }
  status({ state: 'logged_in_ready', cdp: 'http://127.0.0.1:9333' });
  // 保留浏览器 25 分钟，供 CDP 连接抓取
  await new Promise((resolve) => setTimeout(resolve, 25 * 60 * 1000));
  status({ state: 'keepalive_timeout' });
  await context.close();
} else {
  status({ state: 'login_timeout' });
  await context.close();
}
