import { z } from 'zod';
import { db } from './db';
import * as s from '../domain/schemas';
import { base64ToBytes, bytesToBase64 } from '../domain/base64';
import { clozeFor } from '../domain/cloze';
import { backupReminderDue } from '../domain/reminders';
import type {
  AudioClip,
  AudioClipFileRow,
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
  NotePhotoFileRow,
  ReviewLog,
  ToAsk,
  Variant,
  VerbForm,
} from '../domain/types';
import { cardsRepo } from './repositories/cards';
import { settingsRepo } from './repositories/settings';

export const BACKUP_APP = 'darija-companion';
/**
 * Bumped together with the Dexie schema version. v2: `audioClips` (bytes in base64) and `kind`.
 * v3: `updatedAt` on variants, categories and toAsk. v4: `lessonNotes` and `notePhotos` (bytes in
 * base64). Older files still import (no recordings / notes, kind = backup; a missing `updatedAt` is
 * taken from `createdAt`, or `doneAt` for a question).
 */
export const BACKUP_SCHEMA_VERSION = 4;

/**
 * 'backup': the learner's own copy (everything). 'carnet': a notebook given to another learner,
 * content + recordings without review state, doubts or settings (AUDIO_PLAN.md §6.2).
 */
export type BackupKind = 'backup' | 'carnet';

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
  audioClips: AudioClip[];
  lessonNotes: LessonNote[];
  notePhotos: NotePhoto[];
}

/** A validated backup, ready to import (recordings as ArrayBuffers). */
export interface Backup {
  app: typeof BACKUP_APP;
  schemaVersion: number;
  /** Absent in v1 files = 'backup'. */
  kind?: BackupKind;
  exportedAt: number;
  data: BackupData;
}

export type TableName = keyof BackupData;

/** The JSON written to the file: like `Backup`, with the recordings' bytes in base64. */
export interface BackupFile {
  app: typeof BACKUP_APP;
  schemaVersion: number;
  kind: BackupKind;
  exportedAt: number;
  data: Omit<BackupData, 'audioClips' | 'notePhotos'> & {
    audioClips: AudioClipFileRow[];
    notePhotos: NotePhotoFileRow[];
  };
}

/** Tables a shared carnet carries; progress, doubts and settings stay personal. */
export const CARNET_TABLES = [
  'lessons',
  'items',
  'verbForms',
  'variants',
  'categories',
  'itemCategories',
  'lessonItems',
  'links',
  'audioClips',
  'lessonNotes',
  'notePhotos',
] as const satisfies readonly TableName[];
type CarnetTable = (typeof CARNET_TABLES)[number];
const PERSONAL_TABLES: readonly TableName[] = ['cards', 'reviewLog', 'toAsk', 'meta'];

export interface CarnetFile extends Omit<BackupFile, 'data' | 'kind'> {
  kind: 'carnet';
  data: Pick<BackupFile['data'], CarnetTable>;
}

/** In the file: base64 bytes whose decoded length must match `bytes`. */
const audioClipFromFile = s.audioClipFileSchema
  .transform((row) => ({ ...row, data: base64ToBytes(row.data) }))
  .refine((clip) => clip.data.byteLength === clip.bytes, {
    message: 'taille des données audio incohérente',
    path: ['bytes'],
  });

const toFileRow = (c: AudioClip): AudioClipFileRow => ({ ...c, data: bytesToBase64(c.data) });

const notePhotoFromFile = s.notePhotoFileSchema
  .transform((row) => ({ ...row, data: base64ToBytes(row.data) }))
  .refine((p) => p.data.byteLength === p.bytes, {
    message: 'taille de la photo incohérente',
    path: ['bytes'],
  });

const photoToFileRow = (p: NotePhoto): NotePhotoFileRow => ({ ...p, data: bytesToBase64(p.data) });

/** Rows from a format 1 / 2 file have no `updatedAt`: take it from `fallback` before validating. */
const withUpdatedAt = <T extends z.ZodTypeAny>(
  schema: T,
  fallback: (row: Record<string, unknown>) => unknown,
) =>
  z.preprocess(
    (row) =>
      row && typeof row === 'object' && !('updatedAt' in row)
        ? { ...row, updatedAt: fallback(row as Record<string, unknown>) }
        : row,
    schema,
  );

