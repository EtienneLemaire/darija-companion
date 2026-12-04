import { describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { cardsRepo, categoriesRepo, itemsRepo, lessonsRepo, settingsRepo, toAskRepo } from '../../src/data';

const DAY = 86_400_000;
const NOW = new Date(2026, 10, 28, 9).getTime();
const word = (french: string, darijaLatin: string, extra = {}) => ({
  type: 'word' as const,
  french,
  darijaLatin,
  ...extra,
});

async function words(n: number) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(await itemsRepo.create(word(`mot ${i}`, `kalma${i}`)));
  return out;
}

describe('cardsRepo — rating and scheduling', () => {
  it('rates a card: scheduling and the review log are written together', async () => {
    const [w] = await words(1);
    const [c] = await cardsRepo.of(w.id);
    const r = await cardsRepo.rate(c.id, 'good', { now: NOW, elapsedMs: 4200 });
    expect(r.scheduled).toBe(true);
    const stored = (await cardsRepo.get(c.id))!;
    expect(stored.state).not.toBe('new');
    expect(stored.due).toBeGreaterThan(NOW);
    expect(stored.schedulerState).toBeDefined();
    const logs = await db.reviewLog.toArray();
    expect(logs).toEqual([
      expect.objectContaining({
        cardId: c.id,
        itemId: w.id,
        rating: 'good',
        previousState: 'new',
        elapsedMs: 4200,
      }),
    ]);
  });

  it('preview gives one interval per rating, matching what rate stores', async () => {
    const [w] = await words(1);
    const [c] = await cardsRepo.of(w.id);
    const p = (await cardsRepo.preview(c.id, NOW))!;
    const r = await cardsRepo.rate(c.id, 'easy', { now: NOW });
    expect(r.card.due).toBe(p.easy.due);
  });

  it('item status follows its cards and reset makes it new again (history kept)', async () => {
    const [w] = await words(1);
    for (const c of await cardsRepo.of(w.id)) await cardsRepo.rate(c.id, 'easy', { now: NOW });
    expect(await cardsRepo.statusOf(w.id, NOW + 1)).toBe('learning');
    expect(await cardsRepo.statusOf(w.id, NOW + 365 * DAY)).toBe('due');
    await cardsRepo.reset(w.id);
    expect(await cardsRepo.statusOf(w.id)).toBe('new');
    expect(await db.reviewLog.count()).toBe(2);
  });
});

describe('cardsRepo — sessions', () => {
  it('introduces new cards up to the daily limit, one direction per item', async () => {
    await settingsRepo.set({ dailyNewLimit: 3 });
    await words(5);
    const plan = await cardsRepo.planSession({ now: NOW });
    expect(plan.cardIds).toHaveLength(3);
    const cards = await Promise.all(plan.cardIds.map((id) => cardsRepo.get(id)));
    expect(new Set(cards.map((c) => c!.itemId)).size).toBe(3);
    expect(plan.moreNewAvailable).toBe(2);
  });

  it('counts new cards introduced today against the limit, and extraNew goes beyond it', async () => {
    await settingsRepo.set({ dailyNewLimit: 2 });
    await words(4);
    const first = await cardsRepo.planSession({ now: Date.now() });
    for (const id of first.cardIds) await cardsRepo.rate(id, 'good');
    expect(await cardsRepo.introducedToday()).toBe(2);
    const second = await cardsRepo.planSession();
    const newInSecond = (await Promise.all(second.cardIds.map((id) => cardsRepo.get(id)))).filter(
      (c) => c!.state === 'new',
    );
    expect(newInSecond).toHaveLength(0);
    const extra = await cardsRepo.planSession({ extraNew: 2 });
    expect(extra.cardIds).toHaveLength(2);
  });

  it('due cards come before new ones; archived items are skipped', async () => {
    await settingsRepo.set({ dailyNewLimit: 5 });
    const [a, b, c] = await words(3);
    for (const card of await cardsRepo.of(a.id))
      await cardsRepo.rate(card.id, 'good', { now: NOW - 30 * DAY });
    await itemsRepo.archive(c.id);
    const plan = await cardsRepo.planSession({ now: NOW });
    const planned = await Promise.all(plan.cardIds.map((id) => cardsRepo.get(id)));
    expect(planned[0]!.itemId).toBe(a.id);
    expect(planned.some((p) => p!.itemId === b.id)).toBe(true);
    expect(planned.some((p) => p!.itemId === c.id)).toBe(false);
  });

  it('practice mode on a situation does not reschedule cards that are not due', async () => {
    const cafe = (await categoriesRepo.situations()).find((s) => s.name === 'Au café')!;
    const atay = await itemsRepo.create(word('le thé', 'atay', { categoryIds: [cafe.id] }));
    await itemsRepo.create(word('la gare', 'lagar'));
    const [c1] = await cardsRepo.of(atay.id);
    await cardsRepo.rate(c1.id, 'easy', { now: NOW });
    const before = (await cardsRepo.get(c1.id))!;

    const plan = await cardsRepo.planSession({ categoryId: cafe.id, now: NOW + 1000 });
    const planned = await Promise.all(plan.cardIds.map((id) => cardsRepo.get(id)));
    expect(planned.every((p) => p!.itemId === atay.id)).toBe(true);

    const r = await cardsRepo.rate(c1.id, 'again', { now: NOW + 1000, practice: true });
    expect(r.scheduled).toBe(false);
    expect(await cardsRepo.get(c1.id)).toEqual(before);
    expect(r.log.practice).toBe(true);
  });
});

