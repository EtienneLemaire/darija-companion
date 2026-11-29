import Dexie, { type EntityTable, type Table } from 'dexie';
import type {
  Card,
  Category,
  Item,
  ItemCategory,
  Lesson,
  LessonItem,
  Link,
  Meta,
  ReviewLog,
  ToAsk,
  Variant,
  VerbForm,
} from '../domain/types';
import { starterCategories } from './seed';

export const DB_NAME = 'darija-companion';

export class DarijaDb extends Dexie {
  lessons!: EntityTable<Lesson, 'id'>;
  items!: EntityTable<Item, 'id'>;
  verbForms!: EntityTable<VerbForm, 'id'>;
  variants!: EntityTable<Variant, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  itemCategories!: Table<ItemCategory, [string, string]>;
  lessonItems!: Table<LessonItem, [string, string]>;
  links!: Table<Link, [string, string]>;
  cards!: EntityTable<Card, 'id'>;
  reviewLog!: EntityTable<ReviewLog, 'id'>;
  toAsk!: EntityTable<ToAsk, 'id'>;
  meta!: EntityTable<Meta, 'key'>;

  constructor(name = DB_NAME) {
    super(name);

    // v1 — see IMPLEMENTATION_PLAN.md §3. Every later change bumps the version with an
    // upgrade() and a unit test migrating a fixture of the previous version (plan §6).
    this.version(1).stores({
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
    });

    // First launch: starter topics (spec §7) and situations (spec §6).
    this.on('populate', (tx) => {
      const now = Date.now();
      tx.table('categories').bulkAdd(starterCategories(now));
      tx.table('meta').add({ key: 'schemaVersion', value: 1 });
    });
  }
}

export const db = new DarijaDb();

/** Ask the browser not to evict our data (no-op where unsupported; the Android WebView keeps app data anyway). */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* ignore */
  }
  return false;
}
