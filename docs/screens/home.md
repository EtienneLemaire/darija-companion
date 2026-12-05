# Accueil — `/`

| | |
|---|---|
| Layer | L1 · tab "Accueil" (first tab) |
| Code | [HomePage.tsx](../../src/features/home/HomePage.tsx), [ReviewHero.tsx](../../src/features/home/ReviewHero.tsx) |
| Moment | All three: the daily starting point |

## Goal

Answer "what should I do now?" in one glance, and make the two daily actions one tap away: **review today's
cards** and **add what the teacher just taught**.

## For the learner

- Sees how much review is waiting and how long it takes (~30 s per card), and starts it with one button.
- Adds a word (or a verb, a sentence: the sheet infers or lets them pick) without navigating: it goes
  straight into the current lesson.
- Jumps back into the latest lesson ("Continuer").
- Is reminded, gently and dismissibly, to back up or (in a browser tab) to install the app — one reminder at
  a time.

## For the teacher

Indirect. "+ Ajouter un mot" and "Continuer" are what the learner uses **during or right after the lesson**,
so the teacher's words land in the notebook while they're fresh. The lesson they file into is the current
one, inferred from the dates (the latest lesson, until the next lesson day).

## Content and UX choices

Top to bottom ([SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md) §5.3: about 8 tap targets):

1. **Greeting** — long date + "Ahlan." (large title). Top right: one **search** icon, the only lookup entry
   on Home: it opens the Library with its field focused (`/bibliotheque?focus=1`); that one search covers
   the notebook, the lesson notes and the dictionary.
2. **Révision du jour** hero (`ReviewHero`, dark card):
   - cards due + today's new ones (capped by `dailyNewLimit`), "Environ N minutes · dont K nouvelles";
   - nothing due but new items waiting → "À jour", button **"Ajouter 5 nouvelles cartes"** (opt-in, never
     automatic);
   - empty notebook → "Rien à réviser · Ajoute des mots après ta leçon pour commencer."
3. **At most one reminder** (accent callout), by priority:
   - **backup overdue** — when the last export (or the first item, if never exported) is older than the
     threshold and the notebook has enough items; "Plus tard" snoozes 7 days; "Sauvegarder" opens Réglages;
   - else **install** — only in a phone browser tab, when the browser can install, and not dismissed in the
     last 14 days ("Plus tard"). "Installer" opens the browser prompt or the install sheet.
4. **"+ Ajouter un mot"** — one button (it replaced the Mot / Verbe / Phrase tiles). Opens Quick Add as Mot,
   filed into the **current lesson** (`currentLesson()`: the latest lesson by date until the next lesson day;
   after it, "Sans leçon").
5. **Continuer** — the most recent lesson as a `LessonCard` (number, title, date, item count, "N à
   compléter" = items without Arabic). No lesson: "Pour commencer" empty state with "Créer ma première
   leçon" and "+ Ajouter un mot", and on the web a note that data stays on the device.
6. **Situations** — up to 3 chips, only situations that contain items, fullest first (an empty one would
   open an empty page).

Choices worth keeping:
- Reminders are **callouts with "Plus tard"**, never modals; each has its own snooze stored in
  `localStorage`, and only one shows at a time.
- New cards are never added silently: the "Ajouter 5 nouvelles cartes" path is explicit.
- No statistics, streaks or scores on Home. The week dots were removed: the end-of-session summary already
  shows "Tes 7 derniers jours".

## States

- Loading: hero shows "…"; the add button and Continuer render once the lessons are loaded.
- First launch: no lesson → "Pour commencer" with "Créer ma première leçon"; hero says to add words after the
  lesson.

## Links

- **Arrives from:** app start; [Bienvenue](welcome.md) (first opening); the "Accueil" tab; close (✕) of a Révision session; "Retour à l'accueil" of
  Not Found; Dictionnaire back when opened directly.
- **Leads to:** [Révision](review.md) (`/revision` or `/revision?nouvelles=N`), [Leçon](lesson.md),
  [Lesson form](lesson-form.md) (empty state), [Ajout rapide](quick-add.md), [Situation](situation.md),
  [Bibliothèque](library.md) (search, focused), [Réglages](settings.md) (backup), install sheet
  ([shell](shell.md)). At the first opening (empty notebook, welcome not answered) it redirects to
  [Bienvenue](welcome.md) instead of showing itself.

## Notes for later

- Home is where the **weekly rhythm** should show (pedagogy skill): e.g. before the lesson day, surface
  "this week's lesson words". The open questions live on Leçons' "Prochaine leçon" card.
- The hero is also in the desktop sidebar (Pratiquer has a one-line version); any new "daily" card competes
  for this slot.
- If the learner misses the week dots: one line inside the review card ("3 jours cette semaine").
