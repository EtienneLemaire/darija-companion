import Dexie from 'dexie';
import { db } from '../db';
import { newId } from '../../domain/ids';
import { audioInputSchema, MAX_AUDIO_BYTES } from '../../domain/schemas';
import type { AudioClip, AudioInput } from '../../domain/types';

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
  forItem(itemId: string): Promise<AudioClip | undefined> {
    return db.audioClips.where('[ownerType+ownerId]').equals(['item', itemId]).first();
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

  /** Items that have a recording. Reads the index keys only, never the bytes. */
  async itemIdsWithAudio(): Promise<Set<string>> {
    const keys = await db.audioClips
      .where('[ownerType+ownerId]')
      .between(['item', Dexie.minKey], ['item', Dexie.maxKey])
      .keys();
    return new Set(keys.map((k) => (k as unknown as [string, string])[1]));
  },

  /** Total size of all recordings, from the `bytes` index (export checkbox label). */
  async totalBytes(): Promise<number> {
    const sizes = await db.audioClips.orderBy('bytes').keys();
    return sizes.reduce<number>((n, b) => n + Number(b), 0);
  },

  count(): Promise<number> {
    return db.audioClips.count();
  },
};
