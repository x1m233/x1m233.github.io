import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * 独立访问统计库（与存档库 moo.sqlite 完全分开）。
 * 只记录访问侧的请求信息与浏览器公开字段，不读取、不保存游戏存档内容。
 * 原始明细保留 retentionDays 天；全历史只保留 daily_rollup 里的按日计数。
 */

const BOT_RE = /bot|spider|crawl|slurp|bingpreview|curl|wget|python-requests|python-urllib|go-http-client|nmap|masscan|zgrab|scanner|headlesschrome|playwright|puppeteer/i;

export interface RecordVisitInput {
  ip?: string;
  ua?: string;
  acceptLanguage?: string;
  referer?: string;
  host?: string;
  body?: unknown;
}

export interface AnalyticsOptions {
  retentionDays?: number;
}

type Dict = Record<string, unknown>;

function asDict(v: unknown): Dict {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Dict) : {};
}

function str(v: unknown, max = 512): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!s) return null;
  return s.length > max ? s.slice(0, max) : s;
}

function num(v: unknown, min: number, max: number): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  if (v < min || v > max) return null;
  return v;
}

function int(v: unknown, min: number, max: number): number | null {
  const n = num(v, min, max);
  return n === null ? null : Math.round(n);
}

function numPair(v: unknown, max: number): [number | null, number | null] {
  if (!Array.isArray(v)) return [null, null];
  return [int(v[0], 0, max), int(v[1], 0, max)];
}

function strList(v: unknown, maxItems = 8, maxLen = 64): string[] | null {
  if (!Array.isArray(v)) return null;
  const out: string[] = [];
  for (const item of v.slice(0, maxItems)) {
    const s = str(item, maxLen);
    if (s) out.push(s);
  }
  return out.length ? out : null;
}

function sha256(s: string): string {
  return crypto.createHash('sha256').update(s).digest('hex');
}

