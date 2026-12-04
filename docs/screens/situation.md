# Situation — `/pratiquer/situation/:categoryId`

| | |
|---|---|
| Layer | L2 under "Pratiquer" |
| Code | [SituationPage.tsx](../../src/features/practice/SituationPage.tsx), [AskBox.tsx](../../src/features/practice/AskBox.tsx) |
| Moment | Consolidate (prepare a real scene), Feed the next lesson |

## Goal

Prepare a real-life scene (café, souk, taxi, directions, family…) from the learner's **own** notebook: the
words, verbs and ready-made sentences for it, the questions they may hear with a possible answer, then a test
on exactly those items.

## For the learner

- A one-page "kit" before going out: chunks and phrases rather than lone words.
- "À comprendre": sentences they may hear, each with a suggested reply.
- **"Me tester sur cette situation"** runs a review on these items without disturbing the schedule of cards
  that aren't due.
- "Il te manque un mot ?" → notes it for the teacher, tagged with this situation.

## For the teacher

- Missing phrases for a scene become *À demander* questions grouped under the situation, so the teacher
  can teach exactly what the learner needs for their real life.
- "Vérifiée par le prof" badges on sentences show which ones the teacher validated.

## Content and UX choices

- Header: back "Pratiquer", pill **"Gérer"** → a small sheet with **Renommer** (prompt) and **Supprimer**
  (confirm: the items are kept, only the theme goes; then back to Pratiquer once the sheet's history entry
  is gone) — managed where it is used ([SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md) §6.1, was in
  Réglages); eyebrow "Situation", name, "description · N éléments de ta bibliothèque".
- Sections (each only when non-empty): **Mots** and **Verbes** (word chips → fiche), **Phrases utiles**
  (example cards), **À comprendre** (question card + "Réponse possible" link), then the test button, the
  AskBox ("Demander au prof" → field → "Ajouter"), and **"Déjà noté"** (open questions of this situation, tickable).
- Nothing is generated: a situation is a view over items carrying that situation's category.

## States

- Unknown id → Not Found "Cette situation".
- Empty: "Situation vide" + how to fill it (in "Ajouter des détails" when adding, or "Modifier" on a fiche).
  The AskBox stays.

## Links

- **Arrives from:** [Pratiquer](practice.md) list, Home situation chips, close of a practice-mode
  [Révision](review.md).
- **Leads to:** [Fiche](item-detail.md), [Révision](review.md) `?situation=<id>`, [À demander](to-ask.md) (write).

## Notes for later

- Situations are created on [Pratiquer](practice.md) ("+ Nouvelle situation") or in the library's theme
  manager, and attached in Quick Add / Modifier: filling a situation from this page ("add an item to this
  situation") isn't possible yet.
- The dialogue goal (pedagogy: "a short dialogue is the end goal") has no screen yet; it would grow from
  "À comprendre" pairs.
