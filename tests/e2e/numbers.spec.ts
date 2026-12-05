import { expect, test } from '@playwright/test';
import { loadSample } from './helpers';

// Pratiquer → Nombres → tabs → number sheet → À demander; then the builder and the price drill.
test('numbers grid, number sheet and builder', async ({ page }) => {
  await loadSample(page);

  await page.goto('/pratiquer');
  await page.getByRole('link', { name: /Nombres/ }).click();
  await expect(page).toHaveURL(/\/pratiquer\/nombres$/);
  await expect(page.getByRole('heading', { name: 'Nombres' })).toBeVisible();
  await expect(page.getByRole('button', { name: '2, zouj' })).toBeVisible();

  await page.getByRole('radio', { name: 'Dizaines' }).click();
  await expect(page.getByText('Toutes finissent en -in.')).toBeVisible();
  await page.getByRole('button', { name: '30, tlatin' }).click();
  await expect(page).toHaveURL(/nombre=30/);
  const sheet = page.getByRole('dialog', { name: 'Nombre 30' });
  await expect(sheet.getByText('٣٠')).toBeVisible();
  await expect(sheet.getByText('le nom reste au singulier')).toBeVisible();
  await expect(sheet.getByText('Aucun mot de ton carnet')).toBeVisible();
  await sheet.getByRole('button', { name: 'Demander au prof' }).click();
  await expect(page.getByText('Noté pour la prochaine leçon')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/pratiquer\/nombres$/);

  // Deep link opens the right tab and sheet.
  await page.goto('/pratiquer/nombres?nombre=15');
  await expect(page.getByRole('dialog', { name: 'Nombre 15' })).toBeVisible();
  await expect(page.getByRole('radio', { name: '11–19' })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');

  await page.getByRole('link', { name: 'Pratiquer les nombres' }).click();
  await expect(page).toHaveURL(/\/pratiquer\/nombres\/construire$/);
  const field = page.getByLabel('Un nombre ou un prix');
  await field.fill('135');
  await expect(page.getByText('mya u khamsa u tlatin')).toBeVisible();
  await expect(page.getByText('135 dh = 2 700 ryal')).toBeVisible();
  await field.fill('25 350');
  await expect(page.getByText('khamsa u 3shrin alf u tlt mya u khamsin')).toBeVisible();
  await field.fill('1000000');
  await expect(page.getByText('Écris un nombre entier entre 0 et 999 999.')).toBeVisible();

  await expect(page.getByText('25 dh')).toBeVisible();
  await page.getByRole('button', { name: 'Voir la réponse' }).click();
  await expect(page.getByText('khamsa u 3shrin derham')).toBeVisible();
  await expect(page.getByText('ou khms mya ryal')).toBeVisible();
  await page.getByRole('button', { name: 'Un autre' }).click();
  await expect(page.getByText(/derham$/)).toBeHidden();
});
