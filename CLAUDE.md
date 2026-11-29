# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Darija Companion: a personal, offline Moroccan Arabic (Darija) notebook + spaced-repetition app for one user on one
Android phone. React 18 + TypeScript + Vite, packaged as a sideloaded APK with Capacitor 6. No backend, no
network at runtime; data lives only in IndexedDB on the phone, and JSON export is the only backup. **The UI is in
French** — keep user-facing strings French (routes too: `/reglages`, `/revision`, `/pratiquer/alphabet`).

Specs and plans (read the relevant one before working on a feature):
- [darija_companion_design_plan.md](darija_companion_design_plan.md) — product spec
- [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) — architecture, data model, design tokens, phases
- [ARABIC_TRANSLITERATION_PLAN.md](ARABIC_TRANSLITERATION_PLAN.md) — Latin → Arabic suggestions (DODa lexicon)
- [ALPHABET_PLAN.md](ALPHABET_PLAN.md) → [REVIEW_WRITING_PLAN.md](REVIEW_WRITING_PLAN.md) → [ARABIC_KEYBOARD_PLAN.md](ARABIC_KEYBOARD_PLAN.md) — the three Arabic-writing plans, in order
- `Darija Companion.html` — the Claude Design mockups (~10 MB; don't read it whole)

## Commands

| | |
|---|---|
| `npm run dev` | Vite dev server on :5173 (also exposed on the LAN for the phone) |
| `npm test` | Vitest unit tests (jsdom + fake-indexeddb) |
| `npx vitest run tests/unit/queue.test.ts` / `npx vitest run -t "name"` | Single test file / test by name |
| `npm run e2e` | Playwright, Pixel 7 emulation, starts its own Vite on :5174 |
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
- `src/platform` — Capacitor adapters (Android back button, status bar, share/file).

Rules enforced or relied on:
- ESLint `no-restricted-imports` forbids importing `dexie` or `data/db` outside `src/data/**` and `tests/**`.
  UI goes through repositories/hooks.
- Data model: one `items` table with `type: word | verb | sentence` (Zod discriminated union), not three tables.
  Review state is per **card** = `(itemId, direction)` (`fr_dj`, `dj_fr`, `cloze`); item status is derived from
  its cards. Every rating is a `reviewLog` row.
- Schema changes: bump the Dexie version in [src/data/db.ts](src/data/db.ts) with an `upgrade()` and add a unit test
  migrating a fixture of the previous version. Backup import validation (Zod, [src/data/backup.ts](src/data/backup.ts))
  must follow. Backup merge = newest `updatedAt` wins per row; device-local meta isn't exported.
- Arabic suggestions: the DODa lexicon is a lazily loaded JSON chunk ([src/data/lexicon/load.ts](src/data/lexicon/load.ts));
  suggestions combine notebook + lexicon + rules. A suggestion is **never saved automatically and never the answer
  key**: suggested Arabic carries `arabicOrigin: 'suggested'` until the user confirms or edits it. DODa is
  CC BY-NC 4.0 and must stay credited in Réglages › À propos.
- Anything that must survive Android killing the WebView (quick-add drafts, the day's review session) goes to
  `localStorage`, not `sessionStorage`.
- All assets (fonts via `@fontsource`, lexicon) are bundled — nothing may be fetched from the network at runtime.

Tests: unit tests in `tests/unit` get a fresh DB before each test ([tests/unit/setup.ts](tests/unit/setup.ts)). E2E
tests use `loadSample()` from [tests/e2e/helpers.ts](tests/e2e/helpers.ts), which loads the dev sample data via the
Réglages screen (dev tools are always visible on the dev server; on device, tap the version line 5 times).

## Releasing to the phone

- Bump `version` in `package.json` first; Android `versionCode` is derived from it (1.2.3 → 10203) and must never go down.
- Never uninstall to update: that erases IndexedDB.
- Release signing needs `keystore/darija-release.jks` + `android/keystore.properties` (git-ignored, created once
  by `npm run keystore`). Never regenerate or overwrite them: a different key means the APK can't update the
  installed app.
