# À demander — `/a-demander`

| | |
|---|---|
| Layer | L2 under "Leçons" (lights the Leçons tab; route `/a-demander`) |
| Code | [ToAskPage.tsx](../../src/features/practice/ToAskPage.tsx), [AskBox.tsx](../../src/features/practice/AskBox.tsx) |
| Moment | Feed the next lesson |

## Goal

The list of questions for the next lesson: doubts, things the learner couldn't say, words to verify. It turns
the week's practice into material for the teacher.

## For the learner

- Writes a question at any time ("Une question pour le prof ?").
- Sees open questions grouped by situation / theme ("Général" otherwise).
- Ticks a question once asked ("Marqué comme demandé"); the last 20 asked ones stay visible under "Déjà
  demandé" and can be reopened. Questions can be deleted (confirm).

## For the teacher

This is the learner's agenda for the lesson. Questions arrive pre-written from many screens, so the teacher
gets concrete material: an attempt to correct, a dictionary word to confirm, a pronunciation to model, a
number to check.

## Where questions come from

| Source | Text added |
|---|---|
| This page / Leçons' "Prochaine leçon" card / Situation AskBox ("Demander au prof" → "Ajouter") | free text (with the situation's category) |
| Constructeur | « Comment dire « … » ? (ma version : …) » |
| Dictionnaire (result) | « dog : kelb (كلب) ? » |
| Dictionnaire (not found) | « Comment dit-on « … » ? » |
| Fiche (dictionary item) | « On dit « … » (…) pour « … » ? » |
| Nombres (number fiche) | « Nombre 5 : khamsa » |
| Conjugaison (after the reveal, summary) | « Conjugaison : kteb — écrire, 7na, accompli : ktebna ? (ma version : …) » |
| Écoute et répète | the item + what differed |
| Révision › Cette carte résiste › Demander au prof | « daba (دابا) — maintenant : je n'arrive pas à la retenir, une astuce ? » (`itemId`, reason `leech`) |
| Révision › Fin de séance › À retravailler › Demander au prof | « flous (فلوس) — argent : à revoir avec toi » (`itemId`, reason `rework`) |

## Content and UX choices

- Header: back to the caller (`leave.back`, fallback `/lecons`), labelled after it ("Leçons", "Leçon",
  "Pratiquer", "Accueil", "Situation", "Dictionnaire", else "Retour"). A line says the first questions also
  show in Leçons' "Prochaine leçon" card.
- AskBox (dashed callout → inline field "Noter / Annuler").
- Checkbox list per group, "×" to delete.

## States

- No open question → "Aucune question".

## Links

- **Arrives from:** [Mes leçons](lessons.md) "Prochaine leçon" › "Tout voir (N)" (Pratiquer's "Préparer ma
  leçon" leads there), [Leçon](lesson.md) "Tout voir".
- **Leads to:** back to where it was opened from; `/lecons` when opened directly.
- **Written to from:** the screens in the table above.

## Notes for later

- With more feed-the-lesson features (recordings to make, dictionary words to verify, this week's words),
  the "Prochaine leçon" card on Leçons is where they would show.
- No export / share of the list (e.g. to send it to the teacher before the lesson).
