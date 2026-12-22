# Screen map

One spec per screen: what it is for, the UX choices behind it, what it gives the learner and the teacher,
and how it links to the rest of the app. The goal is to have a map of every screen before adding more, so
the layering (what is a tab, what is a sub-page, what is a sheet) can be adjusted with the whole picture in
view.

Each spec describes the app **as built** (code as of 2026-12-02, after
[SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md): one home per concept). Planned features are listed at
the end.

## The learning loop the screens serve

The learner is a French speaker with **one lesson a week with a human teacher**. The app is not the teacher:
it is the notebook and the practice between lessons. Every screen serves one of three moments
(see the `darija-pedagogy` skill):

| Moment | When | What happens | Main screens |
|---|---|---|---|
| **Capture** | During / right after the lesson | Write down what the teacher taught, have the teacher record words | Lesson, Quick Add, Item edit, Lesson form |
| **Consolidate** | The days between lessons | Spaced review, active practice, look things up | Review, Practice hub and its exercises, Library, Dictionary |
| **Feed the next lesson** | Just before the next lesson | Collect doubts and things the learner couldn't say | Leçons' "Prochaine leçon" card, À demander, Lesson (open questions), every "Demander au prof" button |

"Teacher" in these specs never means a user of the app: the app has no accounts and runs on the learner's
phone only. The teacher shows up in three ways: **their words and spellings are the reference** (never
overridden by a suggestion or the dictionary), **their voice is the reference recording** (the phone is handed
to them during the lesson), and **they answer the *À demander* list** at the next lesson.

## Layers

