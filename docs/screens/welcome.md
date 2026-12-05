# Bienvenue — `/bienvenue`

| | |
|---|---|
| Layer | Focus (`FocusLayout`, no nav) · shown once, at the first opening |
| Code | [WelcomePage.tsx](../../src/features/welcome/WelcomePage.tsx), [welcome.ts](../../src/features/welcome/welcome.ts) |
| Moment | Before the first lesson: start with something to review |

## Goal

A new learner opens an empty notebook. Offer, once, the **Vocabulaire de départ** in the darija they learn,
so the first review is there from day one — without making it mandatory.

## For the learner

- Picks **Darija marocaine** or **Darija algérienne**: the set is added (same as Réglages › Vocabulaire de
  départ, `starterRepo.add`), a toast says how many items, and Home opens.
- Or **Importer plus tard**: Home opens; the set stays available in Réglages › Vocabulaire de départ (said
  under the button).
- Either answer is final on this device: the screen never comes back.

## For the teacher

The set is written by the app, not by a teacher, and the screen says so ("fais-les vérifier en cours").
The set's cards come after the lesson words, so the teacher's words keep priority.

## Content and UX choices

- One screen, one question ("Quelle darija apprends-tu ?"), two equal primary buttons, one quiet "plus tard".
  No dialect setting: the choice is just which set is added.
- Counts (words, verbs, sentences) come from the set itself.
- **When it shows:** Home (`/`) redirects here (replace) while the notebook has no item at all (archived
  included), no set was added, and `localStorage['darija.welcome.doneAt']` is unset. Answering sets the key
  (device-local, not in backups). A learner who restores a backup or adds a word first never sees it: the
  notebook is no longer empty. Opened directly afterwards, `/bienvenue` redirects to Home.
- Leaving without answering (Android back closes the app) shows it again next time.

## States (empty, loading, errors)

- While the set is added the buttons are disabled and the chosen one reads "Ajout…".
- Error: toast "Ajout impossible : …", the buttons come back.

## Links (arrives from / leads to)

- **Arrives from:** [Accueil](home.md) at the first opening (redirect, replacing Home in history).
- **Leads to:** [Accueil](home.md) (`leave.up('/')`: replaces this screen, so Back never returns to it).
  Mentions [Réglages](settings.md) › Vocabulaire de départ.
