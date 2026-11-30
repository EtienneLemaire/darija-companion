/**
 * Dev-only sample data from the Claude Design screens (l-flous, ghali, bgha…),
 * to build and check UIs against. Never loaded automatically.
 */
import { db } from './db';
import { categoriesRepo } from './repositories/categories';
import { itemsRepo } from './repositories/items';
import { lessonsRepo } from './repositories/lessons';
import { notesRepo } from './repositories/notes';
import { newId } from '../domain/ids';
import { buildSearchTokens } from '../domain/search-normalize';
import type { Card, Item, ItemInput, Lesson, LessonItem, Variant, VerbFormInput } from '../domain/types';

const forms = (tense: VerbFormInput['tense'], rows: Array<[VerbFormInput['person'], string, string?]>) =>
  rows.map(([person, darijaLatin, darijaArabic]) => ({ tense, person, darijaLatin, darijaArabic }));

export async function loadSampleData(): Promise<void> {
  if ((await db.items.count()) > 0) throw new Error('La base contient déjà des éléments.');

  const cat = async (name: string, isSituation = false) =>
    (await categoriesRepo.create(name, { isSituation })).id;
  const money = await cat('Courses et argent');
  const food = await cat('Nourriture et boissons');
  const cafeTopic = await cat('Café et restaurant');
  const cafe = await cat('Au café', true);
  const market = await cat('Au marché', true);

  const l05 = await lessonsRepo.create({
    number: 5,
    title: 'Courses',
    date: '2026-11-03',
    reference: 'Manuel p. 30–33',
    status: 'completed',
  });
  const l08 = await lessonsRepo.create({
    number: 8,
    title: 'Au marché',
    date: '2026-11-24',
    reference: 'Manuel p. 42–45',
    notes: 'commencer par « bshhal ? » avant de négocier, et rester poli.',
    status: 'in_progress',
  });
  const l09 = await lessonsRepo.create({
    number: 9,
    title: 'Au café',
    date: '2026-11-26',
    status: 'in_progress',
  });

  const add = (input: ItemInput, lessonId?: string) => itemsRepo.create(input, { lessonId });

  const flous = await add(
    {
      type: 'word',
      french: "l'argent",
      darijaLatin: 'l-flous',
      darijaArabic: 'الفلوس',
      categoryIds: [money, market],
    },
    l05.id,
  );
  await itemsRepo.addVariant(flous.id, {
    darijaLatin: 'flouss',
    source: 'manuel',
    notes: 'orthographe du manuel',
  });
  const sarf = await add(
    {
      type: 'word',
      french: 'la monnaie',
      darijaLatin: 's-sarf',
      darijaArabic: 'الصرف',
      categoryIds: [money],
    },
    l05.id,
  );
  const khodra = await add(
    {
      type: 'word',
      french: 'les légumes',
      darijaLatin: 'l-khodra',
      darijaArabic: 'الخضرة',
      categoryIds: [food, market],
    },
    l08.id,
  );
  const ghali = await add(
    {
      type: 'word',
      french: 'cher',
      darijaLatin: 'ghali',
      darijaArabic: 'غالي',
      categoryIds: [money, market],
    },
    l08.id,
  );
  const rkhis = await add(
    { type: 'word', french: 'bon marché', darijaLatin: 'rkhis', categoryIds: [money, market] },
    l08.id,
  );
  const bgha = await add(
    {
      type: 'verb',
      french: 'vouloir',
      darijaLatin: 'bgha',
      darijaArabic: 'بغا',
      notes: "Au passé, « bghit » s'emploie pour dire « je veux » au présent.",
      categoryIds: [cafe],
      verbForms: [
        ...forms('accompli', [
          ['ana', 'bghit', 'بغيت'],
          ['nta', 'bghiti', 'بغيتي'],
          ['nti', 'bghiti', 'بغيتي'],
          ['howa', 'bgha', 'بغا'],
          ['hiya', 'bghat', 'بغات'],
          ['7na', 'bghina', 'بغينا'],
        ]),
        ...forms('inaccompli', [
          ['ana', 'kanbghi', 'كنبغي'],
          ['nta', 'katbghi', 'كتبغي'],
          ['nti', 'katbghi', 'كتبغي'],
          ['howa', 'kaybghi', 'كيبغي'],
        ]),
      ],
    },
    l08.id,
  );
  const shra = await add(
    {
      type: 'verb',
      french: 'acheter',
      darijaLatin: 'shra',
      darijaArabic: 'شرا',
      categoryIds: [money, market],
    },
    l08.id,
  );
  const khlles = await add(
    { type: 'verb', french: 'payer', darijaLatin: 'khlles', darijaArabic: 'خلص', categoryIds: [money, cafe] },
    l05.id,
  );
  const jab = await add(
    { type: 'verb', french: 'apporter', darijaLatin: 'jab', darijaArabic: 'جاب', categoryIds: [cafe] },
    l09.id,
  );
  await itemsRepo.linkRelated(flous.id, khlles.id);
  await itemsRepo.linkRelated(flous.id, sarf.id);
  await itemsRepo.linkRelated(flous.id, ghali.id);

  await add(
    {
      type: 'sentence',
      french: "C'est combien ?",
      darijaLatin: 'Bshhal hadi ?',
      darijaArabic: 'بشحال هادي؟',
      verified: true,
      categoryIds: [market],
    },
    l08.id,
  );
  await add(
    {
      type: 'sentence',
      french: "C'est trop cher !",
      darijaLatin: 'Ghali bzzaf !',
      darijaArabic: 'غالي بزاف!',
      notes: '« bzzaf » = beaucoup, trop.',
      linkedItemIds: [ghali.id],
      categoryIds: [market],
    },
    l08.id,
  );
  await add(
    {
      type: 'sentence',
      french: "Je n'ai pas d'argent.",
      darijaLatin: 'Ma 3ndich l-flous.',
      darijaArabic: 'ما عنديش الفلوس.',
      linkedItemIds: [flous.id],
    },
    l05.id,
  );

  const atay = await add(
    {
      type: 'word',
      french: 'le thé',
      darijaLatin: 'atay',
      darijaArabic: 'أتاي',
      gender: 'm',
      categoryIds: [cafe, cafeTopic],
    },
    l09.id,
  );
  await add(
    {
      type: 'word',
      french: 'le café',
      darijaLatin: 'qahwa',
      darijaArabic: 'قهوة',
      gender: 'f',
      categoryIds: [cafe, cafeTopic],
    },
    l09.id,
  );
  await add(
    { type: 'word', french: 'le lait', darijaLatin: '7lib', darijaArabic: 'حليب', categoryIds: [cafe, food] },
    l09.id,
  );
  const sukkar = await add(
    {
      type: 'word',
      french: 'le sucre',
      darijaLatin: 'sukkar',
      darijaArabic: 'سكر',
      categoryIds: [cafe, food],
    },
    l09.id,
  );
  await add({ type: 'word', french: "l'eau", darijaLatin: 'l-ma', categoryIds: [cafe, food] }, l09.id);
  await add(
    {
      type: 'word',
      french: 'la menthe',
      darijaLatin: 'n-na3na3',
      darijaArabic: 'النعناع',
      categoryIds: [cafe, food],
    },
    l09.id,
  );
  await add(
    {
      type: 'sentence',
      french: "Je voudrais un thé, s'il te plaît.",
      darijaLatin: 'Bghit wa7d atay, 3afak.',
      darijaArabic: 'بغيت واحد أتاي، عافاك.',
      verified: true,
      linkedItemIds: [bgha.id, atay.id],
      categoryIds: [cafe],
    },
    l09.id,
  );
  await add(
    {
      type: 'sentence',
      french: "Un café au lait, s'il te plaît.",
      darijaLatin: 'Wa7d l-qahwa b l-7lib, 3afak.',
      darijaArabic: 'واحد القهوة بالحليب، عافاك.',
      verified: true,
      categoryIds: [cafe],
    },
    l09.id,
  );
  await add(
    {
      type: 'sentence',
      french: "Apporte-moi l'addition, s'il te plaît.",
      darijaLatin: 'Jib lia l-7sab, 3afak.',
      darijaArabic: 'جيب ليا الحساب، عافاك.',
      verified: true,
      linkedItemIds: [jab.id],
      categoryIds: [cafe],
    },
    l09.id,
  );
  const answer1 = await add({
    type: 'sentence',
    french: 'Je veux un thé à la menthe.',
    darijaLatin: 'Bghit atay b n-na3na3.',
    verified: true,
    linkedItemIds: [bgha.id, atay.id],
    categoryIds: [cafe],
  });
  await add({
    type: 'sentence',
    french: "Qu'est-ce que tu veux ?",
    darijaLatin: 'Shnou bghiti ?',
    replyToId: answer1.id,
    linkedItemIds: [bgha.id],
    categoryIds: [cafe],
  });
  const answer2 = await add({
    type: 'sentence',
    french: "Sans sucre, s'il te plaît.",
    darijaLatin: 'Bla sukkar, 3afak.',
    linkedItemIds: [sukkar.id],
    categoryIds: [cafe],
  });
  await add({
    type: 'sentence',
    french: 'Avec ou sans sucre ?',
    darijaLatin: 'B sukkar wla bla ?',
    replyToId: answer2.id,
    linkedItemIds: [sukkar.id],
    categoryIds: [cafe],
  });

  // A card that resists (REVIEW_V2_PLAN.md §4): learnt, forgotten 3 times, next review in a
  // month. One more "Oublié" once it is due shows "Cette carte résiste" (e2e moves the clock).
  const daba = await add(
    { type: 'word', french: 'maintenant', darijaLatin: 'daba', darijaArabic: 'دابا' },
    l05.id,
  );
  const now = Date.now();
  await db.cards
    .where('itemId')
    .equals(daba.id)
    .modify((c) => {
      c.state = 'review';
      c.reps = c.direction === 'fr_dj' ? 7 : 3;
      c.lapses = c.direction === 'fr_dj' ? 3 : 0;
      c.lastReviewedAt = now - 2 * 86_400_000;
      c.due = now + (c.direction === 'fr_dj' ? 30 : 60) * 86_400_000;
      c.updatedAt = now;
    });

  // Words already recognised (REVIEW_V3_PLAN.md §1): their Darija → French card is learnt, so their
  // French → Darija card comes first among the new cards, before the words never seen. Due after
  // daba: the e2e that moves the clock a month ahead starts on daba.
  for (const it of [flous, sarf, khodra, ghali, rkhis]) {
    await db.cards
      .where('[itemId+direction]')
      .equals([it.id, 'dj_fr'])
      .modify((c) => {
        c.state = 'review';
        c.reps = 2;
        c.lastReviewedAt = now - 3 * 86_400_000;
        c.due = now + 45 * 86_400_000;
        c.updatedAt = now;
      });
  }

  // Notes of the lesson "Au marché" (the lesson's "Cours" tab, the Mémo).
  const noteAt = Date.now();
  await notesRepo.create(
    l08.id,
    {
      kind: 'context',
      body:
        "Au souk, les prix sont rarement affichés. On demande d'abord [Bshhal hadi ?], on écoute la réponse, " +
        "puis on propose moins. Le vendeur s'attend à ce qu'on négocie : ne pas le faire n'est pas impoli, " +
        'mais on paie plus cher.\n\nObjectif de la leçon : acheter des fruits et légumes et dire que c’est trop cher.',
    },
    { now: noteAt },
  );
  await notesRepo.create(
    l08.id,
    {
      kind: 'grammar',
      title: 'Demander un prix : bshhal + nom',
      body: "[bshhal] veut dire « combien ». On le met devant ce qu'on montre ([hadi], « ça ») ou ce qu'on veut acheter.",
      examples: [
        { darija: 'Bshhal hadi ?', french: "C'est combien, ça ?" },
        { darija: 'Bshhal l-kilo d l-banan ?', french: 'Combien le kilo de bananes ?' },
      ],
    },
    { now: noteAt + 1 },
  );
  await notesRepo.create(
    l08.id,
    {
      kind: 'trap',
      title: 'ghali, pas ghla',
      body: '[ghali] = cher (adjectif). [ghla] = c’est devenu cher (verbe). Pour « c’est trop cher », le prof dit [Ghali bzzaf !].',
    },
    { now: noteAt + 2 },
  );
  await notesRepo.create(
    l08.id,
    {
      kind: 'culture',
      title: "Le premier prix n'est pas le vrai",
      body:
        "On propose environ la moitié, puis on se rapproche. Si on n'est pas d'accord, on remercie et on " +
        "s'éloigne : souvent le vendeur rappelle avec un meilleur prix. Garder le sourire compte plus que " +
        'le dirham gagné, et on finit toujours par **shukran**.',
    },
    { now: noteAt + 3 },
  );

  void shra;
}

