# Écrire l’arabe — `/pratiquer/ecriture`

| | |
|---|---|
| Layer | L2 under "Pratiquer" |
| Code | [WritingPage.tsx](../../src/features/writing/WritingPage.tsx), [progress.ts](../../src/domain/writing/progress.ts), [steps.ts](../../src/domain/writing/steps.ts), [writingProgress.ts](../../src/platform/writingProgress.ts) |
| Moment | Consolidate |

## Goal

Learn to write the alphabet by hand, a few letters at a time, along a 7-step path (Claude Design
"Écriture — apprendre à écrire l'arabe"). Each step ends with words the learner can write.

## For the learner

- **Current step** (teal card): "Étape N sur 7", its title and letters, the next letter and its help level,
  the step's words, one dot per letter learnt, **Continuer avec ن** (the letter's discovery if never
  practised, else straight to the exercise).
- **À réviser aujourd’hui** (sand card, only when some are due): learnt letters to rewrite from memory →
  [S’exercer](writing-exercise.md) `?revision`.
- **Le parcours**: the 7 steps (letters, one line, status "Acquis / En cours · 2 sur 5 / À venir" with
  words). A finished step opens its [words](writing-words.md).
- Links to [Repères](writing-landmarks.md) and [Faire le point](writing-placement.md).

The steps: 1 ا د ذ ر ز و (never join the next letter) · 2 ب ت ن ي ث (same body, dots) · 3 ج ح خ ·
4 س ش ص ض · 5 ط ظ ع غ · 6 ف ق ك ل م ه · 7 ڭ ڤ.

## For the teacher

Nothing to do. The words offered come from the notebook only when their Arabic is the learner's own.

## Content and UX choices

- The help fades per letter: **Guidé** (trace over) → **Copie** (model beside) → **Mémoire**; two successes
  in a row lower it one notch, two from memory make the letter learnt.
- A learnt letter comes back from memory after a day, a week, a month, then every three months
  (`REVIEW_INTERVALS`); a miss brings it back in ten minutes.
- Letters are shipped content, not notebook items: progress is **device-local** (`localStorage`
  `darija.writing.v1`), not cards, not in backups — like the pronunciation history. Losing it only means
  redoing "Faire le point".

## States

- Fresh: step 1, nothing due. All steps learnt: "Tout l’alphabet est là" → words.

## Links

- **Arrives from:** [Pratiquer](practice.md), back links of every Écriture sub-screen.
- **Leads to:** [Découvrir une lettre](writing-letter.md), [S’exercer](writing-exercise.md),
  [Tes premiers mots](writing-words.md), [Repères](writing-landmarks.md), [Faire le point](writing-placement.md).

## Notes for later

- Letter reviews run their own small schedule instead of going through the scheduler (letters aren't
  items). Turning them into cards would need a new card kind and a schema change.
- No "Demander au prof" exit yet.
