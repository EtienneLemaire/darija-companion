import { defineConfig, devices } from '@playwright/test';

const DEV = 'http://localhost:5174';
// The service worker only runs on a production build (PWA_PLAN.md §10).
const PREVIEW = 'http://localhost:5175';

// Every test starts as a returning learner: the first-opening welcome screen (Home → /bienvenue) is
// already answered. welcome.spec.ts clears this to test it.
const welcomeDone = (origin: string) => ({
  origin,
  localStorage: [{ name: 'darija.welcome.doneAt', value: '1' }],
});
const storageState = { cookies: [], origins: [welcomeDone(DEV), welcomeDone(PREVIEW)] };

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  use: { baseURL: DEV, trace: 'retain-on-failure', storageState },
  projects: [
    { name: 'pixel7', use: { ...devices['Pixel 7'] }, testIgnore: /pwa\.spec\.ts/ },
    // Whole app in WebKit: catches most Safari-only issues (PWA_PLAN.md §10). Playwright's WebKit
    // on Windows has very slow IndexedDB (loading the sample data takes ~15 s), hence the timeouts.
    {
      name: 'iphone',
      use: { ...devices['iPhone 15'] },
      testIgnore: /pwa\.spec\.ts/,
      timeout: 120_000,
      expect: { timeout: 30_000 },
    },
    { name: 'pwa', use: { ...devices['Pixel 7'], baseURL: PREVIEW }, testMatch: /pwa\.spec\.ts/ },
  ],
  webServer: [
    {
      command: 'npx vite --port 5174 --strictPort',
      url: DEV,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'npx vite build && npx vite preview --port 5175 --strictPort',
      url: PREVIEW,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
