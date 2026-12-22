# Pratiquer — `/pratiquer`

| | |
|---|---|
| Layer | L1 · tab "Pratiquer" |
| Code | [PracticePage.tsx](../../src/features/practice/PracticePage.tsx) |
| Moment | Consolidate (and Feed, via "Préparer ma leçon") |

## Goal

The hub of everything the learner can do between lessons beyond adding words: the daily review, preparing the
next lesson, real situations, building sentences, pronunciation, script and numbers. Its first section is
above the fold on a phone ([SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md) §5.1).

## For the learner

- Starts the daily review from one row (Home and the sidebar keep the full card).
- **Before the lesson**: goes to Leçons' "Prochaine leçon" card (questions for the teacher), reviews this
  week's mistakes without changing any review date.
- Chooses a kind of practice depending on time and mood, all built on their own notebook first.
- Creates a new situation where situations are used.

## For the teacher

- "Préparer ma leçon de *mardi*" row: "N questions pour le prof, dont N carte(s) qui résiste(nt)" (questions
  written from the review's *Cette carte résiste*); "Ce que tu veux demander au prof" when empty.
- "Écoute et répète" is fed by the notebook's recordings, by the teacher or another native speaker, and by the
  Moroccan starter set's bundled voices ("N mots et phrases enregistrés"; when none: "Fais enregistrer des mots par ton prof ou un natif pour commencer.").

## Content and UX choices

| Section | Rows | Notes |
|---|---|---|
| (no title) | Révision du jour | One row (`ReviewRow`): "Révision du jour · 6 cartes ›" (→ `/revision`), or "· à jour" with an "Ajouter 5 nouvelles cartes" link, or "· rien à réviser" |
| Avant ta leçon de *jeudi* ("Avant ta prochaine leçon" when the lesson day is unknown) | Préparer ma leçon de *jeudi* · Revoir mes erreurs | "Préparer" → `/lecons` (the "Prochaine leçon" card: no second copy of the questions here). Lesson day from Réglages or inferred (2 of the last 3 on the same weekday). "Revoir mes erreurs": "N cartes oubliées ou hésitées cette semaine. Tes dates ne changent pas.", greyed with "Aucune erreur cette semaine." |
| S'entraîner | situations with items · "+ N situations vides" · "+ Nouvelle situation" · Constructeur de phrases · Conjugaison · Écoute et répète · Écrire l’arabe | Empty situations fold into one quiet row that unfolds them in place (marked "vide"). "+ Nouvelle situation" opens an inline field (`categoriesRepo.create(name, { isSituation: true })`). Conjugaison is always shown ("Retrouver la bonne forme, avec N verbes de ton carnet"), greyed while no verb has a form other than `howa` ("Ajoute des formes (ana, nta…) à un verbe pour commencer."). Écoute et répète is always shown, greyed without a microphone or without any recording, with the reason as subtitle; "Expérimental" is said on its own page |
| Référence | Alphabet arabe · Nombres | |

Every row is a plain list row with a chevron; no progress, no scores. The dictionary has no row here: the
library search ends with "Chercher « … » dans le dictionnaire".

## Links

- **Arrives from:** the tab; back links of every sub-page below; close of Conjugaison and Écoute et répète.
- **Leads to:** [Révision](review.md) (daily, `?nouvelles=5`, and `/revision?erreurs`), [Mes leçons](lessons.md)
  ("Préparer ma leçon"), [Situation](situation.md), [Constructeur](sentence-builder.md),
  [Conjugaison](conjugation.md),
  [Écoute et répète](pronunciation.md), [Écrire l’arabe](writing.md), [Alphabet](alphabet.md), [Nombres](numbers.md).

## Notes for later

- The design also showed situations as chips and "dont N phrases à trous" in the hero: not built
  ([REVIEW_V2_PLAN.md](../../REVIEW_V2_PLAN.md) non-goals).
- "Avant ta leçon" may move entirely to Leçons once the "Prochaine leçon" card grows (recordings to make,
  this week's words).