describe('cardsRepo — new cards and siblings (REVIEW_V3_PLAN.md)', () => {
  const dirOf = async (ids: string[]) =>
    Promise.all(ids.map(async (id) => (await cardsRepo.get(id))!.direction));

  it('a new word starts with DJ→FR; FR→DJ comes once DJ→FR is learnt, before brand-new words', async () => {
    await settingsRepo.set({ dailyNewLimit: 5 });
    const [a, b] = await words(2);
    const plan = await cardsRepo.planSession({ now: NOW });
    expect(await dirOf(plan.cardIds)).toEqual(['dj_fr', 'dj_fr']);

    // a's DJ→FR learnt (two good days ago, ~11-day interval): its FR→DJ comes first, then b.
    const aFirst = (await cardsRepo.of(a.id)).find((c) => c.direction === 'dj_fr')!;
    await db.cards.update(aFirst.id, { state: 'review', lastReviewedAt: NOW - 3 * DAY, due: NOW + 8 * DAY });
    const fresh = await cardsRepo.newCards();
    expect(fresh.map((c) => [c.itemId, c.direction])).toEqual([
      [a.id, 'fr_dj'],
      [b.id, 'dj_fr'],
    ]);
  });

  it('newest first: the latest lesson, else the day the item was added', async () => {
    const l1 = await lessonsRepo.create({ number: 1, title: 'Un', date: '2026-10-01', status: 'completed' });
    const l2 = await lessonsRepo.create({
      number: 2,
      title: 'Deux',
      date: '2026-11-20',
      status: 'completed',
    });
    const old = await itemsRepo.create(word('ancien', 'qdim'), { lessonId: l1.id });
    const recent = await itemsRepo.create(word('récent', 'jdid'), { lessonId: l2.id });
    // Added later but to an older lesson: the lesson's date counts.
    const backfilled = await itemsRepo.create(word('rattrapé', 'mn qbel'), { lessonId: l1.id });
    await db.items.update(backfilled.id, { createdAt: old.createdAt + 1000 });
    const order = (await cardsRepo.newCards()).map((c) => c.itemId);
    expect(order).toEqual([recent.id, backfilled.id, old.id]);
  });

  it('one direction of a word per day: a sibling of a card rated today waits for tomorrow', async () => {
    const [a] = await words(1);
    const now = Date.now();
    const [c1, c2] = await cardsRepo.of(a.id);
    await cardsRepo.rate(c1.id, 'good', { now });
    await db.cards.update(c2.id, { state: 'review', lastReviewedAt: now - 10 * DAY, due: now - DAY });
    const today = await cardsRepo.planSession({ now });
    expect(today.cardIds).not.toContain(c2.id);
    expect((await cardsRepo.todayCounts(now)).due).toBe(0);
    const tomorrow = await cardsRepo.planSession({ now: now + DAY });
    expect(tomorrow.cardIds).toContain(c2.id);
  });
});

