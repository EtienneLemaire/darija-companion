# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Darija Companion: an offline Moroccan Arabic (Darija) notebook + spaced-repetition app. React 18 + TypeScript +
Vite, shipped two ways from the same `dist/`: a sideloaded Android APK (Capacitor 6) and an installable web app
(PWA) on Vercel for Android and iOS ([PWA_PLAN.md](PWA_PLAN.md)). No backend, no accounts; data lives only in
IndexedDB on the device, and JSON export is the only backup. The only network traffic at runtime is the web
app's service worker checking for a new version. **The UI is in
French** — keep user-facing strings French (routes too: `/reglages`, `/revision`, `/pratiquer/alphabet`).

## Commands

| | |
|---|---|
| `npm run dev` | Vite dev server on :5173 (also exposed on the LAN for the phone) |
| `adb reverse tcp:5173 tcp:5173` | Then open `http://localhost:5173` on the phone: the mic (`getUserMedia`) needs a secure context, which the LAN address isn't |
| `npm test` | Vitest unit tests (jsdom + fake-indexeddb) |
| `npx vitest run tests/unit/queue.test.ts` / `npx vitest run -t "name"` | Single test file / test by name |
| `npm run e2e` | Playwright projects `pixel7` (Chromium), `iphone` (WebKit; slow IndexedDB on Windows, long timeouts) and `pwa` (`pwa.spec.ts` against `vite preview` on :5175: service worker, offline). Starts Vite on :5174. Known failures and `xfailOnIphone()`: [tests/e2e/KNOWN_FAILURES.md](tests/e2e/KNOWN_FAILURES.md) |
| `npm run build && npm run preview` | Test the service worker (never registered on the dev server nor in the APK) |
| `npm run icons` | Regenerate PWA icons in `public/` from `public/icon.svg` (config: `pwa-assets.config.ts`; output committed) |
| `npx playwright test tests/e2e/review.spec.ts` | Single e2e spec. `npx playwright test screens` writes screenshots of every screen to `test-results/screens/` |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc -b` |
| `npm run build` | typecheck + Vite build to `dist/` |
| `npm run lexicon` / `npm run lexicon:eval` | Rebuild / evaluate `src/data/lexicon/darija-lexicon.json` from DODa (run by hand only when `DODA_SHA` changes) |
| `npm run apk` then `npm run install:phone` | Signed release APK → `adb install -r` (keeps app data) |

**Vitest on Windows:** run it from PowerShell or a path with an uppercase `C:\`. From Git Bash / a lowercase `c:`
path, Vitest loads two copies of itself and fails with "failed to find the runner".

The `scripts/*.ts` files run directly with Node's built-in type stripping (`node scripts/x.ts`), so they must stay
erasable TypeScript (no enums/namespaces, explicit `.ts` import extensions).

## Architecture

Layers, with dependencies pointing down:

- `src/app` — router, `AppLayout` (bottom nav < 900px, sidebar ≥ 900px), `FocusLayout` for full-screen flows.
- `src/features/*` — screens. `src/ui` — presentational components from the design, no data access.
- `src/hooks/data.ts` — `useLiveQuery` (dexie-react-hooks) wrappers around repositories; `undefined` means loading.
- `src/data` — Dexie DB, repositories, backup, seeds. **`src/data/index.ts` is the only data API the UI sees.**
- `src/domain` — pure logic: Zod schemas/types, search normalisation, status, review queue, cloze, sentence
  templates, `arabic/` (letter table and forms), `translit/` (Latin → Arabic suggestion engine).
- `src/scheduler` — `Scheduler` interface + ts-fsrs adapter. It is the only module that imports `ts-fsrs`.
- `src/platform` — `runtime.ts` (`runtime()`: `apk` | `pwa` | `browser`, `isIOS()`, `isStandalone()`: screens ask
  here, never `navigator.userAgent`), `pwa.ts` (service worker registration via `virtual:pwa-register`, update
  state, deferred `beforeinstallprompt`), Capacitor adapters (back button: on web, bottom sheets push a history
  entry so back closes them; status bar; share/file: Capacitor → Web Share with a `File` on phones → download) and audio: `recorder.ts` (the
  only code touching `getUserMedia` / `MediaRecorder`), `audioCodec.ts` (decode → trim → Opus 24 kbps via WebCodecs,
  lazily imported), `player.ts` (one shared player app-wide). The recorder also has a session mode
  (`open()` / `close()`: one stream for many takes) and a dev-only scripted fake (`window.__darijaFakeRecorder`)
  for e2e.
- Pronunciation game ([PRONUNCIATION_PLAN.md](PRONUNCIATION_PLAN.md) §12): the learner's take is compared with
  the teacher's clip by a bundled speech model (`src/assets/voice/voice.onnx`, built by
  [scripts/voice-model](scripts/voice-model/README.md), run by `onnxruntime-web` in
  `src/platform/analysisWorker.ts`), then aligned and scored in `src/domain/audio/analysis`. `PASS` / `CLOSE` in
  `thresholds.ts` are measured for that exact file: a new model means measuring again. Game logic in
  `src/domain/pronunciation` (session reducer, picker, French messages). History in `localStorage` only. Own
  recordings to check it: `/dev/prononciation` → WAVs in git-ignored `fixtures-local/pronunciation/`, reported by
  `tests/unit/pronunciation-calibration.test.ts`.

Rules enforced or relied on:
- ESLint `no-restricted-imports` forbids importing `dexie` or `data/db` outside `src/data/**` and `tests/**`.
  UI goes through repositories/hooks.
- Data model: one `items` table with `type: word | verb | sentence` (Zod discriminated union), not three tables.
  Review state is per **card** = `(itemId, direction)` (`fr_dj`, `dj_fr`, `cloze`); item status is derived from
  its cards. Every rating is a `reviewLog` row.
- Schema changes: bump the Dexie version in [src/data/db.ts](src/data/db.ts) with an `upgrade()` and add a unit test
  migrating a fixture of the previous version. Backup import validation (Zod, [src/data/backup.ts](src/data/backup.ts))
  must follow. Backup merge = newest `updatedAt` wins per row; device-local meta isn't exported. Every
  mergeable row has `updatedAt` (variants, categories, toAsk since Dexie v3 / backup format 3, older files
  fall back to `createdAt`): any write to a row must move it, or the change never survives a merge.
- Arabic suggestions: the DODa lexicon is a lazily loaded JSON chunk ([src/data/lexicon/load.ts](src/data/lexicon/load.ts));
  suggestions combine notebook + lexicon + rules. A suggestion is **never saved automatically and never the answer
  key**: suggested Arabic carries `arabicOrigin: 'suggested'` until the user confirms or edits it. DODa is
  CC BY-NC 4.0 and must stay credited in Réglages › À propos.
- Anything that must survive Android killing the WebView (quick-add drafts, the day's review session) goes to
  `localStorage`, not `sessionStorage`.
- All assets (fonts via `@fontsource`, lexicon) are bundled — nothing may be fetched from the network at runtime
  (the service worker's update check is the only exception; `vercel.json`'s CSP enforces it). The service worker
  precaches the whole build: keep `maximumFileSizeToCacheInBytes` in `vite.config.ts` above the biggest file
  (the speech runtime, ~15 MB), or it is silently left out and that feature breaks offline. WebAssembly needs
  `'wasm-unsafe-eval'` in that CSP.
- The update toast lives in `AppLayout` only, never on `FocusLayout` screens (review, exercises).
- Navigation ([src/platform/navigation.ts](src/platform/navigation.ts)): screens leave through `useLeave()`:
  `back(fallback)` (to the caller), `up(parent)` (back in history if the parent is the previous entry,
  else replace; never push the parent), `afterDelete(gone, fallback)`. ESLint forbids `navigate(-n)` and
  `history.back()` outside `src/platform`. Forms with unsaved changes use `useUnsavedChangesGuard` (needs the
  data router, `createBrowserRouter` in `App.tsx`). A sheet whose open state is in the URL pushes that URL
  and passes `history={false}` to `BottomSheet`; a URL change made from a history sheet waits for
  `afterOverlaysClosed()`. Every new flow gets a "then Back" case in `tests/e2e/navigation.spec.ts`.
- Audio ([AUDIO_PLAN.md](AUDIO_PLAN.md)): one recording per item in the `audioClips` table (Dexie v2), bytes as
  `ArrayBuffer`, base64 in backups (format v2). Trimming / normalising is pure code in `src/domain/audio/`
  (with a hand-written WebM muxer, no dependency). Forms save the take with the item (`itemsRepo.create/update`
  `audio` option), never on stop. A *carnet* export (`kind: 'carnet'`) has no cards / reviewLog / toAsk / meta
  and only merges; its items arrive as new cards.
- Lesson notes (Dexie v4 / backup format 4): `lessonNotes` (kind, title, body in the light markup of
  [src/domain/noteText.ts](src/domain/noteText.ts): `**gras**`, `[darija]`, `- ` lists; inline examples) and
  `notePhotos` (one per note, resized JPEG, base64 in backups). A note's Darija is *matched* with the notebook
  (`notesRepo.matchTerms`), never linked or added without the learner's tap. Deleting a lesson deletes its
  notes; a carnet carries them only with the lessons.
- Screen specs ([docs/screens/](docs/screens/README.md)): one file per screen (goal, learner / teacher purpose, UX
  choices, links). Any change to a screen (new or removed content, behaviour, links to other screens, route,
  layer) updates its spec in the same change; a new screen gets a spec from the template, and the map in
  `docs/screens/README.md` (layers, inventory, link graph, *À demander* sources) follows.

Tests: unit tests in `tests/unit` get a fresh DB before each test ([tests/unit/setup.ts](tests/unit/setup.ts)). E2E
tests use `loadSample()` from [tests/e2e/helpers.ts](tests/e2e/helpers.ts), which loads the dev sample data via the
Réglages screen (dev tools are always visible on the dev server; on device, tap the version line 5 times).

## Releasing the web app

Vercel deploys `main` (`vercel.json`: SPA rewrite, `no-cache` on `sw.js` / `index.html`, CSP). Bump `version`
first, as for the APK. Changing the domain later strands users' data (storage is per origin).

## Releasing to the phone

- Bump `version` in `package.json` first; Android `versionCode` is derived from it (1.2.3 → 10203) and must never go down.
- Never uninstall to update: that erases IndexedDB.
- Release signing needs `keystore/darija-release.jks` + `android/keystore.properties` (git-ignored, created once
  by `npm run keystore`). Never regenerate or overwrite them: a different key means the APK can't update the
  installed app.
