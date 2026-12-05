import { expect, test } from '@playwright/test';

// A first opening: no "welcome answered" flag (playwright.config.ts sets it for the other specs).
test.use({ storageState: { cookies: [], origins: [] } });

test('first opening: Home offers the Vocabulaire de départ, which adds the chosen darija', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/bienvenue$/);
  await expect(page.getByText('Quelle darija apprends-tu')).toBeVisible();
  await page.getByRole('button', { name: 'Darija algérienne' }).click();
  await expect(page).toHaveURL(/\/$/, { timeout: 60_000 });
  await expect(page.getByText(/éléments ajoutés à ton carnet/)).toBeVisible();

  await page.goto('/reglages');
  await expect(page.getByText(/Darija algérienne :/)).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Ahlan.' })).toBeVisible();
});

test('"Importer plus tard" goes Home and the welcome never comes back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Importer plus tard' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Ahlan.' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ahlan.' })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  // Still offered in Réglages.
  await page.goto('/reglages');
  await expect(page.getByRole('button', { name: 'Ajouter à mon carnet' })).toBeVisible();
});

test('the welcome is skipped when a notebook is already there', async ({ page }) => {
  await page.goto('/reglages');
  await page.getByRole('button', { name: "Charger les données d'exemple" }).click();
  await expect(page.getByText('Données d’exemple chargées')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Ahlan.' })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});