describe('review v4 — word / verb split and "Dans une phrase" (REVIEW_V4_PLAN.md)', () => {
  const verb = (french: string, darijaLatin: string) => ({ type: 'verb' as const, french, darijaLatin });
  const typesOf = async (ids: string[]) =>
    Promise.all(ids.map(async (id) => (await db.items.get((await cardsRepo.get(id))!.itemId))!.type));

  it('introducedTodayByType counts first ratings by item type, practice excluded', async () => {
    const [w1, w2] = await words(2);
    const v = await itemsRepo.create(verb('écrire', 'kteb'));
    const now = Date.now();
    const first = async (id: string) => (await cardsRepo.of(id)).find((c) => c.direction === 'dj_fr')!;
    await cardsRepo.rate((await first(w1.id)).id, 'good', { now });
    await cardsRepo.rate((await first(v.id)).id, 'good', { now });
    // Practice on a card that isn't due: logged as practice, not an introduction.
    await cardsRepo.rate((await first(w2.id)).id, 'good', { now, practice: true });
    expect(await cardsRepo.introducedTodayByType(now)).toEqual({ word: 1, verb: 1, sentence: 0 });
  });

  it('a daily plan with a limit of 5 takes 4 words and 1 verb, the 3rd card a verb', async () => {
    await settingsRepo.set({ dailyNewLimit: 5 });
    const now = Date.now();
    // Verbs added first: by recency alone, the 6 newer words would fill the session.
    await itemsRepo.create(verb('écrire', 'kteb'));
    await itemsRepo.create(verb('comprendre', 'fhem'));
    await words(6);
    const plan = await cardsRepo.planSession({ now });
    expect(await typesOf(plan.cardIds)).toEqual(['word', 'word', 'verb', 'word', 'word']);

    // An extra session continues the same split: 5 more after 4 words + 1 verb → verb at the 3rd.
    for (const id of plan.cardIds) await cardsRepo.rate(id, 'good', { now });
    await words(3);
    const extra = await cardsRepo.planSession({ now, extraNew: 5 });
    expect(await typesOf(extra.cardIds)).toEqual(['word', 'word', 'verb', 'word', 'word']);
  });

  it('reviewEntry().examples: linked live sentences only, none for unlinked words or sentences', async () => {
    const flous = await itemsRepo.create(word("l'argent", 'l-flous'));
    const other = await itemsRepo.create(word('la gare', 'lagar'));
    const s1 = await itemsRepo.create({
      type: 'sentence',
      french: "Je n'ai pas d'argent.",
      darijaLatin: 'Ma 3ndich l-flous.',
      linkedItemIds: [flous.id],
    });
    const s2 = await itemsRepo.create({
      type: 'sentence',
      french: "Où est l'argent ?",
      darijaLatin: 'Fin l-flous?',
      linkedItemIds: [flous.id],
    });
    await itemsRepo.archive(s2.id);
    const [cw] = await cardsRepo.of(flous.id);
    expect((await cardsRepo.reviewEntry(cw.id))!.examples.map((e) => e.id)).toEqual([s1.id]);
    const [co] = await cardsRepo.of(other.id);
    expect((await cardsRepo.reviewEntry(co.id))!.examples).toEqual([]);
    const [cs] = await cardsRepo.of(s1.id);
    expect((await cardsRepo.reviewEntry(cs.id))!.examples).toEqual([]);
  });
});

describe('reviewEntry — verbs', () => {
  it('carries the inaccompli at howa (muḍāriʿ), when there is one', async () => {
    const kteb = await itemsRepo.create({
      type: 'verb',
      french: 'écrire',
      darijaLatin: 'kteb',
      darijaArabic: 'كتب',
      verbForms: [
        { tense: 'accompli', person: 'ana', darijaLatin: 'ktebt' },
        { tense: 'inaccompli', person: 'ana', darijaLatin: 'nkteb' },
        { tense: 'inaccompli', person: 'howa', darijaLatin: 'ykteb', darijaArabic: 'يكتب' },
      ],
    });
    const [c] = await cardsRepo.of(kteb.id);
    expect((await cardsRepo.reviewEntry(c.id))!.mudari).toEqual({ latin: 'ykteb', arabic: 'يكتب' });

    const fhem = await itemsRepo.create({ type: 'verb', french: 'comprendre', darijaLatin: 'fhem' });
    const [c2] = await cardsRepo.of(fhem.id);
    expect((await cardsRepo.reviewEntry(c2.id))!.mudari).toBeUndefined();
  });
});

