import { expect, test, type Page } from '@playwright/test';
import { loadSample } from './helpers';

// English → Darija dictionary (DICTIONARY_PLAN.md §7).

const sheet = (page: Page) => page.getByRole('dialog');
const card = (page: Page, name: string) => page.getByRole('article', { name });

test('dog → kelb → notebook, marked à vérifier until Vérifié', async ({ page }) => {
  // One search (SIMPLIFICATION_PLAN.md §1): Home's search icon → library → dictionary row.
  await page.goto('/');
  await page.getByRole('link', { name: 'Rechercher' }).click();
  await expect(page.getByLabel('Rechercher')).toBeFocused();
  await page.getByLabel('Rechercher').fill('dog');
  await page.getByRole('link', { name: /Chercher « dog » dans le dictionnaire/ }).click();
  await expect(page).toHaveURL(/\/dictionnaire\?q=dog$/);
  await expect(page.getByLabel('Mot en anglais')).toHaveValue('dog');
  const kelb = card(page, 'kelb');
  await expect(kelb).toBeVisible();
  await expect(kelb.getByText('Aussi écrit :')).toBeVisible();
  // Arabic follows "showArabicByDefault" (off by default).
  await expect(kelb.getByText('كلب')).toBeHidden();
  await page.getByRole('button', { name: 'Afficher l’arabe' }).click();
  await expect(kelb.getByText('كلب')).toBeVisible();

  await kelb.getByRole('button', { name: 'Ajouter au carnet' }).click();
  await expect(sheet(page).getByRole('heading', { name: 'Nouveau mot' })).toBeVisible();
  await expect(sheet(page).getByText('Dictionnaire · à vérifier')).toBeVisible();
  await expect(page.getByLabel('Sens en français')).toBeFocused();
  await expect(page.getByLabel('Darija (lettres latines)')).toHaveValue('kelb');
  await expect(page.getByLabel('Écriture arabe')).toHaveValue('كلب');
  await expect(page.getByLabel('Notes du prof')).toHaveValue('Anglais : dog · Dictionnaire DODa');

  await page.getByLabel('Sens en français').fill('chien');
  await sheet(page).getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(sheet(page)).toBeHidden();

  await kelb.getByRole('link', { name: /Déjà dans ton carnet : chien/ }).click();
  await expect(page.getByText('Dictionnaire · à vérifier avec le prof')).toBeVisible();
  await expect(page.getByText('arabe suggéré')).toBeVisible();
  await page.getByRole('button', { name: 'Vérifié' }).click();
  await expect(page.getByText('Dictionnaire · à vérifier avec le prof')).toBeHidden();
  await expect(page.getByText('arabe suggéré')).toBeHidden();
});

test('to eat → kla / yakol, saved with its muḍāriʿ', async ({ page }) => {
  await page.goto('/dictionnaire');
  await page.getByLabel('Mot en anglais').fill('to eat');
  const kla = card(page, 'kla / yakol');
  await expect(kla.getByRole('heading', { name: 'kla / yakol' })).toBeVisible();
  await expect(kla.getByText('VERBE')).toBeVisible();

  await kla.getByRole('button', { name: 'Ajouter au carnet' }).click();
  await expect(sheet(page).getByRole('heading', { name: 'Nouveau verbe' })).toBeVisible();
  await expect(page.getByLabel('Inaccompli, howa, darija')).toHaveValue('yakol');
  await page.getByLabel('Sens en français').fill('manger');
  await sheet(page).getByRole('button', { name: 'Enregistrer', exact: true }).click();

  await kla.getByRole('link', { name: /Déjà dans ton carnet : manger/ }).click();
  await expect(page.getByText('kla / yakol')).toBeVisible();
});

test('not in the library nor the dictionary → question for the teacher', async ({ page }) => {
  await page.goto('/bibliotheque');
  await page.getByLabel('Rechercher').fill('xyzzy');
  await expect(page.getByText('Rien dans ton carnet pour « xyzzy ».')).toBeVisible();
  await page.getByRole('link', { name: /Chercher « xyzzy » dans le dictionnaire/ }).click();
  await expect(page).toHaveURL(/\/dictionnaire\?q=xyzzy$/);
  await expect(page.getByLabel('Mot en anglais')).toHaveValue('xyzzy');
  await expect(page.getByRole('heading', { name: 'Introuvable' })).toBeVisible();
  await page.getByRole('button', { name: 'Demander au prof' }).click();
  await expect(page.getByRole('button', { name: 'Ajouté' })).toBeDisabled();

  await page.goto('/a-demander');
  await expect(page.getByText('Comment dit-on « xyzzy » ?')).toBeVisible();
});

test('a word already in the notebook shows "Déjà dans ton carnet"', async ({ page }) => {
  await loadSample(page);
  await page.goto('/dictionnaire?q=tea');
  const atay = card(page, 'atay');
  await expect(atay.getByRole('link', { name: /Déjà dans ton carnet/ })).toBeVisible();
  await expect(atay.getByRole('button', { name: 'Ajouter au carnet' })).toHaveCount(0);
  await expect(atay.getByRole('button', { name: 'Demander au prof' })).toBeVisible();
});

test('an unsaved Quick Add draft is never replaced without asking', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '+ Ajouter un mot' }).click();
  await page.getByLabel('Sens en français').fill("l'argent");
  await page.getByLabel('Darija (lettres latines)').fill('l-flous');
  await sheet(page).getByRole('button', { name: 'Fermer' }).click();

  await page.goto('/dictionnaire'); // the draft is in localStorage: it survives the reload
  await page.getByLabel('Mot en anglais').fill('dog');
  await card(page, 'kelb').getByRole('button', { name: 'Ajouter au carnet' }).click();
  await expect(sheet(page).getByRole('heading', { name: 'Remplacer le brouillon en cours ?' })).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Garder mon brouillon' }).click();
  await expect(sheet(page)).toBeHidden();

  await card(page, 'kelb').getByRole('button', { name: 'Ajouter au carnet' }).click();
  await sheet(page).getByRole('button', { name: 'Remplacer par « kelb »' }).click();
  await expect(page.getByLabel('Darija (lettres latines)')).toHaveValue('kelb');
  await expect(page.getByLabel('Sens en français')).toHaveValue('');
});

test('"Demander" on a result adds it to À demander', async ({ page }) => {
  await page.goto('/dictionnaire?q=dog');
  await card(page, 'kelb').getByRole('button', { name: 'Demander au prof', exact: true }).click();
  await expect(page.getByRole('status').getByText('Ajouté à « À demander »')).toBeVisible();
  await page.goto('/a-demander');
  await expect(page.getByText('dog : kelb (كلب) ?')).toBeVisible();
});
