import { db } from '../db';
import { newId } from '../../domain/ids';
import { BASE_DIRECTIONS } from '../../domain/schemas';
import {
  buildQueue,
  eligibleNewCards,
  groupByDirection,
  withoutSiblingsSeenToday,
  type ItemRecency,
} from '../../domain/queue';
import { todayIso } from '../../domain/dates';
import { itemStatusFromCards } from '../../domain/status';
import { clozeFor, type Cloze } from '../../domain/cloze';
import type {
  Card,
  Direction,
  Item,
  ItemStatus,
  ItemType,
  Lesson,
  Rating,
  ReviewLog,
} from '../../domain/types';
import { scheduler, type IntervalPreview } from '../../scheduler';
import { verbHeadword, type Mudari } from '../../domain/verbs';
import type { AcceptedAnswer } from '../../domain/answerCheck';
import { settingsRepo } from './settings';
import { mudariOf } from './mudari';
import { getStarterMeta } from './starterMeta';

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
  /** First lesson the item was taught in ("4 oublis depuis la Leçon 06"). */
  firstLesson?: Lesson;
  /** Cloze cards: the sentence with one word blanked out. */
  cloze?: Cloze;
  /** Verbs: the inaccompli at `howa` (muḍāriʿ), shown next to the headword: `kteb / ykteb`. */
  mudari?: Mudari;
  /**
   * Accepted Latin answers for a typed answer (REVIEW_V2_PLAN.md §2.2), main first: the Darija
   * (verbs: `kteb / ykteb`, then `kteb`), then the variants; a cloze card: the missing word only.
   */
  answers: AcceptedAnswer[];
  /**
   * Words and verbs: the live sentences linked to the item ("Mots et verbes utilisés"), for the
   * "Dans une phrase" block after the reveal (REVIEW_V4_PLAN.md §2). Empty for sentence cards.
   */
  examples: Item[];
}

export interface SessionPlan {
  cardIds: string[];
  /** New cards still available beyond today's limit (offered at the end, never automatic). */
  moreNewAvailable: number;
}

export interface RateResult {
  card: Card;
  log: ReviewLog;
  /** False in practice mode on a card that was not due (or with `noSchedule`): nothing was rescheduled. */
  scheduled: boolean;
  /** The card before the rating (the leech check compares lapses). */
  before: Card;
}