describe('cloze cards', () => {
  it('are created only when the setting is on, and are excluded otherwise', async () => {
    const flous = await itemsRepo.create(word("l'argent", 'l-flous'));
    const s1 = await itemsRepo.create({
      type: 'sentence',
      french: "Je n'ai pas d'argent.",
      darijaLatin: 'Ma 3ndich l-flous.',
      linkedItemIds: [flous.id],
    });
    expect((await cardsRepo.of(s1.id)).map((c) => c.direction).sort()).toEqual(['dj_fr', 'fr_dj']);
    await settingsRepo.set({ enableCloze: true });
    expect(await cardsRepo.ensureClozeCards()).toBe(1);
    const s2 = await itemsRepo.create({
      type: 'sentence',
      french: "C'est trop cher",
      darijaLatin: 'Ghali bzzaf',
    });
    expect((await cardsRepo.of(s2.id)).some((c) => c.direction === 'cloze')).toBe(true);

    const cloze = (await cardsRepo.of(s1.id)).find((c) => c.direction === 'cloze')!;
    const entry = (await cardsRepo.reviewEntry(cloze.id))!;
    expect(entry.cloze).toEqual({ before: 'Ma 3ndich ', answer: 'l-flous', after: '.' });

    await settingsRepo.set({ enableCloze: false });
    const fresh = await cardsRepo.newCards();
    expect(fresh.some((c) => c.direction === 'cloze')).toBe(false);
  });
});

