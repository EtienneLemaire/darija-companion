import { expect, test } from '@playwright/test';

// Réglages › Vocabulaire de départ: add the Algerian set, find it in the library, take it back.
test('adds the Algerian starter set, then takes it back', async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  await page.goto('/reglages');
  await expect(page.getByText(/267 mots, 30 verbes et 127 phrases/)).toBeVisible();
  await page.getByLabel('Darija', { exact: true }).selectOption('dz');
  await page.getByRole('button', { name: 'Ajouter à mon carnet' }).click();
  await expect(page.getByText(/424 éléments ajoutés/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/Darija algérienne :/)).toBeVisible();

  await page.goto('/bibliotheque?q=waqtash');
  await expect(page.getByText('waqtash', { exact: true }).first()).toBeVisible();

  await page.goto('/reglages');
  await page.getByRole('button', { name: 'Retirer ceux pas encore révisés' }).click();
  await expect(page.getByText(/424 éléments retirés/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Ajouter à mon carnet' })).toBeVisible();
});
