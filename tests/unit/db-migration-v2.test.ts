import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { DarijaDb, SCHEMA_VERSION } from '../../src/data/db';

const NAME = 'darija-migration-v2-test';

/** The v1 schema, exactly as shipped (IMPLEMENTATION_PLAN.md §3). */
const V1_STORES = {
  lessons: 'id, number, date, status, updatedAt',
  items: 'id, type, updatedAt, archivedAt, *searchTokens',
  verbForms: 'id, verbId, [verbId+tense+person]',
  variants: 'id, itemId',
  categories: 'id, &name',
  itemCategories: '[itemId+categoryId], categoryId',
  lessonItems: '[lessonId+itemId], itemId, lessonId',
  links: '[fromId+toId], toId',
  cards: 'id, itemId, [itemId+direction], due, state',
  reviewLog: 'id, cardId, reviewedAt',
  toAsk: 'id, createdAt, doneAt',
  meta: 'key',
};

afterEach(async () => {
  await Dexie.delete(NAME);
});

describe('Dexie v1 → v2 (audio recordings)', () => {
  it('keeps every table intact and adds an empty audioClips table', async () => {
    const v1 = new Dexie(NAME);
    v1.version(1).stores(V1_STORES);
    await v1.open();
    const now = 1_700_000_000_000;
    await v1.table('lessons').add({
      id: 'l1',
      number: 8,
      title: 'Au marché',
      date: '2026-11-24',
      status: 'in_progress',
      createdAt: now,
      updatedAt: now,
    });
    await v1.table('items').add({
      id: 'i1',
      type: 'word',
      french: 'cher',
      darijaLatin: 'ghali',
      searchTokens: ['ghali', 'cher'],
      createdAt: now,
      updatedAt: now,
    });
    await v1.table('variants').add({
      id: 'v1',
      itemId: 'i1',
      darijaLatin: 'ghali',
      source: 'prof',
      isPreferred: true,
      createdAt: now,
    });
    await v1.table('categories').add({ id: 'c1', name: 'Au café', isSituation: true, createdAt: now });
    await v1.table('lessonItems').add({ lessonId: 'l1', itemId: 'i1', addedAt: now });
    await v1.table('cards').add({
      id: 'k1',
      itemId: 'i1',
      direction: 'fr_dj',
      state: 'review',
      due: now,
      reps: 3,
      lapses: 0,
      createdAt: now,
      updatedAt: now,
    });
    await v1.table('reviewLog').add({ id: 'r1', cardId: 'k1', itemId: 'i1', rating: 'good', reviewedAt: now });
    await v1.table('toAsk').add({ id: 't1', text: 'Comment dit-on ?', createdAt: now });
    await v1.table('meta').bulkAdd([
      { key: 'schemaVersion', value: 1 },
      { key: 'settings', value: { dailyNewLimit: 7 } },
    ]);
    v1.close();

    // Opens at the current version: v1 → v2 → v3 (see db-migration-v3.test.ts for v3 itself).
    const v2 = new DarijaDb(NAME);
    await v2.open();
    try {
      expect(v2.verno).toBe(SCHEMA_VERSION);
      expect(await v2.items.get('i1')).toMatchObject({ darijaLatin: 'ghali' });
      expect(await v2.lessons.count()).toBe(1);
      expect(await v2.variants.count()).toBe(1);
      expect(await v2.categories.count()).toBe(1); // populate doesn't run on upgrade
      expect(await v2.lessonItems.count()).toBe(1);
      expect(await v2.cards.get('k1')).toMatchObject({ state: 'review', reps: 3 });
      expect(await v2.reviewLog.count()).toBe(1);
      expect(await v2.toAsk.count()).toBe(1);
      expect((await v2.meta.get('settings'))?.value).toEqual({ dailyNewLimit: 7 });
      expect((await v2.meta.get('schemaVersion'))?.value).toBe(SCHEMA_VERSION);
      expect(await v2.audioClips.count()).toBe(0);
      expect(
        await v2.audioClips.where('[ownerType+ownerId]').equals(['item', 'i1']).count(),
      ).toBe(0);
    } finally {
      v2.close();
    }
  });
});
