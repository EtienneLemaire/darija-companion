# Mes leçons — `/lecons`

| | |
|---|---|
| Layer | L1 · tab "Leçons" (sidebar: "Mes leçons") |
| Code | [LessonListPage.tsx](../../src/features/lessons/LessonListPage.tsx) |
| Moment | Capture |

## Goal

The notebook's table of contents: one entry per weekly lesson with the teacher, newest first.

## For the learner

- Finds a past lesson by number, title or date and reopens what was seen that week.
- Sees which lesson is still in progress and which ones have items without Arabic to complete.
- Creates this week's lesson.

## For the teacher

The list mirrors the course itself (lesson numbers, the textbook reference on each lesson), so learner and
teacher can talk about "lesson 7" and both mean the same content.

## Content and UX choices

- Title row: "Mes leçons" + **"+ Nouvelle leçon"** (small primary button).
- One `LessonCard` per lesson: number, title, badge **"En cours"** only for lessons in progress, meta line
  "date · N éléments · K à compléter" (K = items without Arabic, hidden when 0).
- Empty state explains the model: a lesson groups the words, verbs and sentences seen in class, and they stay
  in the library even if the lesson is deleted.
- No search, filter or sort: the list is expected to stay short (one lesson a week).

## States

- Loading: nothing rendered.
- Empty: empty state with "Créer ma première leçon".

## Links

- **Arrives from:** the tab; back link of [Leçon](lesson.md) and of [the lesson form](lesson-form.md); after
  deleting a lesson.
- **Leads to:** [Leçon](lesson.md), [Nouvelle leçon](lesson-form.md).

## Notes for later

- After a year (~50 lessons) the list grows long; grouping by month / term or a search may be needed.
- The library's "Leçon" filter is the other way to browse by lesson; both should stay consistent in naming
  ("Leçon 07 · Au marché").
