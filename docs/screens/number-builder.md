# Construire un nombre — `/pratiquer/nombres/construire`

| | |
|---|---|
| Layer | L3 under "Pratiquer" › "Nombres" |
| Code | [NumberBuilderPage.tsx](../../src/features/numbers/NumberBuilderPage.tsx) |
| Moment | Consolidate |

## Goal

Understand how a number is built (unit before ten, joined by `u`) and practise saying prices aloud, in
dirhams and in ryal.

## For the learner

- **Builder card**: types a number or price (0 to 999 999, `BUILDER_MAX`; "25 000" and "25.000" are accepted);
  sees it said in Darija, split into its spoken pieces with their values (the thousands stay one piece:
  *khamsa u 3shrin alf*), the rule ("L'unité vient avant la dizaine, reliée par u"), from 3 000 the thousands
  rule (3–10: short form + *alaf*; from 11 000 *alf* stays singular), and **"Au souk, en ryal"** (1 dirham =
  20 ryal; in words while the ryal amount fits the builder, digits beyond).
- **Practice card**: a random price ("25 dh"), *"Pratiquer · dis-le à voix haute"*, "Voir la réponse" (dirham
  form + ryal form), "Un autre".

## For the teacher

None directly. The note "Entraînement libre : ne change pas tes révisions" makes clear this isn't graded or
scheduled. (Regional forms are the teacher's call; the number fiche has the *À demander* exit, this page
doesn't.)

## Content and UX choices

- Say first, then reveal (active recall), no typing of the answer, no score.
- Input validation inline ("Écris un nombre entier entre 0 et …").
- Nothing touches the scheduler.

## Links

- **Arrives from:** [Nombres](numbers.md) "Pratiquer les nombres".
- **Leads to:** back to [Nombres](numbers.md).

## Notes for later

- No *À demander* exit (pedagogy rule: every exercise has one).
- If more "free drills" appear (dates, time, prices in sentences), they may share a drill layout and a place
  in Pratiquer rather than being nested under a reference page.
