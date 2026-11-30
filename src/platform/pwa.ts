import { useSyncExternalStore } from 'react';
import { runtime } from './runtime';

/**
 * Installable web app (PWA_PLAN.md §3–5): service worker registration, "new version" state,
 * the deferred `beforeinstallprompt` and `appinstalled`. Nothing here runs in the APK (Capacitor
 * serves the files itself) and the service worker is never registered on the dev server.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface PwaState {
  /** A new version is waiting; reload to use it. */
  needRefresh: boolean;
  /** The browser offered its own install prompt (Android Chrome, Edge, Samsung Internet). */
  canPrompt: boolean;
  /** Installed during this visit (`appinstalled`). */
  installed: boolean;
}

let state: PwaState = { needRefresh: false, canPrompt: false, installed: false };
const listeners = new Set<() => void>();
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let updateSW: ((reload?: boolean) => Promise<void>) | null = null;
let started = false;

function set(patch: Partial<PwaState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function usePwaState(): PwaState {
  return useSyncExternalStore(subscribe, () => state);
}

/** Subscribe outside React (the "C'est installé" toast). */
export function onPwaChange(l: () => void): () => void {
  return subscribe(l);
}

export const getPwaState = () => state;

const UPDATE_CHECK_MS = 60 * 60 * 1000;

/** Called once from main.tsx. */
export function initPwa(): void {
  if (started || typeof window === 'undefined' || runtime() === 'apk') return;
  started = true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    set({ canPrompt: true });
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    set({ canPrompt: false, installed: true });
    // Android Chrome grants persistence more easily to an installed app.
    void navigator.storage?.persist?.().catch(() => false);
  });

  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
  void import('virtual:pwa-register').then(({ registerSW }) => {
    updateSW = registerSW({
      onNeedRefresh: () => set({ needRefresh: true }),
      onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        // An installed app can stay open for days: check on return to the foreground and hourly.
        let last = Date.now();
        const check = () => {
          if (registration.installing || !navigator.onLine) return;
          last = Date.now();
          // Rejects when offline or the server is unreachable: nothing to do.
          registration.update().catch(() => {});
        };
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible' && Date.now() - last > 60_000) check();
        });
        window.setInterval(check, UPDATE_CHECK_MS);
      },
    });
  });
}

/** "Recharger": activate the waiting service worker, then reload. */
export async function applyUpdate(): Promise<void> {
  if (updateSW) await updateSW(true);
  else window.location.reload();
}

/** "Plus tard": hidden until the next start. */
export function dismissUpdate(): void {
  set({ needRefresh: false });
}

/** Show the browser's install prompt. 'unavailable' when it never offered one (iOS, Firefox…). */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const e = deferredPrompt;
  if (!e) return 'unavailable';
  deferredPrompt = null;
  set({ canPrompt: false });
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome;
}

/** `navigator.storage.persisted()`: undefined where the browser can't tell. */
export async function storagePersisted(): Promise<boolean | undefined> {
  try {
    if (navigator.storage?.persisted) return await navigator.storage.persisted();
  } catch {
    /* ignore */
  }
  return undefined;
}