/**
 * Performance check (plan Phase 8): `count` synthetic items spread over 40 lessons,
 * written in bulk. Dev only; items are tagged "perf" in their notes.
 */
export async function loadBulkData(count = 2000): Promise<void> {
  const now = Date.now();
  const syll = [
    'ka',
    'ra',
    'bi',
    'sh',
    'ou',
    'la',
    'mi',
    '3a',
    '7a',
    'ti',
    'zz',
    'na',
    'gh',
    'du',
    'fe',
    'qa',
  ];
  const frWords = [
    'maison',
    'pain',
    'marché',
    'voiture',
    'école',
    'thé',
    'été',
    'rue',
    'ville',
    'ami',
    'travail',
    'fête',
  ];
  const lessons: Lesson[] = Array.from({ length: 40 }, (_, i) => ({
    id: newId(),
    number: 100 + i,
    title: `Perf ${i + 1}`,
    date: `2025-${String((i % 12) + 1).padStart(2, '0')}-${String((i % 27) + 1).padStart(2, '0')}`,
    status: 'completed' as const,
    createdAt: now,
    updatedAt: now,
  }));
  const types = ['word', 'word', 'word', 'verb', 'sentence'] as const;
  const items: Item[] = [];
  const variants: Variant[] = [];
  const cards: Card[] = [];
  const lessonItems: LessonItem[] = [];
  for (let i = 0; i < count; i++) {
    const dj =
      Array.from({ length: 2 + (i % 3) }, (_, k) => syll[(i * 7 + k * 5) % syll.length]).join('') + `-${i}`;
    const fr = `${frWords[i % frWords.length]} ${i}`;
    const ar = i % 3 === 0 ? undefined : 'كلمة';
    const id = newId();
    const base = {
      id,
      french: fr,
      darijaLatin: dj,
      darijaArabic: ar,
      notes: 'perf',
      createdAt: now - i * 1000,
      updatedAt: now,
    };
    const type = types[i % types.length];
    items.push({ ...base, type, searchTokens: buildSearchTokens([fr, dj, ar, 'perf']) } as Item);
    variants.push({
      id: newId(),
      itemId: id,
      darijaLatin: dj,
      darijaArabic: ar,
      source: 'prof',
      isPreferred: true,
      createdAt: now,
      updatedAt: now,
    });
    for (const direction of ['fr_dj', 'dj_fr'] as const) {
      const reviewed = i % 4 !== 0;
      cards.push({
        id: newId(),
        itemId: id,
        direction,
        state: reviewed ? 'review' : 'new',
        due: reviewed ? now + ((i % 9) - 3) * 86_400_000 : now,
        reps: reviewed ? 2 : 0,
        lapses: 0,
        lastReviewedAt: reviewed ? now - 86_400_000 : undefined,
        createdAt: now,
        updatedAt: now,
      });
    }
    lessonItems.push({ lessonId: lessons[i % lessons.length].id, itemId: id, addedAt: now - i });
  }
  await db.transaction('rw', [db.lessons, db.items, db.variants, db.cards, db.lessonItems], async () => {
    await db.lessons.bulkAdd(lessons);
    await db.items.bulkAdd(items);
    await db.variants.bulkAdd(variants);
    await db.cards.bulkAdd(cards);
    await db.lessonItems.bulkAdd(lessonItems);
  });
}

/**
 * Phase 0 check: a counter kept in IndexedDB. Bump it, install a new APK over the old one
 * (`adb install -r`), and check the value is still there.
 */
export async function getPersistenceProbe(): Promise<number> {
  const row = await db.meta.get('persistenceProbe');
  return typeof row?.value === 'number' ? row.value : 0;
}

export async function bumpPersistenceProbe(): Promise<number> {
  const next = (await getPersistenceProbe()) + 1;
  await db.meta.put({ key: 'persistenceProbe', value: next });
  return next;
}

/** Delete everything (dev only). Starter categories are recreated. */
export async function wipeAllData(): Promise<void> {
  await db.delete();
  await db.open();
}
