# À demander — `/a-demander`

| | |
|---|---|
| Layer | L2, linked from "Pratiquer" (route outside `/pratiquer`) |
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
| This page / Situation AskBox | free text (with the situation's category) |
| Constructeur | « Comment dire « … » ? (ma version : …) » |
| Dictionnaire (result) | « dog : kelb (كلب) ? » |
| Dictionnaire (not found) | « Comment dit-on « … » ? » |
| Fiche (dictionary item) | « On dit « … » (…) pour « … » ? » |
| Nombres (number fiche) | « Nombre 5 : khamsa » |
| Écoute et répète | the item + what differed |
| Révision › Cette carte résiste › Demander au prof | « daba (دابا) — maintenant : je n'arrive pas à la retenir, une astuce ? » (`itemId`, reason `leech`) |
| Révision › Fin de séance › À retravailler › À demander | « flous (فلوس) — argent : à revoir avec toi » (`itemId`, reason `rework`) |

## Content and UX choices

- Header: back "Pratiquer". A line reminds that open questions also show on the latest lesson's page.
- AskBox (dashed callout → inline field "Noter / Annuler").
- Checkbox list per group, "×" to delete.

## States

- No open question → "Aucune question".

## Links

- **Arrives from:** [Pratiquer](practice.md) row (section "Avant ta leçon"), [Leçon](lesson.md) "Tout voir".
- **Leads to:** back to Pratiquer only (back link is fixed, even when opened from a lesson).
- **Written to from:** the screens in the table above.

## Notes for later

- This is a "next lesson" screen living under Practice. With more feed-the-lesson features (recordings to
  make, dictionary words to verify, this week's words), it could head its own area — or move to the Lessons
  tab, where the latest lesson already shows the questions.
- The back link always goes to Pratiquer, even when the page was opened from a lesson.
- No export / share of the list (e.g. to send it to the teacher before the lesson).
