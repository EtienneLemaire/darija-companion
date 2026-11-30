/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  plugins: [
    react(),
    // Installable web app (PWA_PLAN.md §2–3). The same dist/ goes to Capacitor, where the service
    // worker is never registered (src/platform/pwa.ts).
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      // public/ icons are already matched by globPatterns below.
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: 'Darija Companion',
        short_name: 'Darija',
        description: 'Carnet de darija et révisions espacées, hors ligne.',
        lang: 'fr',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F3F5F4',
        theme_color: '#F3F5F4',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Fonts: woff2 only (every target browser reads it; the woff fallbacks would double the
        // download).
        // (manifest.webmanifest is added by the plugin itself.)
        // webm: the letter names of the alphabet fiche.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,json,webm}'],
        // Required: the lexicon chunk is ~2.1 MB, over Workbox's 2 MiB default, and would be
        // silently left out (Arabic suggestions broken offline).
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: { host: true, port: 5173 },
  build: { target: 'es2020', outDir: 'dist' },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts', 'tests/unit/**/*.test.tsx'],
    setupFiles: ['tests/unit/setup.ts'],
  },
});
