# Découvrir une lettre — `/pratiquer/ecriture/lettre/:letterId`

| | |
|---|---|
| Layer | L3 under [Écrire l’arabe](writing.md) |
| Code | [LetterPage.tsx](../../src/features/writing/LetterPage.tsx), [strokes.ts](../../src/domain/writing/strokes.ts) |
| Moment | Consolidate |

## Goal

Meet a letter before writing it: how it sounds, how it is drawn, how it changes in a word, what it can be
confused with.

## For the learner

- The letter big, its name, how the app writes it in Latin and its sound; **Écouter le nom** when the
  letter has a bundled recording.
- **L’ordre des traits**: the body (letter without dots) then the dots, or one gesture for letters without
  dots.
- **Ses N formes dans un mot** (`ArabicForms`), each with one of the learner's words using that form, and
  up to three notebook words below (→ Fiche).
- **Ne la confonds pas**: the same-body family in initial form, with the dots ("1 dessus", "2 dessous").
- **M’exercer à écrire ن** → [S’exercer](writing-exercise.md).

## States

- Unknown letter id, or a letter outside the path (ة, hamza…): Not found.
- Notebook without the letter: forms show "—", no word list.

## Links

- **Arrives from:** [Écrire l’arabe](writing.md) (Continuer avec), the exercise's "Lettre suivante".
- **Leads to:** [S’exercer](writing-exercise.md), [Fiche](item-detail.md).
