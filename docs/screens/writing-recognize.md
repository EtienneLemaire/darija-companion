# Quelle lettre ? — `/pratiquer/ecriture/points?etape=N`

| | |
|---|---|
| Layer | L3 under [Écrire l’arabe](writing.md) |
| Code | [RecognizePage.tsx](../../src/features/writing/RecognizePage.tsx), [words.ts](../../src/domain/writing/words.ts) |
| Moment | Consolidate |

## Goal

Tell apart letters with the same body by their dots (ب ت ن ي ث, ج ح خ…), as they look inside a word.

## For the learner

- Five questions: a form (début / milieu, or seule / fin for non-joining letters) and where it sits; one
  button per look-alike letter. The answer says the dots ("Oui : deux points au-dessus, c’est ت").
- Score, then **Écrire tes premiers mots** or **Recommencer**. Missed letters, if learnt, come back first
  at the next review.

## States

- A step without look-alikes (7): a line saying so and the way to the words.

## Links

- **Arrives from:** [S’exercer](writing-exercise.md) at the end of a step's letters.
- **Leads to:** [Tes premiers mots](writing-words.md).
