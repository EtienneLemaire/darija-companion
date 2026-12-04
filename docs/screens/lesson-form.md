# Nouvelle leçon / Modifier la leçon — `/lecons/nouvelle`, `/lecons/:lessonId/modifier`

| | |
|---|---|
| Layer | L2 under "Leçons" |
| Code | [LessonFormPage.tsx](../../src/features/lessons/LessonFormPage.tsx) |
| Moment | Capture |

## Goal

Create the container for this week's lesson in a few seconds, or correct its details later.

## For the learner

- Starts a lesson with almost nothing to type: the number is pre-filled (next number), the date is today.
  Only the title is focused. There is no status to set: the current lesson is inferred from the dates.
- Can delete a lesson without losing its words.

## For the teacher

- **Référence (manuel, prof)** ties the lesson to the course material ("Manuel p. 42–45").
- **Note du prof** holds what the teacher said to remember this week; it is shown on the Lesson page.

## Content and UX choices

- Fields: Numéro (digits only) + Titre side by side ("ex. Au marché"), Date, Référence (light field),
  Note du prof (textarea). The Statut segment was removed ([SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md)
  §3.2): `status` stays in the schema and backups, new lessons get its default, nothing reads it.
- Validation with the Zod `lessonInputSchema`; errors appear under the fields.
- Primary button: "Créer la leçon" / "Enregistrer". After create, **replaces** the history entry with the new
  lesson page (Back doesn't return to an empty form).
- Edit mode: back label becomes "Annuler"; "Annuler" and "Enregistrer" return to the lesson (back in history
  when that's where the form was opened from), so Back afterwards leaves the lesson. A danger zone
  **"Supprimer la leçon"** with a confirm dialog that says the N items stay in the library; after the delete,
  Back skips the lesson's pages and lands where the learner was before it (the list by default).
- Unsaved changes: leaving the form any way (back link, tab bar, Android / browser back, swipe) asks
  "Quitter sans enregistrer ?". The save button is disabled while saving (a double tap creates one lesson).

## States

- Edit of an unknown id → Not Found.
- Rendered only once the next number (create) or the lesson (edit) has loaded.

## Links

- **Arrives from:** [Mes leçons](lessons.md) (+ Nouvelle leçon), Home empty state, [Leçon](lesson.md)
  ("Modifier").
- **Leads to:** [Leçon](lesson.md) after saving, [Mes leçons](lessons.md) after deleting.

## Notes for later

- Creating a lesson always leaves the user on the empty lesson page; a direct "create and add the first
  word" (open Quick Add) would shorten the capture path.
- No "unsaved changes" guard here (unlike item edit); the form is short.
