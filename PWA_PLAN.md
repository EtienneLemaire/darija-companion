# Installable web app (PWA) on Vercel

Companion to [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md). The Android APK keeps working; this plan adds
a second way to get the app, with no store and no sideloading.

**Goal:** anyone with the link can install Darija Companion from their phone's browser, on **Android (Chrome)**
or **iPhone/iPad (Safari)**. After the first visit the app works fully offline, exactly like the APK: no backend,
data in IndexedDB on the device, JSON backup as the only copy.

**Decided:**
- **Same codebase, same build.** `npm run build` → `dist/` feeds both Capacitor (`npx cap sync`) and Vercel.
  No fork, no separate "web" branch.
- **Offline-first, network only to install and update.** A service worker precaches the whole build, the
  ~2 MB lexicon and the fonts included. The only network traffic at runtime is the browser checking for a newer
  version of the app. No user data ever leaves the device.
- **No accounts, no analytics, no cookies.** Vercel serves static files only (no Vercel Analytics or Speed
  Insights script).
- **Updates are never forced in the middle of a session.** The new version waits until the learner taps
  "Recharger" (§4).
- **The APK doesn't register the service worker.** Capacitor already serves files locally. A service worker
  inside the WebView would only add a second cache to go stale.

**Non-goals (v1):** push notifications/review reminders (iOS only allows them for installed PWAs, and they
need a server), sync between devices, a custom domain (the `*.vercel.app` URL is fine to start), App Store /
Play Store listing, sharing data between the APK and the PWA on the same phone (they are two separate
storages; moving between them is export → import).

---

## 1. Platform model

Today `isNative()` means "Android APK" and everything else is "browser (dev)". From now on there are four
runtime contexts, and a few screens need to tell them apart.

| Context | How it's detected | What differs |
|---|---|---|
| `apk` | `Capacitor.isNativePlatform()` | Status bar, back button, native share (unchanged) |
| `pwa` (installed) | `matchMedia('(display-mode: standalone)')` or `navigator.standalone === true` (iOS) | No install hint. Backup through the share sheet |
| `browser` (not installed) | Neither of the above | Install hint shown (§5) |
| dev server | `import.meta.env.DEV` | Service worker off, dev tools visible (unchanged) |

New in [src/platform/native.ts](src/platform/native.ts) (or a new `src/platform/runtime.ts`):

```ts
export type Runtime = 'apk' | 'pwa' | 'browser';
export function runtime(): Runtime;
export function isIOS(): boolean;      // iPhone/iPad, incl. iPadOS that reports itself as "Macintosh" + touch
export function isStandalone(): boolean;
```

Every screen keeps going through `src/platform`; no feature reads `navigator.userAgent` itself.

## 2. Web app manifest and icons

Use **`vite-plugin-pwa`** (generates the manifest and the Workbox service worker) and
**`@vite-pwa/assets-generator`** (PNG icons from `public/icon.svg`).

Manifest (in `vite.config.ts`):

| Field | Value | Why |
|---|---|---|
| `name` / `short_name` | `Darija Companion` / `Darija` | `short_name` fits under the Home Screen icon |
| `lang` / `dir` | `fr` / `ltr` | UI is French; Arabic text sets its own `dir` |
| `start_url` / `scope` | `/` / `/` | Opens on Accueil |
| `display` | `standalone` | No browser bar, like the APK |
| `orientation` | `portrait` | Same as the APK. Wide layout (≥ 900px sidebar) still works on tablets in a browser |
| `background_color` / `theme_color` | `#F3F5F4` | Matches the splash and status bar already used by Capacitor |
| `icons` | 192, 512, 512 maskable | Android needs PNGs; the maskable one has the `#0E5E63` background full-bleed with the bubble inside the safe zone |
| `id` | `/` | Stable identity, so a later change of `start_url` doesn't create a second app |

