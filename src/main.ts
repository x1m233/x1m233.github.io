import { createApp } from 'vue';
import App from './App.vue';
import { config } from './engine/useGame';
import { detectDevice } from './engine/device';
import { installVisitBeacon } from './engine/analytics';
import './styles/main.css';
import './styles/opening.css';
import './styles/upgrade.css';
import './styles/performance.css';
import './styles/expansion.css';
import './styles/exam.css';
import './styles/v14.css';

document.title = `${config.meta.title}${config.meta.subtitle ? ' · ' + config.meta.subtitle : ''}`;

/**
 * 部分手机浏览器/WebView 会忽略 viewport meta（或开启桌面版网页），
 * 导致页面按 ~900px 宽度排版、整页缩得很小。
 * 这里在移动设备竖屏且布局视口异常偏宽时，整体等比放大铺满屏幕。
 */
const MOBILE_DESIGN_WIDTH = 430;

function fitMobileViewport(): void {
  const root = document.documentElement;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const mobile = detectDevice() === 'mobile';
  if (mobile && vw > 600 && vw <= vh) {
    const scale = vw / MOBILE_DESIGN_WIDTH;
    root.classList.add('moo-fit-mobile');
    root.style.setProperty('--moo-fit-scale', String(scale));
    root.style.setProperty('--moo-fit-w', `${vw / scale}px`);
    root.style.setProperty('--moo-fit-h', `${vh / scale}px`);
  } else {
    root.classList.remove('moo-fit-mobile');
    root.style.removeProperty('--moo-fit-scale');
    root.style.removeProperty('--moo-fit-w');
    root.style.removeProperty('--moo-fit-h');
  }
}

fitMobileViewport();
window.addEventListener('resize', fitMobileViewport);
window.addEventListener('orientationchange', () => window.setTimeout(fitMobileViewport, 150));

createApp(App).mount('#app');
installVisitBeacon();
