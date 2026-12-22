import { expect, test } from '@playwright/test';
import { xfailOnIphone } from './helpers';
import { finishTake, scriptTakes, startSeries, TAKES } from './pronunciation-fixtures';

test.use({ launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } });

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

// The Moroccan set comes with native speakers' voices: credited on the fiche, usable in the game.
test('the Moroccan set can be listened to, and practised aloud, from day one', async ({ page }) => {
  xfailOnIphone('Slow IndexedDB and no microphone in WebKit on Windows (KNOWN_FAILURES.md)');
  await scriptTakes(page, [TAKES.good]);
  await page.goto('/reglages');
  await expect(page.getByText(/Voix du vocabulaire marocain : Fenakhay/)).toBeVisible();
  await page.getByRole('button', { name: 'Ajouter à mon carnet' }).click();
  await expect(page.getByText(/424 éléments ajoutés/)).toBeVisible({ timeout: 60_000 });

  await page.goto('/bibliotheque?q=khobz');
  await page.getByRole('link', { name: /^khobz/ }).first().click();
  const credit = page.getByRole('link', { name: 'Voix : Fenakhay (Maroc)' });
  await expect(credit).toHaveAttribute('href', /commons\.wikimedia\.org\/wiki\/File:/);
  await page.getByRole('button', { name: /Écouter/ }).first().click();
  await expect(page.getByRole('button', { name: 'Arrêter la lecture' })).toBeVisible();

  await page.goto('/pratiquer');
  await expect(page.getByText('108 mots et phrases enregistrés')).toBeVisible();
  await startSeries(page);
  await expect(page.getByRole('status', { name: /^(?!Ton prof).+ parle$/ })).toBeVisible();
  await finishTake(page);
  await expect(page.getByRole('meter', { name: 'Ressemblance avec le prof' })).toBeVisible();
});
