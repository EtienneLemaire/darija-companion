import Dexie from 'dexie';
import { db } from '../db';
import { newId } from '../../domain/ids';
import { audioInputSchema, MAX_AUDIO_BYTES } from '../../domain/schemas';
import type { AudioClip, AudioInput, ItemType } from '../../domain/types';
import { lessonsRepo } from './lessons';
import { mudariOf } from './mudari';
import { getStarterMeta } from './starterMeta';

/** What plays for an item: its own recording, else a native speaker's from the Moroccan set. */
export interface ItemClip {
  ownerId: string;
  data: ArrayBuffer;
  mime: string;
  durationMs: number;
  trimStartMs?: number;
  trimEndMs?: number;
  /** Only for the set's bundled voices: who speaks, to be credited wherever it is offered. */
  voice?: { by: string; license: string; source: string };
}

// Promise.resolve: a live query must not await a promise that isn't Dexie-aware.
const loadVoices = () => Promise.resolve(import('../starter/voices'));

/** The Moroccan set's words still in the notebook (the bundled voices are Moroccan only). */
async function moroccanWords(ids?: string[]): Promise<{ id: string; darijaLatin: string }[]> {
  const meta = await getStarterMeta();
  if (meta?.dialect !== 'ma') return [];
  const inSet = ids ? ids.filter((id) => meta.itemIds.includes(id)) : meta.itemIds;
  const items = await db.items.bulkGet(inSet);
  return items.filter((i): i is NonNullable<typeof i> => i?.type === 'word');
}

/** Item id → speaker, for the set's words that have a bundled voice. */
async function voiceNames(): Promise<Map<string, string>> {
  const words = await moroccanWords();
  if (!words.length) return new Map();
  const { voiceBy } = await loadVoices();
  return new Map(
    words.flatMap((w) => {
      const by = voiceBy(w.darijaLatin);
      return by ? [[w.id, by] as const] : [];
    }),
  );
}

async function ownIds(): Promise<Set<string>> {
  const keys = await db.audioClips
    .where('[ownerType+ownerId]')
    .between(['item', Dexie.minKey], ['item', Dexie.maxKey])
    .keys();
  return new Set(keys.map((k) => (k as unknown as [string, string])[1]));
}

/** An item the pronunciation game can use (PRONUNCIATION_PLAN.md §5). Never carries the audio. */
export interface PronunciationItem {
  id: string;
  type: ItemType;
  darijaLatin: string;
  darijaArabic?: string;
  french: string;
  /** Verbs: the muḍāriʿ (inaccompli / howa), shown as `kteb / ykteb`. */
  mudari?: string;
  updatedAt: number;
  lessonIds: string[];
  /** The speaker, when the clip is one of the set's bundled voices. */
  voice?: string;
}

/**
 * Write (or replace) an item's recording. Call inside a transaction that covers `audioClips`.
 * Doesn't touch the item: callers bump its `updatedAt`.
 */
