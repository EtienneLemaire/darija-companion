# S’exercer à écrire — `/pratiquer/ecriture/exercice`

| | |
|---|---|
| Layer | L3 under [Écrire l’arabe](writing.md) |
| Code | [ExercisePage.tsx](../../src/features/writing/ExercisePage.tsx), [WritingPad.tsx](../../src/ui/WritingPad.tsx) |
| Moment | Consolidate |

## Goal

Write a letter by hand, compare it with the model, judge it yourself. Three modes from the URL:

- `?lettre=nun`: three tries at the letter's help level.
- `?revision`: the learnt letters due today, from memory, once each.
- `?dictee=1,3`: "Faire le point": two letters per ticked step, from memory.

## For the learner

- **Aide pour cette lettre** (letter mode, letter not learnt): Guidé / Copie / Mémoire, changeable by hand.
- **À l’écran / Sur mon cahier**: the drawing pad (finger, stylus, mouse; baseline, "de droite à gauche",
  faint letter in Guidé), or a prompt to write it three times on paper.
- Copie shows the model beside the pad; Mémoire names the letter and its Latin spelling (and its sound
  button), the model only after comparing.
- **Effacer / Comparer au modèle** → the model is drawn over the ink, with what to check (the dots) →
  **À refaire / Ça va**. A notch of help lost or a letter learnt is said in a short status line.
- End: letter mode offers the next letter of the step, else "reconnaître les points", else the words, and
  "Recommencer"; review says how many were right; dictation names the steps validated.

## Content and UX choices

- Nothing reads the drawing: the learner rates themselves (pedagogy: visual comparison only).
- Dictation: a step is validated when both its dictated letters were right; all its letters become learnt
  (first review in a week).

## States

- Bad URL: "Cet exercice n’existe pas." Review with nothing due: "Rien à réviser".

## Links

- **Arrives from:** [Découvrir une lettre](writing-letter.md), [Écrire l’arabe](writing.md) (Continuer,
  Réviser), [Faire le point](writing-placement.md).
- **Leads to:** [Découvrir une lettre](writing-letter.md), [Quelle lettre ?](writing-recognize.md),
  [Tes premiers mots](writing-words.md), [Écrire l’arabe](writing.md). Back goes to the letter (letter
  mode) or to the path.