| Layer | Shell | Navigation | Screens |
|---|---|---|---|
| **L1 · Tab** | `AppLayout` | Bottom nav (< 900 px) / sidebar (≥ 900 px), always visible | Accueil, Leçons, Bibliothèque, Pratiquer, Réglages |
| **L2 · Sub-page** | `AppLayout` | `PageHeader` with a back link that goes *up* (back in history when the parent is the previous entry, otherwise replacing this page; never pushed). Every sub-page lights a tab: the one its URL starts with, or its parent tab (`AppLayout`'s `parentTab`: Fiche, Modifier and Dictionnaire → Bibliothèque; Mémo and À demander → Leçons) | Leçon, Lesson form, Fiche, Item edit, Proposer l'arabe, Mémo, Situation, Constructeur, À demander, Dictionnaire, Alphabet, Nombres, Écrire l’arabe |
| **L3 · Sub-sub-page** | `AppLayout` | Back link to its L2 parent | Construire un nombre; the Écriture sub-screens (Découvrir une lettre, S’exercer, Quelle lettre ?, Premiers mots, Repères, Faire le point) |
| **Focus** | `FocusLayout` | No nav, no update toast; close (✕) / back only. Full screen, one task | Révision (+ end-of-session), Écoute et répète (start, rounds, summary), Conjugaison (series, summary), Bienvenue (first opening only) |
| **Overlay · global** | Portal, any screen | Bottom sheet; Android back / browser back closes it | Quick Add (+ "replace the draft?"), install sheet, update toast (AppLayout only), toasts |
| **Overlay · local** | Inside one screen | Bottom sheet on phone, side panel ≥ 900 px; open state often in the URL | Letter fiche, number fiche, library "Filtres" sheet (+ theme manager), Modifier's section sheets, situation menu, pronunciation "Critères" |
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
| [Mémo](memo.md) | `/bibliotheque/memo` (`?q=`, `?type=`) | L2 (tab Leçons) | Consolidate | `features/lessons/notes/MemoPage.tsx` |
| [Ajout rapide](quick-add.md) | — (global sheet) | Overlay | Capture | `features/capture/QuickAddSheet.tsx`, `QuickAddContext.tsx` |
| [Pratiquer](practice.md) | `/pratiquer` | L1 | Consolidate | `features/practice/PracticePage.tsx` |
| [Révision](review.md) | `/revision` (`?nouvelles=N`, `?situation=<id>`, `?erreurs`) | Focus | Consolidate | `features/review/ReviewPage.tsx`, `LeechPanel.tsx`, `ReviewSummary.tsx` |
| [Situation](situation.md) | `/pratiquer/situation/:categoryId` | L2 | Consolidate, Feed | `features/practice/SituationPage.tsx` |
| [Constructeur de phrases](sentence-builder.md) | `/pratiquer/constructeur` | L2 | Consolidate, Feed | `features/practice/SentenceBuilderPage.tsx` |
| [À demander](to-ask.md) | `/a-demander` | L2 (tab Leçons) | Feed | `features/practice/ToAskPage.tsx`, `AskBox.tsx` |
| [Dictionnaire](dictionary.md) | `/dictionnaire` | L2 (tab Bibliothèque) | Consolidate, Feed | `features/dictionary/DictionaryPage.tsx` |
| [Conjugaison](conjugation.md) | `/pratiquer/conjugaison` | Focus | Consolidate, Feed | `features/practice/ConjugationPage.tsx` |
| [Écoute et répète](pronunciation.md) | `/pratiquer/prononciation` | Focus | Consolidate, Feed | `features/pronunciation/*` |
| [Alphabet arabe](alphabet.md) | `/pratiquer/alphabet` | L2 | Consolidate | `features/alphabet/*` |
| [Nombres](numbers.md) | `/pratiquer/nombres` | L2 | Consolidate | `features/numbers/NumbersPage.tsx`, `NumberSheet.tsx` |
| [Écrire l’arabe](writing.md) | `/pratiquer/ecriture` | L2 | Consolidate | `features/writing/WritingPage.tsx` |
| [Découvrir une lettre](writing-letter.md) | `/pratiquer/ecriture/lettre/:letterId` | L3 | Consolidate | `features/writing/LetterPage.tsx` |
| [S’exercer à écrire](writing-exercise.md) | `/pratiquer/ecriture/exercice` (`?lettre=`, `?revision`, `?dictee=1,2`) | L3 | Consolidate | `features/writing/ExercisePage.tsx` |
| [Quelle lettre ?](writing-recognize.md) | `/pratiquer/ecriture/points?etape=N` | L3 | Consolidate | `features/writing/RecognizePage.tsx` |
| [Tes premiers mots](writing-words.md) | `/pratiquer/ecriture/mots?etape=N` | L3 | Consolidate | `features/writing/WordsPage.tsx` |
| [Repères](writing-landmarks.md) | `/pratiquer/ecriture/reperes` | L3 | Consolidate | `features/writing/LandmarksPage.tsx` |
| [Faire le point](writing-placement.md) | `/pratiquer/ecriture/faire-le-point` | L3 | Consolidate | `features/writing/PlacementPage.tsx` |
| [Construire un nombre](number-builder.md) | `/pratiquer/nombres/construire` | L3 | Consolidate | `features/numbers/NumberBuilderPage.tsx` |
| [Réglages](settings.md) | `/reglages` | L1 | Keep data safe | `features/settings/SettingsPage.tsx` |
| [Bienvenue](welcome.md) | `/bienvenue` | Focus (first opening) | Before the first lesson | `features/welcome/WelcomePage.tsx` |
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

  H -.->|first opening, replace| W((Bienvenue))
  W -->|darija chosen / plus tard| H
  H -->|Continuer| L[Leçon]
  H -->|Révision du jour| REV((Révision))
  H -->|+ Ajouter un mot| QA[[Ajout rapide]]
  H -->|Situations chips| SIT[Situation]
  H -->|search icon, focused| B
  H -->|Sauvegarder| R

  LL -->|Prochaine leçon › Tout voir| ASK[À demander]
  LL -->|Prochaine leçon › Revoir mes erreurs| REV
  LL -->|Toutes mes notes de cours| M[Mémo]
  LL --> L
  LL --> LF[Lesson form]
  L --> LF
  L -->|+ Ajouter| QA
  L -->|mot touché dans une note › Voir la fiche| F
  L -->|note › Demander au prof| ASK
  L -->|Compléter| B
  L -->|Tout voir| ASK
  L --> F[Fiche]

  B -->|row| F
  B -->|Notes de cours| L
  B -->|Voir les N notes| M
  B -->|Proposer l'arabe| AR[Proposer l'arabe]
  B -->|Chercher dans le dictionnaire| D[Dictionnaire]
  B -->|+ Ajouter| QA
  M -->|note| L

  F -->|Modifier| E[Modifier l'élément]
  F -->|+ arabe · suggestion| E
  F -->|Demander au prof| ASK
  F --> L
  E --> F

  P -->|Révision du jour| REV
  P -->|Préparer ma leçon| LL
  P -->|Revoir mes erreurs| REV
  P --> SIT
  P --> SB[Constructeur]
  P --> CJ((Conjugaison))
  P --> PR((Écoute et répète))
  P --> AL[Alphabet]
  P --> N[Nombres]
  N --> NB[Construire un nombre]
  P --> WR[Écrire l'arabe]
  WR -->|Continuer avec| WL[Découvrir une lettre]
  WR -->|Réviser| WE[S'exercer]
  WR --> WK[Repères]
  WR --> WP[Faire le point]
  WR -->|étape acquise| WW[Premiers mots]
  WL -->|M'exercer| WE
  WE -->|lettre suivante| WL
  WE -->|reconnaître les points| WQ[Quelle lettre ?]
  WE -->|premiers mots| WW
  WQ --> WW
  WW --> WK
  WP -->|dictée| WE
  WL --> F

  SIT -->|Me tester| REV
  SIT -->|Demander au prof| ASK
  SB -->|Demander au prof| ASK
  CJ -->|Demander au prof| ASK
  D -->|Ajouter au carnet| QA
  D -->|Demander au prof| ASK
  D -->|chercher dans ta bibliothèque| B
  PR -->|Demander au prof| ASK
  N -->|Demander au prof| ASK
  REV -->|Voir la fiche / À retravailler, drawer| FS[Fiche, lecture seule]
  REV -->|Cette carte résiste › Autres options › Modifier la fiche| E
  REV -->|Demander au prof| ASK
  FS -->|Demander au prof| ASK
  AL --> F
  N --> F
  SIT --> F
  SB --> F
```

Writes to *À demander* (the "feed the next lesson" exits), every one labelled **"Demander au prof"** with the
question-bubble icon (the list itself keeps the noun *À demander*): Leçons' "Prochaine leçon" card (AskBox),
Situation (AskBox), Constructeur, Conjugaison (each form, after the reveal, and summary), Dictionnaire (per result and "Introuvable"), Fiche (dictionary words; a verb
tense's conjugation line), Nombres (number fiche), Écoute et répète (feedback and summary), Révision (read-only
fiche drawer: AskBox; *Cette carte résiste* › Demander au prof; Fin de séance › À retravailler › Demander au
prof — both keep the item id), Leçon (a note's question icon), À demander itself. **Not** yet from: Alphabet, Écriture.

## Observations for re-layering

What the map showed on 2026-11-30, and where [SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md) (2026-12-02)
left it.

1. **Pratiquer was the catch-all.** *Resolved:* the review is one row, the dictionary row is gone (the library
   search reaches it), *À demander* moved to Leçons' "Prochaine leçon" card (Pratiquer keeps one row,
   "Préparer ma leçon de mardi", that leads there). Three sections: Avant ta leçon, S'entraîner, Référence.
2. **Two entries to the same item, depending on width.** *Resolved:* a library row opens the Fiche everywhere;
   the Fiche has "Modifier".
3. **Review lives in three places.** Home and the desktop sidebar keep the full card; Pratiquer has one row.
4. **Dictionary was reachable three ways.** *Resolved:* one search, the library's; its last row opens the
   dictionary. Home's search icon opens it focused.
5. **Situations are both a theme and a page.** They're now created on Pratiquer ("+ Nouvelle situation"),
   renamed / deleted on their page ("Gérer"), and themes are managed from the library's Filtres sheet; Réglages
   no longer manages them. Attached to items in Quick Add / Modifier; tested through Révision (`?situation=`).
6. **Focus screens return to their caller**: Révision, Conjugaison and Écoute et répète go back to the screen they were
   opened from; their fixed places (`/`, the situation, `/pratiquer`) are only the fallback when the app was
   opened on them.
7. **Overlays with state in the URL** (`?lettre=`, `?nombre=`, `?sel=`, library filters) can be linked to
   from other screens; Quick Add cannot (its state is a `localStorage` draft) and is opened only through
   `useQuickAdd().open()`.
8. **The current lesson is inferred** (`currentLesson()` in `src/domain/lessonDay.ts`): the latest lesson
   until the next lesson day. The stored `status` stays in the schema and backups (new lessons get its default)
   but no screen sets or reads it.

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
