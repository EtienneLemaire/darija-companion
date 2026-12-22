import { db } from '../db';
import { newId } from '../../domain/ids';
import { itemInputSchema, itemPatchSchema, verbFormInputSchema } from '../../domain/schemas';
import {
  buildSearchTokens,
  collapseDoubles,
  duplicateKey,
  matchesQuery,
  normalizeChars,
  queryTerms,
  termAlternatives,
} from '../../domain/search-normalize';
import { contextualForms } from '../../domain/arabic/forms';
import { letterOf, type FormKey } from '../../domain/arabic/letters';
import { clozeFor } from '../../domain/cloze';
import type { PracticeVerb } from '../../domain/conjugationPractice';
import { writableWith } from '../../domain/writing/words';
import { lookupKey, normalizeArabic } from '../../domain/translit/key';
import { matchesTemplate, SENTENCE_TEMPLATES } from '../../domain/templates';
import type { DarijaNumber } from '../../domain/numbers';
import type { Mudari } from '../../domain/verbs';
import { mudariOf } from './mudari';
import type {
  ArabicOrigin,
  AudioInput,
  Category,
  Item,
  ItemInput,
  ItemPatch,
  ItemStatus,
  ItemType,
  Lesson,
  Variant,
  Verb,
  VerbForm,
  VerbFormInput,
} from '../../domain/types';
import { cardsRepo } from './cards';
import { settingsRepo } from './settings';
import { deleteItemClip, writeItemClip } from './audio';

export interface ItemDetail {
  item: Item;
  verbForms: VerbForm[];
  variants: Variant[];
  categories: Category[];
  lessons: Lesson[];
  /** Sentences that use this word / verb. */
  examples: Item[];
  /** Words / verbs used in this sentence. */
  usedItems: Item[];
  /** Items linked as "related", in either direction. */
  related: Item[];
  /** For a question sentence: its suggested answer. */
  replyTo?: Item;
}

export interface SearchFilters {
  type?: ItemType;
  lessonId?: string;
  categoryId?: string;
  /** Only items missing their Arabic script. */
  incomplete?: boolean;
  includeArchived?: boolean;
  /** Only archived items (library "Archivés" filter). */
  archivedOnly?: boolean;
  sort?: 'alpha' | 'recent';
  limit?: number;
}

export interface SituationView {
  words: Item[];
  verbs: Item[];
  /** Useful sentences, teacher-verified first. */
  sentences: Item[];
  /** "Tu pourrais entendre": a question and its suggested answer. */
  questions: Array<{ question: Item; answer?: Item }>;
  total: number;
}

export interface LibraryFilters extends SearchFilters {
  status?: ItemStatus;
  /** Only dictionary items not yet checked with the teacher (DICTIONARY_PLAN.md §5.2). */
  toVerify?: boolean;
}

export interface LibraryResult {
  /** Filtered rows (up to `limit`). */
  items: Item[];
  /** Row count before `limit`. */
  total: number;
  statuses: Map<string, ItemStatus>;
  /** Lesson numbers each row was taught in. */
  lessonNumbers: Map<string, number[]>;
  /** Verbs: inaccompli at `howa`, for the `kteb / ykteb` headword. */
  mudari: Map<string, Mudari>;
  /** Chip counts, over the search + type/lesson/theme filters (before status / incomplete). */
  counts: { due: number; incomplete: number; toVerify: number };
}

/** A notebook item whose Arabic contains a letter (alphabet sheet, "Dans ton carnet"). */
export interface LetterExample {
  item: Item;
  /** Where the letter is in `item.darijaArabic` (first occurrence), and how many UTF-16 units. */
  index: number;
  length: number;
  /** The form it takes there. */
  form: FormKey;
}

export interface DuplicateMatch {
  item: Item;
  matchedOn: 'darija' | 'french' | 'both';
  lessons: Lesson[];
}

const blankToUndefined = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined);

/** Set or drop `arabicOrigin` on a row (no `undefined` property left behind). */
function withOrigin<T extends { darijaArabic?: string; arabicOrigin?: ArabicOrigin }>(
  row: T,
  origin: ArabicOrigin | undefined,
): T {
  const next = { ...row };
  if (origin && next.darijaArabic) next.arabicOrigin = origin;
  else delete next.arabicOrigin;
  return next;
}

/**
 * The origin after an edit: an explicit value wins (null = confirmed); otherwise it's kept only
 * if the Arabic didn't change (editing the text confirms it).
 */
function nextOrigin(
  before: { darijaArabic?: string; arabicOrigin?: ArabicOrigin } | undefined,
  arabic: string | undefined,
  explicit: ArabicOrigin | null | undefined,
): ArabicOrigin | undefined {
  if (explicit !== undefined) return explicit ?? undefined;
  return before && before.darijaArabic === arabic ? before.arabicOrigin : undefined;
}

/** Recompute the search index for one item (fields + variants + verb forms). Call inside a transaction. */
async function refreshTokens(itemId: string): Promise<void> {
  const item = await db.items.get(itemId);
  if (!item) return;
  const [variants, forms] = await Promise.all([
    db.variants.where('itemId').equals(itemId).toArray(),
    db.verbForms.where('verbId').equals(itemId).toArray(),
  ]);
  const searchTokens = buildSearchTokens([
    item.french,
    item.darijaLatin,
    item.darijaArabic,
    item.notes,
    ...variants.flatMap((v) => [v.darijaLatin, v.darijaArabic]),
    ...forms.flatMap((f) => [f.darijaLatin, f.darijaArabic]),
  ]);
  await db.items.update(itemId, { searchTokens });
}

