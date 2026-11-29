import { expect, type Page } from '@playwright/test';
import { encodeWav } from '../../src/domain/audio/wav';
import { noise, padded, RATE, silence, vowel } from '../unit/synth';

/**
 * Pronunciation e2e fixtures (PRONUNCIATION_PLAN.md §7): synthetic tones only, no voice, generated
 * here instead of committed. A "carnet" with one item and its clip, and WAV takes for the scripted
 * fake recorder.
 */

const b64 = (x: Float32Array) => Buffer.from(encodeWav(x, RATE)).toString('base64');

/** Teacher: two syllables. */
const teacher = padded(vowel(200, 150), noise(80), vowel(250, 150));

export const TAKES = {
  /** Same rhythm in another "voice": passes. */
  good: b64(padded(vowel(200, 210), noise(80), vowel(250, 210))),
  /** One syllable too many: blocks the round. */
  extra: b64(padded(vowel(200, 210), noise(80), vowel(80, 210), noise(70), vowel(250, 210))),
  silent: b64(silence(1200)),
};

export function carnet() {
  const now = Date.UTC(2026, 10, 1);
  const wav = Buffer.from(encodeWav(teacher, RATE));
  return {
    app: 'darija-companion',
    schemaVersion: 2,
    kind: 'carnet',
    exportedAt: now,
    data: {
      lessons: [],
      items: [
        {
          id: 'e2e-mama',
          type: 'word',
          french: 'maman',
          darijaLatin: 'mama',
          searchTokens: ['mama', 'maman'],
          createdAt: now,
          updatedAt: now,
        },
      ],
      verbForms: [],
      variants: [],
      categories: [],
      itemCategories: [],
      lessonItems: [],
      links: [],
      audioClips: [
        {
          id: 'e2e-clip',
          ownerType: 'item',
          ownerId: 'e2e-mama',
          mime: 'audio/wav',
          durationMs: Math.round((teacher.length / RATE) * 1000),
          bytes: wav.byteLength,
          data: wav.toString('base64'),
          createdAt: now,
          updatedAt: now,
        },
      ],
    },
  };
}

/** Script the fake recorder (dev server only): each stop returns the next take. */
export async function scriptTakes(page: Page, takes: string[]) {
  await page.addInitScript((t) => {
    (window as unknown as { __darijaFakeRecorder: { takes: string[] } }).__darijaFakeRecorder = { takes: t };
  }, takes);
}

/** Import the carnet through Réglages. */
export async function importCarnet(page: Page) {
  await page.goto('/reglages');
  await page.getByLabel('Choisir un fichier de sauvegarde').setInputFiles({
    name: 'carnet.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(carnet())),
  });
  await page.getByRole('button', { name: 'Ajouter ce carnet à mes données' }).click();
  await expect(page.getByText('Sauvegarde fusionnée')).toBeVisible();
}

/** From Pratiquer to the first take (recording started). */
export async function startSeries(page: Page) {
  await page.goto('/pratiquer');
  await page.getByRole('link', { name: /Écoute et répète/ }).click();
  await expect(page.getByRole('heading', { name: 'Écoute et répète' })).toBeVisible();
  await page.getByRole('button', { name: 'Commencer' }).click();
}

/** Wait for the take to start, then stop it. */
export async function finishTake(page: Page) {
  const done = page.getByRole('button', { name: "J'ai fini" });
  await expect(done).toBeVisible({ timeout: 10_000 });
  await done.click();
}
