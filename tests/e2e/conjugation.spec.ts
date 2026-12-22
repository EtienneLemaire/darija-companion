import { expect, test } from '@playwright/test';
import { loadSample } from './helpers';

// docs/screens/conjugation.md. The sample has one verb with forms: bgha / kaybghi (vouloir).

test('without any form, the row is there but leads nowhere', async ({ page }) => {
  await page.goto('/pratiquer');
  await expect(page.getByText('Ajoute des formes (ana, nta…) à un verbe pour commencer.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Conjugaison/ })).toHaveCount(0);
  await page.goto('/pratiquer/conjugaison');
  await expect(page.getByText('Pas encore de formes à pratiquer')).toBeVisible();
});

test('a series: hint, forgotten form back once, question to the teacher, summary', async ({ page }) => {
  await loadSample(page);
  await page.goto('/pratiquer');
  await page.getByRole('link', { name: /Conjugaison/ }).click();
  const reveal = page.getByRole('button', { name: 'Afficher la réponse' });
  const progress = page.getByRole('progressbar');

  // bgha: ana, nta / nti, hiya, 7na at the accompli, ana and nta / nti at the inaccompli.
  await expect(progress).toHaveAttribute('aria-valuemax', '6');
  await expect(page.getByText('vouloir')).toBeVisible();
  await expect(page.getByText('Base (howa)')).toHaveCount(0);

  await page.getByRole('button', { name: 'Indice' }).click();
  await expect(page.getByRole('note')).toContainText(/Base \(howa\) : (bgha|kaybghi)/);
  await reveal.click();
  await expect(page.getByRole('button', { name: 'Su', exact: true })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.getByRole('button', { name: /^Demander au prof/ }).click();
  await expect(page.getByRole('button', { name: /^Noté/ })).toBeDisabled();
  await page.getByRole('button', { name: /^Hésité/ }).click();

  // Given up: it comes back once, at the end.
  await page.getByRole('button', { name: 'Je ne sais pas' }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(progress).toHaveAttribute('aria-valuemax', '7');

  // A typed answer that is wrong only gets a suggestion.
  await page.getByLabel('Ta réponse en darija').fill('zzzz');
  await page.getByLabel('Ta réponse en darija').press('Enter');
  await expect(page.getByTestId('answer-tiles')).toContainText('Pas tout à fait');
  await page.getByRole('button', { name: 'Su', exact: true }).click();

  for (let i = 4; i <= 7; i++) {
    await expect(progress).toHaveAttribute('aria-valuenow', String(i));
    await reveal.click();
    await page.getByRole('button', { name: 'Su', exact: true }).click();
  }
  await expect(page.getByRole('heading', { name: 'Série terminée' })).toBeVisible();
  await expect(page.getByText('4 formes sues sur 6.')).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(2);

  await page.getByRole('button', { name: 'Encore une série' }).click();
  await expect(progress).toHaveAttribute('aria-valuenow', '1');

  await page.goto('/a-demander');
  await expect(page.getByText(/^Conjugaison : bgha — vouloir/)).toBeVisible();
});
