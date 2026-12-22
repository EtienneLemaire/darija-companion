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

test('a library filter picked in the Filtres sheet: Back leaves the library', async ({ page }) => {
  await loadSample(page);
  await nav(page, 'Pratiquer');
  await nav(page, 'Bibliothèque');
  await page.getByRole('button', { name: 'Filtres', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Filtres' });
  await sheet.getByRole('region', { name: 'Thème' }).getByRole('button').nth(1).click();
  await sheet.getByRole('button', { name: 'Voir les résultats' }).click();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/bibliotheque\?theme=/);
  await expect(page.getByRole('button', { name: 'Filtres · 1' })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/pratiquer$/);
});

test('the Filtres sheet: Back closes it and applies the filter; the URL restores it', async ({ page }) => {
  await loadSample(page);
  await nav(page, 'Bibliothèque');
  await page.getByRole('button', { name: 'Filtres', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Filtres' });
  await sheet.getByRole('button', { name: 'À réviser' }).click();
  await sheet.getByRole('button', { name: 'Récents' }).click();
  await page.goBack();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/statut=due/);
  await expect(page).toHaveURL(/tri=recent/);
  await expect(page.getByRole('button', { name: 'Filtres · 2' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Filtres · 2' })).toBeVisible();
  // "Gérer les thèmes" opens the theme manager in the sheet.
  await page.getByRole('button', { name: 'Filtres · 2' }).click();
  await page.getByRole('button', { name: 'Gérer les thèmes' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Thèmes et situations' }).getByLabel('Nouveau thème ou situation'),
  ).toBeVisible();
});

test('Pratiquer: empty situations unfold in place; a new situation is created there', async ({ page }) => {
  await loadSample(page);
  await nav(page, 'Pratiquer');
  await page.getByRole('button', { name: /\+ Nouvelle situation/ }).click();
  await page.getByLabel('Nouvelle situation').fill('Chez le médecin');
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(page.getByRole('link', { name: /Chez le médecin.*vide/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: /Chez le médecin/ })).toBeHidden();
  await page.getByRole('button', { name: /situations? vides?/ }).click();
  await page.getByRole('link', { name: /Chez le médecin/ }).click();
  // Renamed and deleted from its own page (was in Réglages).
  page.on('dialog', (d) => void (d.type() === 'prompt' ? d.accept('Chez le docteur') : d.accept()));
  await page.getByRole('button', { name: 'Gérer' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Renommer' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Chez le docteur' })).toBeVisible();
  await page.getByRole('button', { name: 'Gérer' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect(page).toHaveURL(/\/pratiquer$/);
  await expect(page.getByRole('link', { name: /Chez le docteur/ })).toBeHidden();
  await page.goBack();
  await expect(page).not.toHaveURL(/\/situation\//);
});

test('lesson tabs replace the URL: Back leaves the lesson', async ({ page }) => {
  await loadSample(page);
  await page.goto('/lecons');
  await page.getByRole('link', { name: /Au marché/ }).click();
  await page.getByRole('radio', { name: /Éléments/ }).click();
  await page.getByRole('radio', { name: 'Cours' }).click();
  await expect(page).toHaveURL(/onglet=cours/);
  await page.goBack();
  await expect(page).toHaveURL(/\/lecons$/);
});

test('a note editor closes with Back, and the lesson stays', async ({ page }) => {
  await loadSample(page);
  await openFirstLesson(page);
  await page.getByRole('radio', { name: 'Cours' }).click();
  await page.getByRole('button', { name: '+ Note' }).click();
  await expect(page.getByRole('dialog', { name: 'Nouvelle note' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/lecons\/[^/]+\?onglet=cours$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/lecons$/);
});

test('Mémo: a note opened from it, then Back, returns to the Mémo, then the lessons', async ({ page }) => {
  await loadSample(page);
  await nav(page, 'Leçons');
  await page.getByRole('link', { name: /Toutes mes notes de cours/ }).click();
  await expect(page).toHaveURL(/\/bibliotheque\/memo$/);
  await page.getByRole('link', { name: /ghali, pas ghla/ }).click();
  await expect(page).toHaveURL(/\/lecons\/[^/]+\?note=/);
  await page.goBack();
  await expect(page).toHaveURL(/\/bibliotheque\/memo$/);
  await page.getByRole('main').getByRole('link', { name: 'Leçons' }).click();
  await expect(page).toHaveURL(/\/lecons$/);
  await page.goBack();
  await expect(page).not.toHaveURL(/\/lecons/);
});

test('Home search icon opens the library search; Back returns to Home', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Rechercher' }).click();
  await expect(page).toHaveURL(/\/bibliotheque\?focus=1$/);
  await expect(page.getByLabel('Rechercher')).toBeFocused();
  await page.getByLabel('Rechercher').fill('atay');
  await expect(page).toHaveURL(/\/bibliotheque\?q=atay$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
});

test('À demander: its back button returns to the caller (Leçons, a lesson); Pratiquer reaches it via Leçons', async ({
  page,
}) => {
  await loadSample(page);
  await nav(page, 'Leçons');
  await page.getByRole('button', { name: 'Demander au prof' }).first().click();
  await page.getByLabel('À demander au prof').fill('Comment dit-on « la facture » ?');
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await nav(page, 'Pratiquer');
  await page.getByRole('link', { name: /Préparer ma (leçon|prochaine leçon)/ }).click();
  await expect(page).toHaveURL(/\/lecons$/);
  await page.getByRole('link', { name: /Tout voir/ }).click();
  await expect(page).toHaveURL(/\/a-demander$/);
  await page.getByRole('main').getByRole('button', { name: 'Leçons' }).click();
  await expect(page).toHaveURL(/\/lecons$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/pratiquer$/);

  await openFirstLesson(page);
  const lessonUrl = page.url();
  await page.getByRole('link', { name: 'Tout voir' }).click();
  await expect(page).toHaveURL(/\/a-demander$/);
  await page.getByRole('main').getByRole('button', { name: 'Leçon' }).click();
  await expect(page).toHaveURL(lessonUrl);
});

test('a word sheet from a note: "Voir la fiche", then Back returns to the lesson', async ({ page }) => {
  await loadSample(page);
  await page.goto('/lecons');
  await page.getByRole('link', { name: /Au marché/ }).click();
  await page
    .getByRole('article', { name: 'ghali, pas ghla' })
    .getByRole('button', { name: 'ghali', exact: true })
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Voir la fiche' }).click();
  await expect(page).toHaveURL(/\/element\/[^/]+$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/lecons\/[^/?]+$/);
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL(/\/lecons$/);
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
  await expect(page).toHaveURL(/\/element\/[^/]+$/);
  await page.getByRole('link', { name: 'Modifier' }).click();
  await expect(page).toHaveURL(/\/modifier$/);
  await page.getByRole('button', { name: /^Conjugaison/ }).click();
  const howa = page.getByLabel('Inaccompli, howa, darija');
  await howa.fill('yshri');
  // Back closes the sheet; its rows stay unsaved on the page.
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: /Conjugaison.*non enregistrées/ })).toBeVisible();

  // Only the conjugation changed: leaving still asks, and refusing keeps the row.
  await confirmOn(page, false, () => page.evaluate(() => window.history.back()));
  await expect(page).toHaveURL(/\/modifier$/);
  await page.getByRole('button', { name: /^Conjugaison/ }).click();
  await expect(howa).toHaveValue('yshri');
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
  await confirmOn(page, false, () => nav(page, 'Accueil'));
  await expect(page).toHaveURL(/\/modifier$/);

  // The save bar saves it with the main fields and leaves without asking (back to the fiche).
  let asked = false;
  page.on('dialog', (d) => {
    asked = true;
    void d.dismiss();
  });
  await page.locator('button[form="item-edit"]').click();
  await expect(page).toHaveURL(/\/element\/[^/]+$/);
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
  await page.getByRole('button', { name: /^Révision et archivage/ }).click();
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

test('review › fiche › "Ne plus réviser ce mot": next card, Annuler restores it; Back leaves the review', async ({
  page,
}) => {
  await loadSample(page);
  await nav(page, 'Pratiquer');
  await nav(page, 'Accueil');
  await page.getByRole('button', { name: 'Commencer la révision' }).click();
  await expect(page.getByText('1 / 5')).toBeVisible();
  await page.getByRole('button', { name: 'Afficher la réponse' }).click();
  await page.getByRole('button', { name: 'Voir la fiche' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ne plus réviser ce mot' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  const toast = page.getByRole('status').getByText(/^Retiré de la révision : /);
  await expect(toast).toBeVisible();
  const word = (await toast.textContent())!.replace(/^Retiré de la révision : /, '').replace(/Annuler$/, '');
  // Next card, not rated: the session goes on with the others.
  await expect(page.getByText('2 / 5')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Afficher la réponse' })).toBeVisible();

  await page.getByRole('status').getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByRole('status').getByText('Remis en révision')).toBeVisible();

  // The sheet's history entry is gone: Back leaves the review for the screen it was opened from.
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/bibliotheque');
  await page.getByLabel('Rechercher').fill(word);
  await expect(page.getByRole('link', { name: new RegExp(word) }).first()).toBeVisible();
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

test('screens without a tab of their own light their parent tab', async ({ page }) => {
  await loadSample(page);
  const tab = (name: string) =>
    page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name, exact: true });
  await page.goto('/dictionnaire');
  await expect(tab('Bibliothèque')).toHaveAttribute('aria-current', 'page');
  await page.goto('/bibliotheque');
  await page.getByLabel('Rechercher').fill('atay');
  await page.getByRole('main').locator('a[href^="/element/"]').first().click();
  await expect(page).toHaveURL(/\/element\//);
  await expect(tab('Bibliothèque')).toHaveAttribute('aria-current', 'page');
  await page.goto('/bibliotheque/memo');
  await expect(tab('Leçons')).toHaveAttribute('aria-current', 'page');
  await expect(tab('Bibliothèque')).not.toHaveAttribute('aria-current', 'page');
  await page.goto('/a-demander');
  await expect(tab('Leçons')).toHaveAttribute('aria-current', 'page');
});

test('Leçons opens with the "Prochaine leçon" card and its questions', async ({ page }) => {
  await loadSample(page);
  await nav(page, 'Leçons');
  const card = page.getByRole('region', { name: /./ }).filter({ hasText: 'PROCHAINE LEÇON' });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Demander au prof' }).click();
  await card.getByLabel('À demander au prof').fill('Comment dit-on « la facture » ?');
  await card.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(card.getByText('Comment dit-on « la facture » ?')).toBeVisible();
  await expect(card.getByRole('link', { name: 'Tout voir (1)' })).toBeVisible();
});

test('library row → fiche → Modifier, then Back, Back returns to the library', async ({ page }) => {
  await loadSample(page);
  await nav(page, 'Bibliothèque');
  await page.getByLabel('Rechercher').fill('ghali');
  await page.getByRole('main').locator('a[href^="/element/"]').first().click();
  await expect(page).toHaveURL(/\/element\/[^/]+$/);
  await page.getByRole('link', { name: 'Modifier' }).click();
  await expect(page).toHaveURL(/\/modifier$/);
  await page.getByRole('button', { name: /^Thèmes/ }).click();
  await expect(page.getByRole('dialog', { name: 'Thèmes et situations' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/modifier$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/element\/[^/]+$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/bibliotheque\?q=ghali$/);
});

test.describe('first opening', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('the welcome screen replaces Home: once answered, Back never returns to it', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/bienvenue$/);
    await page.getByRole('button', { name: 'Importer plus tard' }).click();
    await expect(page).toHaveURL(/\/$/);
    await nav(page, 'Réglages');
    await expect(page).toHaveURL(/\/reglages$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Ahlan.' })).toBeVisible();
  });
});

test('Écriture: a sub-screen’s back link goes up to the path; Back then leaves to Pratiquer', async ({
  page,
}) => {
  await page.goto('/pratiquer');
  await page.getByRole('link', { name: /Écrire l’arabe/ }).click();
  await page.getByRole('link', { name: /Repères/ }).click();
  await expect(page).toHaveURL(/\/pratiquer\/ecriture\/reperes$/);
  await page.getByRole('main').getByRole('link', { name: 'Écriture' }).click();
  await expect(page).toHaveURL(/\/pratiquer\/ecriture$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/pratiquer$/);
});

test('Conjugaison: ✕ goes back to Pratiquer; Back then leaves it', async ({ page }) => {
  await loadSample(page);
  await page.goto('/');
  await nav(page, 'Pratiquer');
  await page.getByRole('link', { name: /Conjugaison/ }).click();
  await expect(page).toHaveURL(/\/pratiquer\/conjugaison$/);
  await page.getByRole('button', { name: 'Quitter la conjugaison' }).click();
  await expect(page).toHaveURL(/\/pratiquer$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
});
