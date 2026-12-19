/**
 * 部署形态开关。
 *
 * 云服务器原站（默认）：同源 /api 可用，保留云端存档码和访问分析。
 * GitHub Pages 静态版（VITE_STATIC_PAGES=1）：只运行前端，本地存档照常；
 * 依赖 Fastify + SQLite 的功能隐藏。若另备可跨域的 HTTPS 后端，可通过
 * VITE_API_BASE 指定它的 origin。
 */
const env = import.meta.env;
const configuredApiBase = String(env.VITE_API_BASE ?? '').trim().replace(/\/+$/, '');
const isStaticPages = env.VITE_STATIC_PAGES === '1';

export const serverFeaturesEnabled = !isStaticPages || configuredApiBase.length > 0;

/** 返回后端接口地址；当前部署没有后端时返回 null。 */
export function apiEndpoint(path: string): string | null {
  if (!serverFeaturesEnabled) return null;
  return `${configuredApiBase}${path}`;
}
