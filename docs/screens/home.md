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
- Jumps back into the current lesson ("Continuer").
- Adds a word, verb or sentence without navigating: it goes straight into the lesson in progress.
- Gets a light sense of regularity (week dots) without streak pressure.
- Is reminded, gently and dismissibly, to back up and (in a browser tab) to install the app.

## For the teacher

Indirect. "Continuer" and "Ajout rapide" are what the learner uses **during or right after the lesson**,
so the teacher's words land in the notebook while they're fresh. The lesson they file into is the one
in progress.

## Content and UX choices

Top to bottom:

1. **Greeting** — long date + "Ahlan." (large title). Top right: an **"EN → ع Dictionnaire"** pill and a
   **search** icon (opens the Library, where the search field is).
2. **Install card** (accent callout) — only in a phone browser tab, when the browser can install, and not
   dismissed in the last 14 days ("Plus tard"). "Installer" opens the browser prompt or the install sheet.
3. **Révision du jour** hero (`ReviewHero`, dark card):
   - cards due + today's new ones (capped by `dailyNewLimit`), "Environ N minutes · dont K nouvelles";
   - nothing due but new items waiting → "À jour", button **"Ajouter 5 nouvelles cartes"** (opt-in, never
     automatic);
   - empty notebook → "Rien à réviser · Ajoute des mots après ta leçon pour commencer."
4. **Backup reminder** (accent callout) — when the last export (or the first item, if never exported) is
   older than the threshold and the notebook has enough items; "Plus tard" snoozes 7 days; "Sauvegarder"
   opens Réglages.
5. **Continuer** — the most recent lesson as a `LessonCard` (number, title, date, item count, "N à
   compléter" = items without Arabic). Empty state: "Créer ma première leçon" + on the web a note that data
   stays on the device.
6. **Ajout rapide** — three tiles: Mot / Verbe / Phrase. Opens the Quick Add sheet pre-attached to the
   latest lesson **only if it is "En cours"**; otherwise "Sans leçon".
7. **Situations** — up to 4 chips, only situations that contain items, fullest first (an empty one would open
   an empty page).
8. **Week dots** — the days of this week with at least one review.

Choices worth keeping:
- Reminders are **callouts with "Plus tard"**, never modals; each has its own snooze stored in
  `localStorage`.
- New cards are never added silently: the "Ajouter 5 nouvelles cartes" path is explicit.
- No statistics, streaks or scores on Home.

## States

- Loading: hero shows "…"; Continuer renders nothing until data arrives.
- First launch: no lesson → empty state with "Créer ma première leçon"; hero says to add words after the lesson.

## Links

- **Arrives from:** app start; the "Accueil" tab; close (✕) of a Révision session; "Retour à l'accueil" of
  Not Found; Dictionnaire back when opened directly.
- **Leads to:** [Révision](review.md) (`/revision` or `/revision?nouvelles=N`), [Leçon](lesson.md),
  [Lesson form](lesson-form.md) (empty state), [Ajout rapide](quick-add.md), [Situation](situation.md),
  [Dictionnaire](dictionary.md), [Bibliothèque](library.md), [Réglages](settings.md) (backup), install sheet
  ([shell](shell.md)).

## Notes for later

- Home is where the **weekly rhythm** should show (pedagogy skill): e.g. before the lesson day, surface
  "this week's lesson words" and the open *À demander* questions. Today the open questions only appear on the
  Lesson page and in Pratiquer.
- The hero is duplicated on Pratiquer and in the desktop sidebar; any new "daily" card competes for this
  slot.
- The search icon opens the Library rather than a global search: if search ever spans the dictionary, alphabet
  or numbers, this entry point changes meaning.
