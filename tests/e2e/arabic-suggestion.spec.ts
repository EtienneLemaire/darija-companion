import { expect, test } from '@playwright/test';

// ARABIC_TRANSLITERATION_PLAN.md §7: quick add → l-flous → chip الفلوس → tap → saved as "suggéré".

test('suggests the Arabic script, fills it on tap, marks it suggested until confirmed', async ({ page }) => {
  await page.goto('/lecons/nouvelle');
  await page.getByLabel('Titre').fill('Courses');
  await page.getByRole('button', { name: 'Créer la leçon' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Courses' })).toBeVisible();

  await page.getByRole('button', { name: '+ Ajouter', exact: true }).click();
  const sheet = page.getByRole('dialog');
  await page.getByLabel('Sens en français').fill("l'argent");
  await page.getByLabel('Darija (lettres latines)').fill('l-flous');

  // Details collapsed: only a hint on the toggle.
  const toggle = sheet.getByRole('button', { name: /Ajouter des détails/ });
  await expect(toggle).toContainText('arabe suggéré');
  await toggle.click();

  const chip = sheet.getByRole('button', { name: 'Utiliser la suggestion الفلوس' });
  await expect(chip).toBeVisible();
  await expect(page.getByLabel('Écriture arabe')).toHaveValue('');
  await chip.click();
  await expect(page.getByLabel('Écriture arabe')).toHaveValue('الفلوس');
  await expect(chip).toBeHidden();

  await sheet.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  // Saved; the sheet stays for the next one (SIMPLIFICATION_PLAN.md §3.1).
  await expect(page.getByRole('status').getByText("Enregistré : l'argent")).toBeVisible();
  await expect(page.getByLabel('Sens en français')).toHaveValue('');
  await sheet.getByRole('button', { name: 'Fermer' }).click();
  await expect(sheet).toBeHidden();

  await page.goto('/bibliotheque');
  await page.getByRole('link', { name: /l-flous/ }).click();
  await expect(page.getByText('الفلوس')).toBeVisible();
  await expect(page.getByText('arabe suggéré')).toBeVisible();
  await page.getByRole('button', { name: 'Confirmer' }).click();
  await expect(page.getByText('arabe suggéré')).toBeHidden();
});

test('fiche without Arabic offers the suggestion; the library proposes it in bulk', async ({ page }) => {
  await page.goto('/lecons/nouvelle');
  await page.getByLabel('Titre').fill('Café');
  await page.getByRole('button', { name: 'Créer la leçon' }).click();
  await page.getByRole('button', { name: '+ Ajouter', exact: true }).click();
  const sheet = page.getByRole('dialog');
  for (const [fr, dj] of [
    ['le thé', 'atay'],
    ['le lait', '7lib'],
  ]) {
    await page.getByLabel('Sens en français').fill(fr);
    await page.getByLabel('Darija (lettres latines)').fill(dj);
    await page.getByLabel('Darija (lettres latines)').press('Enter');
    await expect(page.getByRole('status').getByText(`Enregistré : ${fr}`)).toBeVisible();
  }
  await sheet.getByRole('button', { name: 'Fermer' }).click();

  // Fiche: "+ arabe · suggestion" → edit page pre-filled, saved only on Enregistrer.
  await page.goto('/bibliotheque');
  await page.getByRole('link', { name: /atay/ }).click();
  await page.getByRole('button', { name: /\+ arabe · suggestion/ }).click();
  await expect(page.getByLabel('Écriture arabe')).toHaveValue('أتاي');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByText('arabe suggéré')).toBeVisible();

  // Library bulk review: nothing saved before ✓.
  await page.goto('/bibliotheque?incomplets=1');
  await page.getByRole('link', { name: /Proposer l'arabe pour 1 élément/ }).click();
  await expect(page.getByRole('heading', { name: "Proposer l'arabe" })).toBeVisible();
  await page.getByRole('button', { name: /Accepter حليب pour 7lib/ }).click();
  await expect(page.getByText('Tout est complet')).toBeVisible();
});
