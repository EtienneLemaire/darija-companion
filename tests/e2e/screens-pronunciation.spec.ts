import { expect, test, type Page } from '@playwright/test';
import { finishTake, importCarnet, scriptTakes, startSeries, TAKES } from './pronunciation-fixtures';
import { xfailOnIphone } from './helpers';

// Screenshots of « Écoute et répète » (written to test-results/screens/), like screens.spec.ts.
test.use({ launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } });

const shot = async (page: Page, name: string) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `test-results/screens/${name}.png`, fullPage: true, animations: 'disabled' });
};

test('screenshots of the pronunciation screens', async ({ page }) => {
  xfailOnIphone('No microphone in WebKit on Windows (KNOWN_FAILURES.md)');
  test.setTimeout(60_000);
  await scriptTakes(page, [TAKES.wrong, TAKES.near, TAKES.good]);
  await importCarnet(page);

  await page.goto('/pratiquer');
  await expect(page.getByRole('link', { name: /Écoute et répète/ })).toBeVisible();
  await shot(page, '30-pratiquer-prononciation');

  await page.getByRole('link', { name: /Écoute et répète/ }).click();
  await expect(page.getByRole('button', { name: 'Commencer' })).toBeEnabled();
  await shot(page, '31-prononciation-depart');

  await startSeries(page);
  await expect(page.getByRole('button', { name: "J'ai fini" })).toBeVisible({ timeout: 10_000 });
  await shot(page, '32-prononciation-a-toi');
  await finishTake(page);
  await expect(page.getByText('Pas encore', { exact: true })).toBeVisible();
  await shot(page, '33-prononciation-retour-erreur');

  await page.getByRole('button', { name: 'Réessayer' }).click();
  await finishTake(page);
  await expect(page.getByRole('button', { name: /Écouter ce passage/ })).toBeVisible();
  await shot(page, '33b-prononciation-passage');

  await page.getByRole('button', { name: 'Réessayer' }).click();
  await finishTake(page);
  await expect(page.getByText('Comme le prof', { exact: true })).toBeVisible();
  await shot(page, '34-prononciation-retour-reussi');

  await page.getByRole('button', { name: 'Suivant' }).click();
  await expect(page.getByText('Série terminée')).toBeVisible();
  await shot(page, '35-prononciation-bilan');
});
