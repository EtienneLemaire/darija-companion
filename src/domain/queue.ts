import type { Card, Direction } from './types';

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
}

/**
 * Daily review queue (plan Phase 6):
 * 1. due cards first, oldest due first;
 * 2. then new cards up to the limit — at most one new card per item, so FR→DJ and DJ→FR of a
 *    fresh word never meet in the same session (the second would show the answer to the first);
 * 3. capped to the session size;
 * 4. regrouped by direction in runs of ~5, so the task style doesn't switch on every card.
 */
export function buildQueue(due: Card[], fresh: Card[], opts: QueueOptions): Card[] {
  const runLength = Math.max(1, opts.runLength ?? 5);
  const picked: Card[] = [];
  const seen = new Set<string>();

  for (const c of [...due].sort((a, b) => a.due - b.due || a.createdAt - b.createdAt)) {
    if (picked.length >= opts.sessionSize) break;
    if (seen.has(c.id)) continue;
    picked.push(c);
    seen.add(c.id);
  }

  const itemsInSession = new Set(picked.map((c) => c.itemId));
  let newTaken = 0;
  for (const c of fresh) {
    if (picked.length >= opts.sessionSize || newTaken >= opts.newLimit) break;
    if (seen.has(c.id) || itemsInSession.has(c.itemId)) continue;
    picked.push(c);
    seen.add(c.id);
    itemsInSession.add(c.itemId);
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
