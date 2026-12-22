# Test rules

- Unit tests get a fresh DB before each test (`unit/setup.ts`).
- E2E tests load the dev sample data with `loadSample()` (`e2e/helpers.ts`), through the Réglages dev tools
  (always visible on the dev server; on a device, tap the version line 5 times).
- Playwright projects: `pixel7` (Chromium), `iphone` (WebKit, slow IndexedDB on Windows, hence long timeouts) and
  `pwa` (`pwa.spec.ts` against `vite preview` on :5175). It starts Vite itself on :5174.
- Check `e2e/KNOWN_FAILURES.md` before investigating a failure; it also covers `xfailOnIphone()`.
- `npx playwright test screens` writes screenshots of every screen to `test-results/screens/`.
- Every new flow gets a "then Back" case in `e2e/navigation.spec.ts`.
