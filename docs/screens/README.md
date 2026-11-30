# Screen map

One spec per screen: what it is for, the UX choices behind it, what it gives the learner and the teacher,
and how it links to the rest of the app. The goal is to have a map of every screen before adding more, so
the layering (what is a tab, what is a sub-page, what is a sheet) can be adjusted with the whole picture in
view.

Each spec describes the app **as built** (code as of 2026-11-30). Planned features are listed at the end.

## The learning loop the screens serve

The learner is a French speaker with **one lesson a week with a human teacher**. The app is not the teacher:
it is the notebook and the practice between lessons. Every screen serves one of three moments
(see the `darija-pedagogy` skill):

| Moment | When | What happens | Main screens |
|---|---|---|---|
| **Capture** | During / right after the lesson | Write down what the teacher taught, have the teacher record words | Lesson, Quick Add, Item edit, Lesson form |
| **Consolidate** | The days between lessons | Spaced review, active practice, look things up | Review, Practice hub and its exercises, Library, Dictionary |
| **Feed the next lesson** | Just before the next lesson | Collect doubts and things the learner couldn't say | À demander, Lesson (open questions), every "Demander au prof" button |

"Teacher" in these specs never means a user of the app: the app has no accounts and runs on the learner's
phone only. The teacher shows up in three ways: **their words and spellings are the reference** (never
overridden by a suggestion or the dictionary), **their voice is the reference recording** (the phone is handed
to them during the lesson), and **they answer the *À demander* list** at the next lesson.

## Layers

| Layer | Shell | Navigation | Screens |
|---|---|---|---|
| **L1 · Tab** | `AppLayout` | Bottom nav (< 900 px) / sidebar (≥ 900 px), always visible | Accueil, Leçons, Bibliothèque, Pratiquer, Réglages |
| **L2 · Sub-page** | `AppLayout` | `PageHeader` with a back link that goes *up* (back in history when the parent is the previous entry, otherwise replacing this page; never pushed); the tab stays highlighted when the URL starts with the tab's path | Leçon, Lesson form, Fiche, Item edit, Proposer l'arabe, Mémo, Situation, Constructeur, À demander, Dictionnaire, Alphabet, Nombres |
| **L3 · Sub-sub-page** | `AppLayout` | Back link to its L2 parent | Construire un nombre |
| **Focus** | `FocusLayout` | No nav, no update toast; close (✕) / back only. Full screen, one task | Révision (+ end-of-session), Écoute et répète (start, rounds, summary) |
| **Overlay · global** | Portal, any screen | Bottom sheet; Android back / browser back closes it | Quick Add (+ "replace the draft?"), install sheet, update toast (AppLayout only), toasts |
| **Overlay · local** | Inside one screen | Bottom sheet on phone, side panel ≥ 900 px; open state often in the URL | Letter fiche, number fiche, library filter pickers, pronunciation "Critères" |
| **Dev** | `AppLayout` | Réglages › Développement only | `/dev/ui`, `/dev/prononciation`, `/dev/alphabet` |

Note on the sidebar (≥ 900 px): its footer holds a compact "Révision du jour" card, so review is always one
click away on desktop.

## Inventory

