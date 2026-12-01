import { describe, expect, it } from 'vitest';
import {
  buildQueue,
  eligibleNewCards,
  groupByDirection,
  REVERSE_AFTER_DAYS,
  verbTurn,
  withoutSiblingsSeenToday,
  type ItemRecency,
  type NewMix,
} from '../../src/domain/queue';
import { pickExample } from '../../src/domain/example';
import { clozeFor } from '../../src/domain/cloze';
import { fillTemplate, matchesTemplate, SENTENCE_TEMPLATES } from '../../src/domain/templates';
import {
  AGAIN_GAP,
  applyRating,
  dropFromQueue,
  MAX_RETURNS,
  readSession,
  skipCurrent,
  summarize,
  writeSession,
  type StoredSession,
} from '../../src/features/review/session';
import { todayIso } from '../../src/domain/dates';
import type { Card, Direction, ItemType } from '../../src/domain/types';

const DAY = 86_400_000;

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

  it('takes one card per item: a due sibling waits for another day', () => {
    const due = [
      card('w', 'fr_dj', { due: 1 }),
      card('w', 'dj_fr', { due: 2 }),
      card('v', 'dj_fr', { due: 3 }),
    ];
    const fresh = [card('v', 'fr_dj', { state: 'new' }), card('x', 'dj_fr', { state: 'new' })];
    const q = buildQueue(due, fresh, { newLimit: 5, sessionSize: 20 });
    expect(q.map((c) => `${c.itemId}:${c.direction}`)).toEqual(['w:fr_dj', 'v:dj_fr', 'x:dj_fr']);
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

describe('new cards: one direction at a time, newest first', () => {
  const byItem = (cards: Card[]) => {
    const m = new Map<string, Card[]>();
    for (const c of cards) m.set(c.itemId, [...(m.get(c.itemId) ?? []), c]);
    return m;
  };
  const rec = (day: string, createdAt = 0): ItemRecency => ({ day, createdAt });

  it('starts with DJ→FR; FR→DJ waits until the DJ→FR card holds a long enough interval', () => {
    const now = 100 * DAY;
    const fresh = [card('a', 'fr_dj', { state: 'new' }), card('a', 'dj_fr', { state: 'new' })];
    const learning = card('b', 'dj_fr', { lastReviewedAt: now, due: now + 2 * DAY });
    const learnt = card('c', 'dj_fr', { lastReviewedAt: now, due: now + REVERSE_AFTER_DAYS * DAY });
    const bNew = card('b', 'fr_dj', { state: 'new' });
    const cNew = card('c', 'fr_dj', { state: 'new' });
    const all = [...fresh, bNew, cNew];
    const recency = new Map(['a', 'b', 'c'].map((id) => [id, rec('2026-11-01')]));
    const out = eligibleNewCards(all, byItem([...all, learning, learnt]), recency);
    expect(out.map((c) => `${c.itemId}:${c.direction}`)).toEqual(['c:fr_dj', 'a:dj_fr']);
  });

  it('a word being learnt comes first, then the latest lesson / day, then the newest added', () => {
    const learnt = card('old', 'dj_fr', { lastReviewedAt: 0, due: 30 * DAY });
    const fresh = [
      card('old', 'fr_dj', { state: 'new' }),
      card('lesson5', 'dj_fr', { state: 'new' }),
      card('lesson9a', 'dj_fr', { state: 'new' }),
      card('lesson9b', 'dj_fr', { state: 'new' }),
      card('noLesson', 'dj_fr', { state: 'new' }),
    ];
    const recency = new Map([
      ['old', rec('2026-10-01', 1)],
      ['lesson5', rec('2026-11-03', 50)],
      ['lesson9a', rec('2026-11-26', 10)],
      ['lesson9b', rec('2026-11-26', 20)],
      ['noLesson', rec('2026-11-20', 99)],
    ]);
    const out = eligibleNewCards(fresh, byItem([...fresh, learnt]), recency);
    expect(out.map((c) => c.itemId)).toEqual(['old', 'lesson9b', 'lesson9a', 'noLesson', 'lesson5']);
  });

  it('an item seen today keeps only the card already rated today', () => {
    const cards = [card('w', 'fr_dj'), card('w', 'dj_fr'), card('v', 'dj_fr')];
    const seen = new Map([['w', new Set([cards[0].id])]]);
    expect(withoutSiblingsSeenToday(cards, seen).map((c) => c.id)).toEqual([cards[0].id, cards[2].id]);
  });
});

describe('new cards: 80 % words, 20 % verbs, sentences after (REVIEW_V4_PLAN.md §1)', () => {
  /** New DJ→FR cards for items named `w…` (word), `v…` (verb), `s…` (sentence), in that order. */
  const setup = (ids: string[], introduced = { word: 0, verb: 0 }) => {
    const typeOf = new Map<string, ItemType>(
      ids.map((id) => [id, id[0] === 'v' ? 'verb' : id[0] === 's' ? 'sentence' : 'word']),
    );
    const fresh = ids.map((id) => card(id, 'dj_fr', { state: 'new' }));
    const newMix: NewMix = { typeOf, introduced };
    return { fresh, newMix };
  };
  const order = (q: Card[]) => q.map((c) => c.itemId);

  it('verbTurn: the 3rd of 5 and the 3rd and 8th of 10', () => {
    let w = 0;
    let v = 0;
    const turns: boolean[] = [];
    for (let i = 0; i < 10; i++) {
      const verb = verbTurn(w, v);
      turns.push(verb);
      if (verb) v++;
      else w++;
    }
    expect(turns.flatMap((t, i) => (t ? [i + 1] : []))).toEqual([3, 8]);
  });

  it('with a limit of 5: word, word, verb, word, word; verbs keep their own order', () => {
    const { fresh, newMix } = setup(['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'v1', 'v2']);
    const q = buildQueue([], fresh, { newLimit: 5, sessionSize: 20, newMix });
    expect(order(q)).toEqual(['w1', 'w2', 'v1', 'w3', 'w4']);
  });

  it('a limit of 3 still gets one verb', () => {
    const { fresh, newMix } = setup(['w1', 'w2', 'w3', 'v1']);
    expect(order(buildQueue([], fresh, { newLimit: 3, sessionSize: 20, newMix }))).toEqual([
      'w1',
      'w2',
      'v1',
    ]);
  });

  it("today's introductions count: 2 words already, a verb comes next", () => {
    const { fresh, newMix } = setup(['w1', 'w2', 'v1'], { word: 2, verb: 0 });
    expect(order(buildQueue([], fresh, { newLimit: 2, sessionSize: 20, newMix }))).toEqual(['v1', 'w1']);
  });

  it('falls back to the other type: no verbs, or no words', () => {
    const words = setup(['w1', 'w2', 'w3', 'w4', 'w5']);
    expect(
      order(buildQueue([], words.fresh, { newLimit: 5, sessionSize: 20, newMix: words.newMix })),
    ).toEqual(['w1', 'w2', 'w3', 'w4', 'w5']);
    const verbs = setup(['v1', 'v2', 'v3']);
    expect(
      order(buildQueue([], verbs.fresh, { newLimit: 5, sessionSize: 20, newMix: verbs.newMix })),
    ).toEqual(['v1', 'v2', 'v3']);
  });

  it('sentences come only once words and verbs run out', () => {
    const { fresh, newMix } = setup(['s1', 'w1', 's2', 'v1', 'w2']);
    expect(order(buildQueue([], fresh, { newLimit: 5, sessionSize: 20, newMix }))).toEqual([
      'w1',
      'w2',
      'v1',
      's1',
      's2',
    ]);
  });

  it('one card per item still holds, also against due cards', () => {
    const { fresh, newMix } = setup(['w1', 'v1', 'w2', 'w3']);
    fresh.splice(1, 0, card('w1', 'fr_dj', { state: 'new' }));
    const due = [card('w2', 'fr_dj', { due: 1 })];
    const q = buildQueue(due, fresh, { newLimit: 3, sessionSize: 20, newMix });
    expect(q.map((c) => `${c.itemId}:${c.direction}`)).toEqual([
      'w2:fr_dj',
      'w1:dj_fr',
      'w3:dj_fr',
      'v1:dj_fr',
    ]);
  });

  it('without newMix, the order given is kept', () => {
    const { fresh } = setup(['s1', 'w1', 'w2', 'w3', 'v1']);
    expect(order(buildQueue([], fresh, { newLimit: 5, sessionSize: 20 }))).toEqual([
      's1',
      'w1',
      'w2',
      'w3',
      'v1',
    ]);
  });
});

describe('pickExample', () => {
  it('draws with the injected random, and nothing from an empty list', () => {
    const xs = ['a', 'b', 'c'];
    expect(pickExample(xs, () => 0)).toBe('a');
    expect(pickExample(xs, () => 0.5)).toBe('b');
    expect(pickExample(xs, () => 0.9999)).toBe('c');
    expect(pickExample(xs, () => 1)).toBe('c');
    expect(pickExample([], () => 0)).toBeUndefined();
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

  it(`an "Oublié" card comes back ${AGAIN_GAP} cards later, at most ${MAX_RETURNS} times`, () => {
    const long: StoredSession = { ...base(), queue: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] };
    let s = applyRating(long, 'a', 'again');
    expect(s.queue).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'a', 'g', 'h']);
    for (const id of ['b', 'c', 'd', 'e', 'f']) s = applyRating(s, id, 'good');
    s = applyRating(s, 'a', 'again');
    expect(s.queue.filter((id) => id === 'a')).toHaveLength(3);
    while (s.queue[s.index] !== 'a') s = applyRating(s, s.queue[s.index], 'good');
    const before = s.queue.length;
    s = applyRating(s, 'a', 'again');
    expect(s.queue).toHaveLength(before);
    expect(s.ratings.a).toEqual(['again', 'again', 'again']);
  });

  it("skipCurrent moves on without a rating and drops the item's cards still ahead", () => {
    let s = applyRating(base(), 'a', 'again');
    expect(s.queue).toEqual(['a', 'b', 'c', 'a']);
    s = skipCurrent(s, ['b', 'x']);
    expect(s.queue).toEqual(['a', 'b', 'c', 'a']);
    expect(s.index).toBe(2);
    expect(s.ratings.b).toBeUndefined();
    s = applyRating(s, 'c', 'good');
    s = skipCurrent(s, ['a']);
    expect(s.finishedAt).toBeDefined();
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
