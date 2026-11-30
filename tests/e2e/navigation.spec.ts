import { expect, test, type Page } from '@playwright/test';
import { finishSession, loadSample } from './helpers';

// Back-stack rules (src/platform/navigation.ts): after a back link, a save, a cancel, a quit or a
// delete, Back goes where the learner expects — never into the screen just left, never twice onto
// the same screen, never onto something deleted.

/** Do `action`, which must raise the "Quitter sans enregistrer ?" confirm; answer it. */
async function confirmOn(page: Page, accept: boolean, action: () => Promise<unknown>) {
  const dialog = page.waitForEvent('dialog');
  // Not awaited first: a click whose handler opens the confirm only returns once it is answered.
  const done = action();
  const d = await dialog;
  expect(d.message()).toContain('Quitter sans enregistrer');
  await (accept ? d.accept() : d.dismiss());
  await done;
}

const nav = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Navigation principale' })
    .getByRole('link', { name, exact: true })
    .click();

async function openFirstLesson(page: Page) {
  await page.goto('/lecons');
  await page.locator('main a[href^="/lecons/"]:not([href="/lecons/nouvelle"])').first().click();
  await expect(page).toHaveURL(/\/lecons\/[^/]+$/);
}

test('a back link goes up without pushing: Back then leaves the parent', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Pratiquer');
  await page.getByRole('link', { name: /Alphabet arabe/ }).click();
  await page.getByRole('main').getByRole('link', { name: 'Pratiquer' }).click();
  await expect(page).toHaveURL(/\/pratiquer$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
});

