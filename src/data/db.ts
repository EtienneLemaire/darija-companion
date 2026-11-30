import Dexie, { type EntityTable, type Table } from 'dexie';
import type {
  AudioClip,
  Card,
  Category,
  Item,
  ItemCategory,
  Lesson,
  LessonItem,
  LessonNote,
  Link,
  Meta,
  NotePhoto,
  ReviewLog,
  ToAsk,
  Variant,
  VerbForm,
} from '../domain/types';
import { starterCategories } from './seed';

export const DB_NAME = 'darija-companion';
/** Current Dexie schema version (kept in meta.schemaVersion). */
export const SCHEMA_VERSION = 4;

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
  audioClips!: EntityTable<AudioClip, 'id'>;
  lessonNotes!: EntityTable<LessonNote, 'id'>;
  notePhotos!: EntityTable<NotePhoto, 'id'>;

  constructor(name = DB_NAME, { onVersionChange = reloadPage }: { onVersionChange?: () => void } = {}) {
    super(name);

    // A newer version of the app (another tab or window, PWA_PLAN.md §3) wants to upgrade the
    // schema: let it, and reload into the new version instead of blocking it.
    this.on('versionchange', () => {
      this.close();
      onVersionChange();
    });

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

    // v2 — audio recordings (AUDIO_PLAN.md §5.2). New table only, no data migration. `bytes` is
    // indexed so the total size can be read from the index without loading the recordings.
    this.version(2)
      .stores({ audioClips: 'id, &[ownerType+ownerId], updatedAt, bytes' })
      .upgrade(async (tx) => {
        await tx.table('meta').put({ key: 'schemaVersion', value: 2 });
      });

    // v3 — `updatedAt` on variants, categories and toAsk, so a backup merge can tell which side
    // changed last (it used to fall back to createdAt, so edits there never merged). No index change.
    this.version(3)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table('variants')
          .toCollection()
          .modify((v: { createdAt: number; updatedAt?: number }) => {
            v.updatedAt ??= v.createdAt;
          });
        await tx
          .table('categories')
          .toCollection()
          .modify((c: { createdAt: number; updatedAt?: number }) => {
            c.updatedAt ??= c.createdAt;
          });
        await tx
          .table('toAsk')
          .toCollection()
          .modify((t: { createdAt: number; doneAt?: number; updatedAt?: number }) => {
            t.updatedAt ??= t.doneAt ?? t.createdAt;
          });
        await tx.table('meta').put({ key: 'schemaVersion', value: 3 });
      });

    // v4 — lesson notes (the lesson's "Cours" tab, the Mémo) and their board photos. New tables
    // only, no data migration. Like audioClips, `bytes` is indexed for the total size.
    this.version(4)
      .stores({
        lessonNotes: 'id, lessonId, kind, updatedAt',
        notePhotos: 'id, &noteId, updatedAt, bytes',
      })
      .upgrade(async (tx) => {
        await tx.table('meta').put({ key: 'schemaVersion', value: 4 });
      });

    // First launch: starter topics (spec §7) and situations (spec §6).
    this.on('populate', (tx) => {
      const now = Date.now();
      tx.table('categories').bulkAdd(starterCategories(now));
      tx.table('meta').add({ key: 'schemaVersion', value: SCHEMA_VERSION });
    });
  }
}

function reloadPage() {
  if (typeof location !== 'undefined') location.reload();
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
