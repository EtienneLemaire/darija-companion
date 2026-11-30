import { darijaTerms, plainText } from '../../../domain/noteText';
import { NOTE_KIND_LABEL, type Item, type LessonNote, type NoteKind } from '../../../domain/types';
import type { IconName } from '../../../ui';

export const NOTE_KIND_ICON: Record<NoteKind, IconName> = {
  context: 'noteContext',
  grammar: 'noteGrammar',
  culture: 'noteCulture',
  trap: 'noteTrap',
  tip: 'noteTip',
  board: 'camera',
};

/** Title shown for a note that has none (Mémo rows, sheets). */
export function noteHeadline(note: LessonNote): string {
  if (note.title) return note.title;
  const text = plainText(note.body).trim().split('\n')[0];
  if (text) return text.length > 60 ? `${text.slice(0, 57)}…` : text;
  if (note.examples[0]) return note.examples[0].darija;
  return note.kind === 'board' ? 'Photo du tableau' : NOTE_KIND_LABEL[note.kind];
}

/** Notebook items a note refers to ([terms] and examples found in the notebook). */
export function linkedCount(note: LessonNote, matches: Map<string, Item> | undefined): number {
  if (!matches) return 0;
  const ids = new Set<string>();
  for (const t of [...darijaTerms(note.body), ...note.examples.map((e) => e.darija)]) {
    const hit = matches.get(t);
    if (hit) ids.add(hit.id);
  }
  return ids.size;
}