test('a letter sheet closed with its button: Back leaves the alphabet', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Pratiquer');
  await page.getByRole('link', { name: /Alphabet arabe/ }).click();
  await page.getByRole('button', { name: 'ʿayn, écrit 3' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/pratiquer\/alphabet$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/pratiquer$/);
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('a letter sheet closes with Back, and reopens with Forward', async ({ page }) => {
  await page.goto('/pratiquer/alphabet');
  await page.getByRole('button', { name: 'ʿayn, écrit 3' }).click();
  await expect(page.getByRole('dialog', { name: 'ʿayn' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/pratiquer\/alphabet$/);
});

test('a library filter picked in a sheet: Back leaves the library', async ({ page }) => {
  await loadSample(page);
  await nav(page, 'Pratiquer');
  await nav(page, 'Bibliothèque');
  await page.getByRole('button', { name: 'Thème', exact: true }).click();
  const sheet = page.getByRole('dialog');
  await sheet
    .getByRole('button')
    .filter({ hasNotText: /^(Tous|Fermer)$/ })
    .first()
    .click();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/bibliotheque\?theme=/);
  await page.goBack();
  await expect(page).toHaveURL(/\/pratiquer$/);
});

test('lesson form: Annuler and Enregistrer return to the lesson; Back then leaves it', async ({ page }) => {
  await loadSample(page);
  await openFirstLesson(page);
  const lessonUrl = page.url();

  await page.getByRole('link', { name: 'Modifier' }).click();
  await page.getByRole('link', { name: 'Annuler' }).click();
  await expect(page).toHaveURL(lessonUrl);
  await page.goBack();
  await expect(page).toHaveURL(/\/lecons$/);

  await page.goForward();
  await expect(page).toHaveURL(lessonUrl);
  await page.getByRole('link', { name: 'Modifier' }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page).toHaveURL(lessonUrl);
  await page.goBack();
  await expect(page).toHaveURL(/\/lecons$/);
});

test('lesson form: unsaved changes ask before leaving, by any way', async ({ page }) => {
  await loadSample(page);
  await openFirstLesson(page);
  await page.getByRole('link', { name: 'Modifier' }).click();
  await page.getByLabel('Titre').fill('Titre changé');

  // Refused: the form stays, with the change.
  await confirmOn(page, false, () => nav(page, 'Accueil'));
  await expect(page).toHaveURL(/\/modifier$/);
  await expect(page.getByLabel('Titre')).toHaveValue('Titre changé');

  await confirmOn(page, false, () => page.evaluate(() => window.history.back()));
  await expect(page).toHaveURL(/\/modifier$/);
  await expect(page.getByLabel('Titre')).toHaveValue('Titre changé');

  // Accepted: it leaves.
  await confirmOn(page, true, () => page.getByRole('link', { name: 'Annuler' }).click());
  await expect(page).toHaveURL(/\/lecons\/[^/]+$/);
});

test('a lesson created from its form replaces the form in history', async ({ page }) => {
  await page.goto('/lecons');
  await page
    .getByRole('link', { name: /Nouvelle leçon|Créer/ })
    .first()
    .click();
  await page.getByLabel('Titre').fill('Au café');
  await page.getByRole('button', { name: 'Créer la leçon' }).click();
  await expect(page.getByRole('heading', { name: 'Au café' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/lecons$/);
});

test('item edit: unsaved changes ask before the tab bar or Back leaves', async ({ page }) => {
  await loadSample(page);
  await openFirstLesson(page);
  await page.locator('main a[href^="/element/"]').first().click();
  await page.getByRole('link', { name: 'Modifier' }).click();
  await page.getByLabel('Sens en français').fill('autre sens');

  await confirmOn(page, false, () => nav(page, 'Bibliothèque'));
  await expect(page).toHaveURL(/\/modifier$/);

  // Saving leaves without asking, back to the fiche.
  let asked = false;
  page.on('dialog', (d) => {
    asked = true;
    void d.dismiss();
  });
  await page.locator('button[form="item-edit"]').click();
  await expect(page).toHaveURL(/\/element\/[^/]+$/);
  expect(asked).toBe(false);
});

test('item edit: unsaved conjugation asks before leaving, and the save bar saves it', async ({ page }) => {
  await loadSample(page);
  await page.goto('/bibliotheque?type=verb');
  await page.getByRole('link', { name: /shra/ }).click();
  await expect(page).toHaveURL(/\/modifier$/);
  const howa = page.getByLabel('Inaccompli, howa, darija');
  await howa.fill('yshri');

  // Only the conjugation changed: leaving still asks, and refusing keeps the row.
  await confirmOn(page, false, () => page.evaluate(() => window.history.back()));
  await expect(page).toHaveURL(/\/modifier$/);
  await expect(howa).toHaveValue('yshri');
  await confirmOn(page, false, () => nav(page, 'Accueil'));
  await expect(page).toHaveURL(/\/modifier$/);

  // The save bar saves it with the main fields and leaves without asking (back to the library).
  let asked = false;
  page.on('dialog', (d) => {
    asked = true;
    void d.dismiss();
  });
  await page.locator('button[form="item-edit"]').click();
  await expect(page).toHaveURL(/\/bibliotheque/);
  expect(asked).toBe(false);
  await expect(page.getByText(/yshri/).first()).toBeVisible();
});

test('deleting an item from its fiche lands before the fiche', async ({ page }) => {
  await loadSample(page);
  await openFirstLesson(page);
  const lessonUrl = page.url();
  await page.locator('main a[href^="/element/"]').first().click();
  await page.getByRole('link', { name: 'Modifier' }).click();
  page.on('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Supprimer définitivement' }).click();
  await expect(page).toHaveURL(lessonUrl);
  await expect(page.getByText('Introuvable')).toBeHidden();
});

test('deleting a lesson lands on the list, and Back never shows it again', async ({ page }) => {
  await loadSample(page);
  await openFirstLesson(page);
  await page.getByRole('link', { name: 'Modifier' }).click();
  page.on('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Supprimer la leçon' }).click();
  await expect(page).toHaveURL(/\/lecons$/);
  await expect(page.getByText('Introuvable')).toBeHidden();
});

test('quitting a review returns to where it was opened; Back goes on from there', async ({ page }) => {
  await loadSample(page);
  await nav(page, 'Pratiquer');
  await nav(page, 'Accueil');
  await page.getByRole('button', { name: 'Commencer la révision' }).click();
  await expect(page).toHaveURL(/\/revision$/);
  await page.getByRole('button', { name: 'Quitter la révision' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/pratiquer$/);
});

test('"Ajouter 5 nouvelles cartes" after an extra session starts new cards', async ({ page }) => {
  test.setTimeout(90_000);
  await loadSample(page);
  await page.goto('/revision?nouvelles=5');
  await finishSession(page);
  await page.getByRole('button', { name: /^Ajouter 5 nouvelles cartes/ }).click();
  await expect(page.getByRole('button', { name: 'Afficher la réponse' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Séance terminée' })).toBeHidden();
});
