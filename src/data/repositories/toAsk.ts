import { db } from '../db';
import { newId } from '../../domain/ids';
import type { ToAsk } from '../../domain/types';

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

  async add(text: string, categoryId?: string): Promise<ToAsk> {
    const t: ToAsk = { id: newId(), text: text.trim(), categoryId, createdAt: Date.now() };
    if (!t.text) throw new Error('Texte vide');
    await db.toAsk.add(t);
    return t;
  },

  async markDone(id: string): Promise<void> {
    await db.toAsk.update(id, { doneAt: Date.now() });
  },

  async reopen(id: string): Promise<void> {
    await db.toAsk
      .where('id')
      .equals(id)
      .modify((t) => {
        delete t.doneAt;
      });
  },

  async remove(id: string): Promise<void> {
    await db.toAsk.delete(id);
  },
};
