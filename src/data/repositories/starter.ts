/**
 * Vocabulaire de départ: a set of beginner words, verbs and sentences (Moroccan or Algerian
 * Darija) the learner adds from Réglages. The items are ordinary items once added; the meta row
 * `starterPack` remembers which ones came from the set (it is exported with backups), so that new
 * cards of lessons come first (`cardsRepo.newCardsTyped`) and the untouched ones can be taken back.
 */
import { db } from '../db';
import { categoriesRepo } from './categories';
import { itemsRepo } from './items';
import { PERSONS, TENSES } from '../../domain/schemas';
import type { ItemType } from '../../domain/types';
import type { Dialect, StarterEntry } from '../starter/pack';
import { starterDupKey } from '../starter/key';
import { getStarterMeta, STARTER_META_KEY, type StarterMeta } from './starterMeta';

export type { Dialect } from '../starter/pack';

export interface StarterStatus {
  dialect: Dialect;
  addedAt: number;
  /** Items of the set still in the notebook. */
  count: number;
  /** Of which already reviewed at least once. */
  reviewed: number;
}

const loadPack = () => import('../starter/pack');
const KEY = STARTER_META_KEY;
const getMeta = getStarterMeta;

/**
 * Same Darija, same type: `al-flous` (or `l-flous`) already in the notebook counts as `flous`,
 * `ad-dar` (or `d-dar`, `ed-dar`) as `dar`.
 */
const dupKeys = (type: ItemType, darija: string): string[] => {
  const bare = darija.replace(/^(?:[ae]?l|[ae]?(?:sh|ch|[tdrzsnj]))-/i, '');
  return [...new Set([starterDupKey(type, darija), starterDupKey(type, bare)])];
};

export const starterRepo = {
  /** Words / verbs / sentences in a set (both sets have the same rows). */
  async counts(): Promise<Record<ItemType, number>> {
    return (await loadPack()).packCounts();
  },

  /** First opening: nothing in the notebook yet (not even archived) and no set added. */
  async notebookEmpty(): Promise<boolean> {
    return (await db.items.count()) === 0 && !(await getMeta());
  },

  async status(): Promise<StarterStatus | null> {
    const meta = await getMeta();
    if (!meta) return null;
    const items = (await db.items.bulkGet(meta.itemIds)).filter((i) => !!i);
    const ids = items.map((i) => i!.id);
    const cards = await db.cards.where('itemId').anyOf(ids).toArray();
    const reviewed = new Set(cards.filter((c) => c.reps > 0).map((c) => c.itemId));
    return { dialect: meta.dialect, addedAt: meta.addedAt, count: ids.length, reviewed: reviewed.size };
  },

  /**
   * Add one set to the notebook. A word already there (same Darija, same type) is not added
   * again, and the set's sentences are linked to the learner's own item. Items arrive as new
   * cards, in the content's order, through the daily limit of new cards.
   */
  async add(dialect: Dialect, now = Date.now()): Promise<{ added: number; skipped: number }> {
    const { buildPack } = await loadPack();
    const entries = buildPack(dialect);
    // Answers before questions, so a question can point at its answer when it is created.
    const order = [...entries].sort((a, b) => Number(!!a.replyTo) - Number(!!b.replyTo));
    let added = 0;
    let skipped = 0;
    await db.transaction('rw', db.tables, async () => {
      if (await getMeta()) throw new Error('Le vocabulaire de départ est déjà dans ton carnet.');

      const categoryIds = new Map<string, string>();
      for (const c of entries.flatMap((e) => e.categories)) {
        if (categoryIds.has(c.name)) continue;
        const cat = await categoriesRepo.create(c.name, {
          isSituation: c.isSituation,
          description: c.description,
        });
        categoryIds.set(c.name, cat.id);
      }

      const existing = new Map<string, string>();
      await db.items.each((i) => {
        for (const k of dupKeys(i.type, i.darijaLatin)) if (!existing.has(k)) existing.set(k, i.id);
      });

      const idOf = new Map<string, string>();
      const created = new Map<StarterEntry, string>();
      for (const e of order) {
        const keys = dupKeys(e.type, e.darijaLatin);
        const hit = keys.map((k) => existing.get(k)).find((id) => !!id);
        if (hit) {
          idOf.set(e.key, hit);
          skipped++;
          continue;
        }
        const item = await itemsRepo.create({
          type: e.type,
          french: e.french,
          darijaLatin: e.darijaLatin,
          notes: e.notes,
          categoryIds: [...new Set(e.categories.map((c) => categoryIds.get(c.name)!))],
          verbForms: e.conjugation
            ? TENSES.flatMap((tense) =>
                PERSONS.map((person) => ({ tense, person, darijaLatin: e.conjugation![tense][person] })),
              )
            : [],
          linkedItemIds: [...new Set(e.uses.map((k) => idOf.get(k)).filter((id): id is string => !!id))],
          replyToId: e.replyTo ? idOf.get(e.replyTo) : undefined,
        });
        for (const k of keys) existing.set(k, item.id);
        idOf.set(e.key, item.id);
        created.set(e, item.id);
        added++;
      }

      // New cards of the set come in the content's order: the first entry is the newest.
      const ids: string[] = [];
      for (const [i, e] of entries.entries()) {
        const id = created.get(e);
        if (!id) continue;
        await db.items.update(id, { createdAt: now - i, updatedAt: now });
        ids.push(id);
      }
      await db.meta.put({ key: KEY, value: { dialect, itemIds: ids, addedAt: now } satisfies StarterMeta });
    });
    return { added, skipped };
  },

  /**
   * Take the set back: delete its items never reviewed, not edited and not put in a lesson since
   * they were added. The others stay as ordinary items. Another set can be added afterwards.
   */
  async removeUntouched(): Promise<{ removed: number; kept: number }> {
    let removed = 0;
    let kept = 0;
    await db.transaction('rw', db.tables, async () => {
      const meta = await getMeta();
      if (!meta) return;
      for (const id of meta.itemIds) {
        const item = await db.items.get(id);
        if (!item) continue;
        const reviewed = (await db.cards.where('itemId').equals(id).filter((c) => c.reps > 0).count()) > 0;
        const inLesson = (await db.lessonItems.where('itemId').equals(id).count()) > 0;
        if (reviewed || inLesson || item.updatedAt > meta.addedAt) {
          kept++;
          continue;
        }
        await itemsRepo.deletePermanently(id);
        removed++;
      }
      await db.meta.delete(KEY);
    });
    return { removed, kept };
  },
};