const MISTAKE_WINDOW_DAYS = 7;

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

  /**
   * Never-reviewed cards that may be introduced now, best first (`eligibleNewCards`): DJ→FR before
   * FR→DJ, the second direction of words already being learnt first, then the newest items.
   */
  async newCards(opts: { includeCloze?: boolean } = {}): Promise<Card[]> {
    return (await this.newCardsTyped(opts)).cards;
  },

  /** `newCards`, with the type of their items (the word / verb split of `planSession`). */
  async newCardsTyped(
    opts: { includeCloze?: boolean } = {},
  ): Promise<{ cards: Card[]; typeOf: Map<string, ItemType> }> {
    const all = (await db.cards.where('state').equals('new').toArray()).filter(
      (c) => opts.includeCloze || c.direction !== 'cloze',
    );
    const itemIds = [...new Set(all.map((c) => c.itemId))];
    if (!itemIds.length) return { cards: [], typeOf: new Map() };
    const [items, siblings, links, starter] = await Promise.all([
      db.items.bulkGet(itemIds),
      db.cards.where('itemId').anyOf(itemIds).toArray(),
      db.lessonItems.where('itemId').anyOf(itemIds).toArray(),
      getStarterMeta(),
    ]);
    // Vocabulaire de départ: after the learner's own items, unless put in a lesson since.
    const fromStarter = new Set(starter?.itemIds ?? []);
    const live = new Map(itemIds.map((id, i) => [id, items[i]]));
    const fresh = all.filter((c) => {
      const item = live.get(c.itemId);
      return item && item.archivedAt === undefined;
    });
    const cardsByItem = new Map<string, Card[]>();
    for (const c of siblings) cardsByItem.set(c.itemId, [...(cardsByItem.get(c.itemId) ?? []), c]);
    const lessons = await db.lessons.bulkGet([...new Set(links.map((l) => l.lessonId))]);
    const lessonDate = new Map(lessons.filter((l): l is Lesson => !!l).map((l) => [l.id, l.date]));
    const latestLesson = new Map<string, string>();
    for (const l of links) {
      const date = lessonDate.get(l.lessonId);
      if (date && date > (latestLesson.get(l.itemId) ?? '')) latestLesson.set(l.itemId, date);
    }
    const recency = new Map<string, ItemRecency>();
    const typeOf = new Map<string, ItemType>();
    for (const [id, item] of live) {
      if (!item) continue;
      recency.set(id, {
        day: latestLesson.get(id) ?? (fromStarter.has(id) ? '' : todayIso(new Date(item.createdAt))),
        createdAt: item.createdAt,
      });
      typeOf.set(id, item.type);
    }
    return { cards: eligibleNewCards(fresh, cardsByItem, recency), typeOf };
  },

  /** Item id → ids of its cards rated today (practice included): one direction of a word per day. */
  async seenToday(now = Date.now()): Promise<Map<string, Set<string>>> {
    const logs = await db.reviewLog
      .where('reviewedAt')
      .between(startOfDay(now), startOfDay(now) + DAY, true, false)
      .toArray();
    const out = new Map<string, Set<string>>();
    for (const l of logs) out.set(l.itemId, (out.get(l.itemId) ?? new Set()).add(l.cardId));
    return out;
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

  /** New cards introduced today, by item type (practice excluded): the word / verb split goes on. */
  async introducedTodayByType(now = Date.now()): Promise<Record<ItemType, number>> {
    const logs = await db.reviewLog
      .where('reviewedAt')
      .between(startOfDay(now), startOfDay(now) + DAY, true, false)
      .filter((l) => l.previousState === 'new' && !l.practice)
      .toArray();
    const cardItem = new Map(logs.map((l) => [l.cardId, l.itemId]));
    const itemIds = [...new Set(cardItem.values())];
    const items = await db.items.bulkGet(itemIds);
    const typeOf = new Map(itemIds.map((id, i) => [id, items[i]?.type]));
    const out: Record<ItemType, number> = { word: 0, verb: 0, sentence: 0 };
    for (const itemId of cardItem.values()) {
      const type = typeOf.get(itemId);
      if (type) out[type]++;
    }
    return out;
  },

  /** What today's session will contain: due first, then new up to the daily limit. */
  async todayCounts(now = Date.now()): Promise<{ due: number; newToday: number; freshTotal: number }> {
    const settings = await settingsRepo.get();
    const [due, fresh, introduced, seen] = await Promise.all([
      this.dueCards(now, { includeCloze: settings.enableCloze }),
      this.newCards({ includeCloze: settings.enableCloze }),
      this.introducedToday(now),
      this.seenToday(now),
    ]);
    const dueItems = new Set(withoutSiblingsSeenToday(due, seen).map((c) => c.itemId));
    const freshItems = new Set(
      withoutSiblingsSeenToday(fresh, seen)
        .filter((c) => !dueItems.has(c.itemId))
        .map((c) => c.itemId),
    ).size;
    const newToday = Math.min(Math.max(0, settings.dailyNewLimit - introduced), freshItems);
    return { due: dueItems.size, newToday, freshTotal: freshItems };
  },

  /**
   * Plan a session.
   * - default: due cards, then new ones up to what is left of the daily limit;
   * - `extraNew`: only N new cards, beyond the daily limit (the learner asked for them);
   * - `categoryId`: practice on a situation's items (due ones are rated normally, the others don't move).
   */
  async planSession(
    opts: {
      now?: number;
      extraNew?: number;
      categoryId?: string;
      excludeCardIds?: string[];
      /** "Revoir mes erreurs": cards missed this week (never rescheduled when rated). */
      mistakes?: boolean;
    } = {},
  ): Promise<SessionPlan> {
    const now = opts.now ?? Date.now();
    const settings = await settingsRepo.get();
    const includeCloze = settings.enableCloze;
    const exclude = new Set(opts.excludeCardIds ?? []);

    if (opts.mistakes) {
      const cards = (await this.mistakeCards(now)).filter((c) => !exclude.has(c.id));
      return {
        cardIds: groupByDirection(cards.slice(0, settings.sessionSize)).map((c) => c.id),
        moreNewAvailable: 0,
      };
    }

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

    const [due, fresh, introduced, byType, seen] = await Promise.all([
      opts.extraNew ? Promise.resolve([]) : this.dueCards(now, { includeCloze }),
      this.newCardsTyped({ includeCloze }),
      this.introducedToday(now),
      this.introducedTodayByType(now),
      this.seenToday(now),
    ]);
    const freshLeft = withoutSiblingsSeenToday(fresh.cards, seen).filter((c) => !exclude.has(c.id));
    const newLimit = opts.extraNew ?? Math.max(0, settings.dailyNewLimit - introduced);
    const queue = buildQueue(
      withoutSiblingsSeenToday(due, seen).filter((c) => !exclude.has(c.id)),
      freshLeft,
      {
        newLimit,
        sessionSize: opts.extraNew ?? settings.sessionSize,
        // REVIEW_V4_PLAN.md §1: ~80 % words / 20 % verbs, continuing today's split; sentences after.
        newMix: { typeOf: fresh.typeOf, introduced: { word: byType.word, verb: byType.verb } },
      },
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
    let answers: AcceptedAnswer[];
    if (card.direction === 'cloze' && cloze) answers = [{ text: cloze.answer }];
    else {
      const main = [verbHeadword(item.darijaLatin, mudari), item.darijaLatin];
      const variants = await db.variants.where('itemId').equals(item.id).sortBy('createdAt');
      const seen = new Set<string>();
      answers = [
        ...main.map((text) => ({ text })),
        ...variants.map((v) => ({ text: v.darijaLatin, variant: true })),
      ].filter((a) => !seen.has(a.text) && !!seen.add(a.text));
    }
    let examples: Item[] = [];
    if (item.type !== 'sentence') {
      const linksTo = await db.links
        .where('toId')
        .equals(item.id)
        .filter((l) => l.kind === 'example')
        .toArray();
      examples = (await db.items.bulkGet(linksTo.map((l) => l.fromId))).filter(
        (i): i is Item => !!i && i.archivedAt === undefined,
      );
    }
    return {
      card,
      item,
      lesson: lessons[0],
      firstLesson: lessons[lessons.length - 1],
      cloze,
      mudari,
      answers,
      examples,
    };
  },

  /** Interval each rating would give, for the buttons ("1 j / 3 j / 8 j"). */
  async preview(cardId: string, now = Date.now()): Promise<Record<Rating, IntervalPreview> | undefined> {
    const card = await db.cards.get(cardId);
    return card ? scheduler.preview(card, now) : undefined;
  },

  /**
   * Record a rating. Written immediately, so a session interrupted by the app being killed
   * loses nothing. In practice mode a card that was not due is only logged, not rescheduled;
   * with `noSchedule` ("Revoir mes erreurs") no card is ever rescheduled, even a due one.
   * `hinted`: rated after the review hint (kept in the log).
   */
  async rate(
    cardId: string,
    rating: Rating,
    opts: {
      now?: number;
      elapsedMs?: number;
      practice?: boolean;
      noSchedule?: boolean;
      hinted?: boolean;
    } = {},
  ): Promise<RateResult> {
    const now = opts.now ?? Date.now();
    let result!: RateResult;
    await db.transaction('rw', db.cards, db.reviewLog, async () => {
      const card = await db.cards.get(cardId);
      if (!card) throw new Error(`Carte introuvable : ${cardId}`);
      const practiceOnly = !!opts.noSchedule || (!!opts.practice && !isDue(card, now));
      const log: ReviewLog = {
        id: newId(),
        cardId,
        itemId: card.itemId,
        rating,
        reviewedAt: now,
        elapsedMs: opts.elapsedMs !== undefined ? Math.max(0, Math.round(opts.elapsedMs)) : undefined,
        previousState: card.state,
        practice: practiceOnly || undefined,
        hinted: opts.hinted || undefined,
      };
      let next = card;
      if (!practiceOnly) {
        next = { ...card, ...scheduler.rate(card, rating, now), updatedAt: now };
        await db.cards.put(next);
      }
      await db.reviewLog.add(log);
      result = { card: next, log, scheduled: !practiceOnly, before: card };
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

  /**
   * "Mettre en pause" (REVIEW_V2_PLAN.md §4.2): the card won't come back before `until`. Only `due`
   * and `updatedAt` change: the FSRS state is untouched and no review is logged.
   */
  async pauseUntil(cardId: string, until: number, now = Date.now()): Promise<void> {
    await db.cards.update(cardId, { due: until, updatedAt: now });
  },

  /**
   * "Revoir mes erreurs": cards with at least one rating "Oublié" or "Hésité" in the last 7 days,
   * outside practice (so a mistakes session never feeds the next one). Most misses first, then the
   * most recent. Archived items skipped; cloze cards only when enabled.
   */
  async mistakeCards(now = Date.now()): Promise<Card[]> {
    const { enableCloze } = await settingsRepo.get();
    const logs = await db.reviewLog
      .where('reviewedAt')
      .between(now - MISTAKE_WINDOW_DAYS * DAY, now, true, true)
      .filter((l) => !l.practice && (l.rating === 'again' || l.rating === 'hard'))
      .toArray();
    const misses = new Map<string, { n: number; last: number }>();
    for (const l of logs) {
      const m = misses.get(l.cardId) ?? { n: 0, last: 0 };
      misses.set(l.cardId, { n: m.n + 1, last: Math.max(m.last, l.reviewedAt) });
    }
    const cards = (await db.cards.bulkGet([...misses.keys()])).filter(
      (c): c is Card => !!c && (enableCloze || c.direction !== 'cloze'),
    );
    const items = await db.items.bulkGet(cards.map((c) => c.itemId));
    return cards
      .filter((_, i) => items[i] && items[i]!.archivedAt === undefined)
      .sort((a, b) => {
        const ma = misses.get(a.id)!;
        const mb = misses.get(b.id)!;
        return mb.n - ma.n || mb.last - ma.last;
      });
  },

  async countMistakes(now = Date.now()): Promise<number> {
    return (await this.mistakeCards(now)).length;
  },

  /**
   * Tomorrow's load (Fin de séance › Demain): cards due before the end of tomorrow, plus the new
   * cards the daily limit will let in.
   */
  async forecast(now = Date.now()): Promise<{ cards: number }> {
    const settings = await settingsRepo.get();
    const d = new Date(now);
    const endOfTomorrow = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 2).getTime();
    const [due, fresh] = await Promise.all([
      this.dueCards(endOfTomorrow - 1, { includeCloze: settings.enableCloze }),
      this.newCards({ includeCloze: settings.enableCloze }),
    ]);
    // One card per item a day: due siblings count once.
    const dueItems = new Set(due.map((c) => c.itemId));
    const freshItems = new Set(fresh.filter((c) => !dueItems.has(c.itemId)).map((c) => c.itemId)).size;
    return { cards: dueItems.size + Math.min(settings.dailyNewLimit, freshItems) };
  },

  /**
   * One flag per day for `days` days from `from` (local midnight): at least one rating that day,
   * practice included (practice is practice too).
   */
  async reviewDays(from: Date, days: number): Promise<boolean[]> {
    const bounds = Array.from({ length: days + 1 }, (_, i) =>
      new Date(from.getFullYear(), from.getMonth(), from.getDate() + i).getTime(),
    );
    const logs = await db.reviewLog
      .where('reviewedAt')
      .between(bounds[0], bounds[days], true, false)
      .toArray();
    const out = Array<boolean>(days).fill(false);
    for (const l of logs) {
      const i = bounds.findIndex((b, k) => k < days && l.reviewedAt >= b && l.reviewedAt < bounds[k + 1]);
      if (i >= 0) out[i] = true;
    }
    return out;
  },

  /** Days (Mon=0 … Sun=6) of the week starting at `weekStart` with at least one review. */
  reviewDaysOfWeek(weekStart: Date): Promise<boolean[]> {
    return this.reviewDays(weekStart, 7);
  },

  async reviewCount(itemId: string): Promise<number> {
    return db.reviewLog
      .where('cardId')
      .anyOf((await this.of(itemId)).map((c) => c.id))
      .count();
  },
};
