import { expect, test, type Page } from '@playwright/test';
import { loadSample } from './helpers';

// Lesson notes (the lesson's "Cours" tab): what the teacher explained, beside the items.

const sheet = (page: Page) => page.getByRole('dialog');

/** 1×1 PNG, enough for the photo pipeline (decode → resize → JPEG). */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

async function openMarket(page: Page) {
  await page.goto('/lecons');
  await page.getByRole('link', { name: /Au marché/ }).click();
  await expect(page.getByText('LEÇON 08')).toBeVisible();
}

test('a lesson with notes opens on "Cours": context, teacher note, note cards', async ({ page }) => {
  await loadSample(page);
  await openMarket(page);
  await expect(page.getByRole('radio', { name: 'Cours' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('region', { name: 'Contexte' })).toContainText('Au souk');
  await expect(page.getByRole('region', { name: 'Note du prof' })).toContainText('bshhal');
  await expect(page.getByRole('heading', { name: 'NOTES DU COURS · 3' })).toBeVisible();

  const grammar = page.getByRole('article', { name: 'Demander un prix : bshhal + nom' });
  // "Bshhal hadi ?" is in the notebook; "Bshhal l-kilo d l-banan ?" isn't.
  await expect(grammar.getByRole('img', { name: 'Déjà dans ton carnet' })).toHaveCount(1);
  await expect(grammar.getByRole('button', { name: 'Ajouter « Bshhal l-kilo d l-banan ? » au carnet' })).toBeVisible();
  await expect(grammar.getByText(/Liés : \d élément/)).toBeVisible();

  // Long text is clamped behind "Lire la suite".
  const culture = page.getByRole('article', { name: "Le premier prix n'est pas le vrai" });
  await culture.getByRole('button', { name: 'Lire la suite' }).click();
  await expect(culture.getByRole('button', { name: 'Lire la suite' })).toBeHidden();

  // "Tout replier" leaves the titles only.
  await page.getByRole('button', { name: 'Tout replier' }).click();
  await expect(grammar.getByText(/veut dire « combien »/)).toBeHidden();
  await page.getByRole('button', { name: 'Tout déplier' }).click();
  await expect(grammar.getByText(/veut dire « combien »/)).toBeVisible();

  // The items moved to "Éléments"; the choice is kept in the URL.
  await page.getByRole('radio', { name: /Éléments/ }).click();
  await expect(page).toHaveURL(/onglet=elements/);
  await expect(page.getByRole('link', { name: /ghali/ }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('radio', { name: /Éléments/ })).toHaveAttribute('aria-checked', 'true');
});

test('a Darija word in a note: add it in two fields, then it opens its fiche', async ({ page }) => {
  await loadSample(page);
  await openMarket(page);
  const trap = page.getByRole('article', { name: 'ghali, pas ghla' });

  await trap.getByRole('button', { name: 'ghla', exact: true }).click();
  await expect(sheet(page).getByText('Pas encore dans ton carnet')).toBeVisible();
  await expect(sheet(page).getByText('Touché dans la note « ghali, pas ghla »')).toBeVisible();
  await expect(sheet(page).getByLabel('Darija')).toHaveValue('ghla');
  await sheet(page).getByLabel('Français').fill('devenir cher');
  await sheet(page).getByRole('button', { name: 'Ajouter au carnet' }).click();
  await expect(page.getByRole('status').getByText('Ajouté au carnet')).toBeVisible();
  await expect(sheet(page)).toBeHidden();

  // Now in the notebook (and in this lesson).
  await trap.getByRole('button', { name: 'ghla', exact: true }).click();
  await expect(sheet(page).getByText('devenir cher')).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Voir la fiche' }).click();
  await expect(page).toHaveURL(/\/element\/[^/]+$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/lecons\/[^/?]+$/);
  await expect(sheet(page)).toBeHidden();

  await page.getByRole('radio', { name: /Éléments/ }).click();
  await expect(page.getByRole('link', { name: /ghla/ })).toBeVisible();
});

test('write a note with the toolbar and an example; edit it; delete it', async ({ page }) => {
  await loadSample(page);
  await openMarket(page);
  await page.getByRole('button', { name: '+ Note' }).click();
  await expect(sheet(page).getByRole('heading', { name: 'Nouvelle note' })).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Astuce' }).click();
  await sheet(page).getByLabel('Titre (facultatif)').fill('Demander poliment');
  const text = sheet(page).getByLabel('Texte');
  await text.fill('On ajoute 3afak à la fin.');
  // Select "3afak", then "Darija".
  await text.evaluate((el: HTMLTextAreaElement) => {
    const start = el.value.indexOf('3afak');
    el.focus();
    el.setSelectionRange(start, start + 5);
  });
  await sheet(page).getByRole('button', { name: 'Darija' }).click();
  await expect(text).toHaveValue('On ajoute [3afak] à la fin.');
  await expect(sheet(page).getByLabel('Aperçu').getByText('3afak')).toBeVisible();

  await sheet(page).getByRole('button', { name: 'Ajouter un exemple' }).click();
  await sheet(page).getByLabel('Exemple 1 en darija').fill('Jib lia l-7sab, 3afak.');
  await expect(sheet(page).getByText('Dans le carnet')).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Enregistrer la note' }).click();
  await expect(page.getByRole('status').getByText('Note ajoutée')).toBeVisible();

  const tip = page.getByRole('article', { name: 'Demander poliment' });
  await expect(tip.getByText('Astuce')).toBeVisible();
  await expect(tip.getByRole('button', { name: '3afak', exact: true })).toBeVisible();
  await expect(tip.getByRole('img', { name: 'Déjà dans ton carnet' })).toBeVisible();
  await page.reload();
  await expect(tip).toBeVisible();

  await tip.getByRole('button', { name: 'Modifier la note' }).click();
  await sheet(page).getByLabel('Titre (facultatif)').fill('Demander poliment : 3afak');
  await sheet(page).getByRole('button', { name: 'Enregistrer la note' }).click();
  const renamed = page.getByRole('article', { name: 'Demander poliment : 3afak' });
  await expect(renamed).toBeVisible();

  await renamed.getByRole('button', { name: 'Modifier la note' }).click();
  page.once('dialog', (d) => void d.accept());
  await sheet(page).getByRole('button', { name: 'Supprimer la note' }).click();
  await expect(renamed).toBeHidden();
  await expect(page.getByRole('heading', { name: 'NOTES DU COURS · 3' })).toBeVisible();
});

test('a note being written survives a reload (Android killing the app)', async ({ page }) => {
  await loadSample(page);
  await openMarket(page);
  await page.getByRole('button', { name: '+ Note' }).click();
  await sheet(page).getByLabel('Texte').fill('ma … sh autour du verbe');
  await page.reload();
  await page.getByRole('button', { name: '+ Note' }).click();
  await expect(sheet(page).getByLabel('Texte')).toHaveValue('ma … sh autour du verbe');
});

test('a board photo, from the note editor, becomes a note with its caption', async ({ page }) => {
  await loadSample(page);
  await openMarket(page);
  // "+ Note" › camera (SIMPLIFICATION_PLAN.md §3.3): a photo-only note, kind Tableau.
  await page.getByRole('button', { name: '+ Note' }).click();
  const chooser = page.waitForEvent('filechooser');
  await sheet(page).getByRole('button', { name: 'Ajouter une photo' }).click();
  await (await chooser).setFiles({ name: 'tableau.png', mimeType: 'image/png', buffer: PNG });
  await expect(sheet(page).getByRole('button', { name: 'Tableau' })).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet(page).getByRole('img', { name: 'Photo choisie' })).toBeVisible();
  await sheet(page).getByLabel('Titre (facultatif)').fill('Les chiffres de 20 à 100');
  await sheet(page).getByRole('button', { name: 'Enregistrer la note' }).click();
  const board = page.getByRole('article', { name: 'Les chiffres de 20 à 100' });
  await expect(board.getByRole('img', { name: 'Photo du tableau' })).toBeVisible();
});

test('Mémo: every lesson’s notes by kind, searchable; a row opens the note in its lesson', async ({ page }) => {
  await loadSample(page);
  await page.goto('/lecons');
  await page.getByRole('link', { name: 'Toutes mes notes de cours · 4' }).click();
  await expect(page).toHaveURL(/\/bibliotheque\/memo$/);
  await expect(page.getByRole('heading', { name: 'GRAMMAIRE' })).toBeVisible();
  // 4 notes: the kind chips would only repeat the section headers.
  await expect(page.getByRole('button', { name: /^Tout · / })).toBeHidden();
  // A deep link by kind still filters.
  await page.goto('/bibliotheque/memo?type=trap');
  await expect(page.getByRole('heading', { name: 'GRAMMAIRE' })).toBeHidden();
  await expect(page.getByRole('heading', { name: 'PIÈGES' })).toBeVisible();
  await page.goto('/bibliotheque/memo');

  await page.getByLabel('Chercher dans le mémo').fill('combien');
  await expect(page.getByRole('link', { name: /Demander un prix/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /ghali, pas ghla/ })).toBeHidden();
  await expect(page.getByRole('link', { name: /Demander un prix/ })).toContainText('Leçon 08 · Au marché · 2 exemples');

  await page.getByRole('link', { name: /Demander un prix/ }).click();
  await expect(page).toHaveURL(/\/lecons\/[^/]+\?note=/);
  await expect(page.getByRole('article', { name: 'Demander un prix : bshhal + nom' })).toBeInViewport();
});
