# Réglages — `/reglages`

| | |
|---|---|
| Layer | L1 · tab "Réglages" |
| Code | [SettingsPage.tsx](../../src/features/settings/SettingsPage.tsx) |
| Moment | Keeping the notebook safe; tuning the rhythm |

## Goal

Everything that isn't daily learning: keeping the data safe (export, import, share), tuning the review
rhythm and display, installing the web app, and the credits.

## For the learner

- **Backup**: knows when the last backup was ("jamais" / date + "il y a N jours"), exports a JSON file (with or
  without recordings, size shown), restores or merges a backup with a preview of what's inside.
- **Share the notebook** with another learner (items, recordings, optionally lessons; never progress,
  questions or settings). An imported notebook arrives as **new cards**, paced by the daily new-card limit.
- **Review rhythm**: new cards per day (0–100), cards per session (1–200), **Jour de ta leçon** ("Automatique
  (jeudi)" = inferred from the lessons, or a weekday: drives "Avant ta leçon de …" in Pratiquer and how long
  "Mettre en pause" lasts in the review), show Arabic by default, autoplay
  audio, cloze cards ("phrase à compléter") — turning it on creates the cloze cards and says how many.
- **Vocabulaire de départ**: adds a beginner set to the notebook, **Darija marocaine** or **Darija algérienne**
  (one at a time): ~270 words, 30 verbs (`māḍī / muḍāriʿ`, with their full conjugation: 8 persons at the
  accompli and the inaccompli, shown on the verb's fiche) and ~125 everyday sentences linked to them, tagged
  with the starter themes, the situations and a "Mots de base" theme. They arrive as new cards through the
  daily limit, **after** the new cards of the learner's own items (lessons first). Once added: count and how
  many were already reviewed, and "Retirer ceux pas encore révisés" (confirm), which also lets the learner
  switch to the other darija. The same set is offered once at the first opening ([Bienvenue](welcome.md));
  "Importer plus tard" there points here.
- **Arabic suggestions** on/off, with an explanation of how they work and that nothing is saved without a tap.
- On the web: "Installer l'application"; storage status ("Stockage protégé ✓" or "Stockage non garanti —
  exporte régulièrement").

## For the teacher

- Sharing warns: "Les enregistrements contiennent la voix de ton prof ou d’un natif : demande-lui avant de partager."
- The Vocabulaire de départ is written by the app, not by a teacher, and says so: "fais-les vérifier en cours,
  et corrige-les si ton prof les dit autrement". Editing an item keeps it in the notebook for good.

## Content and UX choices

Sections in order: Application (web, not installed) · **Sauvegarde** (export card, share card, import card) ·
Révision · Vocabulaire de départ · Écriture arabe · À propos (version + runtime, data-stays-here line, DODa CC BY-NC 4.0 credit and speech-model credits (Whisper MIT, CC BY 4.0 datasets), speakers of the Moroccan set's voices (Lingua Libre, CC BY-SA 4.0 / CC0) — required) · Développement
(hidden).

- Import is two-step: choose a file → report (counts per table, warnings, or "Fichier refusé, rien n'a été
  importé" with errors) → "Fusionner avec mes données" (newest `updatedAt` wins per row) or, for a full
  backup only, "Tout remplacer par la sauvegarde" (danger, confirm).
- Numbers save on blur with a range check (toast when out of range).
- Export goes through the share sheet on phones, a download elsewhere; the text says which.
  "Dernière sauvegarde" (and the Home reminder) only moves once the file was actually shared or downloaded
  (not when the share sheet is closed) and holds everything: unticking "Inclure les enregistrements audio"
  makes an export that doesn't count, said under the checkbox and in the toast.
- Vocabulaire de départ ([src/data/starter/content.ts](../../src/data/starter/content.ts)): one row per
  concept with its Moroccan and Algerian form. Latin spelled out for learners: the schwa is always `a`, never
  `e` (checked by a unit test). A word already in the notebook (same type, same Darija) isn't added twice; the
  set's sentences link to the learner's item. The `starterPack` meta row (exported with backups) remembers which
  items came from the set. "Retirer" deletes only the items never reviewed, not edited and not in a lesson.
  108 words of the Moroccan set have a native speaker's voice ([voices.ts](../../src/data/starter/voices.ts)), looked
  up when listening and never stored: not in backups or shared notebooks. The Algerian set has none.
- **Tapping the version line 5 times** reveals the developer tools (always visible on the dev server).

## Links

- **Arrives from:** the tab; Home backup reminder "Sauvegarder"; Dictionnaire source link.
- **Leads to:** install sheet ([shell](shell.md)); [dev tools](dev-tools.md).

## Notes for later

- **Themes and situations** are no longer managed here ([SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md)
  §6.1): situations are created on [Pratiquer](practice.md) and renamed / deleted on their
  [page](situation.md); themes are managed from the [library](library.md)'s Filtres sheet ("Gérer les thèmes").
- The page is a long scroll of cards; sub-pages (Sauvegarde, Révision) may be needed as it grows.
