import { Capacitor } from '@capacitor/core';
import { useEffect, useRef } from 'react';

/**
 * Back navigation for overlays (sheets, dialogs): they register a handler while open; the most
 * recent one wins.
 * - APK: the hardware back button calls `handleOverlayBack()` (native.ts). With no overlay open,
 *   the router goes back, and Home exits the app.
 * - Web (PWA_PLAN.md §7), with `{ history: true }` (bottom sheets): an open overlay pushes a
 *   history entry (same URL), so the Android back gesture / iOS edge swipe / browser back closes
 *   it instead of leaving the page. Closing it another way pops that entry again.
 */
type Handler = () => void;
interface Entry {
  id: number;
  handler: Handler;
  /** A history entry was pushed for it and is still there. */
  pushed: boolean;
  timer?: ReturnType<typeof setTimeout>;
}

const stack: Entry[] = [];
let nextId = 1;
/** history.back() calls of ours whose popstate hasn't arrived yet. */
let expectedPops = 0;
let listening = false;

const KEY = '__darijaOverlay';
const webHistory = () => typeof window !== 'undefined' && !Capacitor.isNativePlatform();
const currentOverlayId = (): number | undefined =>
  (window.history.state as Record<string, unknown> | null)?.[KEY] as number | undefined;

/** Waiting for our pending history.back() calls to land (afterOverlaysClosed). */
let settled: Array<() => void> = [];

function flushSettled() {
  const fns = settled;
  settled = [];
  fns.forEach((fn) => fn());
}

function onPopState() {
  if (expectedPops > 0) {
    expectedPops--;
    // After the router has handled this popstate too.
    if (expectedPops === 0 && settled.length) setTimeout(flushSettled, 0);
    return;
  }
  // The user went back: close the top overlay whose entry was just left.
  const top = stack[stack.length - 1];
  if (top?.pushed && currentOverlayId() !== top.id) {
    top.pushed = false;
    top.handler();
    // Still open (the handler didn't close it): guard the next back too.
    if (stack.includes(top)) schedulePush(top);
  }
}

function schedulePush(entry: Entry) {
  // Deferred: a mount → unmount → mount in the same tick (StrictMode) pushes nothing.
  entry.timer = setTimeout(() => {
    entry.timer = undefined;
    // Keep the router's state (key, idx) so it still knows where it is on this entry.
    const state = { ...(window.history.state as object | null), [KEY]: entry.id };
    window.history.pushState(state, '');
    entry.pushed = true;
  }, 0);
}

export function pushBackHandler(handler: Handler, opts: { history?: boolean } = {}): () => void {
  const entry: Entry = { id: nextId++, handler, pushed: false };
  stack.push(entry);

  if (opts.history && webHistory()) {
    if (!listening) {
      window.addEventListener('popstate', onPopState);
      listening = true;
    }
    schedulePush(entry);
  }

  return () => {
    const i = stack.lastIndexOf(entry);
    if (i >= 0) stack.splice(i, 1);
    if (entry.timer !== undefined) clearTimeout(entry.timer);
    // Closed by a button: drop our entry, unless something else was navigated to since.
    if (entry.pushed && currentOverlayId() === entry.id) {
      entry.pushed = false;
      expectedPops++;
      window.history.back();
    }
  };
}

/**
 * Run `fn` once the history entries of the sheets just closed are gone. A URL change made from a
 * sheet (a library filter) must wait for it: made at once, it would land on the sheet's entry,
 * which then stays behind and makes Back undo the change instead of leaving the page. Call it from
 * an effect of the render that closed the sheet (its cleanup has run by then).
 */
export function afterOverlaysClosed(fn: () => void): void {
  if (expectedPops > 0) settled.push(fn);
  else fn();
}

/** Run the top overlay handler. Returns false when there is none. */
export function handleOverlayBack(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.handler();
  return true;
}

export function useBackHandler(active: boolean, handler: Handler, opts: { history?: boolean } = {}): void {
  const ref = useRef(handler);
  ref.current = handler;
  const history = !!opts.history;
  useEffect(() => {
    if (!active) return;
    return pushBackHandler(() => ref.current(), { history });
  }, [active, history]);
}