/**
 * Keep `isPreferred` in step with the item's main Darija: the variant spelled like it is the
 * preferred one (the teacher's form first). Call inside a transaction.
 */
async function syncPreferred(item: Item): Promise<void> {
  const variants = await db.variants.where('itemId').equals(item.id).sortBy('createdAt');
  const match =
    variants.find((v) => v.source === 'prof' && v.darijaLatin === item.darijaLatin) ??
    variants.find((v) => v.darijaLatin === item.darijaLatin);
  await markPreferred(item.id, match?.id);
}

/** Only `preferredId` is preferred; rows whose flag changes get a new `updatedAt` (backup merge). */
async function markPreferred(itemId: string, preferredId: string | undefined): Promise<void> {
  const now = Date.now();
  await db.variants
    .where('itemId')
    .equals(itemId)
    .modify((v) => {
      const preferred = v.id === preferredId;
      if (v.isPreferred === preferred) return;
      v.isPreferred = preferred;
      v.updatedAt = now;
    });
}

function rank(item: Item, query: string): number {
  const q = duplicateKey(query, 'dj');
  const keys = [
    duplicateKey(item.darijaLatin, 'dj'),
    duplicateKey(item.french, 'fr'),
    duplicateKey(item.french, 'dj'),
  ];
  if (item.darijaArabic) keys.push(duplicateKey(item.darijaArabic, 'dj'));
  if (keys.includes(q)) return 0;
  if (keys.some((k) => k.startsWith(q))) return 1;
  return 2;
}

const alpha = (a: Item, b: Item) =>
  normalizeChars(a.darijaLatin).localeCompare(normalizeChars(b.darijaLatin), 'fr');

const ALL_TABLES = () =>
  [
    db.items,
    db.variants,
    db.verbForms,
    db.itemCategories,
    db.lessonItems,
    db.links,
    db.cards,
    db.audioClips,
  ] as const;

