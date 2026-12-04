import { db } from '../db';
import { newId } from '../../domain/ids';
import { lessonNoteInputSchema, photoInputSchema } from '../../domain/schemas';
import { normalizeChars } from '../../domain/search-normalize';
import { plainText } from '../../domain/noteText';
import type { Item, Lesson, LessonNote, LessonNoteInput, NotePhoto, PhotoInput } from '../../domain/types';
import { itemsRepo } from './items';

export interface MemoEntry {
  note: LessonNote;
  lesson: Lesson;
}

const byCreation = (a: LessonNote, b: LessonNote) => a.createdAt - b.createdAt;

/** Lesson notes: what the teacher explained, beside the items (the lesson's "Cours" tab, the Mémo). */
export const notesRepo = {
  /** A lesson's notes, in the order they were written. */
  async forLesson(lessonId: string): Promise<LessonNote[]> {
    return (await db.lessonNotes.where('lessonId').equals(lessonId).toArray()).sort(byCreation);
  },

  get(id: string): Promise<LessonNote | undefined> {
    return db.lessonNotes.get(id);
  },

  async count(lessonId: string): Promise<number> {
    return db.lessonNotes.where('lessonId').equals(lessonId).count();
  },

  async create(
    lessonId: string,
    input: LessonNoteInput,
    opts: { photo?: PhotoInput; now?: number } = {},
  ): Promise<LessonNote> {
    const data = lessonNoteInputSchema.parse(input);
    const now = opts.now ?? Date.now();
    const note: LessonNote = { id: newId(), lessonId, ...data, createdAt: now, updatedAt: now };
    await db.transaction('rw', db.lessons, db.lessonNotes, db.notePhotos, async () => {
      if (!(await db.lessons.get(lessonId))) throw new Error(`Leçon introuvable : ${lessonId}`);
      await db.lessonNotes.add(note);
      if (opts.photo) await putPhoto(note.id, opts.photo, now);
    });
    return note;
  },

  /** `photo`: a new photo replaces the old one; null removes it; omitted keeps it. */
  async update(id: string, input: LessonNoteInput, opts: { photo?: PhotoInput | null } = {}): Promise<LessonNote> {
    const data = lessonNoteInputSchema.parse(input);
    const now = Date.now();
    let next: LessonNote | undefined;
    await db.transaction('rw', db.lessonNotes, db.notePhotos, async () => {
      const current = await db.lessonNotes.get(id);
      if (!current) throw new Error(`Note introuvable : ${id}`);
      next = { ...current, ...data, updatedAt: now };
      if (!data.title) delete next.title;
      await db.lessonNotes.put(next);
      if (opts.photo === null) await db.notePhotos.where('noteId').equals(id).delete();
      else if (opts.photo) await putPhoto(id, opts.photo, now);
    });
    return next!;
  },

  async delete(id: string): Promise<void> {
    await db.transaction('rw', db.lessonNotes, db.notePhotos, async () => {
      await db.notePhotos.where('noteId').equals(id).delete();
      await db.lessonNotes.delete(id);
    });
  },

  photo(noteId: string): Promise<NotePhoto | undefined> {
    return db.notePhotos.where('noteId').equals(noteId).first();
  },

  /** Every note of every lesson, newest lesson first (the Mémo). */
  async memo(): Promise<MemoEntry[]> {
    const [notes, lessons] = await Promise.all([db.lessonNotes.toArray(), db.lessons.toArray()]);
    const byId = new Map(lessons.map((l) => [l.id, l]));
    return notes
      .flatMap((note) => {
        const lesson = byId.get(note.lessonId);
        return lesson ? [{ note, lesson }] : [];
      })
      .sort(
        (a, b) =>
          b.lesson.date.localeCompare(a.lesson.date) ||
          b.lesson.number - a.lesson.number ||
          byCreation(a.note, b.note),
      );
  },

  /**
   * Notes matching `query` (title, text, examples, Darija in […]; accents and case ignored), newest
   * lesson first: the library search's "Notes de cours" group. `limit` caps `entries`, not `total`.
   */
  async search(query: string, limit = Infinity): Promise<{ entries: MemoEntry[]; total: number }> {
    if (!query.trim()) return { entries: [], total: 0 };
    const found = (await notesRepo.memo()).filter((e) => noteMatches(e.note, query));
    return { entries: found.slice(0, limit), total: found.length };
  },

  /**
   * Notebook items for Darija written in notes ([terms] and examples), keyed by the text as
   * written. A term not in the map isn't in the notebook. Same matching as the dictionary's
   * "Déjà dans ton carnet" (spelling variants included).
   */
  async matchTerms(terms: string[]): Promise<Map<string, Item>> {
    const unique = [...new Set(terms)];
    const hits = await itemsRepo.matchDarija(unique.map((t) => ({ latin: [t] })));
    const out = new Map<string, Item>();
    unique.forEach((t, i) => {
      const hit = hits[i];
      if (hit) out.set(t, hit);
    });
    return out;
  },
};

async function putPhoto(noteId: string, input: PhotoInput, now: number): Promise<void> {
  const p = photoInputSchema.parse(input);
  const existing = await db.notePhotos.where('noteId').equals(noteId).first();
  await db.notePhotos.put({
    id: existing?.id ?? newId(),
    noteId,
    mime: p.mime,
    width: p.width,
    height: p.height,
    bytes: p.data.byteLength,
    data: p.data,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  });
}

/** Does a note contain `query` (title, text, examples; accents and case ignored)? */
export function noteMatches(note: LessonNote, query: string): boolean {
  const q = normalizeChars(query.trim());
  if (!q) return true;
  const hay = normalizeChars(
    [note.title ?? '', plainText(note.body), ...note.examples.flatMap((e) => [e.darija, e.french ?? ''])].join(' '),
  );
  return q.split(/\s+/).every((w) => hay.includes(w));
}
