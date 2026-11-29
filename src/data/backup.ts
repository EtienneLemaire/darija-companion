import { z } from 'zod';
import { db } from './db';
import * as s from '../domain/schemas';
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

export const BACKUP_APP = 'darija-companion';
/** Bumped together with the Dexie schema version. */
export const BACKUP_SCHEMA_VERSION = 1;

export interface BackupData {
  lessons: Lesson[];
  items: Item[];
  verbForms: VerbForm[];
  variants: Variant[];
  categories: Category[];
  itemCategories: ItemCategory[];
  lessonItems: LessonItem[];
  links: Link[];
  cards: Card[];
  reviewLog: ReviewLog[];
  toAsk: ToAsk[];
  meta: Meta[];
}

export interface Backup {
  app: typeof BACKUP_APP;
  schemaVersion: number;
  exportedAt: number;
  data: BackupData;
}

export type TableName = keyof BackupData;

const TABLE_SCHEMAS: { [K in TableName]: z.ZodType<BackupData[K][number], z.ZodTypeDef, unknown> } = {
  lessons: s.lessonSchema,
  items: s.itemSchema,
  verbForms: s.verbFormSchema,
  variants: s.variantSchema,
  categories: s.categorySchema,
  itemCategories: s.itemCategorySchema,
  lessonItems: s.lessonItemSchema,
  links: s.linkSchema,
  cards: s.cardSchema,
  reviewLog: s.reviewLogSchema,
  toAsk: s.toAskSchema,
  meta: s.metaSchema,
};

export const TABLES = Object.keys(TABLE_SCHEMAS) as TableName[];

export const TABLE_LABEL: Record<TableName, string> = {
  lessons: 'Leçons',
  items: 'Éléments',
  verbForms: 'Formes verbales',
  variants: 'Variantes',
  categories: 'Thèmes et situations',
  itemCategories: 'Liens élément–thème',
  lessonItems: 'Liens élément–leçon',
  links: 'Liens entre éléments',
  cards: 'Cartes de révision',
  reviewLog: 'Historique de révision',
  toAsk: 'À demander',
  meta: 'Réglages',
};

/** Meta keys that describe this device, not the learner's data. */
const LOCAL_META = new Set(['lastBackupAt', 'persistenceProbe', 'schemaVersion']);

const tables = () => ({
  lessons: db.lessons,
  items: db.items,
  verbForms: db.verbForms,
  variants: db.variants,
  categories: db.categories,
  itemCategories: db.itemCategories,
  lessonItems: db.lessonItems,
  links: db.links,
  cards: db.cards,
  reviewLog: db.reviewLog,
  toAsk: db.toAsk,
  meta: db.meta,
});

export interface ValidationIssue {
  table?: TableName;
  index?: number;
  message: string;
}

export interface ValidationReport {
  ok: boolean;
  /** Parsed backup, present when `ok`. */
  backup?: Backup;
  counts: Partial<Record<TableName, number>>;
  exportedAt?: number;
  /** Blocking problems (nothing is imported). */
  errors: ValidationIssue[];
  /** Harmless problems that are fixed on import (dangling links are dropped). */
  warnings: ValidationIssue[];
}

const MAX_ISSUES = 20;

function describe(err: z.ZodError): string {
  return err.issues
    .slice(0, 3)
    .map((i) => `${i.path.join('.') || '(racine)'} : ${i.message}`)
    .join(' ; ');
}

