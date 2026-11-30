import { db } from '../db';
import { newId } from '../../domain/ids';
import { BASE_DIRECTIONS } from '../../domain/schemas';
import { buildQueue } from '../../domain/queue';
import { itemStatusFromCards } from '../../domain/status';
import { clozeFor, type Cloze } from '../../domain/cloze';
import type { Card, Direction, Item, ItemStatus, Lesson, Rating, ReviewLog } from '../../domain/types';
import { scheduler, type IntervalPreview } from '../../scheduler';
import type { Mudari } from '../../domain/verbs';
import { settingsRepo } from './settings';
import { mudariOf } from './mudari';

const DAY = 24 * 60 * 60 * 1000;

function startOfDay(now: number): number {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function newCard(itemId: string, direction: Direction, now: number): Card {
  return {
    id: newId(),
    itemId,
    direction,
    state: 'new',
    due: now,
    reps: 0,
    lapses: 0,
    createdAt: now,
    updatedAt: now,
  };
}

/** Everything the review screen needs to show one card. */
export interface ReviewEntry {
  card: Card;
  item: Item;
  /** Most recent lesson the item was taught in ("Vu en Leçon 08"). */
  lesson?: Lesson;
  /** Cloze cards: the sentence with one word blanked out. */
  cloze?: Cloze;
  /** Verbs: the inaccompli at `howa` (muḍāriʿ), shown next to the headword: `kteb / ykteb`. */
  mudari?: Mudari;
}

export interface SessionPlan {
  cardIds: string[];
  /** New cards still available beyond today's limit (offered at the end, never automatic). */
  moreNewAvailable: number;
}

export interface RateResult {
  card: Card;
  log: ReviewLog;
  /** False in practice mode on a card that was not due: nothing was rescheduled. */
  scheduled: boolean;
}

/** True when a review counts for scheduling: the card is already in review and due, or anything outside practice. */
const isDue = (c: Card, now: number) => c.state !== 'new' && c.due <= now;

/**
 * Review cards: one per (item, direction). Scheduling goes through the `Scheduler` interface
 * (ts-fsrs today), so the algorithm can be swapped without touching this API or the UI.
 */
export const cardsRepo = {
  /** Make sure an item has its FR→DJ and DJ→FR cards (and a cloze card when asked). Safe to call repeatedly. */
  async ensureCards(itemId: string, now = Date.now(), opts: { cloze?: boolean } = {}): Promise<Card[]> {
    const existing = await db.cards.where('itemId').equals(itemId).toArray();
    const wanted: Direction[] = [...BASE_DIRECTIONS, ...(opts.cloze ? (['cloze'] as const) : [])];
    const created = wanted
      .filter((d) => !existing.some((c) => c.direction === d))
      .map((d) => newCard(itemId, d, now));
    if (created.length) await db.cards.bulkAdd(created);
    return [...existing, ...created];
  },

  /** Create the missing sentence-completion cards (called when the setting is switched on). */
  async ensureClozeCards(now = Date.now()): Promise<number> {
    const sentences = await db.items.where('type').equals('sentence').toArray();
    let n = 0;
    await db.transaction('rw', db.cards, async () => {
      for (const s of sentences) {
        if (!clozeFor(s, [])) continue;
        const has = await db.cards.where('[itemId+direction]').equals([s.id, 'cloze']).count();
        if (!has) {
          await db.cards.add(newCard(s.id, 'cloze', now));
          n++;
        }
      }
    });
    return n;
  },

  of(itemId: string): Promise<Card[]> {
    return db.cards.where('itemId').equals(itemId).toArray();
  },

  get(id: string): Promise<Card | undefined> {
    return db.cards.get(id);
  },

  /** Item status from its FR→DJ / DJ→FR cards (the optional cloze card doesn't change the library dot). */
  async statusOf(itemId: string, now = Date.now()): Promise<ItemStatus> {
    const cards = (await this.of(itemId)).filter((c) => c.direction !== 'cloze');
    return itemStatusFromCards(cards, now);
  },

  /** Status for many items at once (library lists). */
  async statusMap(itemIds: string[], now = Date.now()): Promise<Map<string, ItemStatus>> {
    const cards = itemIds.length ? await db.cards.where('itemId').anyOf(itemIds).toArray() : [];
    const byItem = new Map<string, Card[]>();
    for (const c of cards) {
      if (c.direction === 'cloze') continue;
      const list = byItem.get(c.itemId);
      if (list) list.push(c);
      else byItem.set(c.itemId, [c]);
    }
    return new Map(itemIds.map((id) => [id, itemStatusFromCards(byItem.get(id) ?? [], now)]));
  },

  /** Cards already in review whose due date has passed, oldest first. Archived items are skipped. */
  async dueCards(now = Date.now(), opts: { includeCloze?: boolean } = {}): Promise<Card[]> {
    const due = await db.cards
      .where('due')
      .belowOrEqual(now)
      .filter((c) => c.state !== 'new' && (opts.includeCloze || c.direction !== 'cloze'))
      .toArray();
    const items = await db.items.bulkGet(due.map((c) => c.itemId));
    return due.filter((_, i) => items[i] && items[i]!.archivedAt === undefined);
  },

  /** Never-reviewed cards, oldest first. */
  async newCards(opts: { includeCloze?: boolean } = {}): Promise<Card[]> {
    const fresh = (await db.cards.where('state').equals('new').sortBy('createdAt')).filter(
      (c) => opts.includeCloze || c.direction !== 'cloze',
    );
    const items = await db.items.bulkGet(fresh.map((c) => c.itemId));
    return fresh.filter((_, i) => items[i] && items[i]!.archivedAt === undefined);
  },

  async countDue(now = Date.now()): Promise<number> {
    const { enableCloze } = await settingsRepo.get();
    return (await this.dueCards(now, { includeCloze: enableCloze })).length;
  },

  async countNew(): Promise<number> {
    const { enableCloze } = await settingsRepo.get();
    return (await this.newCards({ includeCloze: enableCloze })).length;
  },

  /** New cards introduced today (first rating outside practice mode). */
  async introducedToday(now = Date.now()): Promise<number> {
    const logs = await db.reviewLog
      .where('reviewedAt')
      .between(startOfDay(now), startOfDay(now) + DAY, true, false)
      .toArray();
    return new Set(logs.filter((l) => l.previousState === 'new' && !l.practice).map((l) => l.cardId)).size;
  },

  /** What today's session will contain: due first, then new up to the daily limit. */
  async todayCounts(now = Date.now()): Promise<{ due: number; newToday: number; freshTotal: number }> {
    const settings = await settingsRepo.get();
    const [due, fresh, introduced] = await Promise.all([
      this.dueCards(now, { includeCloze: settings.enableCloze }),
      this.newCards({ includeCloze: settings.enableCloze }),
      this.introducedToday(now),
    ]);
    const freshItems = new Set(fresh.map((c) => c.itemId)).size;
    const newToday = Math.min(Math.max(0, settings.dailyNewLimit - introduced), freshItems);
    return { due: due.length, newToday, freshTotal: freshItems };
  },

  /**
   * Plan a session.
   * - default: due cards, then new ones up to what is left of the daily limit;
   * - `extraNew`: only N new cards, beyond the daily limit (the learner asked for them);
   * - `categoryId`: practice on a situation's items (due ones are rated normally, the others don't move).
   */
  async planSession(
    opts: { now?: number; extraNew?: number; categoryId?: string; excludeCardIds?: string[] } = {},
  ): Promise<SessionPlan> {
    const now = opts.now ?? Date.now();
    const settings = await settingsRepo.get();
    const includeCloze = settings.enableCloze;
    const exclude = new Set(opts.excludeCardIds ?? []);

    if (opts.categoryId) {
      const itemIds = (await db.itemCategories.where('categoryId').equals(opts.categoryId).toArray()).map(
        (l) => l.itemId,
      );
      const items = (await db.items.bulkGet(itemIds)).filter(
        (i): i is Item => !!i && i.archivedAt === undefined,
      );
      const cards = (
        await db.cards
          .where('itemId')
          .anyOf(items.map((i) => i.id))
          .toArray()
      ).filter((c) => (includeCloze || c.direction !== 'cloze') && !exclude.has(c.id));
      const due = cards.filter((c) => isDue(c, now));
      // Not-due cards: least recently seen first, one per item.
      const rest = cards
        .filter((c) => !isDue(c, now))
        .sort((a, b) => (a.lastReviewedAt ?? 0) - (b.lastReviewedAt ?? 0) || a.createdAt - b.createdAt);
      const queue = buildQueue(due, rest, {
        newLimit: settings.sessionSize,
        sessionSize: settings.sessionSize,
      });
      return { cardIds: queue.map((c) => c.id), moreNewAvailable: 0 };
    }

    const [due, fresh, introduced] = await Promise.all([
      opts.extraNew ? Promise.resolve([]) : this.dueCards(now, { includeCloze }),
      this.newCards({ includeCloze }),
      this.introducedToday(now),
    ]);
    const freshLeft = fresh.filter((c) => !exclude.has(c.id));
    const newLimit = opts.extraNew ?? Math.max(0, settings.dailyNewLimit - introduced);
    const queue = buildQueue(
      due.filter((c) => !exclude.has(c.id)),
      freshLeft,
      { newLimit, sessionSize: opts.extraNew ?? settings.sessionSize },
    );
    const inQueue = new Set(queue.map((c) => c.itemId));
    const moreNewAvailable = new Set(freshLeft.filter((c) => !inQueue.has(c.itemId)).map((c) => c.itemId))
      .size;
    return { cardIds: queue.map((c) => c.id), moreNewAvailable };
  },

  /** Card + item + lesson context for the review screen. */
  async reviewEntry(cardId: string): Promise<ReviewEntry | undefined> {
    const card = await db.cards.get(cardId);
    if (!card) return undefined;
    const item = await db.items.get(card.itemId);
    if (!item) return undefined;
    const links = await db.lessonItems.where('itemId').equals(item.id).toArray();
    const lessons = (await db.lessons.bulkGet(links.map((l) => l.lessonId))).filter((l): l is Lesson => !!l);
    lessons.sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number);
    let cloze: Cloze | undefined;
    if (card.direction === 'cloze') {
      const used = await db.links
        .where('fromId')
        .equals(item.id)
        .filter((l) => l.kind === 'example')
        .toArray();
      const usedItems = (await db.items.bulkGet(used.map((l) => l.toId))).filter((i): i is Item => !!i);
      cloze = clozeFor(
        item,
        usedItems.map((u) => u.darijaLatin),
      );
    }
    const mudari = item.type === 'verb' ? (await mudariOf([item.id])).get(item.id) : undefined;
    return { card, item, lesson: lessons[0], cloze, mudari };
  },

  /** Interval each rating would give, for the buttons ("1 j / 3 j / 8 j"). */
  async preview(cardId: string, now = Date.now()): Promise<Record<Rating, IntervalPreview> | undefined> {
    const card = await db.cards.get(cardId);
    return card ? scheduler.preview(card, now) : undefined;
  },

  /**
   * Record a rating. Written immediately, so a session interrupted by the app being killed
   * loses nothing. In practice mode a card that was not due is only logged, not rescheduled.
   */
  async rate(
    cardId: string,
    rating: Rating,
    opts: { now?: number; elapsedMs?: number; practice?: boolean } = {},
  ): Promise<RateResult> {
    const now = opts.now ?? Date.now();
    let result!: RateResult;
    await db.transaction('rw', db.cards, db.reviewLog, async () => {
      const card = await db.cards.get(cardId);
      if (!card) throw new Error(`Carte introuvable : ${cardId}`);
      const practiceOnly = !!opts.practice && !isDue(card, now);
      const log: ReviewLog = {
        id: newId(),
        cardId,
        itemId: card.itemId,
        rating,
        reviewedAt: now,
        elapsedMs: opts.elapsedMs !== undefined ? Math.max(0, Math.round(opts.elapsedMs)) : undefined,
        previousState: card.state,
        practice: practiceOnly || undefined,
      };
      let next = card;
      if (!practiceOnly) {
        next = { ...card, ...scheduler.rate(card, rating, now), updatedAt: now };
        await db.cards.put(next);
      }
      await db.reviewLog.add(log);
      result = { card: next, log, scheduled: !practiceOnly };
    });
    return result;
  },

  /** Forget the review state of an item (spec §6: easy to reset). Review history is kept. */
  async reset(itemId: string, now = Date.now()): Promise<void> {
    await db.cards
      .where('itemId')
      .equals(itemId)
      .modify((c) => {
        c.state = 'new';
        c.due = now;
        c.reps = 0;
        c.lapses = 0;
        delete c.lastReviewedAt;
        delete c.schedulerState;
        c.updatedAt = now;
      });
  },

  /** Days (Mon=0 … Sun=6) of the week starting at `weekStart` with at least one review. */
  async reviewDaysOfWeek(weekStart: Date): Promise<boolean[]> {
    const start = weekStart.getTime();
    const end = start + 7 * DAY;
    const logs = await db.reviewLog.where('reviewedAt').between(start, end, true, false).toArray();
    const days = Array<boolean>(7).fill(false);
    for (const l of logs) {
      const d = new Date(l.reviewedAt);
      days[(d.getDay() + 6) % 7] = true;
    }
    return days;
  },

  async reviewCount(itemId: string): Promise<number> {
    return db.reviewLog
      .where('cardId')
      .anyOf((await this.of(itemId)).map((c) => c.id))
      .count();
  },
};
