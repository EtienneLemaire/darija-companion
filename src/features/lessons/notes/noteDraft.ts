import type { NoteKind } from '../../../domain/types';

/**
 * The note being written, kept in localStorage (not sessionStorage) so it survives Android killing
 * the WebView in the middle of a lesson. The photo isn't kept: too big for localStorage.
 */
export interface NoteDraft {
  lessonId: string;
  /** Set when editing an existing note. */
  noteId?: string;
  kind: NoteKind;
  title: string;
  body: string;
  examples: Array<{ darija: string; french: string }>;
}

const KEY = 'darija.noteDraft';

export function readNoteDraft(lessonId: string, noteId?: string): NoteDraft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as NoteDraft;
    return d && d.lessonId === lessonId && d.noteId === noteId && typeof d.body === 'string' ? d : null;
  } catch {
    return null;
  }
}

export function writeNoteDraft(d: NoteDraft): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* best-effort */
  }
}

export function clearNoteDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export const noteDraftHasContent = (d: Pick<NoteDraft, 'title' | 'body' | 'examples'>): boolean =>
  !!(d.title.trim() || d.body.trim() || d.examples.some((e) => e.darija.trim() || e.french.trim()));
