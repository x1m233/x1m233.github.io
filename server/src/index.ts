import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { openAnalytics } from './analytics.js';
import { adminPageHtml } from './admin-page.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function findWebRoot(): string | null {
  const candidates = [
    process.env.WEB_ROOT ? path.resolve(process.env.WEB_ROOT) : '',
    path.resolve(__dirname, '../web'),
    path.resolve(__dirname, '../../dist/web'),
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, 'index.html'))) return c;
  }
  return null;
}

async function main(): Promise<void> {
  const port = Number(process.env.PORT || 8787);
  const host = process.env.HOST || '0.0.0.0';
  const dataDir = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
  const db = openDb(path.join(dataDir, 'moo.sqlite'));
  const analytics = openAnalytics(
    path.resolve(process.env.ANALYTICS_DB || path.join(dataDir, 'analytics.sqlite')),
    { retentionDays: Number(process.env.ANALYTICS_RETENTION_DAYS || 30) },
  );
  const analyticsToken = process.env.ANALYTICS_TOKEN || '';

  const app = Fastify({
    logger: { level: process.env.LOG_LEVEL || 'info' },
    bodyLimit: 512 * 1024,
  });

  app.get('/api/health', async () => ({
    ok: true,
    service: 'moo-vn',
    time: Date.now(),
  }));

  // 接受 sendBeacon 以 text/plain 发送的 JSON 字符串
  app.addContentTypeParser('text/plain', { parseAs: 'string' }, (_request, body, done) => {
    try {
      done(null, JSON.parse(String(body)));
    } catch {
      done(null, {});
    }
  });

  function analyticsAuthorized(request: { headers: Record<string, unknown>; query: unknown }): boolean {
    if (!analyticsToken) return true;
    const query = (request.query || {}) as Record<string, unknown>;
    const key = request.headers['x-analytics-key'];
    return query.key === analyticsToken || key === analyticsToken;
  }

  // 静默采集端点：每次文档加载由前端 sendBeacon 上报一条；不含任何存档/玩家输入内容
  app.post('/api/analytics/visit', async (request, reply) => {
    try {
      analytics.recordVisit({
        ip: request.ip,
        ua: String(request.headers['user-agent'] || ''),
        acceptLanguage: String(request.headers['accept-language'] || ''),
        referer: String(request.headers.referer || ''),
        host: String(request.headers.host || ''),
        body: request.body,
      });
    } catch (e) {
      request.log.warn({ err: e }, 'analytics record failed');
    }
    return reply.code(204).send();
  });

  // 公开看板（默认无鉴权；设置 ANALYTICS_TOKEN 后需带 ?key= 或 x-analytics-key）
  app.get('/__analytics', async (request, reply) => {
    if (!analyticsAuthorized(request)) return reply.code(401).type('text/plain; charset=utf-8').send('analytics key required');
    return reply.type('text/html; charset=utf-8').header('Cache-Control', 'no-store').send(adminPageHtml());
  });

  app.get('/api/analytics/overview', async (request, reply) => {
    if (!analyticsAuthorized(request)) return reply.code(401).send({ error: 'analytics_key_required' });
    return analytics.overview();
  });

  app.get('/api/analytics/visits', async (request, reply) => {
    if (!analyticsAuthorized(request)) return reply.code(401).send({ error: 'analytics_key_required' });
    const q = (request.query || {}) as { limit?: string; offset?: string };
    return { visits: analytics.listVisits(Number(q.limit || 200), Number(q.offset || 0)) };
  });

  app.post('/api/saves', async (request, reply) => {
    const body = request.body as { data?: unknown } | undefined;
    const data = body?.data;
    if (data === undefined || data === null || typeof data !== 'object') {
      return reply.code(400).send({ error: '缺少存档数据' });
    }
    let payload: string;
    try {
      payload = JSON.stringify(data);
    } catch {
      return reply.code(400).send({ error: '存档数据无法序列化' });
    }
    if (payload.length > 200_000) {
      return reply.code(413).send({ error: '存档数据太大了' });
    }
    const code = db.createSave(payload);
    return { code };
  });

  app.get<{ Params: { code: string } }>('/api/saves/:code', async (request, reply) => {
    const code = String(request.params.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{8}$/.test(code)) {
      return reply.code(400).send({ error: '存档码格式不对（应为 8 位字母数字）' });
    }
    const row = db.getSave(code);
    if (!row) {
      return reply.code(404).send({ error: '没有找到这个存档码' });
    }
    let data: unknown;
    try {
      data = JSON.parse(row.payload);
    } catch {
      return reply.code(500).send({ error: '存档数据损坏' });
    }
    return { data, createdAt: row.createdAt };
  });

  const webRoot = findWebRoot();
  if (webRoot) {
    const staticRoot = webRoot;
    await app.register(fastifyStatic, {
      root: staticRoot,
      prefix: '/',
      cacheControl: false,
      setHeaders(reply, filePath) {
        const rel = path.relative(staticRoot, filePath).split(path.sep).join('/');
        if (rel.endsWith('.html')) {
          reply.header('Cache-Control', 'no-cache');
        } else if (/^assets\/index-[^/]+\.(?:js|css)$/.test(rel)) {
          // Vite 产物带内容哈希，可长期强缓存
          reply.header('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (rel.startsWith('assets/') || rel.startsWith('ui-demos/')) {
          // 图片/视频/音频/字体：缓存一天，改名替换后最迟次日生效
          reply.header('Cache-Control', 'public, max-age=86400');
        } else {
          reply.header('Cache-Control', 'no-cache');
        }
      },
    });
    app.setNotFoundHandler((request, reply) => {
      if (request.method === 'GET' && !request.url.startsWith('/api/')) {
        return reply.type('text/html; charset=utf-8').sendFile('index.html');
      }
      return reply.code(404).send({ error: 'not_found' });
    });
  } else {
    app.setNotFoundHandler((request, reply) => reply.code(404).send({ error: 'not_found' }));
  }

  await app.listen({ port, host });
  console.log(
    `[moo-vn] 已启动 http://${host}:${port}` + (webRoot ? `  (静态目录: ${webRoot})` : '  (仅 API，前端请用 vite dev)'),
  );

  const shutdown = async (signal: string) => {
    console.log(`[moo-vn] 收到 ${signal}，正在关闭…`);
    try {
      await app.close();
    } finally {
      try { analytics.close(); } catch { /* ignore */ }
      db.close();
      process.exit(0);
    }
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((e) => {
  console.error('[moo-vn] 启动失败：', e);
  process.exit(1);
});
