# Mes leçons — `/lecons`

| | |
|---|---|
| Layer | L1 · tab "Leçons" (sidebar: "Mes leçons") |
| Code | [LessonListPage.tsx](../../src/features/lessons/LessonListPage.tsx) |
| Moment | Capture, Feed the next lesson |

## Goal

The notebook's table of contents, newest first, and **the one place to prepare the next lesson**
([SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md) §2): the questions for the teacher and this week's
mistakes, pinned on top; the notes of every lesson one tap away.

## For the learner

- Sees when the next lesson is ("Mardi · dans 6 jours") and what to bring to it.
- Writes a question for the teacher at any time, ticks the ones asked.
- Finds a past lesson by number, title or date and reopens what was seen that week.
- Sees which lesson is current and which ones have items without Arabic to complete.
- Creates this week's lesson.

## For the teacher

- The "Prochaine leçon" card is the learner's agenda for the lesson: the first open questions, and the way to
  the whole *À demander* list.
- The list mirrors the course itself (lesson numbers, the textbook reference on each lesson), so learner and
  teacher can talk about "lesson 7" and both mean the same content.

## Content and UX choices

- Title row: "Mes leçons" + **"+ Nouvelle leçon"** (small primary button).
- **"Prochaine leçon"** card (pinned, teal tint; shown once there is a lesson) — `NextLessonCard.tsx`:
  - eyebrow "PROCHAINE LEÇON", title from the lesson day (Réglages or inferred, as Pratiquer's "Avant ta leçon
    de mardi"): "Mardi · dans 6 jours" / "· demain" / "· aujourd'hui"; "À préparer" when the day is unknown;
  - **open questions**: the first 3 with their "demandé" checkbox, then **"Tout voir (N)"** → `/a-demander`;
    none → the AskBox, quiet: "Note ici ce que tu veux demander" + "Demander au prof";
  - **"Revoir mes erreurs"** (→ `/revision?erreurs`, dates unchanged) when this week has some.
- **"Toutes mes notes de cours · N"** row → [Mémo](memo.md) (`/bibliotheque/memo`, route unchanged), when
  there are notes.
- One `LessonCard` per lesson: number, title, badge **"En cours"** on the current lesson only (inferred:
  the latest lesson until the next lesson day), meta line "date · N éléments · K à compléter" (K = items
  without Arabic, hidden when 0).
- Empty state explains the model: a lesson groups the words, verbs and sentences seen in class, and they stay
  in the library even if the lesson is deleted.
- No search, filter or sort: the list is expected to stay short (one lesson a week).

## States

- Loading: nothing rendered.
- Empty: empty state with "Créer ma première leçon" (no card, no Mémo row).

## Links

- **Arrives from:** the tab; back link of [Leçon](lesson.md), of [the lesson form](lesson-form.md), of
  [À demander](to-ask.md) and of [Mémo](memo.md); Pratiquer's "Préparer ma leçon"; after deleting a lesson.
- **Leads to:** [Leçon](lesson.md), [Nouvelle leçon](lesson-form.md), [À demander](to-ask.md) ("Tout voir"),
  [Révision](review.md) ("Revoir mes erreurs"), [Mémo](memo.md).

## Notes for later

- After a year (~50 lessons) the list grows long; grouping by month / term or a search may be needed.
- The "Prochaine leçon" card could also list recordings to make with the teacher and this week's words.
- The library's "Leçon" filter is the other way to browse by lesson; both should stay consistent in naming
  ("Leçon 07 · Au marché").
