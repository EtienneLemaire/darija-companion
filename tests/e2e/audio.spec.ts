import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { loadSample, xfailOnIphone } from './helpers';

// Pronunciation recordings (AUDIO_PLAN.md §8). Chromium's fake microphone plays a beep tone and the
// fake UI flag accepts the permission prompt; set only for this file.
test.use({
  launchOptions: {
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
    ],
  },
  permissions: ['microphone'],
});

const audioButton = (page: Page) => page.getByRole('button', { name: /^(Écouter|Arrêter la lecture)$/ });

/** Record ~2 s with the fake mic, stop, and wait for the take. */
async function recordTake(page: Page) {
  await page.getByRole('button', { name: 'Enregistrer la prononciation' }).click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.waitForTimeout(2000);
  // The auto-stop may already have ended it after a pause in the beeps.
  const stop = page.getByRole('button', { name: "Arrêter l'enregistrement" });
  if (await stop.isVisible()) await stop.click();
  await expect(page.getByRole('button', { name: 'Refaire' })).toBeVisible();
  await expect(page.getByText(/^\d+,\d s · \d+ Ko$/)).toBeVisible();
}

test('record on the edit page, play on the item page, icon in the library', async ({ page }) => {
  xfailOnIphone('No microphone in WebKit on Windows (KNOWN_FAILURES.md)');
  await loadSample(page);
  await page.goto('/bibliotheque');
  await page.getByLabel('Rechercher').fill('atay');
  await page.getByRole('link', { name: /^atay/ }).first().click();
  await page.getByRole('button', { name: 'Fiche' }).click();
  // No recording yet: no audio button (and no "bientôt" placeholder).
  await page.waitForURL(/\/element\/[^/]+$/);
  await expect(page.getByRole('link', { name: 'Modifier' })).toBeVisible();
  await expect(audioButton(page)).toHaveCount(0);

  await page.getByRole('link', { name: 'Modifier' }).click();
  await recordTake(page);
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByRole('status').getByText('Enregistré')).toBeVisible();

  // Item page: a play button with the duration.
  await expect(audioButton(page)).toBeVisible();
  await expect(audioButton(page)).toContainText(/\d,\d s/);

  // Library row: the speaker icon.
  await page.goto('/bibliotheque?q=atay');
  await expect(
    page.getByRole('link', { name: /^atay/ }).first().getByRole('img', { name: 'Prononciation enregistrée' }),
  ).toBeVisible();
});

test('review: no audio before the reveal on fr_dj, with the prompt on dj_fr', async ({ page }) => {
  xfailOnIphone('No microphone in WebKit on Windows (KNOWN_FAILURES.md)');
  await page.goto('/lecons/nouvelle');
  await page.getByLabel('Titre').fill('Au café');
  await page.getByRole('button', { name: 'Créer la leçon' }).click();
  await page.getByRole('button', { name: '+ Mot' }).click();
  await page.getByLabel('Sens en français').fill('thé');
  await page.getByLabel('Darija (lettres latines)').fill('atay');
  await recordTake(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByRole('status').getByText('Enregistré : atay')).toBeVisible();

  // A new word starts with Darija → French; French → Darija comes once that card is learnt:
  // "Su" today (→ 2 days), "Su" again in 3 days (→ ~11 days), then the next day.
  const DAY = 86_400_000;
  const start = Date.now();
  for (const [day, label] of [
    [0, 'Que veut dire'],
    [3, 'Que veut dire'],
    [4, 'Comment dire'],
  ] as const) {
    if (day) await page.clock.setFixedTime(new Date(start + day * DAY));
    await page.goto('/revision');
    await expect(page.getByText(label, { exact: true })).toBeVisible();
    if (label === 'Comment dire') {
      // fr_dj: the recording would give the answer away.
      await expect(audioButton(page)).toHaveCount(0);
      await page.getByRole('button', { name: 'Afficher la réponse' }).click();
      await expect(audioButton(page)).toBeVisible();
    } else {
      // dj_fr: the Darija is the prompt, its recording may play with it.
      await expect(audioButton(page)).toBeVisible();
      await page.getByRole('button', { name: 'Afficher la réponse' }).click();
    }
    await page.getByRole('button', { name: 'Su', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Séance terminée' })).toBeVisible();
  }
});

test('export with audio → wipe → replace import: the recording is still there and plays', async ({
  page,
}) => {
  xfailOnIphone('No microphone in WebKit on Windows (KNOWN_FAILURES.md)');
  await loadSample(page);
  page.on('dialog', (d) => void d.accept());
  await page.goto('/bibliotheque?q=atay');
  await page.getByRole('link', { name: /^atay/ }).first().click();
  await page.getByRole('button', { name: 'Fiche' }).click();
  const itemUrl = page.url();
  await page.getByRole('link', { name: 'Modifier' }).click();
  await recordTake(page);
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByRole('status').getByText('Enregistré')).toBeVisible();
  await expect(audioButton(page)).toBeVisible();

  await page.goto('/reglages');
  await expect(page.getByLabel(/Inclure les enregistrements audio \(≈ \d+ Ko\)/)).toBeChecked();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter une sauvegarde' }).click(),
  ]);
  const file = await download.path();
  const json = JSON.parse(readFileSync(file, 'utf8')) as {
    schemaVersion: number;
    data: { audioClips: Array<{ data: string; bytes: number }> };
  };
  expect(json.schemaVersion).toBe(4);
  expect(json.data.audioClips).toHaveLength(1);
  expect(json.data.audioClips[0].bytes).toBeLessThan(20_000);

  await page.getByRole('button', { name: 'Tout effacer' }).click();
  await expect(page.getByText('Données effacées')).toBeVisible();
  await page.getByLabel('Choisir un fichier de sauvegarde').setInputFiles(file);
  await expect(page.getByText('Enregistrements audio : 1')).toBeVisible();
  await page.getByRole('button', { name: 'Tout remplacer par la sauvegarde' }).click();
  await expect(page.getByText('Restauration terminée')).toBeVisible();

  await page.goto(itemUrl);
  const play = audioButton(page);
  await expect(play).toBeVisible();
  await play.click();
  // Plays (⏸), then returns to ▶ at the end of the clip.
  await expect(play).toHaveAttribute('aria-pressed', 'true');
  await expect(play).toHaveAttribute('aria-pressed', 'false', { timeout: 10_000 });
});
