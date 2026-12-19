/**
 * 静默访问探针：每次页面文档加载上报一条访问记录。
 * 只读取浏览器公开暴露的环境字段；不读取 localStorage 里的存档/名字/进度，
 * 不弹窗、不申请任何权限、不跳转、不修改游戏状态。
 * 唯一写入本地的是随机访客 ID（用于独立设备去重）。
 */

import { apiEndpoint } from './runtime';

const VISITOR_KEY = 'moo_analytics_vid_v1';
const INSTALL_FLAG = '__mooVisitBeaconInstalled';
const ANALYTICS_ENDPOINT = apiEndpoint('/api/analytics/visit');

function randomUuid(): string {
  try {
    const c = globalThis.crypto;
    if (c && typeof c.getRandomValues === 'function') {
      const b = new Uint8Array(16);
      c.getRandomValues(b);
      b[6] = (b[6]! & 0x0f) | 0x40;
      b[8] = (b[8]! & 0x3f) | 0x80;
      const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
      return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    }
  } catch { /* ignore */ }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

function getVisitorId(): string {
  try {
    const saved = localStorage.getItem(VISITOR_KEY);
    if (saved && /^[a-z0-9-]{8,64}$/i.test(saved)) return saved;
    const id = randomUuid();
    localStorage.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    return '';
  }
}

function readUserAgentHints(): Promise<Record<string, unknown>> {
  const nav = navigator as unknown as {
    userAgentData?: {
      brands?: Array<{ brand?: string; version?: string }>;
      mobile?: boolean;
      platform?: string;
      getHighEntropyValues?: (hints: string[]) => Promise<Record<string, unknown>>;
    };
  };
  const uaData = nav.userAgentData;
  if (!uaData) return Promise.resolve({});
  const base: Record<string, unknown> = {
    uaBrands: Array.isArray(uaData.brands) ? uaData.brands : undefined,
    uaMobile: typeof uaData.mobile === 'boolean' ? uaData.mobile : undefined,
    uaPlatform: uaData.platform || undefined,
  };
  if (typeof uaData.getHighEntropyValues !== 'function') return Promise.resolve(base);
  return uaData
    .getHighEntropyValues(['model', 'platform', 'platformVersion', 'architecture', 'bitness', 'fullVersionList'])
    .then((h) => ({
      ...base,
      uaModel: typeof h.model === 'string' ? h.model : undefined,
      uaPlatform: typeof h.platform === 'string' ? h.platform : base.uaPlatform,
      uaPlatformVersion: typeof h.platformVersion === 'string' ? h.platformVersion : undefined,
      uaArch: typeof h.architecture === 'string' ? h.architecture : undefined,
      uaBitness: typeof h.bitness === 'string' ? h.bitness : undefined,
      uaFullVersionList: Array.isArray(h.fullVersionList) ? h.fullVersionList : undefined,
    }))
    .catch(() => base);
}

async function buildPayload(): Promise<Record<string, unknown>> {
  const nav = navigator as unknown as {
    hardwareConcurrency?: number;
    deviceMemory?: number;
    maxTouchPoints?: number;
    connection?: { effectiveType?: string };
    pdfViewerEnabled?: boolean;
  };
  let hints: Record<string, unknown> = {};
  try {
    hints = await readUserAgentHints();
  } catch { /* ignore */ }
  let ref = '';
  try { ref = document.referrer || ''; } catch { /* ignore */ }
  return {
    vid: getVisitorId(),
    path: `${location.pathname}${location.search}`,
    ref: ref.slice(0, 1024),
    title: document.title,
    screen: [screen.width, screen.height],
    avail: [screen.availWidth, screen.availHeight],
    outer: [window.outerWidth, window.outerHeight],
    inner: [window.innerWidth, window.innerHeight],
    dpr: window.devicePixelRatio || 1,
    colorDepth: screen.colorDepth,
    lang: navigator.language || '',
    langs: Array.isArray(navigator.languages) ? navigator.languages.slice(0, 8) : [],
    tz: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } })(),
    tzOffset: new Date().getTimezoneOffset(),
    platform: navigator.platform || '',
    cpu: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
    mem: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
    touch: typeof nav.maxTouchPoints === 'number' ? nav.maxTouchPoints : undefined,
    online: typeof navigator.onLine === 'boolean' ? navigator.onLine : undefined,
    cookieEnabled: typeof navigator.cookieEnabled === 'boolean' ? navigator.cookieEnabled : undefined,
    pdfViewer: typeof nav.pdfViewerEnabled === 'boolean' ? nav.pdfViewerEnabled : undefined,
    connection: nav.connection && typeof nav.connection.effectiveType === 'string' ? nav.connection.effectiveType : undefined,
    ...hints,
  };
}

function send(payload: Record<string, unknown>): void {
  const endpoint = ANALYTICS_ENDPOINT;
  if (!endpoint) return;
  try {
    const json = JSON.stringify(payload);
    if (typeof navigator.sendBeacon === 'function') {
      const ok = navigator.sendBeacon(endpoint, new Blob([json], { type: 'application/json' }));
      if (ok) return;
    }
  } catch { /* fall through */ }
  try {
    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
      credentials: 'same-origin',
    }).catch(() => { /* 上报失败不影响游戏 */ });
  } catch { /* ignore */ }
}

export function installVisitBeacon(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (!ANALYTICS_ENDPOINT) return;
  const w = window as unknown as Record<string, unknown>;
  if (w[INSTALL_FLAG]) return;
  w[INSTALL_FLAG] = true;

  const fire = () => {
    void buildPayload()
      .then((payload) => send(payload))
      .catch(() => { /* 采集失败静默忽略 */ });
  };

  const schedule = () => {
    // 不抢首屏/开场动画的资源，空闲后再发
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (typeof ric === 'function') ric(fire, { timeout: 2500 });
    else window.setTimeout(fire, 900);
  };

  // 不等待整页 load（开场视频等大素材可能很慢）；空闲即发，繁忙时 requestIdleCallback 也会在超时后触发
  schedule();
}
