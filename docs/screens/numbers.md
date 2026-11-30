# Nombres — `/pratiquer/nombres` (+ number fiche)

| | |
|---|---|
| Layer | L2 under "Pratiquer"; number fiche = local overlay (bottom sheet on phone, side panel ≥ 900 px), open number in the URL `?nombre=5` |
| Code | [NumbersPage.tsx](../../src/features/numbers/NumbersPage.tsx), [NumberSheet.tsx](../../src/features/numbers/NumberSheet.tsx), [numbers.ts](../../src/domain/numbers.ts) |
| Moment | Consolidate |

## Goal

The numbers the learner needs at the souk and in a taxi: a grid per group of numbers, and a fiche per
number with how to use it with a noun and the learner's words that contain it.

## For the learner

- Browses numbers by group (segmented switch **0–10 / 11–19 / Dizaines / Grands**; each group has a one-line
  hint).
- Each tile: digit, Latin Darija, Arabic.
- The fiche: headword, Arabic script and Eastern Arabic digit, **"Avec un nom"** tip, **"Dans ton carnet"**
  (up to 6 of their items containing the number), **"À demander"**.
- Moves on to practice: "Pratiquer les nombres".

## For the teacher

- "À demander" on a fiche adds « Nombre 5 : khamsa » to the questions: numbers vary by region and the
  teacher's form wins.

## Content and UX choices

- Same pattern as the Alphabet: grid + fiche, sheet on phone, side panel on desktop (5 open by default), state
  in the URL, opening a fiche on the phone is its own history entry (Back closes it). The group opened follows
  the number in the URL.
- CTA at the bottom of the grid → [Construire un nombre](number-builder.md).
- Numbers are shipped content (`domain/numbers`), not notebook items: they are not reviewed as cards.

## Links

- **Arrives from:** [Pratiquer](practice.md), back of [Construire un nombre](number-builder.md).
- **Leads to:** [Construire un nombre](number-builder.md), [Fiche](item-detail.md) (examples),
  [À demander](to-ask.md) (write).

## Notes for later

- Numbers can't be added to the review (they're not items). If they should be, it means either seeding them
  as items or a new card kind — both affect the "shipped content vs. notebook" boundary.
- Alphabet and Nombres share a layout and URL pattern: a future "Référence" group could hold both, plus the
  dictionary.
