# Pratiquer — `/pratiquer`

| | |
|---|---|
| Layer | L1 · tab "Pratiquer" |
| Code | [PracticePage.tsx](../../src/features/practice/PracticePage.tsx) |
| Moment | Consolidate (and Feed, via À demander) |

## Goal

The hub of everything the learner can do between lessons beyond adding words: the daily review, preparing
real situations, building sentences, pronunciation, script and numbers, and the list of questions for the
teacher.

## For the learner

- Starts the daily review (same hero as Home).
- **Before the lesson**: reviews this week's mistakes without changing any review date, and sees the questions
  waiting for the teacher.
- Chooses a kind of practice depending on time and mood, all built on their own notebook first.
- Sees how many open questions are waiting for the next lesson.

## For the teacher

- "À demander au prof" row: "N questions, dont N carte(s) qui résiste(nt)" (questions written from the review's
  *Cette carte résiste*), "Rien de noté pour l'instant" when empty.
- "Écoute et répète" is fed only by recordings made by the teacher ("N mots et phrases enregistrés par ton
  prof"; when none: "Fais enregistrer des mots par ton prof pour commencer.").

## Content and UX choices

| Section | Rows | Notes |
|---|---|---|
| (hero) | Révision du jour | Same `ReviewHero` as Home |
| Avant ta leçon de *jeudi* (tag "Aujourd'hui" / "Demain" / "Dans N jours"); "Avant ta prochaine leçon" when the lesson day is unknown | Revoir mes erreurs · À demander au prof | Lesson day from Réglages or inferred from the lessons (2 of the last 3 on the same weekday). "Revoir mes erreurs": "N cartes oubliées ou hésitées cette semaine. Tes dates ne changent pas.", disabled with "Aucune erreur cette semaine." |
| Situations | every situation, with its item count | Empty ones are listed too (unlike Home); none → "Ajoute-en une dans Réglages › Thèmes et situations." |
| S'exprimer | Constructeur de phrases · Dictionnaire anglais → darija | *À demander* moved to "Avant ta leçon" |
| Prononciation | Écoute et répète (badge "Expérimental") | Always shown; disabled without a microphone or without any recording, with the reason as subtitle |
| Écriture | Alphabet arabe · Nombres | "Nombres" sits under "Écriture" |

Every row is a plain list row with a chevron; no progress, no scores.

## Links

- **Arrives from:** the tab; back links of every sub-page below; close of Écoute et répète.
- **Leads to:** [Révision](review.md) (daily, and `/revision?erreurs`), [Situation](situation.md), [Constructeur](sentence-builder.md),
  [À demander](to-ask.md), [Dictionnaire](dictionary.md), [Écoute et répète](pronunciation.md),
  [Alphabet](alphabet.md), [Nombres](numbers.md).

## Notes for later

This is the screen under the most pressure (see [README › Observations](README.md#observations-for-re-layering)):

- Sections mix **exercises** (constructeur, pronunciation, situations test), **reference** (alphabet, numbers,
  dictionary) and **lesson preparation** (now grouped in "Avant ta leçon"). New screens will make the grouping
  matter.
- The design also showed situations as chips and "dont N phrases à trous" in the hero: not built
  ([REVIEW_V2_PLAN.md](../../REVIEW_V2_PLAN.md) non-goals).
- "Nombres" under "Écriture" and "Dictionnaire" under "S'exprimer" are convenience placements.
- The review hero duplicates Home's; on a phone the hub's own content starts below the fold.
- Possible regroupings to evaluate: Exercises / Reference (alphabet, numbers, dictionary) / Next lesson
  (À demander, recordings to make, this week's words).