In [index.html](index.html), for iOS (Safari ignores most of the manifest's icon/status bar fields):

```html
<link rel="apple-touch-icon" href="/apple-touch-icon-180x180.png" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-title" content="Darija" />
<meta name="apple-mobile-web-app-status-bar-style" content="default" />
<meta name="description" content="Carnet de darija et révisions espacées, hors ligne." />
```

Keep `<link rel="icon" href="/icon.svg">` for desktop tabs. iOS splash screens (`apple-touch-startup-image`, one
per device size) are **skipped in v1**: iOS then shows a plain `#F3F5F4` screen for a moment, which is fine.

Generated files go to `public/` and are committed (no generation step on Vercel):
`pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`, `apple-touch-icon-180x180.png`,
`favicon.ico`. Script: `npm run icons` → `pwa-assets-generator --preset minimal-2023 public/icon.svg`.

## 3. Service worker (offline)

`VitePWA({ registerType: 'prompt', injectRegister: false, workbox: {...} })`, registered from React with
`useRegisterSW` (`virtual:pwa-register/react`).

**Precache** (`generateSW` strategy, Workbox):
- `globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,json,webmanifest}']`
- `maximumFileSizeToCacheInBytes: 4 * 1024 * 1024`. **Required:** the default limit is 2 MiB, and the
  `darija-lexicon` chunk is ~2.1 MB. Without this it is silently left out and Arabic suggestions break offline.
- Fonts: only `woff2` (every browser we target reads it; the `woff` fallbacks would double the download).
- `navigateFallback: '/index.html'` so deep links (`/revision`, `/reglages`, `/pratiquer/alphabet`) open offline.
- `cleanupOutdatedCaches: true`.
- No `runtimeCaching`: nothing is fetched at runtime.

First visit downloads everything once, roughly 3–4 MB. The lexicon and the dictionary are still lazy chunks
for *loading into memory*; precaching only means they are *on disk*.

**Registration:**
- Skip when `runtime() === 'apk'` and when `import.meta.env.DEV` (dev server keeps hot reload; test the
  service worker with `npm run build && npm run preview`).
- `requestPersistentStorage()` in [src/main.tsx](src/main.tsx) is already called on start. Keep it. On Android
  Chrome it's granted more easily once the app is installed, so call it again after `appinstalled`.

**IndexedDB and versions:** when a new version bumps the Dexie schema and two windows are open (possible
on desktop and Android), the old one blocks the upgrade. Add `db.on('versionchange', () => { db.close();
location.reload(); })` in [src/data/db.ts](src/data/db.ts).

## 4. Updates

Deploying to Vercel = releasing. Flow:

1. On start, the browser checks `/sw.js` (Vercel serves it with `no-cache`, §6). Also check again when the
   app comes back to the foreground (`visibilitychange`) and at most every hour, since an installed PWA can
   stay open for days.
2. New version found → `needRefresh` becomes true.
3. A **toast** in `AppLayout` only (never on `FocusLayout` screens, i.e. not during a review or an exercise):
   **"Nouvelle version disponible."** [Recharger]. "Plus tard" just hides it until the next start.
4. Tap → `updateServiceWorker(true)` → reload. The review session and drafts survive, they are already in
   `localStorage`.

Versioning stays as it is: bump `package.json` `version` before each release. The version line in
Réglages › À propos shows it, plus the context: `· Android`, `· app web` or `· navigateur`.

## 5. Install experience

### Landing on the link

Nothing is behind a gate: the app opens directly on Accueil, usable in the browser tab. While not installed
(`runtime() === 'browser'`) and on a phone, a dismissible card at the top of Accueil:

```
┌──────────────────────────────────────────┐
│ 📲 Installe Darija Companion             │
│ Il marche ensuite sans internet, comme   │
│ une vraie app.                           │
│                     [Plus tard] [Installer] │
└──────────────────────────────────────────┘
```

- "Plus tard" hides it for 14 days (`localStorage`, key `darija.installHint.dismissedAt`).
- Also an **"Installer l'application"** row in Réglages, always available while not installed.

### Android (Chrome, Edge, Samsung Internet)

- Catch `beforeinstallprompt`, `preventDefault()` it, keep the event. **[Installer]** calls `prompt()`.
- If the event never fired (Firefox, or already installed), [Installer] opens a bottom sheet:
  "Menu ⋮ → Installer l'application / Ajouter à l'écran d'accueil".
- `appinstalled` → hide the card, show the toast "C'est installé ✓", request persistent storage again.

### iPhone / iPad (Safari)

iOS has no install prompt, so [Installer] opens a `BottomSheet` with three steps and simple icons:

1. Touche **Partager** (□↑) en bas de Safari.
2. Choisis **Sur l'écran d'accueil**.
3. Touche **Ajouter**, puis ouvre l'app depuis ton écran d'accueil.

Extra cases:
- **Chrome/Firefox on iOS:** recent iOS versions let them add to the Home Screen too, through their own share
  menu. Same sheet, with the wording "le menu Partager de ton navigateur".
- **In-app browsers** (Instagram, WhatsApp, Messenger…) can't install: the sheet says
  "Ouvre ce lien dans Safari (ou Chrome) pour l'installer" with a [Copier le lien] button.
- **Important iOS caveat, shown in the sheet:** the installed app on iOS has **its own storage, separate
  from Safari's**. Notes taken in the Safari tab don't follow into the installed app. So the card insists on
  installing *before* starting, and if the tab already holds items, the sheet adds:
  "Exporte d'abord une sauvegarde, puis importe-la dans l'app installée."

## 6. Vercel

Project settings: framework preset **Vite**, build `npm run build`, output `dist`, Node 22, production branch
`main`. Every pull request gets a preview URL, which is how a change is tested on a real phone before merge.

`vercel.json` at the root:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }],
  "headers": [
    { "source": "/sw.js", "headers": [{ "key": "Cache-Control", "value": "no-cache" }] },
    { "source": "/index.html", "headers": [{ "key": "Cache-Control", "value": "no-cache" }] },
    { "source": "/manifest.webmanifest", "headers": [{ "key": "Content-Type", "value": "application/manifest+json" }] },
    { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
    { "source": "/(.*)", "headers": [
      { "key": "X-Content-Type-Options", "value": "nosniff" },
      { "key": "Referrer-Policy", "value": "no-referrer" },
      { "key": "Content-Security-Policy", "value": "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'" }
    ]}
  ]
}
```

- The rewrite makes `BrowserRouter` routes work on a reload. Vercel serves real files first, so `/sw.js`,
  `/assets/*` and icons aren't rewritten.
- The CSP enforces the existing rule "nothing fetched from the network at runtime". Check that the build
  doesn't need `'unsafe-eval'` (it shouldn't) and that Vite's inline module preload is covered; adjust after
  the first preview deploy if the console reports a violation.
- `build` runs `tsc -b` first, so a type error blocks the deploy. Good.

## 7. Platform differences to handle in the UI

| Area | Android APK | Android PWA | iOS PWA | Change |
|---|---|---|---|---|
| Back navigation | Hardware button via Capacitor | System back gesture = history back | Edge swipe back, no button | Every `FocusLayout` screen already has a visible close/back control. Check none relies on the hardware button only |
| Overlays (bottom sheets) | `handleOverlayBack()` closes them | Back would leave the page | n/a | On web, open sheets push a history entry and close on `popstate`, so Android back closes the sheet first |
| Status bar | Capacitor plugin | `theme-color` | `apple-mobile-web-app-status-bar-style` | Meta tags only |
| Safe areas | Plugin, no overlay | `env(safe-area-inset-*)` | Same, notch + home indicator | `--safe-top/--safe-bottom` already exist. Check the bottom nav and review buttons sit above the home indicator |
| Keyboard | `Keyboard.resize: body` | Viewport shrinks | Viewport doesn't shrink, page scrolls | Test quick-add and Arabic writing fields: focused field visible, bottom nav hidden while typing (use `visualViewport` if needed) |
| Export backup | Share sheet | `navigator.share({ files })` | `navigator.share({ files })` | Extend `shareTextFile`: Capacitor → Web Share with a `File` (if `navigator.canShare({ files })`) → download link as last resort |
| Import backup | File picker | File picker | "Fichiers" picker | Keep `accept="application/json,.json"`. iOS sometimes greys out `.json` with a strict MIME list, so test; fall back to no `accept` on iOS if needed |
| Storage lifetime | Until uninstall | Persistent once granted | Can be evicted if the app goes unused for weeks | Backup reminder (§8) |
| Exit | Back on Accueil exits | n/a | n/a | Nothing |

Texts to update in [SettingsPage.tsx](src/features/settings/SettingsPage.tsx):
- Export help: APK and installed PWA → "Le fichier s'ouvre dans le menu de partage : choisis Fichiers, Drive
  ou un e-mail." Browser fallback → "Le fichier JSON est téléchargé."
- À propos: "Tes données restent uniquement sur cet appareil" (not "ce téléphone": iPad and desktop exist now).

## 8. Data safety for new users

Until now there was one user who knew the rules (never uninstall, export often). Users who install from a link
don't, and iOS can clear a web app's data on its own.

- **Backup reminder:** if the last export is older than 14 days and there are ≥ 20 items, a calm card on Accueil:
  "Ta dernière sauvegarde date de … [Sauvegarder]". Dismissible for 7 days. Uses the existing "dernière
  sauvegarde" meta.
- **First launch (installed PWA):** one line in the empty state of the notebook: "Tout reste sur ton appareil.
  Pense à exporter une sauvegarde de temps en temps (Réglages)."
- **Persistence status** in Réglages (dev tools already read `getPersistenceProbe`): show
  "Stockage protégé ✓" or "Stockage non garanti — exporte régulièrement" from `navigator.storage.persisted()`.
- Dev tools stay hidden behind the 5 taps on the version line. `loadSampleData`/`wipeAllData` must not be
  reachable otherwise.
- Licence: DODa is CC BY-NC 4.0. Sharing the app publicly is fine **as long as it stays free and non-commercial**,
  and the credit in Réglages › À propos stays.

## 9. Files touched

| File | Change |
|---|---|
| `package.json` | `vite-plugin-pwa`, `@vite-pwa/assets-generator` (dev); script `icons` |
| `vite.config.ts` | `VitePWA(...)` (§2, §3) |
| `index.html` | iOS meta tags, apple-touch-icon, description |
| `public/` | Generated PNG icons, `favicon.ico` |
| `vercel.json` | New (§6) |
| `src/platform/native.ts` (+ `runtime.ts`) | `runtime()`, `isIOS()`, `isStandalone()` |
| `src/platform/pwa.ts` | New: service worker registration, update state, `beforeinstallprompt` store, `appinstalled` |
| `src/platform/files.ts` | Web Share with files before the download fallback |
| `src/platform/backButton.ts` | Web: overlays push a history entry, close on `popstate` |
| `src/app/AppLayout.tsx` | Update toast (not in `FocusLayout`) |
| `src/features/home/` | Install card, backup reminder card |
| `src/features/settings/SettingsPage.tsx` | "Installer l'application" row, texts, persistence status, version suffix |
| `src/ui/` | `InstallSheet` (Android fallback / iOS steps / in-app browser) built on `BottomSheet` |
| `src/data/db.ts` | `versionchange` handler |
| `src/vite-env.d.ts` | `/// <reference types="vite-plugin-pwa/react" />` |
| `CLAUDE.md`, `README.md` | Web release steps; reword "one user on one Android phone" and the runtime-network rule (service worker update check is the only exception) |

## 10. Tests

**Unit (Vitest):** `runtime()` for each context (mock `matchMedia`, `navigator.standalone`, Capacitor);
install-hint visibility rules (dismissal, 14 days); backup reminder rules; `shareTextFile` picks the right
path; `versionchange` closes the DB.

**E2E (Playwright):**
- Add a `iphone` project (`devices['iPhone 15']`, WebKit) next to `pixel7` for the existing specs. Runs the whole
  app in WebKit, which catches most Safari-only issues.
- New `pwa.spec.ts` against **`vite preview`** (the service worker isn't active on the dev server): load the app,
  wait for `navigator.serviceWorker.ready`, `context.setOffline(true)`, reload `/revision` and `/reglages`, type
  a word that triggers an Arabic suggestion (proves the lexicon chunk was precached), add an item, reload, it's
  still there.
- Manifest check: fetch `/manifest.webmanifest`, assert icons/`display`/`start_url`.

**Manual, on real devices, before announcing the link** (preview URL from the PR):

- [ ] Android Chrome: install prompt from the card, icon looks right (maskable, no white border), opens standalone
- [ ] Android: airplane mode → open from icon → review, quick-add, Arabic suggestions, dictionary all work
- [ ] Android: back gesture closes a bottom sheet first, then navigates
- [ ] iPhone Safari: install sheet steps match what Safari shows, icon and name right on the Home Screen
- [ ] iPhone: airplane mode → everything works from the Home Screen icon
- [ ] iPhone: notch and home indicator don't cover the header, bottom nav or rating buttons
- [ ] iPhone: keyboard doesn't hide the quick-add field or the Arabic writing field
- [ ] iPhone: export opens the share sheet → "Enregistrer dans Fichiers"; import picks the same file back
- [ ] Deploy a version bump → toast appears on Accueil, not during a review; "Recharger" lands on the new version
- [ ] APK built from the same commit: no service worker registered, everything as before
- [ ] Chrome DevTools › Application: manifest has no errors, service worker activated, precache includes `darija-lexicon-*.js`

## 11. Phases

| Phase | Content | Done when |
|---|---|---|
| **P1 — Hosted** | `vercel.json`, Vercel project, iOS meta tags, icons | The app opens from a `*.vercel.app` URL on both phones and deep links reload |
| **P2 — Offline** | `vite-plugin-pwa`, precache incl. lexicon, registration skipped in APK/dev, `versionchange` | Airplane-mode checklist passes on Android and iPhone; `pwa.spec.ts` green |
| **P3 — Install UX** | `runtime()`, install card, `InstallSheet` (Android/iOS/in-app browser), Réglages row | A non-technical tester installs it from the link alone on each platform |
| **P4 — Updates & data safety** | Update toast, Web Share export, backup reminder, persistence status, texts | Version-bump and export/import checklist items pass |
| **P5 — Docs** | `CLAUDE.md`, `README.md`, WebKit Playwright project | CI runs both device projects |

P1 and P2 are enough to share the link with a first tester; P3–P4 before sharing it widely.

## 12. Open questions

1. **Domain:** keep `darija-companion.vercel.app`, or buy a domain? Changing it later means users reinstall
   and move data by backup (storage is tied to the domain), so decide **before** sharing widely.
2. **Desktop:** the wide layout exists. Advertise desktop install (Chrome/Edge show an install icon in the
   address bar) or keep the messaging phone-only?
3. **Languages:** the UI is French. Are the first outside users French speakers, or is an English UI needed
   later? (Out of scope here, but it affects the install card texts.)
4. **Feedback channel:** with no backend there's no crash reporting. A "Signaler un problème" `mailto:` link in
   Réglages?
