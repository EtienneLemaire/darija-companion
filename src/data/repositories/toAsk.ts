import { db } from '../db';
import { newId } from '../../domain/ids';
import type { ToAsk, ToAskReason } from '../../domain/types';

/** "À demander" — questions to bring to the next lesson. */
export const toAskRepo = {
  /** Open questions, oldest first. */
  async open(): Promise<ToAsk[]> {
    return (await db.toAsk.orderBy('createdAt').toArray()).filter((t) => t.doneAt === undefined);
  },

  /** Everything, open first (oldest first), then answered (most recent first). */
  async all(): Promise<ToAsk[]> {
    const rows = await db.toAsk.orderBy('createdAt').toArray();
    return [
      ...rows.filter((t) => t.doneAt === undefined),
      ...rows.filter((t) => t.doneAt !== undefined).sort((a, b) => b.doneAt! - a.doneAt!),
    ];
  },

  /** `itemId` / `reason`: written from the review ("Cette carte résiste", Fin de séance). */
  async add(
    text: string,
    categoryId?: string,
    opts: { itemId?: string; reason?: ToAskReason } = {},
  ): Promise<ToAsk> {
    const now = Date.now();
    const t: ToAsk = { id: newId(), text: text.trim(), categoryId, createdAt: now, updatedAt: now };
    if (opts.itemId) t.itemId = opts.itemId;
    if (opts.reason) t.reason = opts.reason;
    if (!t.text) throw new Error('Texte vide');
    await db.toAsk.add(t);
    return t;
  },

  /** The open question about an item, if any. */
  async openForItem(itemId: string): Promise<ToAsk | undefined> {
    return (await this.open()).find((t) => t.itemId === itemId);
  },

  /** Items that have an open question ("Noté" on the summary rows). */
  async openItemIds(): Promise<Set<string>> {
    return new Set((await this.open()).flatMap((t) => (t.itemId ? [t.itemId] : [])));
  },

  async markDone(id: string): Promise<void> {
    const now = Date.now();
    await db.toAsk.update(id, { doneAt: now, updatedAt: now });
  },

  async reopen(id: string): Promise<void> {
    await db.toAsk
      .where('id')
      .equals(id)
      .modify((t) => {
        delete t.doneAt;
        t.updatedAt = Date.now();
      });
  },

  async remove(id: string): Promise<void> {
    await db.toAsk.delete(id);
  },
};
