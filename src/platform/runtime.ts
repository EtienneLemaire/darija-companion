import { Capacitor } from '@capacitor/core';

/**
 * Where the app runs (PWA_PLAN.md §1). Screens ask here instead of reading navigator.userAgent.
 * - apk: the Capacitor Android app.
 * - pwa: installed from the browser (Home Screen / app drawer), standalone window.
 * - browser: a regular browser tab, not installed.
 * The dev server is any of these with `import.meta.env.DEV`.
 */
export type Runtime = 'apk' | 'pwa' | 'browser';

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  if ((navigator as Navigator & { standalone?: boolean }).standalone === true) return true;
  return !!window.matchMedia?.('(display-mode: standalone)').matches;
}

export function runtime(): Runtime {
  if (Capacitor.isNativePlatform()) return 'apk';
  return isStandalone() ? 'pwa' : 'browser';
}

/** iPhone / iPad, including iPadOS that reports itself as "Macintosh" with a touch screen. */
export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return true;
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

/** A phone or tablet (the install card is not shown on desktop). */
export function isMobile(): boolean {
  if (typeof navigator === 'undefined') return false;
  return isIOS() || /Android|Mobi/i.test(navigator.userAgent);
}

/** Browsers inside other apps (Instagram, WhatsApp, Messenger…) that can't install a web app. */
export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|Snapchat|TikTok|musical_ly|; wv\)|GSA\//i.test(
    navigator.userAgent,
  );
}

/** Browser on iOS: Safari, or another one (Chrome, Firefox, Edge) with its own share menu. */
export function iosBrowser(): 'safari' | 'other' {
  return /CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent) ? 'other' : 'safari';
}

/** Suffix of the version line in Réglages › À propos. */
export function runtimeLabel(r: Runtime = runtime()): string {
  return r === 'apk' ? 'Android' : r === 'pwa' ? 'app web' : 'navigateur';
}
