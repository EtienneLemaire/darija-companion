import type { ItemType } from '../types';

/**
 * Which item comes next (PRONUNCIATION_PLAN.md §3.5): weighted random without repetition, drawn
 * lazily when a round starts. Seedable so it can be tested.
 */

export type PoolFilter = 'all' | 'lesson' | 'words' | 'sentences';

export interface PoolEntry {
  id: string;
  type: ItemType;
  updatedAt: number;
  lessonIds: string[];
}

export interface HistoryEntry {
  lastAt: number;
  stars: number;
  skipped?: { reason: 'long' | 'unusable'; itemUpdatedAt: number; v?: number };
}

/**
 * Version of the clip checks (decoding, `maxClipMs`, `teacherUsable`). Bump it whenever they change:
 * skips recorded under another version are ignored, so a clip rejected by an older check is tried again.
 */
export const SKIP_CHECKS_VERSION = 2;

export type PronunciationHistory = Record<string, HistoryEntry>;

export const DAY_MS = 24 * 60 * 60 * 1000;

/** mulberry32: small, fast, seedable. Returns floats in [0, 1). */
export function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A skipped clip comes back once the item's `updatedAt` moves (a new recording bumps it) or the clip
 * checks change (`SKIP_CHECKS_VERSION`).
 */
export function isSkipped(entry: PoolEntry, history: PronunciationHistory): boolean {
  const s = history[entry.id]?.skipped;
  return !!s && s.itemUpdatedAt === entry.updatedAt && s.v === SKIP_CHECKS_VERSION;
}

export function matchesFilter(entry: PoolEntry, filter: PoolFilter, latestLessonId?: string): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'lesson':
      return !!latestLessonId && entry.lessonIds.includes(latestLessonId);
    case 'words':
      return entry.type !== 'sentence';
    case 'sentences':
      return entry.type === 'sentence';
  }
}

export function eligible(
  pool: PoolEntry[],
  filter: PoolFilter,
  history: PronunciationHistory,
  latestLessonId?: string,
): PoolEntry[] {
  return pool.filter((e) => matchesFilter(e, filter, latestLessonId) && !isSkipped(e, history));
}

export function weightOf(
  entry: PoolEntry,
  history: PronunciationHistory,
  now: number,
  latestLessonId?: string,
): number {
  let w = 1;
  if (latestLessonId && entry.lessonIds.includes(latestLessonId)) w *= 2;
  const h = history[entry.id];
  if (h && !h.skipped) {
    if (h.stars === 0) w *= 2;
    else if (h.stars === 3) w *= 0.5;
  }
  if (h && now - h.lastAt < DAY_MS) w *= 0.25;
  return w;
}

export interface Picker {
  /** Draws the next item, or null when the pool is exhausted. */
  next(): PoolEntry | null;
  readonly remaining: number;
}

export function createPicker(
  pool: PoolEntry[],
  opts: {
    filter: PoolFilter;
    history: PronunciationHistory;
    latestLessonId?: string;
    now?: number;
    rng?: () => number;
  },
): Picker {
  const { filter, history, latestLessonId, now = Date.now(), rng = Math.random } = opts;
  const left = eligible(pool, filter, history, latestLessonId).map((e) => ({
    e,
    w: weightOf(e, history, now, latestLessonId),
  }));
  return {
    get remaining() {
      return left.length;
    },
    next() {
      if (!left.length) return null;
      const total = left.reduce((n, x) => n + x.w, 0);
      let r = rng() * total;
      let i = 0;
      for (; i < left.length - 1; i++) {
        r -= left[i].w;
        if (r < 0) break;
      }
      return left.splice(i, 1)[0].e;
    },
  };
}
