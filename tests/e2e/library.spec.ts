import { expect, test } from '@playwright/test';
import { loadSample } from './helpers';

// Phase 4: any item can be found by French, Darija Latin or Arabic and edited from library and lesson.
test('find by French / Darija / Arabic, edit variants and notes, add a verb form inline', async ({
  page,
}) => {
  await loadSample(page);
  page.on('dialog', (d) => void d.accept());

  await page.goto('/bibliotheque');
  for (const q of ['argent', 'lflous', 'الفلوس']) {
    await page.getByLabel('Rechercher').fill(q);
    await expect(page.getByRole('link', { name: /^l-flous/ })).toBeVisible();
  }
  await page.getByRole('link', { name: /^l-flous/ }).click();
  await expect(page.getByText('Forme du prof', { exact: true })).toBeVisible();
  await expect(page.getByText(/Variante : flouss/)).toBeVisible();

  // Edit: add a regional variant and make it the preferred form; the prof form is kept. The variants
  // are a collapsed row that opens a sheet (SIMPLIFICATION_PLAN.md §4.2).
  await page.getByRole('link', { name: 'Modifier' }).click();
  await expect(page.getByRole('button', { name: /Variantes.*flouss/ })).toBeVisible();
  await page.getByRole('button', { name: /^Variantes/ }).click();
  await page.getByRole('button', { name: '+ Ajouter une variante' }).click();
  await page.getByLabel('Darija', { exact: true }).fill('flus');
  await page.getByLabel('Source (manuel, région, personne…)').fill('Fès');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).last().click();
  await expect(page.getByText('Variante ajoutée')).toBeVisible();
  await page.getByRole('radio', { name: 'Préférer flus' }).check();
  await expect(page.getByLabel('Darija (forme affichée)')).toHaveValue('flus');
  await expect(page.getByText('Forme préférée : flus')).toBeVisible();
  // Back closes the sheet, not the page.
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/modifier$/);
  // Nothing left unsaved (the preferred form saves at once): the back link reads « Retour ».
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByText('flus', { exact: true })).toBeVisible();
  await expect(page.getByText(/Forme du prof : l-flous/)).toBeVisible();

  // From the lesson: edit a note.
  await page.goto('/lecons');
  await page.getByRole('link', { name: /Au marché/ }).click();
  // The lesson opens on its notes ("Cours"); the items are in "Éléments".
  await page.getByRole('radio', { name: /Éléments/ }).click();
  await page.getByRole('link', { name: /ghali/ }).click();
  await page.getByRole('link', { name: 'Modifier' }).click();
  await page.getByLabel('Notes du prof').fill('ghalia au féminin');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).first().click();
  // Saving goes back to where the form was opened from (here the fiche).
  await expect(page).toHaveURL(/\/element\/[^/]+$/);
  await expect(page.getByText('ghalia au féminin')).toBeVisible();

  // Fiche verbe: add a missing form inline.
  await page.goto('/bibliotheque?type=verb');
  await page.getByRole('link', { name: /bgha/ }).click();
  await page.getByRole('radio', { name: 'Inaccompli' }).click();
  // Only the filled forms show; one line offers to add one or to ask the teacher.
  await expect(page.getByText('non saisi')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ajouter une forme' }).click();
  await page.getByRole('button', { name: 'Ajouter la forme pour hiya' }).click();
  await page.getByLabel('Forme (lettres latines)').fill('katbghi');
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(page.getByText('Ajouté : katbghi')).toBeVisible();
  // nta/nti share a row when identical.
  await expect(page.getByText('nta / nti')).toBeVisible();
  // Coloured conjugation: howa is the « base », the accompli ending of ana is coloured (bghi·t).
  await expect(page.getByText('base', { exact: true })).toBeVisible();
  await page.getByRole('radio', { name: 'Accompli', exact: true }).click();
  await expect(page.locator('[class*="_ending_"]').first()).toHaveText('t');
  // Read whole by screen readers.
  await expect(page.locator('.visually-hidden', { hasText: /^bghit$/ })).toHaveCount(1);

  // A tense with only the base form: ask the teacher for the rest.
  await page.goto('/bibliotheque?type=verb');
  await page.getByRole('link', { name: /shra/ }).click();
  await page.getByRole('button', { name: 'Ajouter une forme' }).click();
  await page.getByRole('button', { name: 'Ajouter la forme pour howa' }).click();
  await page.getByLabel('Forme (lettres latines)').fill('yshri');
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(page.getByText('Ajouté : yshri')).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Demander au prof' }).click();
  await expect(page.getByText('Ajouté à « À demander »')).toBeVisible();
  await expect(page.getByText('Déjà dans À demander')).toBeVisible();

  // Filters: incomplete items of a lesson, linked from the lesson page.
  await page.goto('/lecons');
  await page.getByRole('link', { name: /Au marché/ }).click();
  await page.getByRole('radio', { name: /Éléments/ }).click();
  await expect(page.getByText(/sans arabe/)).toBeVisible();
  await page.getByRole('link', { name: 'Compléter' }).click();
  await expect(page.getByRole('button', { name: 'Filtres · 1' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Incomplets/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: /rkhis/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /ghali/ })).toBeHidden();
});

test('archive hides an item from lists; archived filter brings it back', async ({ page }) => {
  await loadSample(page);
  page.on('dialog', (d) => void d.accept());
  await page.goto('/bibliotheque');
  await page.getByLabel('Rechercher').fill('rkhis');
  // A library row opens the fiche; archiving is in Modifier › Révision et archivage.
  await page.getByRole('link', { name: /^rkhis/ }).click();
  await expect(page).toHaveURL(/\/element\/[^/]+$/);
  await page.getByRole('link', { name: 'Modifier' }).click();
  await page.getByRole('button', { name: /^Révision et archivage/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archiver' }).click();
  await expect(page).toHaveURL(/\/element\/[^/]+$/);
  await expect(page.getByText(/Archivé : absent des listes/)).toBeVisible();
  await page.goto('/bibliotheque?q=rkhis');
  await expect(page.getByText('Rien dans ton carnet pour « rkhis ».')).toBeVisible();
  await page.getByRole('button', { name: 'Filtres', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archivés' }).click();
  await page.getByRole('button', { name: 'Voir les résultats' }).click();
  await expect(page.getByRole('link', { name: /^rkhis/ })).toBeVisible();
});

test('desktop library: table and detail side panel', async ({ page }) => {
  await loadSample(page);
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto('/bibliotheque');
  await expect(page.getByRole('table', { name: 'Éléments' })).toBeVisible();
  await page.getByRole('row', { name: /ghali/ }).click();
  const panel = page.getByRole('complementary', { name: 'Détail' });
  await expect(panel.getByText('cher', { exact: true })).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Modifier' })).toBeVisible();
});

// One search (SIMPLIFICATION_PLAN.md §1): items, then lesson notes, then the dictionary.
test('the library search finds an item, a lesson note and the dictionary row', async ({ page }) => {
  await loadSample(page);
  await page.goto('/bibliotheque');
  await page.getByLabel('Rechercher').fill('bshhal');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Notes de cours' })).toBeVisible();
  const note = main.getByRole('link', { name: /Demander un prix/ });
  await expect(note).toContainText('Leçon 08 · Au marché');
  await expect(main.getByRole('link', { name: /Chercher « bshhal » dans le dictionnaire/ })).toBeVisible();
  await note.click();
  await expect(page).toHaveURL(/\/lecons\/[^/]+\?note=/);
  await page.goBack();
  await expect(page).toHaveURL(/\/bibliotheque\?q=bshhal$/);
});
