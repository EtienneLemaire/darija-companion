import { useSyncExternalStore } from 'react';
import { emptyProgress, type WritingProgress } from '../domain/writing/progress';

/**
 * Écriture progress, per letter (src/domain/writing/progress.ts). Device-local: `localStorage`, not in
 * backups, like the pronunciation history. Losing it only means redoing « Faire le point ».
 */
const KEY = 'darija.writing.v1';

let cache: WritingProgress | null = null;
const listeners = new Set<() => void>();

export function readWriting(): WritingProgress {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    cache =
      parsed && typeof parsed === 'object' && 'letters' in parsed && typeof parsed.letters === 'object'
        ? (parsed as WritingProgress)
        : emptyProgress();
  } catch {
    cache = emptyProgress();
  }
  return cache;
}

export function writeWriting(p: WritingProgress) {
  cache = p;
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage full: progress stays in memory for this session */
  }
  listeners.forEach((l) => l());
}

/** Apply a change to the stored progress. */
export function updateWriting(f: (p: WritingProgress) => WritingProgress) {
  writeWriting(f(readWriting()));
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = null;
    l();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener('storage', onStorage);
  };
}

export function useWritingProgress(): WritingProgress {
  return useSyncExternalStore(subscribe, readWriting);
}

/** Start over (tests). */
export function resetWriting() {
  cache = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to remove */
  }
  listeners.forEach((l) => l());
}