/** Validate an untrusted JSON value against the backup format and check references between tables. */
export function validateBackup(json: unknown): ValidationReport {
  const report: ValidationReport = { ok: false, counts: {}, errors: [], warnings: [] };
  const envelope = z
    .object({
      app: z.literal(BACKUP_APP, {
        errorMap: () => ({ message: "Ce fichier n'est pas une sauvegarde Darija Companion" }),
      }),
      schemaVersion: z.number().int().positive(),
      exportedAt: z.number().int().nonnegative(),
      data: z.record(z.unknown()),
    })
    .safeParse(json);
  if (!envelope.success) {
    report.errors.push({ message: describe(envelope.error) });
    return report;
  }
  const env = envelope.data;
  report.exportedAt = env.exportedAt;
  if (env.schemaVersion > BACKUP_SCHEMA_VERSION) {
    report.errors.push({
      message: `Sauvegarde faite avec une version plus récente de l'application (format ${env.schemaVersion}). Mets l'application à jour.`,
    });
    return report;
  }

  const data = {} as BackupData;
  for (const table of TABLES) {
    const raw = env.data[table] ?? [];
    if (!Array.isArray(raw)) {
      report.errors.push({ table, message: `${TABLE_LABEL[table]} : une liste est attendue` });
      continue;
    }
    const rows: unknown[] = [];
    raw.forEach((row, index) => {
      const parsed = TABLE_SCHEMAS[table].safeParse(row);
      if (parsed.success) {
        rows.push(parsed.data);
      } else if (report.errors.length < MAX_ISSUES) {
        report.errors.push({
          table,
          index,
          message: `${TABLE_LABEL[table]} n° ${index + 1} — ${describe(parsed.error)}`,
        });
      } else if (report.errors.length === MAX_ISSUES) {
        report.errors.push({ message: '… autres erreurs non affichées' });
      }
    });
    (data as unknown as Record<TableName, unknown[]>)[table] = rows;
    report.counts[table] = raw.length;
  }

  // Duplicate ids inside one table.
  for (const table of [
    'lessons',
    'items',
    'verbForms',
    'variants',
    'categories',
    'cards',
    'reviewLog',
    'toAsk',
  ] as const) {
    const ids = new Set<string>();
    for (const row of data[table] ?? []) {
      if (ids.has(row.id))
        report.errors.push({ table, message: `${TABLE_LABEL[table]} : identifiant en double ${row.id}` });
      ids.add(row.id);
    }
  }
  const names = new Set<string>();
  for (const c of data.categories ?? []) {
    if (names.has(c.name))
      report.errors.push({ table: 'categories', message: `Thème en double : ${c.name}` });
    names.add(c.name);
  }

  if (report.errors.length) return report;

  // References: dangling rows are dropped (and reported), never imported half-linked.
  const itemIds = new Set(data.items.map((i) => i.id));
  const lessonIds = new Set(data.lessons.map((l) => l.id));
  const categoryIds = new Set(data.categories.map((c) => c.id));
  const cardIds = new Set(data.cards.map((c) => c.id));
  const drop = <T>(table: TableName, rows: T[], keep: (r: T) => boolean): T[] => {
    const kept = rows.filter(keep);
    if (kept.length < rows.length)
      report.warnings.push({
        table,
        message: `${TABLE_LABEL[table]} : ${rows.length - kept.length} lien(s) vers un élément absent ignoré(s)`,
      });
    return kept;
  };
  data.verbForms = drop('verbForms', data.verbForms, (f) => itemIds.has(f.verbId));
  data.variants = drop('variants', data.variants, (v) => itemIds.has(v.itemId));
  data.itemCategories = drop(
    'itemCategories',
    data.itemCategories,
    (l) => itemIds.has(l.itemId) && categoryIds.has(l.categoryId),
  );
  data.lessonItems = drop(
    'lessonItems',
    data.lessonItems,
    (l) => itemIds.has(l.itemId) && lessonIds.has(l.lessonId),
  );
  data.links = drop('links', data.links, (l) => itemIds.has(l.fromId) && itemIds.has(l.toId));
  data.cards = drop('cards', data.cards, (c) => itemIds.has(c.itemId));
  data.reviewLog = drop('reviewLog', data.reviewLog, (l) => cardIds.has(l.cardId));
  data.meta = data.meta.filter((m) => !LOCAL_META.has(m.key));

  report.ok = true;
  report.backup = { app: BACKUP_APP, schemaVersion: env.schemaVersion, exportedAt: env.exportedAt, data };
  return report;
}

const updatedAt = (r: unknown): number => {
  const o = r as { updatedAt?: number; createdAt?: number; addedAt?: number; reviewedAt?: number };
  return o.updatedAt ?? o.createdAt ?? o.addedAt ?? o.reviewedAt ?? 0;
};

export interface ImportResult {
  mode: 'replace' | 'merge';
  /** Rows written per table. */
  written: Partial<Record<TableName, number>>;
}

