import { describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { cardsRepo, categoriesRepo, itemsRepo, lessonsRepo, settingsRepo, toAskRepo } from '../../src/data';
import { loadSampleData } from '../../src/data/devSeed';
import { STARTER_SITUATIONS, STARTER_TOPICS } from '../../src/data/seed';

const lesson = (n = 8, title = 'Au marché') => lessonsRepo.create({ number: n, title, date: '2026-11-24' });
const word = (french: string, darijaLatin: string, extra = {}) => ({
  type: 'word' as const,
  french,
  darijaLatin,
  ...extra,
});

describe('first launch', () => {
  it('seeds starter topics and situations', async () => {
    expect((await categoriesRepo.topics()).map((c) => c.name).sort()).toEqual([...STARTER_TOPICS].sort());
    expect((await categoriesRepo.situations()).map((c) => c.name)).toEqual(
      STARTER_SITUATIONS.map((s) => s.name),
    );
  });
});

describe('lessonsRepo', () => {
  it('creates, lists newest first, updates and computes the next number', async () => {
    await lessonsRepo.create({ number: 5, title: 'Courses', date: '2026-11-03' });
    const l8 = await lesson();
    expect((await lessonsRepo.list()).map((l) => l.number)).toEqual([8, 5]);
    expect(await lessonsRepo.nextNumber()).toBe(9);

    const updated = await lessonsRepo.update(l8.id, { notes: 'rester poli', reference: 'Manuel p. 42' });
    expect(updated).toMatchObject({ notes: 'rester poli', reference: 'Manuel p. 42', status: 'in_progress' });
    expect((await lessonsRepo.setStatus(l8.id, 'completed')).status).toBe('completed');
  });

  it('deleting a lesson keeps its items (and their other lessons)', async () => {
    const l5 = await lesson(5, 'Courses');
    const l8 = await lesson(8);
    const item = await itemsRepo.create(word("l'argent", 'l-flous'), { lessonId: l5.id });
    await itemsRepo.linkToLesson(item.id, l8.id);

    await lessonsRepo.delete(l5.id);

    expect(await lessonsRepo.get(l5.id)).toBeUndefined();
    expect(await itemsRepo.get(item.id)).toBeDefined();
    expect((await lessonsRepo.itemsOf(l8.id)).map((i) => i.id)).toEqual([item.id]);
    expect(await db.lessonItems.where('lessonId').equals(l5.id).count()).toBe(0);
  });

  it('summarises item and incomplete counts', async () => {
    const l = await lesson();
    await itemsRepo.create(word('cher', 'ghali', { darijaArabic: 'غالي' }), { lessonId: l.id });
    await itemsRepo.create(word('bon marché', 'rkhis'), { lessonId: l.id });
    expect(await lessonsRepo.summary(l.id)).toMatchObject({ itemCount: 2, incompleteCount: 1 });
  });
});

describe('itemsRepo', () => {
  it('creates an item with only essential fields, a prof variant and two cards', async () => {
    const l = await lesson();
    const item = await itemsRepo.create(word('la monnaie', 's-sarf'), { lessonId: l.id });
    const d = (await itemsRepo.detail(item.id))!;
    expect(d.item).toMatchObject({ type: 'word', french: 'la monnaie', darijaLatin: 's-sarf' });
    expect(d.variants).toEqual([
      expect.objectContaining({ source: 'prof', darijaLatin: 's-sarf', isPreferred: true }),
    ]);
    expect(d.lessons.map((x) => x.id)).toEqual([l.id]);
    const cards = await cardsRepo.of(item.id);
    expect(cards.map((c) => c.direction).sort()).toEqual(['dj_fr', 'fr_dj']);
    expect(cards.every((c) => c.state === 'new')).toBe(true);
  });

  it('never overwrites the teacher form when the item is edited', async () => {
    const item = await itemsRepo.create(word("l'argent", 'l-flous'));
    await itemsRepo.update(item.id, { darijaLatin: 'flouss', darijaArabic: 'الفلوس' });
    const d = (await itemsRepo.detail(item.id))!;
    expect(d.item.darijaLatin).toBe('flouss');
    expect(d.variants.find((v) => v.source === 'prof')?.darijaLatin).toBe('l-flous');
    // Both spellings stay searchable.
    expect((await itemsRepo.search('l-flous')).map((i) => i.id)).toEqual([item.id]);
    expect((await itemsRepo.search('الفلوس')).map((i) => i.id)).toEqual([item.id]);
  });

  it('clears optional fields when given blank strings', async () => {
    const item = await itemsRepo.create(word('cher', 'ghali', { notes: 'x', darijaArabic: 'غالي' }));
    const next = await itemsRepo.update(item.id, { notes: '', darijaArabic: ' ' });
    expect(next.notes).toBeUndefined();
    expect(next.darijaArabic).toBeUndefined();
  });

  it('archiving keeps cards, lessons and review history', async () => {
    const l = await lesson();
    const item = await itemsRepo.create(word('cher', 'ghali'), { lessonId: l.id });
    await db.reviewLog.add({
      id: 'r1',
      cardId: 'c',
      itemId: item.id,
      rating: 'good',
      reviewedAt: Date.now(),
    });
    await itemsRepo.archive(item.id);

    expect((await itemsRepo.get(item.id))?.archivedAt).toBeTypeOf('number');
    expect(await cardsRepo.of(item.id)).toHaveLength(2);
    expect(await db.lessonItems.where('itemId').equals(item.id).count()).toBe(1);
    expect(await db.reviewLog.count()).toBe(1);
    // Hidden from lists, search and review…
    expect(await lessonsRepo.itemsOf(l.id)).toEqual([]);
    expect(await itemsRepo.search('ghali')).toEqual([]);
    expect(await cardsRepo.newCards()).toEqual([]);
    // …but recoverable.
    expect(await itemsRepo.search('ghali', { includeArchived: true })).toHaveLength(1);
    await itemsRepo.unarchive(item.id);
    expect((await itemsRepo.get(item.id))?.archivedAt).toBeUndefined();
    expect(await lessonsRepo.itemsOf(l.id)).toHaveLength(1);
  });

  it('stores verb forms exactly as taught and finds the verb by a form', async () => {
    const verb = await itemsRepo.create({
      type: 'verb',
      french: 'vouloir',
      darijaLatin: 'bgha',
      verbForms: [
        { tense: 'accompli', person: 'ana', darijaLatin: 'bghit' },
        { tense: 'inaccompli', person: 'ana', darijaLatin: 'kanbghi' },
      ],
    });
    await itemsRepo.setVerbForm(verb.id, { tense: 'inaccompli', person: 'nti', darijaLatin: 'katbghi' });
    await itemsRepo.setVerbForm(verb.id, {
      tense: 'accompli',
      person: 'ana',
      darijaLatin: 'bghit',
      darijaArabic: 'بغيت',
    });
    const forms = (await itemsRepo.detail(verb.id))!.verbForms;
    expect(forms).toHaveLength(3);
    expect(forms.find((f) => f.person === 'ana' && f.tense === 'accompli')?.darijaArabic).toBe('بغيت');
    expect((await itemsRepo.search('kanbghi')).map((i) => i.id)).toEqual([verb.id]);
  });

  it('links sentences to the words they use', async () => {
    const ghali = await itemsRepo.create(word('cher', 'ghali'));
    const s = await itemsRepo.create({
      type: 'sentence',
      french: "C'est trop cher !",
      darijaLatin: 'Ghali bzzaf !',
      linkedItemIds: [ghali.id],
      verified: true,
    });
    expect((await itemsRepo.detail(s.id))!.usedItems.map((i) => i.id)).toEqual([ghali.id]);
    expect((await itemsRepo.detail(ghali.id))!.examples.map((i) => i.id)).toEqual([s.id]);
    expect((await itemsRepo.get(s.id)) as { verified?: boolean }).toMatchObject({ verified: true });
  });
});

describe('duplicate detection', () => {
  it('flags the same Darija regardless of spelling noise, and never writes anything', async () => {
    const l5 = await lesson(5, 'Courses');
    const flous = await itemsRepo.create(word("l'argent", 'l-flous'), { lessonId: l5.id });
    const before = await db.items.count();

    const dups = await itemsRepo.findDuplicates('word', 'la thune', 'L flous');
    expect(dups).toHaveLength(1);
    expect(dups[0]).toMatchObject({ matchedOn: 'darija' });
    expect(dups[0].item.id).toBe(flous.id);
    expect(dups[0].lessons.map((l) => l.number)).toEqual([5]);
    expect(await db.items.count()).toBe(before);
  });

  it('flags the same French meaning for the same type only', async () => {
    await itemsRepo.create(word("l'argent", 'l-flous'));
    expect(await itemsRepo.findDuplicates('word', 'argent', 'drahem')).toEqual([
      expect.objectContaining({ matchedOn: 'french' }),
    ]);
    expect(await itemsRepo.findDuplicates('sentence', "l'argent", 'drahem')).toEqual([]);
  });

  it('reports "both" when both fields match, and ignores archived items', async () => {
    const item = await itemsRepo.create(word('cher', 'ghali'));
    expect((await itemsRepo.findDuplicates('word', 'Cher', 'ghali'))[0].matchedOn).toBe('both');
    await itemsRepo.archive(item.id);
    expect(await itemsRepo.findDuplicates('word', 'cher', 'ghali')).toEqual([]);
  });

  it('returns nothing for empty input or unrelated words', async () => {
    await itemsRepo.create(word('cher', 'ghali'));
    expect(await itemsRepo.findDuplicates('word', '', '')).toEqual([]);
    expect(await itemsRepo.findDuplicates('word', 'bon marché', 'rkhis')).toEqual([]);
  });

  it('linking a duplicate to a lesson is idempotent', async () => {
    const l = await lesson();
    const item = await itemsRepo.create(word('cher', 'ghali'), { lessonId: l.id });
    await itemsRepo.linkToLesson(item.id, l.id);
    expect(await lessonsRepo.itemsOf(l.id)).toHaveLength(1);
  });
});

describe('search', () => {
  it('finds items by French, Darija Latin and Arabic with accents, hyphens and diacritics', async () => {
    await loadSampleData();
    const dj = async (q: string) => (await itemsRepo.search(q)).map((i) => i.darijaLatin);

    expect((await dj('lflous'))[0]).toBe('l-flous');
    expect((await dj('l flous'))[0]).toBe('l-flous');
    expect((await dj('legumes'))[0]).toBe('l-khodra');
    expect((await dj('légumes'))[0]).toBe('l-khodra');
    expect((await dj('الفُلوس'))[0]).toBe('l-flous');
    expect((await dj('اتاي'))[0]).toBe('atay');
    expect(await dj('bzaf')).toContain('Ghali bzzaf !');
    expect((await dj("l'argent"))[0]).toBe('l-flous');
  });

  it('returns words used in matching example sentences after the direct matches', async () => {
    await loadSampleData();
    const results = (await itemsRepo.search('3ndich')).map((i) => i.darijaLatin);
    expect(results).toEqual(['Ma 3ndich l-flous.', 'l-flous']);
  });

  it('filters by type, lesson, category and incompleteness', async () => {
    await loadSampleData();
    const l8 = (await lessonsRepo.list()).find((l) => l.number === 8)!;
    const cafe = (await categoriesRepo.situations()).find((c) => c.name === 'Au café')!;

    const verbs = await itemsRepo.search('', { type: 'verb' });
    expect(verbs.every((i) => i.type === 'verb')).toBe(true);
    expect(verbs.length).toBe(4);

    const inLesson = (await itemsRepo.search('', { lessonId: l8.id })).map((i) => i.darijaLatin);
    expect(inLesson).toContain('ghali');
    expect(inLesson).not.toContain('atay');

    const inCafe = (await itemsRepo.search('', { categoryId: cafe.id, type: 'word' })).map(
      (i) => i.darijaLatin,
    );
    expect(inCafe).toContain('atay');

    const incomplete = (await itemsRepo.search('', { incomplete: true, type: 'word' })).map(
      (i) => i.darijaLatin,
    );
    expect(incomplete.sort()).toEqual(['l-ma', 'rkhis']);
  });

  it('ranks exact matches first', async () => {
    await itemsRepo.create(word('cher', 'ghali'));
    await itemsRepo.create({ type: 'sentence', french: "C'est trop cher !", darijaLatin: 'Ghali bzzaf !' });
    expect((await itemsRepo.search('ghali')).map((i) => i.darijaLatin)).toEqual(['ghali', 'Ghali bzzaf !']);
  });
});

describe('cardsRepo', () => {
  it('derives item status from its cards', async () => {
    const item = await itemsRepo.create(word('cher', 'ghali'));
    const now = Date.now();
    expect(await cardsRepo.statusOf(item.id, now)).toBe('new');

    const [a, b] = await cardsRepo.of(item.id);
    const DAY = 86_400_000;
    await db.cards.update(a.id, { state: 'review', lastReviewedAt: now - DAY, due: now + 2 * DAY });
    expect(await cardsRepo.statusOf(item.id, now)).toBe('learning');

    await db.cards.update(b.id, { state: 'review', lastReviewedAt: now - 3 * DAY, due: now - 1 });
    expect(await cardsRepo.statusOf(item.id, now)).toBe('due');
    expect(await cardsRepo.countDue(now)).toBe(1);

    await db.cards.update(a.id, { due: now + 30 * DAY });
    await db.cards.update(b.id, { lastReviewedAt: now, due: now + 25 * DAY });
    expect(await cardsRepo.statusOf(item.id, now)).toBe('known');

    await cardsRepo.reset(item.id, now);
    expect(await cardsRepo.statusOf(item.id, now)).toBe('new');
  });

  it('ensureCards is idempotent', async () => {
    const item = await itemsRepo.create(word('cher', 'ghali'));
    await cardsRepo.ensureCards(item.id);
    expect(await cardsRepo.of(item.id)).toHaveLength(2);
  });
});

describe('categories, settings, toAsk', () => {
  it('creates categories without duplicating names and deletes only tags', async () => {
    const a = await categoriesRepo.create('Au hammam');
    const again = await categoriesRepo.create('Au hammam');
    expect(again.id).toBe(a.id);
    const item = await itemsRepo.create(word('le savon', 'saboun', { categoryIds: [a.id] }));
    await categoriesRepo.delete(a.id);
    expect(await itemsRepo.get(item.id)).toBeDefined();
    expect((await itemsRepo.detail(item.id))!.categories).toEqual([]);
  });

  it('stores settings with defaults', async () => {
    expect(await settingsRepo.get()).toMatchObject({ showArabicByDefault: false, dailyNewLimit: 5 });
    await settingsRepo.set({ showArabicByDefault: true });
    expect((await settingsRepo.get()).showArabicByDefault).toBe(true);
  });

  it('keeps an "à demander" list', async () => {
    const t = await toAskRepo.add('Comment dire « la paille » ?');
    expect(await toAskRepo.open()).toHaveLength(1);
    await toAskRepo.markDone(t.id);
    expect(await toAskRepo.open()).toHaveLength(0);
  });
});
