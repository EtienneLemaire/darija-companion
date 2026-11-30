import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { DarijaDb } from '../../src/data/db';

const NAME = 'darija-migration-v4-test';

/** The v3 schema, exactly as shipped (v2 stores; v3 changed no index). */
const V3_STORES = {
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

describe('Dexie v3 → v4 (lesson notes and their photos)', () => {
  it('adds the empty note tables and keeps everything else', async () => {
    const v3 = new Dexie(NAME);
    v3.version(3).stores(V3_STORES);
    await v3.open();
    const t = 1_700_000_000_000;
    await v3.table('lessons').add({
      id: 'l1',
      number: 8,
      title: 'Au marché',
      date: '2026-11-24',
      notes: 'Saluer avant de demander un prix.',
      status: 'in_progress',
      createdAt: t,
      updatedAt: t,
    });
    await v3.table('items').add({
      id: 'i1',
      type: 'word',
      french: 'cher',
      darijaLatin: 'ghali',
      searchTokens: ['ghali', 'cher'],
      createdAt: t,
      updatedAt: t + 5,
    });
    await v3.table('lessonItems').add({ lessonId: 'l1', itemId: 'i1', addedAt: t });
    await v3.table('meta').bulkAdd([
      { key: 'schemaVersion', value: 3 },
      { key: 'settings', value: { dailyNewLimit: 7 } },
    ]);
    v3.close();

    const v4 = new DarijaDb(NAME);
    await v4.open();
    try {
      expect(v4.verno).toBe(4);
      expect(await v4.lessons.get('l1')).toMatchObject({ notes: 'Saluer avant de demander un prix.' });
      expect(await v4.items.get('i1')).toMatchObject({ updatedAt: t + 5 });
      expect(await v4.lessonItems.count()).toBe(1);
      expect(await v4.lessonNotes.count()).toBe(0);
      expect(await v4.notePhotos.count()).toBe(0);
      // The new indexes work.
      await v4.lessonNotes.add({
        id: 'n1',
        lessonId: 'l1',
        kind: 'trap',
        body: '[ghali] = cher',
        examples: [],
        createdAt: t,
        updatedAt: t,
      });
      expect(await v4.lessonNotes.where('lessonId').equals('l1').count()).toBe(1);
      expect((await v4.meta.get('settings'))?.value).toEqual({ dailyNewLimit: 7 });
      expect((await v4.meta.get('schemaVersion'))?.value).toBe(4);
    } finally {
      v4.close();
    }
  });
});