/** 按北京时间（UTC+8）归日，输出 YYYY-MM-DD */
export function chinaDay(ts: number): string {
  return new Date(ts + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function normalizeIp(ip: string | undefined): string | null {
  if (!ip) return null;
  let s = ip.trim();
  if (s.startsWith('::ffff:')) s = s.slice(7);
  return s || null;
}

interface ParsedClient {
  os: string | null;
  browser: string | null;
  modelFromUa: string | null;
}

export function parseUa(ua: string): ParsedClient {
  const out: ParsedClient = { os: null, browser: null, modelFromUa: null };
  if (!ua) return out;

  const android = ua.match(/Android\s+([\d.]+)/i);
  if (android) {
    out.os = `Android ${android[1]}`;
    const mm = ua.match(/Android\s+[\d.]+;\s*([^;)]+?)(?:\s+Build\/|[;)])/i);
    if (mm) {
      const model = mm[1].trim().replace(/\s*wv$/i, '');
      if (model && !/^(K|U|wv|Mobile|Linux|HarmonyOS|OpenHarmony)$/i.test(model)) out.modelFromUa = model;
    }
  } else if (/iPhone|iPad|iPod/i.test(ua)) {
    const v = ua.match(/OS\s+([\d_]+)\s+like\s+Mac OS X/i);
    out.os = v ? `iOS ${v[1].replace(/_/g, '.')}` : 'iOS';
  } else if (/HarmonyOS/i.test(ua)) {
    out.os = 'HarmonyOS';
  } else if (/Windows NT/i.test(ua)) {
    out.os = 'Windows';
  } else if (/Mac OS X/i.test(ua)) {
    out.os = 'macOS';
  } else if (/Linux/i.test(ua)) {
    out.os = 'Linux';
  }

  if (/MicroMessenger/i.test(ua)) out.browser = '微信内置浏览器';
  else if (/MQQBrowser/i.test(ua)) out.browser = 'QQ 浏览器';
  else if (/\bQQ\//i.test(ua)) out.browser = 'QQ';
  else if (/EdgA?\//i.test(ua) || /EdgiOS\//i.test(ua)) out.browser = 'Edge';
  else if (/Firefox\/|FxiOS\//i.test(ua)) out.browser = 'Firefox';
  else if (/Chrome\/|CriOS\//i.test(ua)) out.browser = 'Chrome';
  else if (/Safari\//i.test(ua)) out.browser = 'Safari';
  else if (/curl\//i.test(ua)) out.browser = 'curl';
  else if (/WindowsPowerShell|PowerShell/i.test(ua)) out.browser = 'PowerShell';

  return out;
}

export interface AnalyticsDb {
  recordVisit(input: RecordVisitInput): number;
  overview(): Dict;
  listVisits(limit: number, offset: number): Dict[];
  purge(): number;
  close(): void;
}

export function openAnalytics(file: string, options: AnalyticsOptions = {}): AnalyticsDb {
  const retentionDays = Math.max(1, Math.round(options.retentionDays ?? 30));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA busy_timeout = 3000;

    CREATE TABLE IF NOT EXISTS visits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ts INTEGER NOT NULL,
      day TEXT NOT NULL,
      ip TEXT,
      visitor_key TEXT,
      ua TEXT,
      model TEXT,
      os TEXT,
      browser TEXT,
      path TEXT,
      host TEXT,
      referer TEXT,
      accept_language TEXT,
      language TEXT,
      languages TEXT,
      timezone TEXT,
      tz_offset INTEGER,
      screen_w INTEGER,
      screen_h INTEGER,
      viewport_w INTEGER,
      viewport_h INTEGER,
      dpr REAL,
      color_depth INTEGER,
      cpu INTEGER,
      device_mem REAL,
      touch_points INTEGER,
      nav_platform TEXT,
      ua_platform TEXT,
      platform_version TEXT,
      ua_arch TEXT,
      ua_mobile INTEGER,
      bot INTEGER NOT NULL DEFAULT 0,
      details TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_visits_ts ON visits(ts);
    CREATE INDEX IF NOT EXISTS idx_visits_day ON visits(day);

    CREATE TABLE IF NOT EXISTS daily_rollup (
      day TEXT PRIMARY KEY,
      pv INTEGER NOT NULL DEFAULT 0,
      bots INTEGER NOT NULL DEFAULT 0
    );
  `);

  const insertStmt = db.prepare(`
    INSERT INTO visits (
      ts, day, ip, visitor_key, ua, model, os, browser, path, host, referer,
      accept_language, language, languages, timezone, tz_offset,
      screen_w, screen_h, viewport_w, viewport_h, dpr, color_depth,
      cpu, device_mem, touch_points, nav_platform, ua_platform, platform_version,
      ua_arch, ua_mobile, bot, details
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const rollupStmt = db.prepare(`
    INSERT INTO daily_rollup (day, pv, bots) VALUES (?, 1, ?)
    ON CONFLICT(day) DO UPDATE SET pv = pv + 1, bots = bots + excluded.bots
  `);
  const purgeStmt = db.prepare('DELETE FROM visits WHERE ts < ?');
  let lastPurge = 0;
  function purge(): number {
    const cutoff = Date.now() - retentionDays * 86400_000;
    const res = purgeStmt.run(cutoff);
    lastPurge = Date.now();
    return Number(res.changes ?? 0);
  }
  purge();

  function recordVisit(input: RecordVisitInput): number {
    const now = Date.now();
    if (now - lastPurge > 3600_000) purge();
    const day = chinaDay(now);
    const ua = str(input.ua, 1024) ?? '';
    const b = asDict(input.body);
    const ip = normalizeIp(input.ip);
    const parsed = parseUa(ua);

    const visitorKey = str(b.vid, 80) ?? sha256(`${ip ?? ''}|${ua}|${day}`).slice(0, 24);
    const bot = BOT_RE.test(ua) ? 1 : 0;
    const [innerW, innerH] = numPair(b.inner, 20000);
    const [screenW, screenH] = numPair(b.screen, 20000);
    const [outerW, outerH] = numPair(b.outer, 20000);
    const [availW, availH] = numPair(b.avail, 20000);
    const fullVersions = Array.isArray(b.uaFullVersionList)
      ? (b.uaFullVersionList as unknown[]).slice(0, 6).map((x) => {
          const d = asDict(x);
          return { brand: str(d.brand, 64), version: str(d.version, 64) };
        })
      : null;
    const brands = Array.isArray(b.uaBrands)
      ? (b.uaBrands as unknown[]).slice(0, 6).map((x) => {
          const d = asDict(x);
          return { brand: str(d.brand, 64), version: str(d.version, 64) };
        })
      : null;

    const langs = strList(b.langs, 8, 32);
    const details = {
      title: str(b.title, 160),
      referrer: str(b.ref, 1024),
      outer: [outerW, outerH],
      avail: [availW, availH],
      online: typeof b.online === 'boolean' ? b.online : null,
      cookieEnabled: typeof b.cookieEnabled === 'boolean' ? b.cookieEnabled : null,
      pdfViewer: typeof b.pdfViewer === 'boolean' ? b.pdfViewer : null,
      connection: str(b.connection, 24),
      uaBrands: brands,
      uaFullVersionList: fullVersions,
      uaBitness: str(b.uaBitness, 16),
      uaModel: str(b.uaModel, 128),
      uaPlatform: str(b.uaPlatform, 64),
      uaPlatformVersion: str(b.uaPlatformVersion, 64),
      uaArch: str(b.uaArch, 32),
      uaMobile: typeof b.uaMobile === 'boolean' ? b.uaMobile : null,
    };

    const info = insertStmt.run(
      now,
      day,
      ip,
      visitorKey,
      ua || null,
      str(b.uaModel, 128) ?? parsed.modelFromUa,
      parsed.os,
      parsed.browser,
      str(b.path, 512),
      str(input.host, 255),
      str(b.ref, 1024) ?? str(input.referer, 1024),
      str(input.acceptLanguage, 256),
      str(b.lang, 32),
      langs ? JSON.stringify(langs) : null,
      str(b.tz, 64),
      int(b.tzOffset, -1000, 1000),
      screenW,
      screenH,
      innerW,
      innerH,
      num(b.dpr, 0, 10),
      int(b.colorDepth, 0, 64),
      int(b.cpu, 0, 256),
      num(b.mem, 0, 1024),
      int(b.touch, 0, 20),
      str(b.platform, 64),
      str(b.uaPlatform, 64),
      str(b.uaPlatformVersion, 64),
      str(b.uaArch, 32),
      typeof b.uaMobile === 'boolean' ? (b.uaMobile ? 1 : 0) : null,
      bot,
      JSON.stringify(details),
    );
    rollupStmt.run(day, bot);
    return Number(info.lastInsertRowid);
  }

  function overview(): Dict {
    const now = Date.now();
    const today = chinaDay(now);
    const since24h = now - 86400_000;
    const rollupRows = db.prepare('SELECT day, pv, bots FROM daily_rollup ORDER BY day DESC').all() as Array<{ day: string; pv: number; bots: number }>;
    let totalPv = 0;
    let totalBots = 0;
    for (const r of rollupRows) {
      totalPv += Number(r.pv);
      totalBots += Number(r.bots);
    }
    const todayRow = rollupRows.find((r) => r.day === today);

    const rawAgg = db.prepare(`
      SELECT COUNT(*) AS rows, COUNT(DISTINCT visitor_key) AS devices,
             SUM(CASE WHEN ts >= ? THEN 1 ELSE 0 END) AS pv24h
      FROM visits WHERE bot = 0
    `).get(since24h) as { rows?: number; devices?: number; pv24h?: number } | undefined;
    const todayAgg = db.prepare('SELECT COUNT(*) AS rows, COUNT(DISTINCT visitor_key) AS devices FROM visits WHERE day = ? AND bot = 0').get(today) as { rows?: number; devices?: number } | undefined;

    // 近 14 天趋势：优先用 raw 样本补 UV；没有 raw 的旧日期 UV 记 null
    const rawDaily = db.prepare(`
      SELECT day, COUNT(*) AS pv, SUM(CASE WHEN bot = 1 THEN 1 ELSE 0 END) AS bots,
             COUNT(DISTINCT CASE WHEN bot = 0 THEN visitor_key END) AS devices
      FROM visits GROUP BY day
    `).all() as Array<{ day: string; pv: number; bots: number; devices: number }>;
    const rawDailyMap = new Map(rawDaily.map((r) => [r.day, r]));

    const daily: Dict[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = chinaDay(now - i * 86400_000);
      const r = rollupRows.find((x) => x.day === d);
      const raw = rawDailyMap.get(d);
      daily.push({
        day: d,
        pv: r ? Number(r.pv) : 0,
        bots: r ? Number(r.bots) : 0,
        devices: raw ? Number(raw.devices) : null,
      });
    }

    const distinctRaw = db.prepare('SELECT COUNT(*) AS c FROM visits').get() as { c?: number } | undefined;

    return {
      generatedAt: now,
      retentionDays,
      totals: { pv: totalPv, bots: totalBots, human: totalPv - totalBots },
      today: {
        day: today,
        pv: todayRow ? Number(todayRow.pv) : 0,
        bots: todayRow ? Number(todayRow.bots) : 0,
        devices: todayAgg?.devices ?? 0,
      },
      uniqueDevices: rawAgg?.devices ?? 0,
      last24h: rawAgg?.pv24h ?? 0,
      rawRows: rawAgg?.rows ?? 0,
      totalRawRows: distinctRaw?.c ?? 0,
      daily,
    };
  }

  function listVisits(limit: number, offset: number): Dict[] {
    const lim = Math.max(1, Math.min(500, Math.round(limit)));
    const off = Math.max(0, Math.round(offset));
    const rows = db.prepare(`
      SELECT id, ts, day, ip, visitor_key, ua, model, os, browser, path, host, referer,
             accept_language, language, languages, timezone, tz_offset,
             screen_w, screen_h, viewport_w, viewport_h, dpr, color_depth,
             cpu, device_mem, touch_points, nav_platform, ua_platform, platform_version,
             ua_arch, ua_mobile, bot, details
      FROM visits ORDER BY ts DESC, id DESC LIMIT ? OFFSET ?
    `).all(lim, off) as Dict[];
    return rows.map((r) => {
      let details: unknown = null;
      if (typeof r.details === 'string') {
        try { details = JSON.parse(r.details); } catch { details = null; }
      }
      let languages: unknown = null;
      if (typeof r.languages === 'string') {
        try { languages = JSON.parse(r.languages); } catch { languages = null; }
      }
      return { ...r, details, languages };
    });
  }

  const timer = setInterval(() => {
    try { purge(); } catch { /* ignore */ }
  }, 3600_000);
  timer.unref?.();

  return {
    recordVisit,
    overview,
    listVisits,
    purge,
    close(): void {
      clearInterval(timer);
      db.close();
    },
  };
}
