import { describe, expect, it } from 'vitest';
import {
  createPicker,
  DAY_MS,
  seededRng,
  SKIP_CHECKS_VERSION,
  weightOf,
  type PoolEntry,
  type PronunciationHistory,
} from '../../src/domain/pronunciation/picker';

const NOW = 1_800_000_000_000;
const entry = (
  id: string,
  type: PoolEntry['type'] = 'word',
  lessonIds: string[] = [],
  updatedAt = 1,
): PoolEntry => ({
  id,
  type,
  updatedAt,
  lessonIds,
});
const drain = (p: { next(): PoolEntry | null }) => {
  const out: string[] = [];
  for (let e = p.next(); e; e = p.next()) out.push(e.id);
  return out;
};

describe('pronunciation picker', () => {
  const pool = [entry('a'), entry('b', 'verb'), entry('c', 'sentence', ['L2']), entry('d', 'word', ['L1'])];

  it('is reproducible with a seed and never repeats', () => {
    const one = drain(createPicker(pool, { filter: 'all', history: {}, now: NOW, rng: seededRng(4) }));
    const two = drain(createPicker(pool, { filter: 'all', history: {}, now: NOW, rng: seededRng(4) }));
    expect(one).toEqual(two);
    expect([...one].sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('filters: latest lesson, words (verbs included), sentences', () => {
    const ids = (filter: 'lesson' | 'words' | 'sentences') =>
      drain(
        createPicker(pool, { filter, history: {}, latestLessonId: 'L2', now: NOW, rng: seededRng(1) }),
      ).sort();
    expect(ids('lesson')).toEqual(['c']);
    expect(ids('words')).toEqual(['a', 'b', 'd']);
    expect(ids('sentences')).toEqual(['c']);
  });

  it('weights: latest lesson ×2, last 0★ ×2, 3★ ×0.5, practised in the last 24 h ×0.25', () => {
    const h: PronunciationHistory = {
      a: { lastAt: NOW - 2 * DAY_MS, stars: 0 },
      b: { lastAt: NOW - 2 * DAY_MS, stars: 3 },
      c: { lastAt: NOW - 1000, stars: 1 },
    };
    expect(weightOf(pool[0], h, NOW)).toBe(2);
    expect(weightOf(pool[1], h, NOW)).toBe(0.5);
    expect(weightOf(pool[2], h, NOW, 'L2')).toBe(0.5);
    expect(weightOf(pool[3], h, NOW, 'L1')).toBe(2);
  });

  it('a lighter item comes first less often', () => {
    const h: PronunciationHistory = { a: { lastAt: NOW - 1000, stars: 3 } }; // 0.5 × 0.25
    let aFirst = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const p = createPicker([entry('a'), entry('b')], {
        filter: 'all',
        history: h,
        now: NOW,
        rng: seededRng(seed),
      });
      if (p.next()!.id === 'a') aFirst++;
    }
    expect(aFirst / 400).toBeLessThan(0.2);
  });

  it('skipped items are left out until their updatedAt moves', () => {
    const h: PronunciationHistory = {
      a: { lastAt: NOW, stars: 0, skipped: { reason: 'long', itemUpdatedAt: 1, v: SKIP_CHECKS_VERSION } },
    };
    const opts = { filter: 'all' as const, history: h, now: NOW, rng: seededRng(2) };
    expect(drain(createPicker([entry('a'), entry('b')], opts))).toEqual(['b']);
    expect(drain(createPicker([entry('a', 'word', [], 2), entry('b')], opts)).sort()).toEqual(['a', 'b']);
  });

  it('skips recorded by older clip checks are ignored', () => {
    const h: PronunciationHistory = {
      a: { lastAt: NOW, stars: 0, skipped: { reason: 'unusable', itemUpdatedAt: 1 } },
      b: { lastAt: NOW, stars: 0, skipped: { reason: 'unusable', itemUpdatedAt: 1, v: SKIP_CHECKS_VERSION - 1 } },
    };
    const opts = { filter: 'all' as const, history: h, now: NOW, rng: seededRng(2) };
    expect(drain(createPicker([entry('a'), entry('b')], opts)).sort()).toEqual(['a', 'b']);
  });

  it('a series is shorter when the pool runs out', () => {
    const p = createPicker([entry('a'), entry('b')], {
      filter: 'all',
      history: {},
      now: NOW,
      rng: seededRng(3),
    });
    expect(p.remaining).toBe(2);
    expect(drain(p)).toHaveLength(2);
    expect(p.next()).toBeNull();
  });
});
