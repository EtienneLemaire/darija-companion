# Web app (PWA) rules

Background: [PWA_PLAN.md](../../PWA_PLAN.md). Registration and update state: `src/platform/pwa.ts`.

- The service worker is never registered on the dev server nor in the APK. Test it with
  `npm run build && npm run preview`.
- It precaches the whole build. Keep `maximumFileSizeToCacheInBytes` in `vite.config.ts` above the biggest file (the
  speech runtime, ~15 MB), or that file is silently left out and its feature breaks offline.
- The CSP in `vercel.json` enforces "no network at runtime". WebAssembly needs `'wasm-unsafe-eval'` in it.
- The update toast lives in `AppLayout` only, never on `FocusLayout` screens.
- Icons: edit `public/icon.svg`, run `npm run icons`, commit the output.

## Release

Vercel deploys `main`. Bump `version` in `package.json` first. Changing the domain strands users' data, because
storage is per origin.
