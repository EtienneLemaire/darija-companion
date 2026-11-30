import { defineConfig } from '@vite-pwa/assets-generator/config';

/**
 * PWA icons from public/icon.svg (PWA_PLAN.md §2): `npm run icons`, output committed to public/.
 * Maskable and Apple icons get the teal background full-bleed (no white border);
 * the bubble is already inside the maskable safe zone (it spans ~52% of icon.svg).
 */
const teal = { background: '#0E5E63' };

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    transparent: { sizes: [192, 512], favicons: [[48, 'favicon.ico']] },
    maskable: { sizes: [512], padding: 0, resizeOptions: teal },
    apple: { sizes: [180], padding: 0, resizeOptions: teal },
  },
  images: ['public/icon.svg'],
});
