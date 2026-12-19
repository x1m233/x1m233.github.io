/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** GitHub Pages 等纯静态托管设为 1：关闭依赖 Node 后端的分析探针和云端存档码。 */
  readonly VITE_STATIC_PAGES?: string;
  /** 可选：已开放 CORS 的 HTTPS Node 后端 origin；留空沿用当前站点同源 /api。 */
  readonly VITE_API_BASE?: string;
}

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>;
  export default component;
}
