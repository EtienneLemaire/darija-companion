import { expect, test } from '@playwright/test';
import { loadSample, xfailOnIphone } from './helpers';
import { finishTake, importCarnet, scriptTakes, startSeries, TAKES } from './pronunciation-fixtures';

// Pronunciation game (PRONUNCIATION_PLAN.md §7): the flow only. The analysis is unit-tested; the
// takes come from the dev-only scripted fake recorder, so nothing depends on mic timing.
test.use({ launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } });

test('Pratiquer shows the mode, disabled without any recording', async ({ page }) => {
  xfailOnIphone('No microphone in WebKit on Windows (KNOWN_FAILURES.md)');
  await loadSample(page);
  await page.goto('/pratiquer');
  await expect(page.getByRole('heading', { name: 'Prononciation' })).toBeVisible();
  await expect(page.getByText('Fais enregistrer des mots par ton prof pour commencer.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Écoute et répète/ })).toHaveCount(0);
});

test('a round: silent take not counted, 4 attempts, À demander, summary', async ({ page }) => {
  xfailOnIphone('No microphone in WebKit on Windows (KNOWN_FAILURES.md)');
  test.setTimeout(90_000);
  await scriptTakes(page, [TAKES.silent, TAKES.extra]);
  await importCarnet(page);
  await page.goto('/pratiquer');
  await expect(page.getByText('1 élément enregistré par ton prof')).toBeVisible();
  await startSeries(page);

  // The teacher's clip plays, then the take starts.
  await expect(page.getByRole('status', { name: 'Ton prof parle' })).toBeVisible();
  await expect(page.getByText('Essai 1 sur 4')).toBeVisible();
  await finishTake(page);

  // Nothing heard: not counted.
  await expect(page.getByText("Je n'ai rien entendu, rapproche-toi du micro.")).toBeVisible();
  await expect(page.getByText('Prochain essai : 1 sur 4')).toBeVisible();

  // Four counted attempts with one syllable too many.
  for (let n = 1; n <= 4; n++) {
    await page.getByRole('button', { name: 'Réessayer' }).click();
    await finishTake(page);
    await expect(page.getByText(/Une syllabe en trop/)).toBeVisible();
    await expect(page.getByRole('region', { name: 'Comparaison avec le prof' })).toBeVisible();
    if (n < 4) await expect(page.getByText(`Prochain essai : ${n + 1} sur 4`)).toBeVisible();
  }
  await expect(page.getByText('On le garde pour plus tard.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Réessayer' })).toHaveCount(0);
  await page.getByRole('button', { name: 'À demander au prof' }).click();
  await expect(page.getByText('Ajouté à « À demander »').first()).toBeVisible();

  await page.getByRole('button', { name: 'Suivant' }).click();
  await expect(page.getByRole('heading', { name: '0 / 1' })).toBeVisible();
  await expect(page.getByText('Pas encore', { exact: true })).toBeVisible();

  // The question reached the list for the next lesson; no review was touched.
  await page.getByRole('button', { name: 'Terminer' }).click();
  await page.goto('/a-demander');
  await expect(page.getByText(/Prononciation de « mama » : une syllabe en trop/)).toBeVisible();
});

test('a take like the teacher passes at once; Passer skips', async ({ page }) => {
  xfailOnIphone('No microphone in WebKit on Windows (KNOWN_FAILURES.md)');
  await scriptTakes(page, [TAKES.good]);
  await importCarnet(page);
  await startSeries(page);
  await finishTake(page);
  await expect(page.getByText('Comme le prof')).toBeVisible();
  await expect(page.getByText('Réussi au 1er essai')).toBeVisible();
  await page.getByRole('button', { name: 'Suivant' }).click();
  await expect(page.getByRole('heading', { name: '1 / 1' })).toBeVisible();

  // Encore une série: the same item again, skipped this time.
  await page.getByRole('button', { name: 'Encore une série' }).click();
  await page.getByRole('button', { name: 'Passer' }).click();
  await expect(page.getByRole('heading', { name: '0 / 1' })).toBeVisible();
  await expect(page.getByText('Passé sans essai')).toBeVisible();
});
