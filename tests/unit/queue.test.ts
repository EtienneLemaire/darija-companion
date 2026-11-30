import { describe, expect, it } from 'vitest';
import { buildQueue, groupByDirection } from '../../src/domain/queue';
import { clozeFor } from '../../src/domain/cloze';
import { fillTemplate, matchesTemplate, SENTENCE_TEMPLATES } from '../../src/domain/templates';
import {
  applyRating,
  dropFromQueue,
  readSession,
  summarize,
  writeSession,
  type StoredSession,
} from '../../src/features/review/session';
import { todayIso } from '../../src/domain/dates';
import type { Card, Direction } from '../../src/domain/types';

let n = 0;
const card = (itemId: string, direction: Direction, extra: Partial<Card> = {}): Card => ({
  id: `c${++n}`,
  itemId,
  direction,
  state: 'review',
  due: 0,
  reps: 1,
  lapses: 0,
  createdAt: n,
  updatedAt: n,
  ...extra,
});

describe('buildQueue', () => {
  it('puts due cards first, oldest due first, then new cards up to the limit', () => {
    const due = [
      card('a', 'fr_dj', { due: 30 }),
      card('b', 'fr_dj', { due: 10 }),
      card('c', 'fr_dj', { due: 20 }),
    ];
    const fresh = ['d', 'e', 'f'].map((i) => card(i, 'fr_dj', { state: 'new' }));
    const q = buildQueue(due, fresh, { newLimit: 2, sessionSize: 20 });
    expect(q.map((c) => c.itemId)).toEqual(['b', 'c', 'a', 'd', 'e']);
  });

  it('caps the session and never adds new cards when due cards fill it', () => {
    const due = Array.from({ length: 5 }, (_, i) => card(`i${i}`, 'fr_dj', { due: i }));
    const fresh = [card('x', 'fr_dj', { state: 'new' })];
    expect(buildQueue(due, fresh, { newLimit: 5, sessionSize: 3 })).toHaveLength(3);
    expect(buildQueue(due, fresh, { newLimit: 0, sessionSize: 20 }).some((c) => c.itemId === 'x')).toBe(
      false,
    );
  });

  it('introduces only one direction of a new item per session', () => {
    const fresh = [
      card('w', 'fr_dj', { state: 'new' }),
      card('w', 'dj_fr', { state: 'new' }),
      card('v', 'dj_fr', { state: 'new' }),
    ];
    const q = buildQueue([], fresh, { newLimit: 5, sessionSize: 20 });
    expect(q.map((c) => c.itemId).sort()).toEqual(['v', 'w']);
  });

  it('groups directions in runs instead of alternating every card', () => {
    const mixed = Array.from({ length: 12 }, (_, i) => card(`m${i}`, i % 2 ? 'dj_fr' : 'fr_dj', { due: i }));
    const q = groupByDirection(mixed, 5);
    const switches = q.slice(1).filter((c, i) => c.direction !== q[i].direction).length;
    expect(switches).toBeLessThanOrEqual(3);
    expect(q[0].direction).toBe('fr_dj');
    expect(new Set(q.map((c) => c.id)).size).toBe(12);
  });
});

describe('cloze', () => {
  it('hides a linked word when it appears in the sentence, keeping punctuation', () => {
    expect(clozeFor({ type: 'sentence', darijaLatin: 'Ma 3ndich l-flous.' }, ['l-flous'])).toEqual({
      before: 'Ma 3ndich ',
      answer: 'l-flous',
      after: '.',
    });
  });

  it('falls back to the longest word, and refuses one-word sentences or non-sentences', () => {
    expect(clozeFor({ type: 'sentence', darijaLatin: 'Ghali bzzaf !' }, [])?.answer).toBe('Ghali');
    expect(clozeFor({ type: 'sentence', darijaLatin: 'Safi.' }, [])).toBeUndefined();
    expect(clozeFor({ type: 'word', darijaLatin: 'l-flous ghali' }, [])).toBeUndefined();
  });
});

describe('sentence templates', () => {
  const want = SENTENCE_TEMPLATES.find((t) => t.id === 'want')!;
  const where = SENTENCE_TEMPLATES.find((t) => t.id === 'where')!;
  const have = SENTENCE_TEMPLATES.find((t) => t.id === 'have')!;

  it('match saved French sentences regardless of accents and apostrophes', () => {
    expect(matchesTemplate(want, "Je voudrais un thé, s'il te plaît.")).toBe(true);
    expect(matchesTemplate(want, 'Je veux un thé à la menthe.')).toBe(true);
    expect(matchesTemplate(where, 'Où est la gare ?')).toBe(true);
    expect(matchesTemplate(have, 'J’ai faim')).toBe(true);
    expect(matchesTemplate(have, "Je n'ai pas d'argent.")).toBe(true);
    expect(matchesTemplate(want, "C'est combien ?")).toBe(false);
  });

  it('fill the blank with the French of the chosen word', () => {
    expect(fillTemplate(want, 'le thé')).toBe('Je veux le thé');
    expect(fillTemplate(where, '')).toBe('Où est ___ ?');
  });
});

describe('review session state', () => {
  const base = (): StoredSession => ({
    v: 1,
    day: '2026-11-28',
    mode: 'daily',
    startedAt: 0,
    queue: ['a', 'b', 'c'],
    index: 0,
    ratings: {},
    moreNewAvailable: 0,
  });

  it('re-queues "Encore" cards at the end and finishes after the last card', () => {
    let s = applyRating(base(), 'a', 'again');
    expect(s.queue).toEqual(['a', 'b', 'c', 'a']);
    s = applyRating(s, 'b', 'good');
    s = applyRating(s, 'c', 'hard');
    expect(s.finishedAt).toBeUndefined();
    s = applyRating(s, 'a', 'good');
    expect(s.finishedAt).toBeDefined();
    expect(summarize(s)).toEqual({ cards: 3, goodOrEasy: 1, hard: 1, again: 1, toRework: ['a', 'c'] });
  });

  it('dropFromQueue removes the copies still ahead, not the cards already shown', () => {
    let s = applyRating(base(), 'a', 'again');
    expect(s.queue).toEqual(['a', 'b', 'c', 'a']);
    s = dropFromQueue(s, 'a');
    expect(s.queue).toEqual(['a', 'b', 'c']);
    expect(s.index).toBe(1);
    expect(s.finishedAt).toBeUndefined();
    // Pausing the last card ends the session.
    s = applyRating(applyRating(s, 'b', 'good'), 'c', 'again');
    s = dropFromQueue(s, 'c');
    expect(s.queue).toEqual(['a', 'b', 'c']);
    expect(s.finishedAt).toBeDefined();
  });

  it('a stored v1 session still reads, and the mistakes mode round-trips', () => {
    const old = { ...base(), day: todayIso() };
    writeSession(old);
    expect(readSession()).toEqual(old);
    writeSession({ ...old, mode: 'mistakes' });
    expect(readSession()!.mode).toBe('mistakes');
  });
});