export const backupRepo = {
  /** Every table, as one JSON-serialisable object. Also records the backup date. */
  async exportAll(now = Date.now()): Promise<Backup> {
    const t = tables();
    const data = {} as BackupData;
    await db.transaction('r', Object.values(t), async () => {
      for (const table of TABLES) {
        (data as unknown as Record<TableName, unknown[]>)[table] = await t[table].toArray();
      }
    });
    data.meta = data.meta.filter((m) => !LOCAL_META.has(m.key));
    await db.meta.put({ key: 'lastBackupAt', value: now });
    return { app: BACKUP_APP, schemaVersion: BACKUP_SCHEMA_VERSION, exportedAt: now, data };
  },

  validate: validateBackup,

  /** Erase everything and load the backup, in one transaction (all or nothing). */
  async importReplace(backup: Backup): Promise<ImportResult> {
    const t = tables();
    const written: ImportResult['written'] = {};
    await db.transaction('rw', Object.values(t), async () => {
      for (const table of TABLES) {
        if (table === 'meta') {
          await db.meta.filter((m) => !LOCAL_META.has(m.key)).delete();
        } else {
          await t[table].clear();
        }
        const rows = backup.data[table] as never[];
        await (t[table] as unknown as { bulkPut(rows: never[]): Promise<unknown> }).bulkPut(rows);
        written[table] = rows.length;
      }
    });
    return { mode: 'replace', written };
  },

  /**
   * Merge by id: rows missing here are added; for rows on both sides, the newest
   * `updatedAt` wins. Categories with the same name are treated as the same category.
   * One transaction: all or nothing.
   */
  async importMerge(backup: Backup): Promise<ImportResult> {
    const t = tables();
    const written: ImportResult['written'] = {};
    const d = backup.data;
    await db.transaction('rw', Object.values(t), async () => {
      // Categories: unique by name → map incoming ids onto existing ones.
      const catMap = new Map<string, string>();
      let n = 0;
      for (const c of d.categories) {
        const byId = await db.categories.get(c.id);
        const byName = await db.categories.where('name').equals(c.name).first();
        if (byName && byName.id !== c.id) {
          catMap.set(c.id, byName.id);
          continue;
        }
        if (!byId) {
          await db.categories.add(c);
          n++;
        }
      }
      written.categories = n;
      const cat = (id: string) => catMap.get(id) ?? id;

      const mergeById = async <
        K extends 'lessons' | 'items' | 'verbForms' | 'variants' | 'toAsk' | 'reviewLog',
      >(
        table: K,
        rows: BackupData[K],
      ) => {
        const tbl = t[table] as unknown as {
          bulkGet(ids: string[]): Promise<Array<{ id: string } | undefined>>;
          bulkPut(rows: unknown[]): Promise<unknown>;
        };
        const existing = await tbl.bulkGet(rows.map((r) => r.id));
        const toWrite = rows.filter((r, i) => !existing[i] || updatedAt(r) > updatedAt(existing[i]));
        await tbl.bulkPut(toWrite);
        written[table] = toWrite.length;
      };
      await mergeById('lessons', d.lessons);
      await mergeById('items', d.items);
      await mergeById('verbForms', d.verbForms);
      await mergeById('variants', d.variants);
      await mergeById('reviewLog', d.reviewLog);
      await mergeById(
        'toAsk',
        d.toAsk.map((x) => (x.categoryId ? { ...x, categoryId: cat(x.categoryId) } : x)),
      );

      // Cards: by id, newest wins; one card per (item, direction).
      let cardsWritten = 0;
      for (const c of d.cards) {
        const same = await db.cards.where('[itemId+direction]').equals([c.itemId, c.direction]).toArray();
        const newest = same.reduce<Card | undefined>(
          (a, b) => (!a || b.updatedAt > a.updatedAt ? b : a),
          undefined,
        );
        if (newest && newest.updatedAt >= c.updatedAt) continue;
        await db.cards.bulkDelete(same.map((x) => x.id));
        await db.cards.put(c);
        if (newest && newest.id !== c.id) {
          // Keep the review history attached to the surviving card.
          await db.reviewLog
            .where('cardId')
            .equals(newest.id)
            .modify((l) => {
              l.cardId = c.id;
            });
        }
        cardsWritten++;
      }
      written.cards = cardsWritten;

      // Join tables: union.
      await db.itemCategories.bulkPut(d.itemCategories.map((l) => ({ ...l, categoryId: cat(l.categoryId) })));
      written.itemCategories = d.itemCategories.length;
      const lessonLinks = [];
      for (const l of d.lessonItems)
        if (!(await db.lessonItems.get([l.lessonId, l.itemId]))) lessonLinks.push(l);
      await db.lessonItems.bulkPut(lessonLinks);
      written.lessonItems = lessonLinks.length;
      const links = [];
      for (const l of d.links) if (!(await db.links.get([l.fromId, l.toId]))) links.push(l);
      await db.links.bulkPut(links);
      written.links = links.length;

      // Settings: only when this device has none yet.
      let metaWritten = 0;
      for (const m of d.meta) {
        if (!(await db.meta.get(m.key))) {
          await db.meta.put(m);
          metaWritten++;
        }
      }
      written.meta = metaWritten;
    });
    return { mode: 'merge', written };
  },

  async lastBackupAt(): Promise<number | undefined> {
    const row = await db.meta.get('lastBackupAt');
    return typeof row?.value === 'number' ? row.value : undefined;
  },

  /** Home reminder: last backup (or, if never, the first item) is older than 14 days. */
  async needsReminder(now = Date.now(), days = 14): Promise<{ due: boolean; lastBackupAt?: number }> {
    const last = await this.lastBackupAt();
    const reference = last ?? (await db.items.orderBy('updatedAt').first())?.createdAt;
    return {
      due: reference !== undefined && now - reference > days * 24 * 60 * 60 * 1000,
      lastBackupAt: last,
    };
  },
};

/** File name for an export: darija-companion-2026-11-28.json */
export function backupFileName(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${BACKUP_APP}-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}
