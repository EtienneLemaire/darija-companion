import type { Card, Direction, ItemType } from './types';

/** Time estimate for a review: ~30 s per card (Home hero, Fin de séance › Demain). */
export const SECONDS_PER_CARD = 30;

export function estimateMinutes(cards: number): number {
  return Math.max(1, Math.round((cards * SECONDS_PER_CARD) / 60));
}

export interface QueueOptions {
  /** New cards allowed in this session (daily limit minus those already introduced today). */
  newLimit: number;
  /** Maximum cards in the session. */
  sessionSize: number;
  /** Cards of the same direction shown in a row before switching task style (spec §6). */
  runLength?: number;
  /**
   * Balance the new cards by item type (REVIEW_V4_PLAN.md §1): words and verbs at `VERB_SHARE`,
   * sentences once no word or verb is left. Without it, new cards keep the order given.
   */
  newMix?: NewMix;
}

/** Share of verbs among the new words and verbs of a day (REVIEW_V4_PLAN.md §1). */
export const VERB_SHARE = 0.2;

export interface NewMix {
  /** Item id → type, for every card of `fresh`. */
  typeOf: Map<string, ItemType>;
  /** New words / verbs already introduced today (first rating outside practice). */
  introduced: { word: number; verb: number };
}

/** True when the next new card should be a verb, given the words and verbs introduced so far. */
export function verbTurn(words: number, verbs: number): boolean {
  return verbs < Math.round(VERB_SHARE * (words + verbs + 1));
}

const DAY = 24 * 60 * 60 * 1000;

/** A new item starts with this direction: recognising a word (Darija → French) before producing it. */
export const FIRST_DIRECTION: Direction = 'dj_fr';

/**
 * The FR→DJ card of an item is introduced once its DJ→FR card holds an interval of at least this many
 * days: in practice, after a second successful review on a later day ("Su" → 2 days, "Su" again → ~11).
 */
export const REVERSE_AFTER_DAYS = 4;

/** True when the DJ→FR card is learnt well enough for the FR→DJ card to start. */
export function reverseReady(first: Card): boolean {
  return (
    first.state === 'review' &&
    first.lastReviewedAt !== undefined &&
    first.due - first.lastReviewedAt >= REVERSE_AFTER_DAYS * DAY
  );
}

/** How recent an item is, for the order of new cards. */
export interface ItemRecency {
  /**
   * Date (YYYY-MM-DD) of the latest lesson the item belongs to, else of the day it was added;
   * '' (oldest of all) for an item of the Vocabulaire de départ outside any lesson.
   */
  day: string;
  createdAt: number;
}

const DIRECTION_ORDER: Record<Direction, number> = { dj_fr: 0, fr_dj: 1, cloze: 2 };

/**
 * New cards that may be introduced, best first (REVIEW_V3_PLAN.md):
 * - one direction at a time: DJ→FR first, FR→DJ once the DJ→FR card is learnt (`reverseReady`);
 *   cloze cards (opt-in) are not held back;
 * - first the FR→DJ cards of words already being learnt (finish a word before starting another),
 *   then the newest items: latest lesson, else latest day added; ties newest first.
 * `cardsByItem` holds every card of the items of `fresh`.
 */
export function eligibleNewCards(
  fresh: Card[],
  cardsByItem: Map<string, Card[]>,
  recency: Map<string, ItemRecency>,
): Card[] {
  const firstOf = (c: Card) => cardsByItem.get(c.itemId)?.find((x) => x.direction === FIRST_DIRECTION);
  const continues = new Set<string>();
  const out = fresh.filter((c) => {
    if (c.direction !== 'fr_dj') return true;
    const first = firstOf(c);
    if (!first) return true;
    if (!reverseReady(first)) return false;
    continues.add(c.id);
    return true;
  });
  const none: ItemRecency = { day: '', createdAt: 0 };
  return out.sort((a, b) => {
    const ca = continues.has(a.id) ? 0 : 1;
    const cb = continues.has(b.id) ? 0 : 1;
    if (ca !== cb) return ca - cb;
    const ra = recency.get(a.itemId) ?? none;
    const rb = recency.get(b.itemId) ?? none;
    return (
      rb.day.localeCompare(ra.day) ||
      rb.createdAt - ra.createdAt ||
      a.itemId.localeCompare(b.itemId) ||
      DIRECTION_ORDER[a.direction] - DIRECTION_ORDER[b.direction]
    );
  });
}

