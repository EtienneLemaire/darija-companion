# CLAUDE.md

Darija Companion: an offline Moroccan Arabic (Darija) notebook + spaced-repetition app. React 18, TypeScript, Vite.
The same `dist/` ships as a sideloaded Android APK (Capacitor 6) and a PWA on Vercel (Android and iOS).

## Always

- **The UI is in French**, routes included (`/reglages`, `/revision`).
- **Offline, no backend.** Bundle every asset; the only runtime network call is the service worker's update check.
- **User data lives only in IndexedDB on the device**, and JSON export is the only backup. Never uninstall the app
  to update it, and never regenerate or overwrite `keystore/` or `android/keystore.properties`.
- State that must survive Android killing the WebView (drafts, the day's review session) goes to `localStorage`,
  not `sessionStorage`.
- Suggested Arabic is never saved automatically and never the answer key: it carries `arabicOrigin: 'suggested'`
  until the user confirms or edits it.

## Layers (dependencies point down)

- `src/app`: router, `AppLayout` (nav), `FocusLayout` (full-screen flows; no update toast there)
- `src/features/*`: screens. `src/ui`: presentational components, no data access
- `src/hooks/data.ts`: live queries over repositories; `undefined` means loading
- `src/data`: Dexie, repositories, backup. `src/data/index.ts` is the only data API the UI sees
- `src/domain`: pure logic (schemas, review queue, Arabic, transliteration, audio analysis)
- `src/scheduler`: the only module that imports `ts-fsrs`
- `src/platform`: browser and Capacitor adapters. Ask `runtime.ts` for the platform, never `navigator.userAgent`

## Commands

`npm run dev` (:5173), `npm test`, `npm run e2e`, `npm run lint`, `npm run typecheck`, `npm run build`.

- Vitest on Windows: run it from PowerShell or an uppercase `C:\` path. Otherwise it fails with "failed to find
  the runner".
- `scripts/*.ts` run directly in Node: erasable TypeScript only (no enums or namespaces), explicit `.ts` imports.

## Read first, when it applies

- Before changing how a screen is left, Back, a bottom sheet or an unsaved form: [docs/agents/navigation.md](docs/agents/navigation.md)
- Before changing recording, playback or the pronunciation game: [docs/agents/audio.md](docs/agents/audio.md)
- Before changing the service worker, CSP, icons or big assets, or releasing the web app: [docs/agents/pwa.md](docs/agents/pwa.md)
- Before changing the data model, backup, notes or lexicon from outside `src/data`: [src/data/CLAUDE.md](src/data/CLAUDE.md)
- Before writing or running e2e tests: [tests/CLAUDE.md](tests/CLAUDE.md)
- To release to the phone: the `deploy-phone` skill

## Screen specs

When a screen's purpose, behaviour, route or links change, update its spec in [docs/screens/](docs/screens/README.md)
in the same change. A new screen gets a spec. Update the map in `docs/screens/README.md` only when a screen, route,
layer, link or *À demander* source changes. Visual fixes and refactors need no spec change.
