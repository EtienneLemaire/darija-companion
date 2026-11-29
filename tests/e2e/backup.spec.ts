import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { finishSession, loadSample } from './helpers';

// Phase 5 "done when": export → wipe app data → import restores everything, including review state.
test('export, wipe, import restores content and review state', async ({ page }) => {
  await loadSample(page);
  page.on('dialog', (d) => void d.accept());

  // Some review state to restore.
  await page.goto('/revision');
  await finishSession(page);
  await page.getByRole('button', { name: 'Terminer' }).click();
  await expect(page.getByText('Révision du jour faite')).toBeVisible();

  // Export (a download in the browser; the share sheet on Android).
  await page.goto('/reglages');
  await expect(page.getByText(/Dernière sauvegarde : jamais/)).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter une sauvegarde' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^darija-companion-\d{4}-\d{2}-\d{2}\.json$/);
  const file = await download.path();
  const json = JSON.parse(readFileSync(file, 'utf8')) as { data: { items: unknown[]; reviewLog: unknown[] } };
  expect(json.data.items.length).toBeGreaterThan(20);
  expect(json.data.reviewLog.length).toBe(5);
  await expect(page.getByText(/Dernière sauvegarde : .*aujourd'hui/)).toBeVisible();

  // Wipe.
  await page.getByRole('button', { name: 'Tout effacer' }).click();
  await expect(page.getByText('Données effacées')).toBeVisible();
  await page.goto('/');
  await expect(page.getByText('Pas encore de leçon')).toBeVisible();

  // A broken file is refused with a report, nothing imported.
  await page.goto('/reglages');
  await page.getByLabel('Choisir un fichier de sauvegarde').setInputFiles({
    name: 'autre.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello": 1}'),
  });
  await expect(page.getByText("Fichier refusé, rien n'a été importé.")).toBeVisible();

  // Import the real backup, replacing everything.
  await page.getByLabel('Choisir un fichier de sauvegarde').setInputFiles(file);
  await expect(page.getByText(`Éléments : ${json.data.items.length}`)).toBeVisible();
  await page.getByRole('button', { name: 'Tout remplacer par la sauvegarde' }).click();
  await expect(page.getByText('Restauration terminée')).toBeVisible();

  // Content and review state are back.
  await page.goto('/');
  await expect(page.getByRole('link', { name: /^09 Au café/ })).toBeVisible();
  await expect(page.getByText('Révision du jour faite')).toBeVisible();
  await expect(page.getByText('Cette semaine : 1 jour de révision')).toBeVisible();
  await page.goto('/bibliotheque?statut=learning');
  await expect(page.getByRole('main').getByRole('link').first()).toBeVisible();
});
