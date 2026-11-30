# Darija Companion

Darija notebook — React + TypeScript + Vite, packaged as an Android APK with Capacitor 6 **and** as an
installable web app (PWA) on Vercel, from the same build ([PWA_PLAN.md](PWA_PLAN.md)). See [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) and [darija_companion_design_plan.md](darija_companion_design_plan.md).

Status: Phases 0–8 done — Release 1 (carnet), Release 2 (révision) and the MVP (situations, sentence builder).

## Everyday commands

| | |
|---|---|
| `npm run dev` | Dev server (open in desktop Chrome, mobile emulation). Also reachable from the phone on the LAN. |
| `npm test` | Unit tests (Vitest + fake-indexeddb). **Run from PowerShell / a `C:\` path** — under Git Bash the lowercase `c:` drive letter makes Vitest load two copies of itself ("failed to find the runner"). |
| `npm run e2e` | Playwright: `pixel7` (Chromium), `iphone` (WebKit) and `pwa` (service worker / offline, against `vite preview` on :5175). `--project=pixel7` for the quick run. `npx playwright test screens` writes screenshots of every designed screen to `test-results/screens/`. |
| `npm run build && npm run preview` | Production build with the service worker (it is off on the dev server). |
| `npm run icons` | Regenerate the PWA icons in `public/` from `public/icon.svg` (committed; not run on Vercel). |
| `npm run lint` / `npm run typecheck` | ESLint (incl. the "UI never imports the DB" rule) / tsc. |
| `npm run apk` | Web build → `cap sync` → signed release APK. |
| `npm run install:phone` | `adb install -r` the release APK. **Keeps the app data.** |

Phone setup (once): Developer options → USB debugging, plug in, accept the PC's key.

## Updating the app on the phone

1. In the app, export a backup: Réglages › Sauvegarde › Exporter (share sheet → Drive / Files).
2. Bump `version` in `package.json` (versionCode is derived from it: 1.2.3 → 10203; never go down).
3. `npm run apk && npm run install:phone`

Never uninstall to update: uninstalling erases IndexedDB.

## Releasing the web app (Vercel)

Vercel project: framework preset Vite, build `npm run build`, output `dist`, Node 22, production branch
`main` (settings also in [vercel.json](vercel.json), with the SPA rewrite, cache headers and CSP). Every pull
request gets a preview URL: test there on a real phone before merging.

Deploying = releasing. Bump `version` in `package.json` first; open apps show "Nouvelle version disponible"
on Accueil (never during a review) and switch on "Recharger". The APK built from the same commit never
registers the service worker.

The web app and the APK on the same phone are two separate storages: moving between them is
export → import. On iOS the installed app's storage is also separate from Safari's.

## The signing key — back it up

`npm run keystore` was run once and created:

- `keystore/darija-release.jks`
- `android/keystore.properties` (holds the password)

Both are git-ignored. **Copy both outside this PC (password manager + cloud).** Every update must be
signed with this key; without it the next APK cannot be installed over the app, and the only way out is
export → uninstall → install → import.

## Checking Phase 0 on the device

Réglages → tap the version line 5 times → "Développement" section appears:
- *Test de persistance* `+1` → bump the counter, rebuild/reinstall with `npm run apk && npm run install:phone`,
  check the counter is unchanged.
- *Galerie des composants* (`/dev/ui`) to compare with the Claude Design screens; Arabic renders with the
  bundled Noto Naskh, also in airplane mode.
- *Charger les données d'exemple* loads the design's sample lessons (l-flous, bgha…). Only on an empty base.

## Layout

```
src/app        router, layout (bottom nav < 900px / sidebar ≥ 900px)
src/ui         presentational components from the design (no data access)
src/features   home, lessons, capture (quick add), library (list, fiche, edit), review, practice (situations, builder, à demander), settings (backup)
src/domain     Zod schemas, types, search normaliser, status, review queue, cloze, sentence templates
src/scheduler  Scheduler interface + ts-fsrs adapter, interval formatting
src/data       Dexie db (v1), repositories, backup (export / validate / replace / merge), seed, dev sample + 2 000-item perf data
src/hooks      live-query hooks over the repositories
src/platform   Capacitor adapters (back button, status bar, share / file), runtime (apk / pwa / browser), PWA (service worker, install prompt)
android/       Capacitor Android project (icon, splash, signing config)
```

Notes / deviations:
- Quick-add drafts go to `localStorage`, not `sessionStorage`: Android can kill the backgrounded WebView,
  which wipes sessionStorage too. An unfinished draft reopens on next launch.
- `@capacitor/keyboard`'s `resize` option is iOS-only; on Android the activity uses
  `windowSoftInputMode="adjustResize"` so the sheet's footer buttons stay above the keyboard.
- minSdk 26 (Android 8) so the adaptive vector icon is always used.
- Scheduler: ts-fsrs (`fsrs()` API, fuzz on, one 10-min learning / relearning step) behind `src/scheduler` — the only module that imports it.
- A review session (queue + position) is kept in `localStorage` for the day, so a killed app resumes mid-session; ratings themselves are written to IndexedDB at once.
- Practice on a situation (`/revision?situation=…`) rates due cards normally but only logs the others (no rescheduling, not counted against the daily new limit).
- Backup merge: newest `updatedAt` wins per row; categories with the same name are merged; one card per (item, direction). Device-local meta (`lastBackupAt`, persistence probe) is not exported.
- Sentence-completion (cloze) cards: off by default (Réglages › Révision); one word of the sentence is hidden — a linked word if present, else the longest one.
