import { db } from '../db';
import { newId } from '../../domain/ids';
import { lessonInputSchema } from '../../domain/schemas';
import type { Item, Lesson, LessonInput, LessonStatus } from '../../domain/types';

export interface LessonSummary {
  lesson: Lesson;
  itemCount: number;
  /** Items still missing optional data (Arabic script for now). */
  incompleteCount: number;
}

function byRecency(a: Lesson, b: Lesson): number {
  return b.date.localeCompare(a.date) || b.number - a.number || b.createdAt - a.createdAt;
}

export const lessonsRepo = {
  /** Newest first (by lesson date, then number). */
  async list(): Promise<Lesson[]> {
    const all = await db.lessons.toArray();
    return all.sort(byRecency);
  },

  get(id: string): Promise<Lesson | undefined> {
    return db.lessons.get(id);
  },

  /** Every lesson date (YYYY-MM-DD), for the lesson weekday. */
  async dates(): Promise<string[]> {
    return (await db.lessons.toArray()).map((l) => l.date);
  },

  /** Lesson dates between `from` and `to` (YYYY-MM-DD, both included). */
  async datesBetween(from: string, to: string): Promise<string[]> {
    return (await this.dates()).filter((d) => d >= from && d <= to);
  },

  async latest(): Promise<Lesson | undefined> {
    return (await this.list())[0];
  },

  async nextNumber(): Promise<number> {
    const last = await db.lessons.orderBy('number').last();
    return (last?.number ?? 0) + 1;
  },

  async create(input: LessonInput): Promise<Lesson> {
    const data = lessonInputSchema.parse(input);
    const now = Date.now();
    const lesson: Lesson = { id: newId(), ...data, createdAt: now, updatedAt: now };
    await db.lessons.add(lesson);
    return lesson;
  },

  async update(id: string, input: Partial<LessonInput>): Promise<Lesson> {
    const current = await db.lessons.get(id);
    if (!current) throw new Error(`Leçon introuvable : ${id}`);
    const data = lessonInputSchema.parse({ ...current, ...input });
    const next: Lesson = { ...current, ...data, updatedAt: Date.now() };
    await db.lessons.put(next);
    return next;
  },

  setStatus(id: string, status: LessonStatus): Promise<Lesson> {
    return this.update(id, { status });
  },

  /** Deletes the lesson, its links to items and its notes. Items themselves are kept (spec §8). */
  async delete(id: string): Promise<void> {
    await db.transaction('rw', [db.lessons, db.lessonItems, db.lessonNotes, db.notePhotos], async () => {
      await db.lessonItems.where('lessonId').equals(id).delete();
      const noteIds = (await db.lessonNotes.where('lessonId').equals(id).primaryKeys()) as string[];
      await db.notePhotos.where('noteId').anyOf(noteIds).delete();
      await db.lessonNotes.bulkDelete(noteIds);
      await db.lessons.delete(id);
    });
  },

  /** Items of a lesson, in the order they were added. Archived items are left out. */
  async itemsOf(lessonId: string): Promise<Item[]> {
    const links = await db.lessonItems.where('lessonId').equals(lessonId).sortBy('addedAt');
    const items = await db.items.bulkGet(links.map((l) => l.itemId));
    return items.filter((i): i is Item => !!i && i.archivedAt === undefined);
  },

  async summaries(): Promise<LessonSummary[]> {
    const lessons = await this.list();
    return Promise.all(lessons.map((lesson) => this.summarize(lesson)));
  },

  async summary(id: string): Promise<LessonSummary | undefined> {
    const lesson = await db.lessons.get(id);
    return lesson ? this.summarize(lesson) : undefined;
  },

  async summarize(lesson: Lesson): Promise<LessonSummary> {
    const items = await this.itemsOf(lesson.id);
    return {
      lesson,
      itemCount: items.length,
      incompleteCount: items.filter((i) => !i.darijaArabic).length,
    };
  },
};