| Spec | Route | Layer | Moment | Code |
|---|---|---|---|---|
| [Accueil](home.md) | `/` | L1 | All three (dashboard) | `features/home/HomePage.tsx` |
| [Mes leçons](lessons.md) | `/lecons` | L1 | Capture | `features/lessons/LessonListPage.tsx` |
| [Leçon](lesson.md) | `/lecons/:lessonId` | L2 | Capture, Feed | `features/lessons/LessonPage.tsx` |
| [Nouvelle / Modifier la leçon](lesson-form.md) | `/lecons/nouvelle`, `/lecons/:id/modifier` | L2 | Capture | `features/lessons/LessonFormPage.tsx` |
| [Bibliothèque](library.md) | `/bibliotheque` | L1 | Consolidate | `features/library/LibraryPage.tsx` |
| [Fiche élément](item-detail.md) | `/element/:itemId` | L2 | Consolidate | `features/library/ItemDetailPage.tsx`, `ItemDetailView.tsx` |
| [Modifier l'élément](item-edit.md) | `/element/:itemId/modifier` | L2 | Capture (completing) | `features/library/ItemEditPage.tsx` |
| [Proposer l'arabe](arabic-review.md) | `/bibliotheque/arabe` | L2 | Capture (completing) | `features/library/ArabicReviewPage.tsx` |
| [Mémo](memo.md) | `/bibliotheque/memo` (`?q=`, `?type=`) | L2 | Consolidate | `features/lessons/notes/MemoPage.tsx` |
| [Ajout rapide](quick-add.md) | — (global sheet) | Overlay | Capture | `features/capture/QuickAddSheet.tsx`, `QuickAddContext.tsx` |
| [Pratiquer](practice.md) | `/pratiquer` | L1 | Consolidate | `features/practice/PracticePage.tsx` |
| [Révision](review.md) | `/revision` (`?nouvelles=N`, `?situation=<id>`, `?erreurs`) | Focus | Consolidate | `features/review/ReviewPage.tsx`, `LeechPanel.tsx`, `ReviewSummary.tsx` |
| [Situation](situation.md) | `/pratiquer/situation/:categoryId` | L2 | Consolidate, Feed | `features/practice/SituationPage.tsx` |
| [Constructeur de phrases](sentence-builder.md) | `/pratiquer/constructeur` | L2 | Consolidate, Feed | `features/practice/SentenceBuilderPage.tsx` |
| [À demander](to-ask.md) | `/a-demander` | L2 | Feed | `features/practice/ToAskPage.tsx`, `AskBox.tsx` |
| [Dictionnaire](dictionary.md) | `/dictionnaire` | L2 | Consolidate, Feed | `features/dictionary/DictionaryPage.tsx` |
| [Écoute et répète](pronunciation.md) | `/pratiquer/prononciation` | Focus | Consolidate, Feed | `features/pronunciation/*` |
| [Alphabet arabe](alphabet.md) | `/pratiquer/alphabet` | L2 | Consolidate | `features/alphabet/*` |
| [Nombres](numbers.md) | `/pratiquer/nombres` | L2 | Consolidate | `features/numbers/NumbersPage.tsx`, `NumberSheet.tsx` |
| [Construire un nombre](number-builder.md) | `/pratiquer/nombres/construire` | L3 | Consolidate | `features/numbers/NumberBuilderPage.tsx` |
| [Réglages](settings.md) | `/reglages` | L1 | Keep data safe | `features/settings/SettingsPage.tsx` |
| [Outils de développement](dev-tools.md) | `/dev/ui`, `/dev/prononciation`, `/dev/alphabet` | Dev | — | `features/dev/*` |
| [Shell and global overlays](shell.md) | — | — | — | `app/*`, `features/install/*` |

## Link graph

Main links only (every list row that opens a fiche is folded into "→ Fiche").

```mermaid
flowchart LR
  subgraph Tabs
    H[Accueil]
    LL[Mes leçons]
    B[Bibliothèque]
    P[Pratiquer]
    R[Réglages]
  end

  H -->|Continuer| L[Leçon]
  H -->|Révision du jour| REV((Révision))
  H -->|Mot / Verbe / Phrase| QA[[Ajout rapide]]
  H -->|Situations chips| SIT[Situation]
  H -->|EN→ع| D[Dictionnaire]
  H -->|search icon| B
  H -->|Sauvegarder| R

  LL --> L
  LL --> LF[Lesson form]
  L --> LF
  L -->|+ Mot / Verbe / Phrase| QA
  L -->|mot touché dans une note › Voir la fiche| F
  L -->|Pas clair ? À demander| ASK
  L -->|Compléter| B
  L -->|Tout voir| ASK[À demander]
  L --> F[Fiche]

  B -->|row, phone| E[Modifier l'élément]
  B -->|row, desktop| F
  B -->|Proposer l'arabe| AR[Proposer l'arabe]
  B -->|Chercher dans le dictionnaire| D
  B -->|+ Ajouter| QA
  B -->|Mémo| M[Mémo]
  M -->|note| L

  F --> E
  F -->|+ arabe · suggestion| E
  F -->|Demander au prof / la conjugaison| ASK
  F --> L
  E --> F

  P --> REV
  P -->|Revoir mes erreurs| REV
  P --> SIT
  P --> SB[Constructeur]
  P --> ASK
  P --> D
  P --> PR((Écoute et répète))
  P --> AL[Alphabet]
  P --> N[Nombres]
  N --> NB[Construire un nombre]

  SIT -->|Me tester| REV
  SIT -->|+ À demander| ASK
  SB -->|Demander au prof| ASK
  D -->|Ajouter au carnet| QA
  D -->|Demander| ASK
  D -->|chercher dans ta bibliothèque| B
  PR -->|À demander| ASK
  N -->|À demander| ASK
  REV -->|Voir la fiche / À retravailler, drawer| FS[Fiche, lecture seule]
  REV -->|Cette carte résiste › Modifier la fiche| E
  REV -->|Demander au prof · À retravailler › À demander| ASK
  FS -->|+ À demander| ASK
  AL --> F
  N --> F
  SIT --> F
  SB --> F
```

Writes to *À demander* (the "feed the next lesson" exits): Situation (AskBox), Constructeur, Dictionnaire
(per result and "Introuvable"), Fiche (dictionary words; verb tense with only its base form), Nombres (number fiche), Écoute et répète (feedback
and summary), Révision (read-only fiche drawer: AskBox; *Cette carte résiste* › Demander au prof; Fin de séance ›
À retravailler › À demander — both keep the item id), Leçon (a note's "Pas clair ? À demander"), À demander
itself. **Not** yet from: Alphabet.

## Observations for re-layering

Things the map shows today, to weigh when more screens arrive. None of them is a bug; they are the places
where the structure is already under pressure.

1. **Pratiquer is the catch-all.** It holds the daily review (again), situations, the sentence builder, the
   À demander list, the dictionary, pronunciation, the alphabet and numbers: seven destinations in five
   sections. *À demander* and the *Dictionnaire* are not practice: they are "feed the lesson" and "look up".
   Their routes already sit outside `/pratiquer` (`/a-demander`, `/dictionnaire`), but their back links and
   only list entry are in Pratiquer. A future "Prof" / "Prochaine leçon" area could own À demander,
   recordings to make and open questions.
2. **Two entries to the same item, depending on width.** On a phone a library row opens **Modifier**; on
   desktop it selects the row and shows the **Fiche** in a side panel. Everywhere else (lesson, situation,
   review summary, alphabet, numbers) a row opens the **Fiche**. Whether "library = editing tool" stays true
   on the phone is a layering decision.
3. **Review lives in three places**: the Home hero, the Pratiquer hero, the desktop sidebar card. That is
   deliberate (it's the daily action) but each new "daily" thing will compete for the same slot.
4. **Dictionary is reachable three ways, none of them a tab**: the "EN → ع" pill on Home, a row in Pratiquer,
   and the fallback row of a library search. Its back button returns to wherever you came from.
5. **Situations are both a theme and a page.** They're created in Réglages (Thèmes et situations), attached to
   items in Quick Add / Modifier, browsed in Pratiquer and Home, and tested through Révision
   (`?situation=`). Four screens own one concept.
6. **Focus screens return to their caller**: Révision and Écoute et répète go back to the screen they were
   opened from; their fixed places (`/`, the situation, `/pratiquer`) are only the fallback when the app was
   opened on them.
7. **Overlays with state in the URL** (`?lettre=`, `?nombre=`, `?sel=`, library filters) can be linked to
   from other screens; Quick Add cannot (its state is a `localStorage` draft) and is opened only through
   `useQuickAdd().open()`.
8. **Settings mixes daily-use management with configuration.** Themes and situations are managed there,
   next to backup and review limits.

## Planned (not built yet)

| Plan | Where it lands | Layering impact |
|---|---|---|
| [REVIEW_WRITING_PLAN.md](../../REVIEW_WRITING_PLAN.md) | "Écrire en arabe" on `fr_dj` cards in Révision | Inside the review card; a setting in Réglages › Révision |
| [ARABIC_KEYBOARD_PLAN.md](../../ARABIC_KEYBOARD_PLAN.md) | An in-app Arabic keyboard, first for review writing | A new bottom overlay over Révision (and maybe Arabic fields later) |
| [CONJUGATION_COLORS_PLAN.md](../../CONJUGATION_COLORS_PLAN.md) | Coloured prefixes / suffixes in `ConjugationTable` | Fiche only; no new screen |

## Template for a new screen spec

```markdown
# <French title> — `<route>`

| | |
|---|---|
| Layer | L1 / L2 / Focus / Overlay |
| Code | [File.tsx](../../src/features/…) |
| Moment | Capture / Consolidate / Feed the next lesson |

## Goal
## For the learner
## For the teacher
## Content and UX choices
## States (empty, loading, errors)
## Links (arrives from / leads to)
## Notes for later
```
