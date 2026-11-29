import type { Card, ItemStatus } from './types';

/** An item is "known" once every card has a review interval of at least this many days. */
export const KNOWN_INTERVAL_DAYS = 21;
const DAY = 24 * 60 * 60 * 1000;

/** Derive the item-level status from its cards (FR→DJ and DJ→FR are reviewed separately). */
export function itemStatusFromCards(cards: Card[], now: number): ItemStatus {
  if (cards.length === 0) return 'new';
  const reviewed = cards.filter((c) => c.state !== 'new');
  if (reviewed.length === 0) return 'new';
  if (reviewed.some((c) => c.due <= now)) return 'due';
  const allKnown = cards.every(
    (c) =>
      c.state === 'review' &&
      c.lastReviewedAt !== undefined &&
      c.due - c.lastReviewedAt >= KNOWN_INTERVAL_DAYS * DAY,
  );
  return allKnown ? 'known' : 'learning';
}
