# Mémo — `/bibliotheque/memo`

| | |
|---|---|
| Layer | L2 next to the lessons (lights the "Leçons" tab; the route stays under `/bibliotheque`) |
| Code | [MemoPage.tsx](../../src/features/lessons/notes/MemoPage.tsx) |
| Moment | Consolidate |

## Goal

The notes of **every** lesson in one place, grouped by kind: the learner's own little grammar book, built
from what the teacher explained. It answers "what did the teacher say about *ka-* again?" without having to
remember which lesson it was.

## For the learner

- Finds a rule, a trap or a cultural point again by searching (title, text, examples; accents and case
  ignored) or by kind.
- Opens the note **in its lesson** (the "Cours" tab, scrolled to the note and highlighted), so the note is
  read with its examples, its Darija words and the rest of that lesson.

## For the teacher

- Shows what was explained over the weeks: a teacher looking over the learner's phone sees which points were
  noted, and which are missing.
- Nothing here can be edited: notes are written and corrected in their lesson, next to the teacher's words.

## Content and UX choices

1. Header: back "Leçons" (goes up to `/lecons`).
2. Title "Mémo" and one line: "Les notes de toutes tes leçons, rangées par thème. Ton petit livre de
   grammaire."
3. Search field "Chercher : ka-, futur, prix…" (`?q=`).
4. Filter chips **Tout · N**, then one chip per kind that has notes (Grammaire, Pièges, Culture, Astuces,
   Contextes, Tableaux) with its count (`?type=`) — **only beyond 10 notes**: with fewer, they would repeat
   the section headers. `?type=` still filters when linked. The selected chip stays even when the search
   leaves it empty, so it can always be turned off.
5. One section per kind (GRAMMAIRE, PIÈGES, …), in that order: a list of rows "title — Leçon 07 · Au marché ·
   2 exemples" → the note in its lesson (`/lecons/:id?note=:noteId`). A note without a title shows the
   start of its text (or "Photo du tableau").

Choices worth keeping:
- Read-only: one place to write notes (the lesson), so a note is never far from the items it explains.
- Grouped by kind, not by lesson: the lesson list already gives the by-lesson view.
- Query and kind live in the URL (replace), so Back from a note returns to the same filtered list.

## States

- No note yet → "Pas encore de notes" with how to write one (Cours tab › "+ Note").
- Search or kind with no match → "Aucune note".

## Links

- **Arrives from:** [Mes leçons](lessons.md) "Toutes mes notes de cours · N"; the library search's "Voir les
  N notes" (`?q=`). The library's "Mémo" button was removed: the library reaches notes through its search.
- **Leads to:** [Leçon](lesson.md) (Cours tab, the note focused).

## Notes for later

- Notes could feed review (a "Pièges" deck, or a cloze from an example), but only through cards and the
  scheduler, never with a timer of their own.
- A note's examples are matched with the notebook by their Darija; the Mémo could show which examples are
  still missing from the notebook.
