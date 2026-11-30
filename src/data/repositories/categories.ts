import { db } from '../db';
import { newId } from '../../domain/ids';
import type { Category } from '../../domain/types';

const byName = (a: Category, b: Category) => a.name.localeCompare(b.name, 'fr');

export const categoriesRepo = {
  /** Topics (not situations), alphabetical. */
  async topics(): Promise<Category[]> {
    return (await db.categories.filter((c) => !c.isSituation).toArray()).sort(byName);
  },

  /** Situations in creation order (the starter ones first). */
  async situations(): Promise<Category[]> {
    return db.categories.filter((c) => c.isSituation).sortBy('createdAt');
  },

  async all(): Promise<Category[]> {
    return (await db.categories.toArray()).sort(byName);
  },

  get(id: string): Promise<Category | undefined> {
    return db.categories.get(id);
  },

  /** Create a category, or return the existing one with the same name. */
  async create(name: string, opts: { isSituation?: boolean; description?: string } = {}): Promise<Category> {
    const clean = name.trim();
    if (!clean) throw new Error('Nom de thème vide');
    const existing = await db.categories.where('name').equals(clean).first();
    if (existing) return existing;
    const now = Date.now();
    const cat: Category = {
      id: newId(),
      name: clean,
      description: opts.description?.trim() || undefined,
      isSituation: !!opts.isSituation,
      createdAt: now,
      updatedAt: now,
    };
    await db.categories.add(cat);
    return cat;
  },

  async rename(id: string, name: string): Promise<void> {
    const clean = name.trim();
    if (!clean) throw new Error('Nom de thème vide');
    await db.categories.update(id, { name: clean, updatedAt: Date.now() });
  },

  /** Deleting a category only removes the tags; items are kept. */
  async delete(id: string): Promise<void> {
    await db.transaction('rw', db.categories, db.itemCategories, async () => {
      await db.itemCategories.where('categoryId').equals(id).delete();
      await db.categories.delete(id);
    });
  },

  async itemCount(id: string): Promise<number> {
    return db.itemCategories.where('categoryId').equals(id).count();
  },
};
