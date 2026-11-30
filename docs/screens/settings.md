# Réglages — `/reglages`

| | |
|---|---|
| Layer | L1 · tab "Réglages" |
| Code | [SettingsPage.tsx](../../src/features/settings/SettingsPage.tsx) |
| Moment | Keeping the notebook safe; tuning the rhythm |

## Goal

Everything that isn't daily learning: keeping the data safe (export, import, share), tuning the review
rhythm and display, managing themes and situations, installing the web app, and the credits.

## For the learner

- **Backup**: knows when the last backup was ("jamais" / date + "il y a N jours"), exports a JSON file (with or
  without recordings, size shown), restores or merges a backup with a preview of what's inside.
- **Share the notebook** with another learner (items, recordings, optionally lessons; never progress,
  questions or settings). An imported notebook arrives as **new cards**, paced by the daily new-card limit.
- **Review rhythm**: new cards per day (0–100), cards per session (1–200), **Jour de ta leçon** ("Automatique
  (jeudi)" = inferred from the lessons, or a weekday: drives "Avant ta leçon de …" in Pratiquer and how long
  "Mettre en pause" lasts in the review), show Arabic by default, autoplay
  audio, cloze cards ("phrase à compléter") — turning it on creates the cloze cards and says how many.
- **Arabic suggestions** on/off, with an explanation of how they work and that nothing is saved without a tap.
- **Themes and situations**: list with item counts, rename, delete, add (theme or situation).
- On the web: "Installer l'application"; storage status ("Stockage protégé ✓" or "Stockage non garanti —
  exporte régulièrement").

## For the teacher

- Sharing warns: "Les enregistrements contiennent la voix de ton prof : demande-lui avant de partager."
- Situations created here are the scenes the learner prepares with the teacher.

## Content and UX choices

Sections in order: Application (web, not installed) · **Sauvegarde** (export card, share card, import card) ·
Révision · Écriture arabe · Thèmes et situations (collapsed behind "Gérer les thèmes et situations (N)") ·
À propos (version + runtime, data-stays-here line, DODa CC BY-NC 4.0 credit — required) · Développement
(hidden).

- Import is two-step: choose a file → report (counts per table, warnings, or "Fichier refusé, rien n'a été
  importé" with errors) → "Fusionner avec mes données" (newest `updatedAt` wins per row) or, for a full
  backup only, "Tout remplacer par la sauvegarde" (danger, confirm).
- Numbers save on blur with a range check (toast when out of range).
- Export goes through the share sheet on phones, a download elsewhere; the text says which.
  "Dernière sauvegarde" (and the Home reminder) only moves once the file was actually shared or downloaded
  (not when the share sheet is closed) and holds everything: unticking "Inclure les enregistrements audio"
  makes an export that doesn't count, said under the checkbox and in the toast.
- **Tapping the version line 5 times** reveals the developer tools (always visible on the dev server).

## Links

- **Arrives from:** the tab; Home backup reminder "Sauvegarder"; Dictionnaire source link; Pratiquer's empty
  situations hint (text only).
- **Leads to:** install sheet ([shell](shell.md)); [dev tools](dev-tools.md).

## Notes for later

- **Themes and situations management** is content organisation, not configuration; it's here because it had
  no other home. With more organising features it may move to the Library (themes) or Pratiquer
  (situations).
- The page is a long scroll of cards; sub-pages (Sauvegarde, Révision, Thèmes) may be needed as it grows.
