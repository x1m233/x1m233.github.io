/** 设备类型检测：只用于「自动」画面模式；用户可在设置里强制竖屏/横屏 */
export type DeviceKind = 'mobile' | 'desktop';

const MOBILE_UA = /Android|iPhone|iPod|iPad|Mobile|HarmonyOS|OpenHarmony/i;

export function detectDevice(): DeviceKind {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  if (MOBILE_UA.test(ua)) return 'mobile';

  // iPadOS 等桌面 UA、以及模拟器：靠粗指针 + 不可悬停 + 触摸点兜底
  const mq = typeof window.matchMedia === 'function' ? window.matchMedia.bind(window) : null;
  const coarse = mq ? mq('(pointer: coarse)').matches : false;
  const noHover = mq ? mq('(hover: none)').matches : false;
  const touch = (navigator.maxTouchPoints || 0) > 0;
  if (coarse && noHover && touch) return 'mobile';
  if (touch && window.innerWidth <= 600) return 'mobile';
  return 'desktop';
}
