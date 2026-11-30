# Proposer l'arabe — `/bibliotheque/arabe`

| | |
|---|---|
| Layer | L2 under "Bibliothèque" |
| Code | [ArabicReviewPage.tsx](../../src/features/library/ArabicReviewPage.tsx) |
| Moment | Capture (completing) |

## Goal

Fill in the Arabic script for many items at once, from the transliteration suggestions, while keeping every
suggestion under the learner's control.

## For the learner

- Goes through the items without Arabic in one list: each row shows Latin + French and a proposed Arabic.
- **✓** saves it (marked "suggérée"); **✎** lets them correct it first (a corrected value counts as their own).
- Sees which suggestions are only an estimate (no notebook or lexicon match).

## For the teacher

Suggested Arabic stays marked `arabicOrigin: 'suggested'` until confirmed, so it's never used as an answer key
and the learner knows which spellings to check with the teacher.

## Content and UX choices

- Intro states the rule: "Rien n'est enregistré sans ✓."
- One row per item: Latin + French, Arabic (RTL) with an "estimation" hint, buttons ✎ / ✓ (Enter in edit
  mode = ✓). Saved rows disappear from the list (they're no longer incomplete).
- Uses the same filters as the library (`q`, `type`, `lecon`, `theme`), forced to incomplete; back returns to
  the library with those filters and "Incomplets" on.
- If suggestions are turned off in Réglages, the page says so.

## States

- Nothing left → "Tout est complet · Aucun élément sans arabe dans cette sélection."

## Links

- **Arrives from:** [Bibliothèque](library.md) with "Incomplets" on ("Proposer l'arabe pour N éléments").
  Not linked from the Lesson page directly (its "Compléter" lands in the library first).
- **Leads to:** back to [Bibliothèque](library.md).

## Notes for later

- One more tap from a lesson than needed: "Compléter" on a lesson could open this page directly.
- Batch tool pages like this one (bulk Arabic) may multiply (bulk theme, bulk recordings); they could share a
  "tools" layer under the library.