const TABLE_SCHEMAS: { [K in TableName]: z.ZodType<BackupData[K][number], z.ZodTypeDef, unknown> } = {
  lessons: s.lessonSchema,
  items: s.itemSchema,
  verbForms: s.verbFormSchema,
  variants: withUpdatedAt(s.variantSchema, (r) => r.createdAt),
  categories: withUpdatedAt(s.categorySchema, (r) => r.createdAt),
  itemCategories: s.itemCategorySchema,
  lessonItems: s.lessonItemSchema,
  links: s.linkSchema,
  cards: s.cardSchema,
  reviewLog: s.reviewLogSchema,
  toAsk: withUpdatedAt(s.toAskSchema, (r) => r.doneAt ?? r.createdAt),
  meta: s.metaSchema,
  audioClips: audioClipFromFile as unknown as z.ZodType<AudioClip, z.ZodTypeDef, unknown>,
  lessonNotes: s.lessonNoteSchema,
  notePhotos: notePhotoFromFile as unknown as z.ZodType<NotePhoto, z.ZodTypeDef, unknown>,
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
  audioClips: 'Enregistrements audio',
  lessonNotes: 'Notes de cours',
  notePhotos: 'Photos des notes',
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
  audioClips: db.audioClips,
  lessonNotes: db.lessonNotes,
  notePhotos: db.notePhotos,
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
  kind?: BackupKind;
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
      kind: z.enum(['backup', 'carnet']).optional(),
      exportedAt: z.number().int().nonnegative(),
      data: z.record(z.unknown()),
    })
    .safeParse(json);
  if (!envelope.success) {
    report.errors.push({ message: describe(envelope.error) });
    return report;
  }
  const env = envelope.data;
  const kind: BackupKind = env.kind ?? 'backup';
  report.exportedAt = env.exportedAt;
  report.kind = kind;
  if (env.schemaVersion > BACKUP_SCHEMA_VERSION) {
    report.errors.push({
      message: `Sauvegarde faite avec une version plus récente de l'application (format ${env.schemaVersion}). Mets l'application à jour.`,
    });
    return report;
  }

  const data = {} as BackupData;
  for (const table of TABLES) {
    // A carnet never brings someone else's progress, doubts or settings, whatever the file says.
    const personal = kind === 'carnet' && PERSONAL_TABLES.includes(table);
    const raw = personal ? [] : (env.data[table] ?? []);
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
    'audioClips',
    'lessonNotes',
    'notePhotos',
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
  const owners = new Set<string>();
  for (const c of data.audioClips ?? []) {
    if (owners.has(c.ownerId))
      report.errors.push({
        table: 'audioClips',
        message: `Deux enregistrements pour l'élément ${c.ownerId}`,
      });
    owners.add(c.ownerId);
  }
  const photoNotes = new Set<string>();
  for (const p of data.notePhotos ?? []) {
    if (photoNotes.has(p.noteId))
      report.errors.push({ table: 'notePhotos', message: `Deux photos pour la note ${p.noteId}` });
    photoNotes.add(p.noteId);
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
  data.audioClips = drop('audioClips', data.audioClips, (c) => itemIds.has(c.ownerId));
  data.lessonNotes = drop('lessonNotes', data.lessonNotes, (n) => lessonIds.has(n.lessonId));
  const noteIds = new Set(data.lessonNotes.map((n) => n.id));
  data.notePhotos = drop('notePhotos', data.notePhotos, (p) => noteIds.has(p.noteId));
  data.meta = data.meta.filter((m) => !LOCAL_META.has(m.key));

  report.ok = true;
  report.backup = {
    app: BACKUP_APP,
    schemaVersion: env.schemaVersion,
    kind,
    exportedAt: env.exportedAt,
    data,
  };
  return report;
}

const updatedAt = (r: unknown): number => {
  const o = r as { updatedAt?: number; createdAt?: number; addedAt?: number; reviewedAt?: number };
  return o.updatedAt ?? o.createdAt ?? o.addedAt ?? o.reviewedAt ?? 0;
};

export interface ImportResult {
  mode: 'replace' | 'merge';
  kind: BackupKind;
  /** Rows written per table. */
  written: Partial<Record<TableName, number>>;
  /** Carnet: review cards created for the imported items (they arrive as new cards). */
  newCards?: number;
}

export const backupRepo = {
  /**
   * Every table, as one JSON-serialisable object (recordings in base64). `includeAudio: false`
   * leaves the recordings out (smaller file). Doesn't record the backup date: the caller does,
   * with `markBackedUp`, once the file was actually handed over.
   */
  async exportAll(now = Date.now(), opts: { includeAudio?: boolean } = {}): Promise<BackupFile> {
    const includeAudio = opts.includeAudio ?? true;
    const t = tables();
    const data = {} as BackupData;
    await db.transaction('r', Object.values(t), async () => {
      for (const table of TABLES) {
        if (table === 'audioClips' && !includeAudio) data.audioClips = [];
        else (data as unknown as Record<TableName, unknown[]>)[table] = await t[table].toArray();
      }
    });
    data.meta = data.meta.filter((m) => !LOCAL_META.has(m.key));
    return {
      app: BACKUP_APP,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      kind: 'backup',
      exportedAt: now,
      data: {
        ...data,
        audioClips: data.audioClips.map(toFileRow),
        notePhotos: data.notePhotos.map(photoToFileRow),
      },
    };
  },

  /**
   * "Partager mon carnet": the notebook for another learner. Content and recordings, never
   * review state, doubts or settings. Archived items stay home. Not a backup (no date recorded).
   */
  async exportCarnet(opts: { includeLessons?: boolean; now?: number } = {}): Promise<CarnetFile> {
    const now = opts.now ?? Date.now();
    const t = tables();
    const raw = {} as Pick<BackupData, CarnetTable>;
    await db.transaction(
      'r',
      CARNET_TABLES.map((k) => t[k]),
      async () => {
        for (const table of CARNET_TABLES) {
          (raw as unknown as Record<string, unknown[]>)[table] = await t[table].toArray();
        }
      },
    );
    const items = raw.items.filter((i) => !i.archivedAt);
    const ids = new Set(items.map((i) => i.id));
    return {
      app: BACKUP_APP,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      kind: 'carnet',
      exportedAt: now,
      data: {
        lessons: opts.includeLessons ? raw.lessons : [],
        items,
        verbForms: raw.verbForms.filter((f) => ids.has(f.verbId)),
        variants: raw.variants.filter((v) => ids.has(v.itemId)),
        categories: raw.categories,
        itemCategories: raw.itemCategories.filter((l) => ids.has(l.itemId)),
        lessonItems: opts.includeLessons ? raw.lessonItems.filter((l) => ids.has(l.itemId)) : [],
        links: raw.links.filter((l) => ids.has(l.fromId) && ids.has(l.toId)),
        audioClips: raw.audioClips.filter((c) => ids.has(c.ownerId)).map(toFileRow),
        // Notes belong to lessons: shared with them, or not at all.
        lessonNotes: opts.includeLessons ? raw.lessonNotes : [],
        notePhotos: opts.includeLessons ? raw.notePhotos.map(photoToFileRow) : [],
      },
    };
  },

  /**
   * The export was saved or shared (not cancelled) and holds everything: from now on it is "Dernière
   * sauvegarde" and the Home reminder waits again. An export without the recordings doesn't count.
   */
  async markBackedUp(at: number): Promise<void> {
    await db.meta.put({ key: 'lastBackupAt', value: at });
  },

  validate: validateBackup,

  /** Erase everything and load the backup, in one transaction (all or nothing). Not for a carnet. */
  async importReplace(backup: Backup): Promise<ImportResult> {
    if (backup.kind === 'carnet') throw new Error('Un carnet partagé se fusionne, il ne remplace rien.');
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
    return { mode: 'replace', kind: 'backup', written };
  },

  /**
   * Merge by id: rows missing here are added; for rows on both sides, the newest
   * `updatedAt` wins. Categories with the same name are treated as the same category.
   * One transaction: all or nothing. A carnet's items without cards here get new cards, so they
   * enter review through the daily new-card limit, never as due reviews.
   */
  async importMerge(backup: Backup): Promise<ImportResult> {
    const t = tables();
    const written: ImportResult['written'] = {};
    const d = backup.data;
    const kind: BackupKind = backup.kind ?? 'backup';
    const settings = kind === 'carnet' ? await settingsRepo.get() : undefined;
    let newCards = 0;
    await db.transaction('rw', Object.values(t), async () => {
      // Categories: unique by name → map incoming ids onto existing ones. Same id on both sides:
      // the newest wins (a rename made on the other device).
      const catMap = new Map<string, string>();
      let n = 0;
      for (const c of d.categories) {
        const byId = await db.categories.get(c.id);
        const byName = await db.categories.where('name').equals(c.name).first();
        if (byName && byName.id !== c.id) {
          catMap.set(c.id, byName.id);
          continue;
        }
        if (!byId || c.updatedAt > byId.updatedAt) {
          await db.categories.put(c);
          n++;
        }
      }
      written.categories = n;
      const cat = (id: string) => catMap.get(id) ?? id;

      const mergeById = async <
        K extends 'lessons' | 'items' | 'verbForms' | 'variants' | 'toAsk' | 'reviewLog' | 'lessonNotes',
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
      await mergeById('lessonNotes', d.lessonNotes);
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

      // Recordings: one per item, the newest wins.
      let clipsWritten = 0;
      for (const c of d.audioClips) {
        const here = await db.audioClips.where('[ownerType+ownerId]').equals([c.ownerType, c.ownerId]).first();
        if (here && here.updatedAt >= c.updatedAt) continue;
        if (here && here.id !== c.id) await db.audioClips.delete(here.id);
        await db.audioClips.put(c);
        clipsWritten++;
      }
      written.audioClips = clipsWritten;

      // Note photos: one per note, the newest wins.
      let photosWritten = 0;
      for (const p of d.notePhotos) {
        const here = await db.notePhotos.where('noteId').equals(p.noteId).first();
        if (here && here.updatedAt >= p.updatedAt) continue;
        if (here && here.id !== p.id) await db.notePhotos.delete(here.id);
        await db.notePhotos.put(p);
        photosWritten++;
      }
      written.notePhotos = photosWritten;

      // Settings: only when this device has none yet.
      let metaWritten = 0;
      for (const m of d.meta) {
        if (!(await db.meta.get(m.key))) {
          await db.meta.put(m);
          metaWritten++;
        }
      }
      written.meta = metaWritten;

      // Carnet: imported items arrive as new cards (dailyNewLimit), existing cards are untouched.
      if (kind === 'carnet') {
        const now = Date.now();
        for (const item of d.items) {
          if (await db.cards.where('itemId').equals(item.id).count()) continue;
          const local = await db.items.get(item.id);
          if (!local || local.archivedAt) continue;
          const cloze = !!settings?.enableCloze && local.type === 'sentence' && !!clozeFor(local, []);
          newCards += (await cardsRepo.ensureCards(item.id, now, { cloze })).length;
        }
      }
    });
    return { mode: 'merge', kind, written, ...(kind === 'carnet' ? { newCards } : {}) };
  },

  async lastBackupAt(): Promise<number | undefined> {
    const row = await db.meta.get('lastBackupAt');
    return typeof row?.value === 'number' ? row.value : undefined;
  },

  /**
   * Home reminder (PWA_PLAN.md §8): last backup (or, if never, the first item) older than 14 days,
   * with at least 20 items in the notebook.
   */
  async needsReminder(
    now = Date.now(),
    opts: { days?: number; minItems?: number } = {},
  ): Promise<{ due: boolean; lastBackupAt?: number }> {
    const last = await this.lastBackupAt();
    const firstItemAt = last === undefined ? (await db.items.orderBy('updatedAt').first())?.createdAt : undefined;
    const itemCount = await db.items.count();
    return { due: backupReminderDue({ now, lastBackupAt: last, firstItemAt, itemCount }, opts), lastBackupAt: last };
  },
};

const fileDate = (now: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
};

/** File name for an export: darija-companion-2026-11-28.json */
export function backupFileName(now = new Date()): string {
  return `${BACKUP_APP}-${fileDate(now)}.json`;
}

/** File name for a shared notebook: darija-carnet-2026-11-29.json */
export function carnetFileName(now = new Date()): string {
  return `darija-carnet-${fileDate(now)}.json`;
}