export const itemsRepo = {
  get(id: string): Promise<Item | undefined> {
    return db.items.get(id);
  },

  /**
   * Create an item with only its essential fields (plus whatever details were given).
   * The original teacher form is kept as a 'prof' variant that is never overwritten.
   * Review cards are created at the same time, and the recording if one was made in the form.
   */
  async create(input: ItemInput, opts: { lessonId?: string; audio?: AudioInput } = {}): Promise<Item> {
    const data = itemInputSchema.parse(input);
    const now = Date.now();
    const id = newId();
    const base = {
      id,
      french: data.french,
      darijaLatin: data.darijaLatin,
      darijaArabic: data.darijaArabic,
      notes: data.notes,
      ...(data.darijaOrigin ? { darijaOrigin: data.darijaOrigin } : {}),
      searchTokens: [] as string[],
      createdAt: now,
      updatedAt: now,
    };
    const item: Item = withOrigin<Item>(
      data.type === 'sentence'
        ? { ...base, type: 'sentence', verified: data.verified, replyToId: data.replyToId }
        : data.type === 'word'
          ? { ...base, type: 'word', ...(data.gender ? { gender: data.gender } : {}) }
          : { ...base, type: data.type },
      data.arabicOrigin,
    );

    await db.transaction('rw', [...ALL_TABLES()], async () => {
      await db.items.add(item);
      await db.variants.add(
        withOrigin<Variant>(
          {
            id: newId(),
            itemId: id,
            darijaLatin: data.darijaLatin,
            darijaArabic: data.darijaArabic,
            source: 'prof',
            isPreferred: true,
            createdAt: now,
            updatedAt: now,
          },
          data.arabicOrigin,
        ),
      );
      if (data.categoryIds.length) {
        await db.itemCategories.bulkPut(data.categoryIds.map((categoryId) => ({ itemId: id, categoryId })));
      }
      if (data.type === 'verb' && data.verbForms.length) {
        await db.verbForms.bulkAdd(
          data.verbForms.map((f) =>
            withOrigin<VerbForm>(
              { id: newId(), verbId: id, ...f, createdAt: now, updatedAt: now },
              f.arabicOrigin,
            ),
          ),
        );
      }
      if (data.type === 'sentence' && data.linkedItemIds.length) {
        await db.links.bulkPut(
          data.linkedItemIds.map((toId) => ({ fromId: id, toId, kind: 'example' as const, createdAt: now })),
        );
      }
      if (opts.lessonId) await db.lessonItems.put({ lessonId: opts.lessonId, itemId: id, addedAt: now });
      if (opts.audio) await writeItemClip(id, opts.audio, now);
      await cardsRepo.ensureCards(id, now);
      await refreshTokens(id);
    });
    if (data.type === 'sentence' && (await settingsRepo.get()).enableCloze && clozeFor(item, [])) {
      await cardsRepo.ensureCards(id, now, { cloze: true });
    }
    return (await db.items.get(id))!;
  },

  /**
   * Edit the main fields. The 'prof' variant keeps the original form. `audio` saves the recording
   * in the same transaction (null = remove it; omitted = unchanged).
   */
  async update(id: string, patch: ItemPatch, opts: { audio?: AudioInput | null } = {}): Promise<Item> {
    const data = itemPatchSchema.parse(patch);
    await db.transaction('rw', db.items, db.variants, db.verbForms, db.audioClips, async () => {
      const current = await db.items.get(id);
      if (!current) throw new Error(`Élément introuvable : ${id}`);
      let next: Item = { ...current, updatedAt: Date.now() };
      if (data.french !== undefined) next.french = data.french;
      if (data.darijaLatin !== undefined && data.darijaLatin !== current.darijaLatin) {
        next.darijaLatin = data.darijaLatin;
        // The learner replaced the dictionary's Darija with their own (the teacher's).
        delete next.darijaOrigin;
      }
      if ('darijaArabic' in data) next.darijaArabic = blankToUndefined(data.darijaArabic);
      next = withOrigin(next, nextOrigin(current, next.darijaArabic, data.arabicOrigin));
      if ('notes' in data) next.notes = blankToUndefined(data.notes);
      if (next.type === 'word' && 'gender' in data) {
        if (data.gender) next.gender = data.gender;
        else delete next.gender;
      }
      if (next.type === 'sentence') {
        if (data.verified !== undefined) next.verified = data.verified;
        if ('replyToId' in data) next.replyToId = blankToUndefined(data.replyToId);
      }
      await db.items.put(next);
      if (opts.audio) await writeItemClip(id, opts.audio, next.updatedAt);
      else if (opts.audio === null) await deleteItemClip(id);
      await syncPreferred(next);
      await refreshTokens(id);
    });
    return (await db.items.get(id))!;
  },

  /**
   * Make a variant the form shown everywhere. The item's main Darija takes its spelling;
   * no variant is deleted, and the 'prof' variant keeps the original form.
   */
  async setPreferredVariant(variantId: string): Promise<void> {
    await db.transaction('rw', db.items, db.variants, db.verbForms, async () => {
      const v = await db.variants.get(variantId);
      if (!v) throw new Error('Variante introuvable');
      const item = await db.items.get(v.itemId);
      if (!item) throw new Error('Élément introuvable');
      const next: Item = withOrigin<Item>(
        {
          ...item,
          darijaLatin: v.darijaLatin,
          darijaArabic: v.darijaArabic ?? item.darijaArabic,
          updatedAt: Date.now(),
        },
        v.darijaArabic ? v.arabicOrigin : item.arabicOrigin,
      );
      await db.items.put(next);
      await markPreferred(v.itemId, variantId);
      await refreshTokens(v.itemId);
    });
  },

  /** Edit a variant. The 'prof' variant's spelling is the teacher's original and can't be changed. */
  async updateVariant(
    variantId: string,
    patch: {
      darijaLatin?: string;
      darijaArabic?: string;
      arabicOrigin?: ArabicOrigin | null;
      source?: string;
      notes?: string;
    },
  ): Promise<void> {
    await db.transaction('rw', db.items, db.variants, db.verbForms, async () => {
      const v = await db.variants.get(variantId);
      if (!v) throw new Error('Variante introuvable');
      let next: Variant = { ...v };
      if (v.source !== 'prof') {
        if (patch.darijaLatin !== undefined) {
          if (!patch.darijaLatin.trim()) throw new Error('La darija est obligatoire');
          next.darijaLatin = patch.darijaLatin.trim();
        }
        if (patch.source !== undefined && patch.source.trim()) next.source = patch.source.trim();
      }
      // Arabic and notes may be completed later, also on the teacher's form.
      if (patch.darijaArabic !== undefined) next.darijaArabic = blankToUndefined(patch.darijaArabic);
      if (patch.notes !== undefined) next.notes = blankToUndefined(patch.notes);
      next = withOrigin(next, nextOrigin(v, next.darijaArabic, patch.arabicOrigin));
      next.updatedAt = Date.now();
      await db.variants.put(next);
      await refreshTokens(v.itemId);
    });
  },

  /** Delete an alternative spelling. The teacher's original ('prof') is never deleted. */
  async deleteVariant(variantId: string): Promise<void> {
    await db.transaction('rw', db.items, db.variants, db.verbForms, async () => {
      const v = await db.variants.get(variantId);
      if (!v) return;
      if (v.source === 'prof') throw new Error('La forme du prof est conservée.');
      await db.variants.delete(variantId);
      const item = await db.items.get(v.itemId);
      if (item) await syncPreferred(item);
      await refreshTokens(v.itemId);
    });
  },

  /** Replace the set of lessons an item belongs to (keeps the original addedAt of kept links). */
  async setLessons(itemId: string, lessonIds: string[]): Promise<void> {
    const now = Date.now();
    await db.transaction('rw', db.lessonItems, async () => {
      const current = await db.lessonItems.where('itemId').equals(itemId).toArray();
      const wanted = new Set(lessonIds);
      await db.lessonItems.bulkDelete(
        current.filter((l) => !wanted.has(l.lessonId)).map((l) => [l.lessonId, l.itemId] as [string, string]),
      );
      const have = new Set(current.map((l) => l.lessonId));
      await db.lessonItems.bulkPut(
        lessonIds.filter((l) => !have.has(l)).map((lessonId) => ({ lessonId, itemId, addedAt: now })),
      );
    });
  },

  async unlinkRelated(aId: string, bId: string): Promise<void> {
    await db.links.bulkDelete([
      [aId, bId],
      [bId, aId],
    ]);
  },

  /**
   * Permanent deletion (confirmed in the UI). Removes the item with its forms, variants, tags,
   * lesson links, links, recording, cards and review history. Archiving is the gentle alternative.
   */
  async deletePermanently(id: string): Promise<void> {
    await db.transaction('rw', [...ALL_TABLES(), db.reviewLog], async () => {
      const cardIds = (await db.cards.where('itemId').equals(id).toArray()).map((c) => c.id);
      await db.reviewLog.where('cardId').anyOf(cardIds).delete();
      await db.cards.where('itemId').equals(id).delete();
      await db.variants.where('itemId').equals(id).delete();
      await db.verbForms.where('verbId').equals(id).delete();
      await db.itemCategories.where('itemId').equals(id).delete();
      await db.lessonItems.where('itemId').equals(id).delete();
      await db.links.where('fromId').equals(id).delete();
      await db.links.where('toId').equals(id).delete();
      await deleteItemClip(id);
      // A question pointing at this answer loses its answer, not its existence.
      await db.items
        .filter((i) => i.type === 'sentence' && i.replyToId === id)
        .modify((i) => {
          if (i.type === 'sentence') delete i.replyToId;
        });
      await db.items.delete(id);
    });
  },

  /**
   * Library list: search + filters, with each row's review status and lesson numbers,
   * and the counts shown on the "À réviser · N" / "Incomplets · N" chips.
   */
  async library(query: string, filters: LibraryFilters = {}, now = Date.now()): Promise<LibraryResult> {
    const { status, incomplete, toVerify, ...base } = filters;
    const all = await this.search(query, { ...base, limit: undefined });
    const statuses = await cardsRepo.statusMap(
      all.map((i) => i.id),
      now,
    );
    const counts = {
      due: all.filter((i) => statuses.get(i.id) === 'due').length,
      incomplete: all.filter((i) => !i.darijaArabic).length,
      toVerify: all.filter((i) => !!i.darijaOrigin).length,
    };
    let items = all.filter(
      (i) =>
        (!status || statuses.get(i.id) === status) &&
        (!incomplete || !i.darijaArabic) &&
        (!toVerify || !!i.darijaOrigin),
    );
    const total = items.length;
    if (base.limit) items = items.slice(0, base.limit);
    const lessonLinks = items.length
      ? await db.lessonItems
          .where('itemId')
          .anyOf(items.map((i) => i.id))
          .toArray()
      : [];
    const lessonById = new Map(
      (await db.lessons.bulkGet([...new Set(lessonLinks.map((l) => l.lessonId))]))
        .filter((l): l is Lesson => !!l)
        .map((l) => [l.id, l]),
    );
    const lessonNumbers = new Map<string, number[]>();
    for (const l of lessonLinks) {
      const lesson = lessonById.get(l.lessonId);
      if (!lesson) continue;
      lessonNumbers.set(
        l.itemId,
        [...(lessonNumbers.get(l.itemId) ?? []), lesson.number].sort((a, b) => a - b),
      );
    }
    const mudari = await this.mudariOf(items.filter((i) => i.type === 'verb').map((i) => i.id));
    return { items, total, statuses, lessonNumbers, mudari, counts };
  },

  async archive(id: string): Promise<void> {
    const now = Date.now();
    await db.items.update(id, { archivedAt: now, updatedAt: now });
  },

  async unarchive(id: string): Promise<void> {
    await db.items
      .where('id')
      .equals(id)
      .modify((i) => {
        delete i.archivedAt;
        i.updatedAt = Date.now();
      });
  },

  /** Inaccompli at `howa` (muḍāriʿ) of each verb that has one: `kteb / ykteb` headwords. */
  mudariOf(ids: string[]): Promise<Map<string, Mudari>> {
    return mudariOf(ids);
  },

  /** Live verbs with their saved forms (Pratiquer › Conjugaison). */
  async conjugationPool(): Promise<PracticeVerb[]> {
    const verbs = (await db.items.where('type').equals('verb').toArray()).filter(
      (i): i is Verb => i.type === 'verb' && i.archivedAt === undefined,
    );
    const ids = verbs.map((v) => v.id);
    const [forms, lessonLinks, statuses] = await Promise.all([
      db.verbForms.where('verbId').anyOf(ids).toArray(),
      db.lessonItems.where('itemId').anyOf(ids).toArray(),
      cardsRepo.statusMap(ids),
    ]);
    const inLesson = new Set(lessonLinks.map((l) => l.itemId));
    const byVerb = new Map<string, VerbForm[]>(ids.map((id) => [id, []]));
    for (const f of forms) byVerb.get(f.verbId)?.push(f);
    return verbs.map((verb) => ({
      verb,
      forms: byVerb.get(verb.id) ?? [],
      met: inLesson.has(verb.id) || statuses.get(verb.id) !== 'new',
    }));
  },

  async detail(id: string): Promise<ItemDetail | undefined> {
    const item = await db.items.get(id);
    if (!item) return undefined;
    const [verbForms, variants, catLinks, lessonLinks, linksFrom, linksTo] = await Promise.all([
      db.verbForms.where('verbId').equals(id).toArray(),
      db.variants.where('itemId').equals(id).sortBy('createdAt'),
      db.itemCategories.where('itemId').equals(id).toArray(),
      db.lessonItems.where('itemId').equals(id).toArray(),
      db.links.where('fromId').equals(id).toArray(),
      db.links.where('toId').equals(id).toArray(),
    ]);
    const present = <T>(xs: (T | undefined)[]) => xs.filter((x): x is T => !!x);
    const items = async (ids: string[]) =>
      present(await db.items.bulkGet(ids)).filter((i) => i.archivedAt === undefined);
    const categories = present(await db.categories.bulkGet(catLinks.map((c) => c.categoryId)));
    const lessons = present(await db.lessons.bulkGet(lessonLinks.map((l) => l.lessonId))).sort(
      (a, b) => a.date.localeCompare(b.date) || a.number - b.number,
    );
    return {
      item,
      verbForms,
      variants,
      categories,
      lessons,
      examples: await items(linksTo.filter((l) => l.kind === 'example').map((l) => l.fromId)),
      usedItems: await items(linksFrom.filter((l) => l.kind === 'example').map((l) => l.toId)),
      related: await items([
        ...linksFrom.filter((l) => l.kind === 'related').map((l) => l.toId),
        ...linksTo.filter((l) => l.kind === 'related').map((l) => l.fromId),
      ]),
      replyTo: item.type === 'sentence' && item.replyToId ? await db.items.get(item.replyToId) : undefined,
    };
  },

  /**
   * Search by French, Darija Latin, Arabic, notes, variants and verb forms.
   * Words / verbs used in a matching sentence are returned too, after the direct matches.
   */
  async search(query: string, filters: SearchFilters = {}): Promise<Item[]> {
    const terms = queryTerms(query);
    let candidates: Item[];
    if (terms.length === 0) {
      candidates = await db.items.toArray();
    } else {
      const first = await db.items
        .where('searchTokens')
        .anyOf(termAlternatives(terms[0]))
        .distinct()
        .toArray();
      candidates = first.filter((i) => matchesQuery(i.searchTokens, terms));
      // Expansion: example sentences are searched too (spec §5).
      const sentenceIds = candidates.filter((i) => i.type === 'sentence').map((i) => i.id);
      if (sentenceIds.length) {
        const links = await db.links.where('fromId').anyOf(sentenceIds).toArray();
        const known = new Set(candidates.map((c) => c.id));
        const extra = (await db.items.bulkGet(links.map((l) => l.toId).filter((x) => !known.has(x)))).filter(
          (i): i is Item => !!i,
        );
        candidates = [...candidates, ...new Map(extra.map((e) => [e.id, e])).values()];
      }
    }

    let lessonSet: Set<string> | undefined;
    if (filters.lessonId) {
      lessonSet = new Set(
        (await db.lessonItems.where('lessonId').equals(filters.lessonId).toArray()).map((l) => l.itemId),
      );
    }
    let categorySet: Set<string> | undefined;
    if (filters.categoryId) {
      categorySet = new Set(
        (await db.itemCategories.where('categoryId').equals(filters.categoryId).toArray()).map(
          (l) => l.itemId,
        ),
      );
    }

    const results = candidates.filter(
      (i) =>
        (filters.archivedOnly
          ? i.archivedAt !== undefined
          : filters.includeArchived || i.archivedAt === undefined) &&
        (!filters.type || i.type === filters.type) &&
        (!lessonSet || lessonSet.has(i.id)) &&
        (!categorySet || categorySet.has(i.id)) &&
        (!filters.incomplete || !i.darijaArabic),
    );

    if (terms.length) {
      const direct = new Set(results.filter((i) => matchesQuery(i.searchTokens, terms)).map((i) => i.id));
      results.sort(
        (a, b) =>
          Number(!direct.has(a.id)) - Number(!direct.has(b.id)) ||
          rank(a, query) - rank(b, query) ||
          alpha(a, b),
      );
    } else if (filters.sort === 'recent') {
      results.sort((a, b) => b.createdAt - a.createdAt);
    } else {
      results.sort(alpha);
    }
    return filters.limit ? results.slice(0, filters.limit) : results;
  },

  /**
   * Likely duplicates — advisory only, nothing is ever overwritten.
   * Same Darija (any type), or same French meaning for the same type.
   */
  async findDuplicates(type: ItemType, french: string, darijaLatin: string): Promise<DuplicateMatch[]> {
    const dj = darijaLatin.trim() ? duplicateKey(darijaLatin, 'dj') : '';
    const fr = french.trim() ? duplicateKey(french, 'fr') : '';
    if (!dj && !fr) return [];
    const all = await db.items.filter((i) => i.archivedAt === undefined).toArray();
    const matches: DuplicateMatch[] = [];
    for (const item of all) {
      const djHit = !!dj && duplicateKey(item.darijaLatin, 'dj') === dj;
      const frHit = !!fr && item.type === type && duplicateKey(item.french, 'fr') === fr;
      if (!djHit && !frHit) continue;
      matches.push({ item, matchedOn: djHit && frHit ? 'both' : djHit ? 'darija' : 'french', lessons: [] });
    }
    const order = { both: 0, darija: 1, french: 2 };
    matches.sort(
      (a, b) =>
        order[a.matchedOn] - order[b.matchedOn] ||
        Number(a.item.type !== type) - Number(b.item.type !== type),
    );
    for (const m of matches) {
      const links = await db.lessonItems.where('itemId').equals(m.item.id).toArray();
      m.lessons = (await db.lessons.bulkGet(links.map((l) => l.lessonId))).filter((l): l is Lesson => !!l);
    }
    return matches;
  },

  async linkToLesson(itemId: string, lessonId: string): Promise<void> {
    const existing = await db.lessonItems.get([lessonId, itemId]);
    if (!existing) await db.lessonItems.put({ lessonId, itemId, addedAt: Date.now() });
  },

  async unlinkFromLesson(itemId: string, lessonId: string): Promise<void> {
    await db.lessonItems.delete([lessonId, itemId]);
  },

  async isInLesson(itemId: string, lessonId: string): Promise<boolean> {
    return !!(await db.lessonItems.get([lessonId, itemId]));
  },

  async setCategories(itemId: string, categoryIds: string[]): Promise<void> {
    await db.transaction('rw', db.itemCategories, async () => {
      await db.itemCategories.where('itemId').equals(itemId).delete();
      await db.itemCategories.bulkPut(categoryIds.map((categoryId) => ({ itemId, categoryId })));
    });
  },

  /** Words / verbs used in a sentence. */
  async setUsedItems(sentenceId: string, itemIds: string[]): Promise<void> {
    const now = Date.now();
    await db.transaction('rw', db.links, async () => {
      await db.links
        .where('fromId')
        .equals(sentenceId)
        .filter((l) => l.kind === 'example')
        .delete();
      await db.links.bulkPut(
        itemIds.map((toId) => ({ fromId: sentenceId, toId, kind: 'example' as const, createdAt: now })),
      );
    });
  },

  async linkRelated(aId: string, bId: string): Promise<void> {
    if (aId === bId) return;
    const exists = (await db.links.get([aId, bId])) ?? (await db.links.get([bId, aId]));
    if (!exists) await db.links.put({ fromId: aId, toId: bId, kind: 'related', createdAt: Date.now() });
  },

  /** Add or replace one conjugated form (verb, tense, person). Forms are stored exactly as taught. */
  async setVerbForm(
    verbId: string,
    input: Omit<VerbFormInput, 'arabicOrigin'> & { arabicOrigin?: ArabicOrigin | null },
  ): Promise<VerbForm> {
    const { arabicOrigin, ...rest } = input;
    const f = verbFormInputSchema.omit({ arabicOrigin: true }).parse(rest);
    const now = Date.now();
    let saved!: VerbForm;
    await db.transaction('rw', db.items, db.variants, db.verbForms, async () => {
      const existing = await db.verbForms
        .where('[verbId+tense+person]')
        .equals([verbId, f.tense, f.person])
        .first();
      saved = withOrigin<VerbForm>(
        existing
          ? { ...existing, ...f, updatedAt: now }
          : { id: newId(), verbId, ...f, createdAt: now, updatedAt: now },
        nextOrigin(existing, f.darijaArabic, arabicOrigin),
      );
      await db.verbForms.put(saved);
      await refreshTokens(verbId);
    });
    return saved;
  },

  async deleteVerbForm(formId: string): Promise<void> {
    await db.transaction('rw', db.items, db.variants, db.verbForms, async () => {
      const f = await db.verbForms.get(formId);
      await db.verbForms.delete(formId);
      if (f) await refreshTokens(f.verbId);
    });
  },

  /** The conjugation table of the edit form, in one transaction: all rows are saved, or none. */
  async saveVerbForms(
    verbId: string,
    changes: {
      set: Array<Omit<VerbFormInput, 'arabicOrigin'> & { arabicOrigin?: ArabicOrigin | null }>;
      remove: string[];
    },
  ): Promise<void> {
    await db.transaction('rw', db.items, db.variants, db.verbForms, async () => {
      for (const f of changes.set) await this.setVerbForm(verbId, f);
      for (const id of changes.remove) await this.deleteVerbForm(id);
    });
  },

  async addVariant(
    itemId: string,
    v: {
      darijaLatin: string;
      darijaArabic?: string;
      arabicOrigin?: ArabicOrigin;
      source: string;
      notes?: string;
    },
  ): Promise<Variant> {
    const now = Date.now();
    const base: Variant = {
      id: newId(),
      itemId,
      darijaLatin: v.darijaLatin.trim(),
      darijaArabic: blankToUndefined(v.darijaArabic),
      source: v.source.trim(),
      notes: blankToUndefined(v.notes),
      isPreferred: false,
      createdAt: now,
      updatedAt: now,
    };
    const variant = withOrigin(base, v.arabicOrigin);
    await db.transaction('rw', db.items, db.variants, db.verbForms, async () => {
      await db.variants.add(variant);
      await refreshTokens(itemId);
    });
    return variant;
  },

  /**
   * "Préparer une situation": a curated view over the items tagged with the situation.
   * Questions you might hear (sentences with a suggested answer) are listed apart, with their answer.
   */
  async situation(categoryId: string): Promise<SituationView> {
    const ids = (await db.itemCategories.where('categoryId').equals(categoryId).toArray()).map(
      (l) => l.itemId,
    );
    const items = (await db.items.bulkGet(ids))
      .filter((i): i is Item => !!i && i.archivedAt === undefined)
      .sort(alpha);
    const sentences = items.filter((i) => i.type === 'sentence');
    const questions = sentences.filter((i) => i.type === 'sentence' && !!i.replyToId);
    const answers = await db.items.bulkGet(questions.map((q) => (q.type === 'sentence' ? q.replyToId! : '')));
    const verifiedFirst = (a: Item, b: Item) =>
      Number(!(a.type === 'sentence' && a.verified)) - Number(!(b.type === 'sentence' && b.verified));
    return {
      words: items.filter((i) => i.type === 'word'),
      verbs: items.filter((i) => i.type === 'verb'),
      sentences: sentences.filter((i) => !questions.includes(i)).sort(verifiedFirst),
      questions: questions.map((question, i) => ({
        question,
        answer: answers[i] && answers[i]!.archivedAt === undefined ? answers[i] : undefined,
      })),
      total: items.length,
    };
  },

  /**
   * Sentence builder: saved sentences that follow a template, teacher-verified first, and among
   * them those using `itemId` first. Nothing here is generated.
   */
  async templateExamples(
    templateId: string,
    itemId?: string,
  ): Promise<Array<{ sentence: Item; usesItem: boolean }>> {
    const t = SENTENCE_TEMPLATES.find((x) => x.id === templateId);
    if (!t) return [];
    const sentences = await db.items
      .where('type')
      .equals('sentence')
      .filter((i) => i.archivedAt === undefined && matchesTemplate(t, i.french))
      .toArray();
    const using = itemId
      ? new Set((await db.links.where('toId').equals(itemId).toArray()).map((l) => l.fromId))
      : new Set<string>();
    return sentences
      .map((sentence) => ({ sentence, usesItem: using.has(sentence.id) }))
      .sort(
        (a, b) =>
          Number(b.usesItem) - Number(a.usesItem) ||
          Number(b.sentence.type === 'sentence' && !!b.sentence.verified) -
            Number(a.sentence.type === 'sentence' && !!a.sentence.verified) ||
          alpha(a.sentence, b.sentence),
      );
  },

  /**
   * Écriture « Premiers mots »: non-archived words and verbs whose Arabic is the learner's own (never a
   * suggestion) and uses only `letterIds`. Latest first.
   */
  async writableWith(letterIds: readonly string[], limit = 12): Promise<Item[]> {
    const allowed = new Set(letterIds);
    const items = await db.items
      .filter(
        (i) =>
          i.archivedAt === undefined &&
          i.type !== 'sentence' &&
          !!i.darijaArabic &&
          !i.arabicOrigin &&
          writableWith(i.darijaArabic, allowed),
      )
      .toArray();
    return items.sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
  },

  /**
   * Non-archived items whose Arabic contains `char` (أ إ آ count as alif), with the form the
   * letter takes at its first occurrence. Words and verbs first, then shorter Arabic. Scanned in
   * memory: the notebook is small (ALPHABET_PLAN.md §5).
   */
  async withArabicLetter(char: string, limit = Infinity): Promise<LetterExample[]> {
    const target = letterOf(char);
    if (!target) return [];
    const lamAlif = target.id === 'lamalif';
    const items = await db.items.filter((i) => i.archivedAt === undefined && !!i.darijaArabic).toArray();
    const found: LetterExample[] = [];
    for (const item of items) {
      const letters = contextualForms(item.darijaArabic!);
      for (let k = 0; k < letters.length; k++) {
        const l = letters[k];
        if (lamAlif) {
          const next = letters[k + 1];
          if (
            l.letter.id !== 'lam' ||
            next?.letter.id !== 'alif' ||
            l.form === 'final' ||
            l.form === 'isolated'
          )
            continue;
          const form: FormKey = l.form === 'medial' ? 'final' : 'isolated';
          found.push({ item, index: l.index, length: next.index + next.char.length - l.index, form });
          break;
        }
        if (l.letter.id === target.id) {
          found.push({ item, index: l.index, length: l.char.length, form: l.form });
          break;
        }
      }
    }
    return found
      .sort(
        (a, b) =>
          Number(a.item.type === 'sentence') - Number(b.item.type === 'sentence') ||
          a.item.darijaArabic!.length - b.item.darijaArabic!.length ||
          a.item.darijaLatin.localeCompare(b.item.darijaLatin),
      )
      .slice(0, limit);
  },

  /**
   * Non-archived items whose Darija (Latin or Arabic) contains the number as a whole word, in any
   * of its usual spellings ("tlt mya" also matches "tltmya"). Words and verbs first, then shorter.
   */
  async withNumber(number: DarijaNumber, limit = Infinity): Promise<Item[]> {
    const key = (t: string) => collapseDoubles(queryTerms(t).join(''));
    const targets = new Set([number.latin, ...number.variants, number.arabic].map(key).filter(Boolean));
    const contains = (text: string | undefined) => {
      if (!text) return false;
      const words = queryTerms(text).map(collapseDoubles);
      return words.some((w, i) => targets.has(w) || (i + 1 < words.length && targets.has(w + words[i + 1])));
    };
    const items = await db.items
      .filter((i) => i.archivedAt === undefined && (contains(i.darijaLatin) || contains(i.darijaArabic)))
      .toArray();
    return items
      .sort(
        (a, b) =>
          Number(a.type === 'sentence') - Number(b.type === 'sentence') ||
          a.darijaLatin.length - b.darijaLatin.length ||
          a.darijaLatin.localeCompare(b.darijaLatin),
      )
      .slice(0, limit);
  },

  /** Word / verb chips for the sentence builder: reviewed items first (the ones you know), then recent. */
  async knownWords(limit = 16): Promise<Item[]> {
    const items = await db.items.filter((i) => i.archivedAt === undefined && i.type !== 'sentence').toArray();
    const statuses = await cardsRepo.statusMap(items.map((i) => i.id));
    const weight = { known: 0, learning: 1, due: 2, new: 3 } as const;
    return items
      .sort(
        (a, b) =>
          weight[statuses.get(a.id) ?? 'new'] - weight[statuses.get(b.id) ?? 'new'] ||
          b.createdAt - a.createdAt,
      )
      .slice(0, limit);
  },

  /**
   * "Confirmer" on the fiche: the suggested Arabic becomes the user's own. Variants carrying the
   * same Arabic are confirmed with it.
   */
  async confirmArabic(itemId: string): Promise<void> {
    await db.transaction('rw', db.items, db.variants, async () => {
      const item = await db.items.get(itemId);
      if (!item?.arabicOrigin) return;
      const now = Date.now();
      await db.items.put({ ...withOrigin(item, undefined), updatedAt: now });
      await db.variants
        .where('itemId')
        .equals(itemId)
        .modify((v) => {
          if (v.darijaArabic !== item.darijaArabic || !v.arabicOrigin) return;
          delete v.arabicOrigin;
          v.updatedAt = now;
        });
    });
  },

  /**
   * "Vérifié" on a dictionary item (DICTIONARY_PLAN.md §5.2): its Darija and its suggested Arabic
   * become the learner's own.
   */
  async markVerified(itemId: string): Promise<void> {
    await this.confirmArabic(itemId);
    await db.items
      .where('id')
      .equals(itemId)
      .modify((i) => {
        if (!i.darijaOrigin) return;
        delete i.darijaOrigin;
        i.updatedAt = Date.now();
      });
  },

  /**
   * "Déjà dans ton carnet" for dictionary results (DICTIONARY_PLAN.md §4.3): for each candidate,
   * the non-archived item whose Darija (main form or a variant) has the same lookup key as one of
   * its spellings, or whose Arabic is the same. Same order as `candidates`; null = not found.
   */
  async matchDarija(candidates: Array<{ latin: string[]; arabic?: string }>): Promise<Array<Item | null>> {
    if (!candidates.length) return [];
    const [items, variants] = await Promise.all([
      db.items.filter((i) => i.archivedAt === undefined).toArray(),
      db.variants.toArray(),
    ]);
    const byLatin = new Map<string, Item>();
    const byArabic = new Map<string, Item>();
    const byId = new Map(items.map((i) => [i.id, i]));
    // Words and verbs first: a sentence only matches when nothing else does.
    const ordered = [...items].sort(
      (a, b) => Number(a.type === 'sentence') - Number(b.type === 'sentence') || a.createdAt - b.createdAt,
    );
    for (const i of ordered) {
      const k = lookupKey(i.darijaLatin);
      if (k && !byLatin.has(k)) byLatin.set(k, i);
      const ar = i.darijaArabic ? normalizeArabic(i.darijaArabic) : '';
      if (ar && !byArabic.has(ar)) byArabic.set(ar, i);
    }
    for (const v of variants) {
      const item = byId.get(v.itemId);
      const k = lookupKey(v.darijaLatin);
      if (item && k && !byLatin.has(k)) byLatin.set(k, item);
    }
    return candidates.map((c) => {
      for (const l of c.latin) {
        const hit = byLatin.get(lookupKey(l));
        if (hit) return hit;
      }
      const ar = c.arabic ? normalizeArabic(c.arabic) : '';
      return (ar && byArabic.get(ar)) || null;
    });
  },

  /**
   * Every (Latin, Arabic) pair in the notebook — items, variants, verb forms — for the
   * suggestion source (ARABIC_TRANSLITERATION_PLAN.md §4.3).
   */
  async arabicPairs(): Promise<Array<{ latin: string; arabic: string }>> {
    const [items, variants, forms] = await Promise.all([
      db.items.toArray(),
      db.variants.toArray(),
      db.verbForms.toArray(),
    ]);
    return [...items, ...variants, ...forms]
      .filter((r) => !!r.darijaArabic)
      .map((r) => ({ latin: r.darijaLatin, arabic: r.darijaArabic! }));
  },

  async counts(): Promise<Record<ItemType, number>> {
    const counts: Record<ItemType, number> = { word: 0, verb: 0, sentence: 0 };
    await db.items.each((i) => {
      if (i.archivedAt === undefined) counts[i.type]++;
    });
    return counts;
  },
};
