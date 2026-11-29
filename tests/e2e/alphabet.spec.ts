import { expect, test } from '@playwright/test';
import { loadSample } from './helpers';

// ALPHABET_PLAN.md §7: Pratiquer → Alphabet → tap ع → sheet with its name and a notebook word → closes.
test('alphabet grid, form switch and letter sheet with notebook words', async ({ page }) => {
  await loadSample(page);

  await page.goto('/pratiquer');
  await page.getByRole('link', { name: /Alphabet arabe/ }).click();
  await expect(page).toHaveURL(/\/pratiquer\/alphabet$/);
  await expect(page.getByRole('heading', { name: 'Alphabet arabe' })).toBeVisible();

  // Middle form: non-joining letters say their shape doesn't change.
  await page.getByRole('radio', { name: 'Milieu' }).click();
  await expect(page.getByRole('button', { name: 'dāl, écrit d, = fin' })).toBeVisible();
  await page.getByRole('radio', { name: 'Isolée' }).click();

  await page.getByRole('button', { name: 'ʿayn, écrit 3' }).click();
  await expect(page).toHaveURL(/lettre=ayn/);
  const sheet = page.getByRole('dialog', { name: 'ʿayn' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText('Tu l’écris')).toBeVisible();
  await expect(sheet.getByRole('link', { name: /3afak/ }).first()).toBeVisible();

  // Same-shape family: switch to ghayn from the sheet.
  await sheet.getByRole('button', { name: 'ghayn' }).click();
  await expect(page.getByRole('dialog', { name: 'ghayn' })).toBeVisible();

  // Escape takes the same path as the Android back button: the sheet closes, the page stays.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/pratiquer\/alphabet$/);

  // Deep link to a letter (later plans link here).
  await page.goto('/pratiquer/alphabet?lettre=hamza');
  await expect(page.getByRole('dialog', { name: 'hamza' }).getByText('Ses supports')).toBeVisible();
});
