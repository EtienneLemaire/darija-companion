import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { encodeWav } from '../../src/domain/audio/wav';
import { RATE, silence } from '../unit/synth';
import { oneWrongSound } from '../unit/takes';

/**
 * Pronunciation e2e fixtures: a "carnet" with one item and its clip, and takes for the scripted fake
 * recorder. Real voices from a public dataset (tests/fixtures/voices), so the bundled speech model
 * runs for real in the browser.
 */

const voice = (name: string) => readFileSync(`tests/fixtures/voices/${name}.wav`);
const teacher = voice('seven-a');

export const TAKES = {
  /** The same word by someone else: passes. */
  good: voice('seven-b').toString('base64'),
  /** Another word. */
  wrong: voice('open-b').toString('base64'),
  /** The right word with one wrong sound: « presque », and the passage to replay. */
  near: Buffer.from(encodeWav(oneWrongSound().samples, RATE)).toString('base64'),
  silent: Buffer.from(encodeWav(silence(1200), RATE)).toString('base64'),
};

export function carnet() {
  const now = Date.UTC(2026, 10, 1);
  return {
    app: 'darija-companion',
    schemaVersion: 2,
    kind: 'carnet',
    exportedAt: now,
    data: {
      lessons: [],
      items: [
        {
          id: 'e2e-sb3a',
          type: 'word',
          french: 'sept',
          darijaLatin: 'sb3a',
          searchTokens: ['sb3a', 'sept'],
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
          ownerId: 'e2e-sb3a',
          mime: 'audio/wav',
          durationMs: Math.round(((teacher.byteLength - 44) / 2 / RATE) * 1000),
          bytes: teacher.byteLength,
          data: teacher.toString('base64'),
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
