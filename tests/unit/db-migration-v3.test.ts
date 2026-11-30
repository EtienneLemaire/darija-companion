import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { DarijaDb, SCHEMA_VERSION } from '../../src/data/db';

const NAME = 'darija-migration-v3-test';

/** The v2 schema, exactly as shipped (v1 stores + audioClips). */
const V2_STORES = {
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
  audioClips: 'id, &[ownerType+ownerId], updatedAt, bytes',
};

afterEach(async () => {
  await Dexie.delete(NAME);
});

describe('Dexie v2 → v3 (updatedAt on variants, categories, toAsk)', () => {
  it('fills updatedAt from createdAt (doneAt for an answered question) and keeps everything else', async () => {
    const v2 = new Dexie(NAME);
    v2.version(2).stores(V2_STORES);
    await v2.open();
    const t = 1_700_000_000_000;
    await v2.table('items').add({
      id: 'i1',
      type: 'word',
      french: 'cher',
      darijaLatin: 'ghali',
      searchTokens: ['ghali', 'cher'],
      createdAt: t,
      updatedAt: t + 5,
    });
    await v2.table('variants').bulkAdd([
      { id: 'v1', itemId: 'i1', darijaLatin: 'ghali', source: 'prof', isPreferred: true, createdAt: t },
      { id: 'v2', itemId: 'i1', darijaLatin: 'ghaali', source: 'manuel', isPreferred: false, createdAt: t + 1 },
    ]);
    await v2.table('categories').add({ id: 'c1', name: 'Au café', isSituation: true, createdAt: t + 2 });
    await v2.table('toAsk').bulkAdd([
      { id: 'q1', text: 'Ouverte ?', createdAt: t + 3 },
      { id: 'q2', text: 'Répondue ?', createdAt: t + 3, doneAt: t + 9 },
    ]);
    await v2.table('meta').bulkAdd([
      { key: 'schemaVersion', value: 2 },
      { key: 'settings', value: { dailyNewLimit: 7 } },
    ]);
    v2.close();

    const v3 = new DarijaDb(NAME);
    await v3.open();
    try {
      expect(v3.verno).toBe(SCHEMA_VERSION);
      expect(await v3.variants.get('v1')).toMatchObject({ updatedAt: t, isPreferred: true });
      expect(await v3.variants.get('v2')).toMatchObject({ updatedAt: t + 1, darijaLatin: 'ghaali' });
      expect(await v3.categories.get('c1')).toMatchObject({ name: 'Au café', updatedAt: t + 2 });
      expect(await v3.toAsk.get('q1')).toMatchObject({ updatedAt: t + 3 });
      expect(await v3.toAsk.get('q2')).toMatchObject({ updatedAt: t + 9, doneAt: t + 9 });
      expect(await v3.items.get('i1')).toMatchObject({ updatedAt: t + 5 });
      expect(await v3.categories.count()).toBe(1); // populate doesn't run on upgrade
      expect((await v3.meta.get('settings'))?.value).toEqual({ dailyNewLimit: 7 });
      expect((await v3.meta.get('schemaVersion'))?.value).toBe(SCHEMA_VERSION);
    } finally {
      v3.close();
    }
  });

  it('a fresh database starts at the current version with dated starter categories', async () => {
    const db = new DarijaDb(NAME);
    await db.open();
    try {
      const cats = await db.categories.toArray();
      expect(cats.length).toBeGreaterThan(0);
      expect(cats.every((c) => c.updatedAt === c.createdAt)).toBe(true);
      expect((await db.meta.get('schemaVersion'))?.value).toBe(SCHEMA_VERSION);
    } finally {
      db.close();
    }
  });
});