describe('review v2 — hint, leech, pause, mistakes, forecast, days', () => {
  async function learnt(darija = 'daba', lapses = 3) {
    const w = await itemsRepo.create(word('maintenant', darija));
    const [c] = await cardsRepo.of(w.id);
    await cardsRepo.rate(c.id, 'good', { now: NOW - 40 * DAY });
    await cardsRepo.rate(c.id, 'good', { now: NOW - 39 * DAY });
    await db.cards.update(c.id, { lapses, state: 'review' });
    return { w, c: (await cardsRepo.get(c.id))! };
  }

  it('writes hinted in the log', async () => {
    const [w] = await words(1);
    const [c] = await cardsRepo.of(w.id);
    const r = await cardsRepo.rate(c.id, 'hard', { now: NOW, hinted: true });
    expect(r.log.hinted).toBe(true);
    expect((await db.reviewLog.get(r.log.id))!.hinted).toBe(true);
  });

  it('lapses reach 4 on "Oublié" from review; never in practice on a card not due', async () => {
    const { c } = await learnt('daba', 3);
    const r = await cardsRepo.rate(c.id, 'again', { now: NOW });
    expect(r.scheduled).toBe(true);
    expect([r.before.lapses, r.card.lapses]).toEqual([3, 4]);
    // Relearning: "Oublié" again doesn't count a new lapse.
    const r2 = await cardsRepo.rate(c.id, 'again', { now: NOW + 60_000 });
    expect(r2.card.lapses).toBe(4);
    // Not due, practice: nothing scheduled, so no leech moment possible.
    const { c: c2 } = await learnt('bzzaf', 7);
    await db.cards.update(c2.id, { due: NOW + 10 * DAY });
    const p = await cardsRepo.rate(c2.id, 'again', { now: NOW, practice: true });
    expect(p.scheduled).toBe(false);
    expect(p.card.lapses).toBe(7);
  });

  it('pauseUntil moves due only: scheduler state kept, no review log', async () => {
    const { c } = await learnt();
    const logs = await db.reviewLog.count();
    await cardsRepo.pauseUntil(c.id, NOW + 5 * DAY, NOW);
    const after = (await cardsRepo.get(c.id))!;
    expect(after.due).toBe(NOW + 5 * DAY);
    expect(after.updatedAt).toBe(NOW);
    expect(after.schedulerState).toEqual(c.schedulerState);
    expect(after.lapses).toBe(c.lapses);
    expect(await db.reviewLog.count()).toBe(logs);
  });

  it('rate({ noSchedule }) on a due card leaves it due and logs practice', async () => {
    const { c } = await learnt();
    await db.cards.update(c.id, { due: NOW - DAY });
    const before = (await cardsRepo.get(c.id))!;
    const r = await cardsRepo.rate(c.id, 'again', { now: NOW, noSchedule: true });
    expect(r.scheduled).toBe(false);
    expect(r.log.practice).toBe(true);
    expect(await cardsRepo.get(c.id)).toEqual(before);
  });

  it('mistakeCards: 7-day window, again/hard outside practice, most misses first', async () => {
    const [a, b, c, d] = await words(4);
    const card = async (id: string) => (await cardsRepo.of(id)).find((x) => x.direction === 'fr_dj')!;
    const [ca, cb, cc, cd] = await Promise.all([a, b, c, d].map((w) => card(w.id)));
    await cardsRepo.rate(ca.id, 'again', { now: NOW - DAY });
    await cardsRepo.rate(ca.id, 'hard', { now: NOW - DAY + 60_000 });
    await cardsRepo.rate(cb.id, 'hard', { now: NOW - 2 * 60_000 });
    await cardsRepo.rate(cc.id, 'again', { now: NOW - 8 * DAY }); // too old
    await cardsRepo.rate(cd.id, 'again', { now: NOW - 60_000, noSchedule: true }); // practice
    const list = await cardsRepo.mistakeCards(NOW);
    expect(list.map((x) => x.id)).toEqual([ca.id, cb.id]);
    expect(await cardsRepo.countMistakes(NOW)).toBe(2);

    // The plan lists them; rating them in this mode doesn't feed the next list.
    const plan = await cardsRepo.planSession({ now: NOW, mistakes: true });
    expect(plan.cardIds).toEqual([ca.id, cb.id]);
    await cardsRepo.rate(cd.id, 'again', { now: NOW, noSchedule: true });
    expect(await cardsRepo.countMistakes(NOW + 1)).toBe(2);

    await itemsRepo.archive(a.id);
    expect((await cardsRepo.mistakeCards(NOW)).map((x) => x.id)).toEqual([cb.id]);
  });

  it('forecast: due before the end of tomorrow + new cards up to the daily limit', async () => {
    await settingsRepo.set({ dailyNewLimit: 2 });
    const [a, b] = await words(5);
    const now = Date.now();
    const ca = (await cardsRepo.of(a.id))[0];
    const cb = (await cardsRepo.of(b.id))[0];
    await cardsRepo.rate(ca.id, 'good', { now });
    await cardsRepo.rate(cb.id, 'good', { now });
    await db.cards.update(ca.id, { due: now + DAY }); // tomorrow
    await db.cards.update(cb.id, { due: now + 3 * DAY }); // later
    // 5 items still have a new card each; the daily limit lets 2 in.
    expect(await cardsRepo.forecast(now)).toEqual({ cards: 1 + 2 });
  });

  it('reviewDays across a month boundary (practice counts); reviewDaysOfWeek wraps it', async () => {
    const [w] = await words(1);
    const [c] = await cardsRepo.of(w.id);
    const from = new Date(2026, 9, 29); // Thu 29 Oct
    await cardsRepo.rate(c.id, 'good', { now: new Date(2026, 9, 31, 23, 30).getTime() });
    await cardsRepo.rate(c.id, 'good', { now: new Date(2026, 10, 2, 8).getTime(), noSchedule: true });
    expect(await cardsRepo.reviewDays(from, 7)).toEqual([false, false, true, false, true, false, false]);
    expect(await cardsRepo.reviewDaysOfWeek(new Date(2026, 9, 26))).toEqual([
      false,
      false,
      false,
      false,
      false,
      true,
      false,
    ]);
  });

  it('reviewEntry: accepted answers (main, verb pair, variants) and the first lesson', async () => {
    const l5 = await lessonsRepo.create({ number: 5, title: 'Courses', date: '2026-11-03' });
    const l8 = await lessonsRepo.create({ number: 8, title: 'Marché', date: '2026-11-24' });
    const flous = await itemsRepo.create(word("l'argent", 'l-flous'), { lessonId: l5.id });
    await itemsRepo.linkToLesson(flous.id, l8.id);
    await itemsRepo.addVariant(flous.id, { darijaLatin: 'flouss', source: 'manuel' });
    const [c] = await cardsRepo.of(flous.id);
    const e = (await cardsRepo.reviewEntry(c.id))!;
    expect(e.answers).toEqual([{ text: 'l-flous' }, { text: 'flouss', variant: true }]);
    expect(e.lesson!.number).toBe(8);
    expect(e.firstLesson!.number).toBe(5);

    const bgha = await itemsRepo.create({
      type: 'verb',
      french: 'vouloir',
      darijaLatin: 'bgha',
      verbForms: [{ tense: 'inaccompli', person: 'howa', darijaLatin: 'ybghi' }],
    });
    const [cv] = await cardsRepo.of(bgha.id);
    expect((await cardsRepo.reviewEntry(cv.id))!.answers).toEqual([
      { text: 'bgha / ybghi' },
      { text: 'bgha' },
    ]);
  });
});

describe('toAsk — questions from the review', () => {
  it('keeps the item and the reason; openForItem / openItemIds', async () => {
    const [w] = await words(1);
    const q = await toAskRepo.add('daba — maintenant : une astuce ?', undefined, {
      itemId: w.id,
      reason: 'leech',
    });
    await toAskRepo.add('Une question libre');
    expect((await toAskRepo.openForItem(w.id))!.id).toBe(q.id);
    expect([...(await toAskRepo.openItemIds())]).toEqual([w.id]);
    await toAskRepo.markDone(q.id);
    expect(await toAskRepo.openForItem(w.id)).toBeUndefined();
  });
});
