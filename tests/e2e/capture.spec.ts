import { expect, test, type Page } from '@playwright/test';

// Journey A (spec §12): capture a weekly lesson on the phone.

async function createLesson(page: Page, title: string) {
  await page.goto('/lecons/nouvelle');
  await page.getByLabel('Titre').fill(title);
  await page.getByLabel('Référence (manuel, prof)').fill('Manuel p. 42–45');
  await page.getByRole('button', { name: 'Créer la leçon' }).click();
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
}

const sheet = (page: Page) => page.getByRole('dialog');

test('capture a lesson: words, duplicate warning, verb, sentence, search', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Aucune leçon')).toBeVisible();

  await createLesson(page, 'Au marché');
  await expect(page.getByText('LEÇON 01')).toBeVisible();

  // Word 1 — French + Darija, Enter saves and keeps the sheet open on a fresh form.
  await page.getByRole('button', { name: '+ Ajouter', exact: true }).click();
  await expect(sheet(page).getByRole('heading', { name: 'Nouveau mot' })).toBeVisible();
  await expect(sheet(page).getByRole('button', { name: /Leçon : Au marché/ })).toBeVisible();
  await page.getByLabel('Sens en français').fill('cher');
  await page.getByLabel('Sens en français').press('Enter');
  await expect(page.getByLabel('Darija (lettres latines)')).toBeFocused();
  await page.getByLabel('Darija (lettres latines)').fill('ghali');
  await page.getByLabel('Darija (lettres latines)').press('Enter');
  await expect(page.getByRole('status').getByText('Enregistré : cher')).toBeVisible();
  await expect(page.getByLabel('Sens en français')).toHaveValue('');
  await expect(page.getByLabel('Sens en français')).toBeFocused();

  // Word 2 — with Arabic and a theme, via the details section.
  await page.getByLabel('Sens en français').fill("l'argent");
  await page.getByLabel('Darija (lettres latines)').fill('l-flous');
  await sheet(page)
    .getByRole('button', { name: /Ajouter des détails/ })
    .click();
  await page.getByLabel('Écriture arabe').fill('الفلوس');
  await sheet(page).getByRole('button', { name: 'Courses et argent' }).click();
  await sheet(page).getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByLabel('Sens en français')).toHaveValue('');
  // The theme stays picked for the next word of the lesson.
  await expect(sheet(page).getByRole('button', { name: 'Courses et argent' })).toHaveAttribute('aria-pressed', 'true');
  await sheet(page).getByRole('button', { name: 'Courses et argent' }).click();

  // Duplicate check: same Darija with spelling noise → advisory callout, nothing overwritten.
  await page.getByLabel('Sens en français').fill('la thune');
  await page.getByLabel('Darija (lettres latines)').fill('L flous');
  const callout = sheet(page).getByText('Déjà dans ta bibliothèque');
  await expect(callout).toBeVisible();
  await expect(sheet(page).getByText(/déjà dans cette leçon/)).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Créer quand même' }).click();
  await expect(callout).toBeHidden();
  await sheet(page).getByRole('button', { name: 'Fermer' }).click();
  await expect(sheet(page)).toBeHidden();

  // The unfinished draft is offered again.
  await page.getByRole('button', { name: '+ Ajouter', exact: true }).click();
  await expect(sheet(page).getByText('Brouillon restauré.')).toBeVisible();
  await expect(page.getByLabel('Darija (lettres latines)')).toHaveValue('L flous');
  await sheet(page).getByRole('button', { name: 'Effacer' }).click();
  await expect(page.getByLabel('Darija (lettres latines)')).toHaveValue('');
  await sheet(page).getByRole('button', { name: 'Fermer' }).click();

  // Verb with two taught forms: the learner picks Verbe (never inferred).
  await page.getByRole('button', { name: '+ Ajouter', exact: true }).click();
  await expect(sheet(page).getByRole('heading', { name: 'Nouveau mot' })).toBeVisible();
  await sheet(page).getByRole('radio', { name: 'Verbe', exact: true }).click();
  await expect(sheet(page).getByRole('heading', { name: 'Nouveau verbe' })).toBeVisible();
  await expect(page.getByLabel('Muḍāriʿ (il …)')).toBeVisible();
  await page.getByLabel('Sens en français').fill('vouloir');
  await page.getByLabel('Darija (lettres latines)').fill('bgha');
  await sheet(page)
    .getByRole('button', { name: /Ajouter des détails/ })
    .click();
  await page.getByLabel('Inaccompli, ana, darija').fill('kanbghi');
  await sheet(page).getByRole('radio', { name: 'Accompli', exact: true }).click();
  await page.getByLabel('Accompli, ana, darija').fill('bghit');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByRole('status').getByText('Enregistré : vouloir')).toBeVisible();
  // The picked type stays for the next one in this sheet.
  await expect(sheet(page).getByRole('heading', { name: 'Nouveau verbe' })).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Fermer' }).click();

  // Sentence linked to a word: inferred from the final "!".
  await page.getByRole('button', { name: '+ Ajouter', exact: true }).click();
  await page.getByLabel('Sens en français').fill("C'est trop cher !");
  await expect(sheet(page).getByRole('heading', { name: 'Nouvelle phrase' })).toBeVisible();
  await page.getByLabel('Darija (lettres latines)').fill('Ghali bzzaf !');
  await sheet(page)
    .getByRole('button', { name: /Ajouter des détails/ })
    .click();
  await page.getByLabel('Chercher un mot ou un verbe à lier').fill('ghal');
  await sheet(page).getByRole('button', { name: '+ ghali · cher' }).click();
  await page.getByText('Vérifiée par le prof').click();
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByRole('status').getByText("Enregistré : C'est trop cher !")).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Fermer' }).click();

  // Lesson list: 4 items, incompleteness chips; no type chips on a short lesson (under 12 items).
  await expect(page.getByRole('radio', { name: 'Éléments · 4' })).toBeChecked();
  await expect(page.getByRole('group', { name: "Type d'élément" })).toBeHidden();
  await expect(page.getByText('+ arabe')).toHaveCount(3);
  await expect(page.getByRole('link', { name: /bgha/ })).toBeVisible();

  // Fiche verbe shows only the entered forms.
  await page.getByRole('link', { name: /bgha/ }).click();
  await expect(page.getByText('kanbghi')).toBeVisible();
  await expect(page.getByText('non saisi')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ajouter une forme' })).toBeVisible();

  // Library search tolerates hyphens, accents and Arabic.
  await page.goto('/bibliotheque');
  await page.getByLabel('Rechercher').fill('lflous');
  await expect(page.getByRole('link', { name: /l-flous/ })).toBeVisible();
  await page.getByLabel('Rechercher').fill('الفلوس');
  await expect(page.getByRole('link', { name: /l-flous/ })).toBeVisible();

  // Data survives a reload; Home shows the lesson.
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Au marché.*éléments/ })).toContainText(
    '4 éléments · 3 à compléter',
  );
  await expect(page.getByRole('main').getByText('4 cartes', { exact: true })).toBeVisible();
});

test('home quick add files into the current lesson; lesson delete keeps items', async ({ page }) => {
  await createLesson(page, 'Au café');
  await page.goto('/');
  await page.getByRole('button', { name: '+ Ajouter un mot' }).click();
  await expect(sheet(page).getByRole('button', { name: /Leçon : Au café/ })).toBeVisible();
  await page.getByLabel('Sens en français').fill('le thé');
  await page.getByLabel('Darija (lettres latines)').fill('atay');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByRole('status').getByText('Enregistré : le thé')).toBeVisible();
  await sheet(page).getByRole('button', { name: 'Fermer' }).click();

  await page.getByRole('link', { name: /Au café.*élément/ }).click();
  await expect(page.getByRole('link', { name: /atay/ })).toBeVisible();
  // The current lesson is inferred from the dates: no status to set (SIMPLIFICATION_PLAN.md §3.2).
  await expect(page.getByText('En cours', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Modifier' }).click();
  await expect(page.getByText('Statut', { exact: true })).toBeHidden();
  page.once('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'Supprimer la leçon' }).click();
  await expect(page.getByText('Aucune leçon')).toBeVisible();

  await page.goto('/bibliotheque');
  await expect(page.getByRole('link', { name: /atay/ })).toBeVisible();
});
