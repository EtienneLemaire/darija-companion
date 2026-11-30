# Outils de développement — `/dev/ui`, `/dev/prononciation`, Réglages › Développement

| | |
|---|---|
| Layer | Dev (inside `AppLayout`; reachable only from Réglages › Développement, which shows on the dev server or after 5 taps on the version line) |
| Code | [UiGallery.tsx](../../src/features/dev/UiGallery.tsx), [PronunciationLab.tsx](../../src/features/dev/PronunciationLab.tsx), `DevTools` in [SettingsPage.tsx](../../src/features/settings/SettingsPage.tsx) |
| Moment | — (for the developer, not the learner) |

## Goal

Tools to build, test and calibrate the app on a real phone. Not part of the learner's journey.

## Contents

- **Réglages › Développement**: persistence probe (+1, install an APK over it, check the value survived),
  links to the two pages below, "Charger les données d'exemple" (what e2e tests use via `loadSample()`),
  "Charger 2 000 éléments (performance)", "Tout effacer" (confirm).
- **Galerie des composants** (`/dev/ui`): every `src/ui` component, to compare with the Claude Design screens
  on the phone.
- **Labo prononciation** (`/dev/prononciation`): record a take against an item's clip, see everything the
  analysis sees (energy, voicing, nuclei, DTW…), download WAVs for the calibration fixtures in the git-ignored
  `fixtures-local/pronunciation/`. Calibration results decide when [Écoute et répète](pronunciation.md)
  switches from "compare" to "game" mode.

## Notes for later

- These routes are always registered (not stripped from production builds); only the entry point is hidden.
