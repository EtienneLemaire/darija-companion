import { describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { cardsRepo, categoriesRepo, itemsRepo, settingsRepo } from '../../src/data';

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