export async function writeItemClip(itemId: string, input: AudioInput, now = Date.now()): Promise<AudioClip> {
  const data = audioInputSchema.parse(input);
  const bytes = data.data.byteLength;
  if (bytes <= 0) throw new Error('Enregistrement vide');
  if (bytes > MAX_AUDIO_BYTES) throw new Error('Enregistrement trop lourd (512 Ko au plus)');
  const existing = await db.audioClips.where('[ownerType+ownerId]').equals(['item', itemId]).first();
  const clip: AudioClip = {
    id: existing?.id ?? newId(),
    ownerType: 'item',
    ownerId: itemId,
    data: data.data,
    mime: data.mime,
    durationMs: Math.round(data.durationMs),
    bytes,
    ...(data.trimStartMs !== undefined ? { trimStartMs: Math.round(data.trimStartMs) } : {}),
    ...(data.trimEndMs !== undefined ? { trimEndMs: Math.round(data.trimEndMs) } : {}),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await db.audioClips.put(clip);
  return clip;
}

/** Delete an item's recording. Call inside a transaction that covers `audioClips`. */
export async function deleteItemClip(itemId: string): Promise<boolean> {
  const n = await db.audioClips.where('[ownerType+ownerId]').equals(['item', itemId]).delete();
  return n > 0;
}

/** Recordings of the pronunciation (AUDIO_PLAN.md §5.3). One per item in v1. */
export const audioRepo = {
  /** The item's own recording. To listen, use `toPlay`. */
  forItem(itemId: string): Promise<AudioClip | undefined> {
    return db.audioClips.where('[ownerType+ownerId]').equals(['item', itemId]).first();
  },

  /** The clip to listen to: the item's own recording always wins over the bundled voice. */
  async toPlay(itemId: string): Promise<ItemClip | undefined> {
    const own = await this.forItem(itemId);
    if (own) return own;
    const [word] = await moroccanWords([itemId]);
    if (!word) return undefined;
    const v = (await loadVoices()).voiceOf(word.darijaLatin);
    if (!v) return undefined;
    const { data, mime, durationMs, by, license, source } = v;
    return { ownerId: itemId, data, mime, durationMs, voice: { by, license, source } };
  },

  /** Save or replace the item's recording; the item's `updatedAt` moves too (backup merge). */
  async save(itemId: string, input: AudioInput): Promise<AudioClip> {
    const now = Date.now();
    return db.transaction('rw', db.items, db.audioClips, async () => {
      if (!(await db.items.get(itemId))) throw new Error(`Élément introuvable : ${itemId}`);
      const clip = await writeItemClip(itemId, input, now);
      await db.items.update(itemId, { updatedAt: now });
      return clip;
    });
  },

  async remove(itemId: string): Promise<void> {
    await db.transaction('rw', db.items, db.audioClips, async () => {
      if (await deleteItemClip(itemId)) await db.items.update(itemId, { updatedAt: Date.now() });
    });
  },

  /** Items that can be listened to. Reads the index keys only, never the recordings' bytes. */
  async itemIdsWithAudio(): Promise<Set<string>> {
    const own = await ownIds();
    return new Set([...own, ...(await voiceNames()).keys()]);
  },

  /** Total size of all recordings, from the `bytes` index (export checkbox label). */
  async totalBytes(): Promise<number> {
    const sizes = await db.audioClips.orderBy('bytes').keys();
    return sizes.reduce<number>((n, b) => n + Number(b), 0);
  },

  count(): Promise<number> {
    return db.audioClips.count();
  },

  /** Non-archived items that can be listened to, and the latest lesson (pronunciation game pool). */
  async practicePool(): Promise<{ items: PronunciationItem[]; latestLessonId?: string }> {
    const own = await ownIds();
    const voices = await voiceNames();
    const ids = [...new Set([...own, ...voices.keys()])];
    const [items, links, mudari, latest] = await Promise.all([
      db.items.bulkGet(ids),
      db.lessonItems.where('itemId').anyOf(ids).toArray(),
      mudariOf(ids),
      lessonsRepo.latest(),
    ]);
    const lessonsOf = new Map<string, string[]>();
    for (const l of links) lessonsOf.set(l.itemId, [...(lessonsOf.get(l.itemId) ?? []), l.lessonId]);
    return {
      items: items
        .filter((i): i is NonNullable<typeof i> => !!i && i.archivedAt === undefined)
        .map((i) => ({
          id: i.id,
          type: i.type,
          darijaLatin: i.darijaLatin,
          darijaArabic: i.darijaArabic,
          french: i.french,
          ...(i.type === 'verb' && mudari.has(i.id) ? { mudari: mudari.get(i.id)!.latin } : {}),
          updatedAt: i.updatedAt,
          lessonIds: lessonsOf.get(i.id) ?? [],
          ...(!own.has(i.id) && voices.has(i.id) ? { voice: voices.get(i.id) } : {}),
        }))
        .sort((a, b) => a.darijaLatin.localeCompare(b.darijaLatin)),
      latestLessonId: latest?.id,
    };
  },
};
