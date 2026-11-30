import { expect, test, type Page } from '@playwright/test';

// A word's gender (m. / f.): set in Quick Add, shown in the library, on the fiche and in review.

const sheet = (page: Page) => page.getByRole('dialog');
const shot = (page: Page, name: string) =>
  page.screenshot({ path: `test-results/screens/gender-${name}.png`, fullPage: true });

test('set a word as feminine and see it in the library and in review', async ({ page }, testInfo) => {
  await page.goto('/lecons/nouvelle');
  await page.getByLabel('Titre').fill('Au café');
  await page.getByRole('button', { name: 'Créer la leçon' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Au café' })).toBeVisible();

  await page.getByRole('button', { name: '+ Mot' }).click();
  await page.getByLabel('Sens en français').fill('café');
  await page.getByLabel('Darija (lettres latines)').fill('qahwa');
  await sheet(page)
    .getByRole('button', { name: /Ajouter des détails/ })
    .click();
  const feminine = sheet(page).getByRole('button', { name: 'Féminin (f.)' });
  await feminine.click();
  await expect(feminine).toHaveAttribute('aria-pressed', 'true');
  if (testInfo.project.name === 'pixel7') await shot(page, 'quick-add');
  await sheet(page).getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(sheet(page)).toBeHidden();

  // Library: "qahwa f.", read as "féminin".
  await page.goto('/bibliotheque');
  const row = page.getByRole('link', { name: /qahwa/ });
  await expect(row).toContainText('f.');
  await expect(row).toContainText('féminin');
  if (testInfo.project.name === 'pixel7') await shot(page, 'library');

  // Edit form: the choice is kept.
  await row.click();
  const editFeminine = page.getByRole('button', { name: 'Féminin (f.)' });
  await expect(editFeminine).toHaveAttribute('aria-pressed', 'true');
  if (testInfo.project.name === 'pixel7') await shot(page, 'edit');
  await page.getByRole('button', { name: 'Fiche' }).click();
  await expect(page.locator('section', { hasText: 'qahwa' }).first()).toContainText('féminin');
  if (testInfo.project.name === 'pixel7') await shot(page, 'fiche');

  // Review: with the Darija prompt, or with the Darija answer only after the reveal.
  await page.goto('/revision');
  // Only one card of the pair comes up (its sibling waits), whichever direction it is.
  const reveal = page.getByRole('button', { name: 'Afficher la réponse' });
  await expect(reveal).toBeVisible();
  while (await reveal.isVisible()) {
    const card = page.locator('section', { hasText: 'Dis-le à voix haute' });
    const darijaPrompt = (await card.textContent())?.includes('qahwa');
    if (darijaPrompt) await expect(card).toContainText('féminin');
    else await expect(card).not.toContainText('féminin');
    await reveal.click();
    await expect(page.locator('section', { hasText: 'qahwa' })).toContainText('féminin');
    if (testInfo.project.name === 'pixel7') await shot(page, `review-${darijaPrompt ? 'dj_fr' : 'fr_dj'}`);
    await page.getByRole('button', { name: /^Su$/ }).click();
    await expect(page.getByRole('button', { name: /^Su$/ })).toBeHidden();
  }
  await expect(page.getByRole('heading', { name: 'Séance terminée' })).toBeVisible();
});