/**
 * One direction of a word per day: a card waits until tomorrow when another card of its item was
 * already reviewed today. `seenToday`: item id → ids of its cards rated today.
 */
export function withoutSiblingsSeenToday<T extends { id: string; itemId: string }>(
  cards: T[],
  seenToday: Map<string, Set<string>>,
): T[] {
  return cards.filter((c) => {
    const seen = seenToday.get(c.itemId);
    return !seen || [...seen].every((id) => id === c.id);
  });
}

/**
 * Daily review queue (plan Phase 6, REVIEW_V3_PLAN.md):
 * 1. due cards first, oldest due first;
 * 2. then new cards up to the limit, in the order given; with `newMix`, ~80 % words / 20 % verbs
 *    (each type in the order given, the other type when one runs out), sentences after both;
 * 3. at most one card per item, due or new, so FR→DJ and DJ→FR of a word never meet in the same
 *    session (the second would show the answer to the first); the other waits for another day;
 * 4. capped to the session size;
 * 5. regrouped by direction in runs of ~5, so the task style doesn't switch on every card.
 */
export function buildQueue(due: Card[], fresh: Card[], opts: QueueOptions): Card[] {
  const runLength = Math.max(1, opts.runLength ?? 5);
  const picked: Card[] = [];
  const seen = new Set<string>();
  const itemsInSession = new Set<string>();

  for (const c of [...due].sort((a, b) => a.due - b.due || a.createdAt - b.createdAt)) {
    if (picked.length >= opts.sessionSize) break;
    if (seen.has(c.id) || itemsInSession.has(c.itemId)) continue;
    picked.push(c);
    seen.add(c.id);
    itemsInSession.add(c.itemId);
  }

  const free = (c: Card) => !seen.has(c.id) && !itemsInSession.has(c.itemId);
  const take = (c: Card) => {
    picked.push(c);
    seen.add(c.id);
    itemsInSession.add(c.itemId);
  };
  const room = (taken: number) => picked.length < opts.sessionSize && taken < opts.newLimit;

  let newTaken = 0;
  if (!opts.newMix) {
    for (const c of fresh) {
      if (!room(newTaken)) break;
      if (!free(c)) continue;
      take(c);
      newTaken++;
    }
    return groupByDirection(picked, runLength);
  }

  const { typeOf, introduced } = opts.newMix;
  type Lane = 'word' | 'verb' | 'sentence';
  const lanes: Record<Lane, Card[]> = { word: [], verb: [], sentence: [] };
  for (const c of fresh) lanes[typeOf.get(c.itemId) ?? 'word'].push(c);
  const pos: Record<Lane, number> = { word: 0, verb: 0, sentence: 0 };
  const nextIn = (lane: Lane): Card | undefined => {
    const list = lanes[lane];
    while (pos[lane] < list.length && !free(list[pos[lane]])) pos[lane]++;
    return list[pos[lane]];
  };
  const count = { ...introduced };
  while (room(newTaken)) {
    const order: Lane[] = verbTurn(count.word, count.verb)
      ? ['verb', 'word', 'sentence']
      : ['word', 'verb', 'sentence'];
    const lane = order.find((l) => nextIn(l));
    if (!lane) break;
    take(nextIn(lane)!);
    if (lane !== 'sentence') count[lane]++;
    newTaken++;
  }

  return groupByDirection(picked, runLength);
}

/**
 * Stable regrouping into runs of one direction. The next run always starts with the
 * highest-priority remaining card, so due cards still come before new ones overall.
 */
export function groupByDirection<T extends { direction: Direction }>(cards: T[], runLength = 5): T[] {
  const queues = new Map<Direction, Array<{ card: T; index: number }>>();
  cards.forEach((card, index) => {
    const q = queues.get(card.direction) ?? [];
    q.push({ card, index });
    queues.set(card.direction, q);
  });
  const out: T[] = [];
  while (out.length < cards.length) {
    let best: Direction | undefined;
    for (const [dir, q] of queues) {
      if (q.length && (best === undefined || q[0].index < queues.get(best)![0].index)) best = dir;
    }
    const q = queues.get(best!)!;
    for (const { card } of q.splice(0, runLength)) out.push(card);
  }
  return out;
}
