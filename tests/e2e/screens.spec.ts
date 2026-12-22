import { expect, test } from '@playwright/test';

// Visual check against the Claude Design screens: loads the dev sample data and screenshots
// each designed screen (written to test-results/screens/). Run with: npx playwright test screens
test('screenshots of the designed screens with sample data', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/reglages');
  await page.getByRole('button', { name: "Charger les données d'exemple" }).click();
  await expect(page.getByText('Données d’exemple chargées')).toBeVisible();

  const shot = async (name: string) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `test-results/screens/${name}.png`, fullPage: true });
  };

  await page.goto('/');
  await expect(page.getByText('Ahlan.')).toBeVisible();
  await shot('01-accueil');

  await page.goto('/lecons');
  await shot('02-lecons');
  await page.getByRole('link', { name: /Au marché/ }).click();
  await expect(page.getByText('LEÇON 08')).toBeVisible();
  await shot('03-lecon');
  await page.getByRole('button', { name: '+ Note' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Grammaire' }).click();
  await page.getByRole('dialog').getByLabel('Texte').fill('[bshhal] veut dire « combien ».');
  await shot('03c-nouvelle-note');
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
  await page.evaluate(() => localStorage.removeItem('darija.noteDraft'));
  await page
    .getByRole('article', { name: 'ghali, pas ghla' })
    .getByRole('button', { name: 'ghla', exact: true })
    .click();
  await shot('03d-mot-dans-une-note');
  await page.getByRole('dialog').getByRole('button', { name: 'Plus tard' }).click();
  await page.getByRole('radio', { name: /Éléments/ }).click();
  await shot('03b-lecon-elements');
  await page.goto('/bibliotheque/memo');
  await shot('05b-memo');
  await page.goto('/lecons');
  await page.getByRole('link', { name: /Au marché/ }).click();

  await page.getByRole('button', { name: '+ Ajouter', exact: true }).click();
  await page.getByLabel('Sens en français').fill("l'argent");
  await page.getByLabel('Darija (lettres latines)').fill('flous');
  await page.getByRole('button', { name: /Ajouter des détails/ }).click();
  await expect(page.getByText('Déjà dans ta bibliothèque')).toBeVisible();
  await shot('04-ajout-rapide');
  await page.getByRole('button', { name: 'Fermer' }).click();

  await page.goto('/bibliotheque');
  await shot('05-bibliotheque');

  await page.getByLabel('Rechercher').fill('lflous');
  await page
    .getByRole('link', { name: /l-flous/ })
    .first()
    .click();
  await shot('06-fiche-mot');

  await page.goto('/bibliotheque');
  await page.getByRole('button', { name: /^Verbes · / }).click();
  await page.getByRole('link', { name: /bgha/ }).click();
  await shot('07-fiche-verbe');
  await page.getByRole('radio', { name: 'Accompli', exact: true }).click();
  await shot('07b-fiche-verbe-accompli');

  await page.goto('/pratiquer');
  await page.getByRole('link', { name: 'Au café' }).click();
  await shot('08-situation');

  await page.goto('/revision');
  await expect(page.getByText('1 / 5')).toBeVisible();
  await shot('11-revision-question');
  await page.getByRole('button', { name: 'Afficher la réponse' }).click();
  await expect(page.getByRole('button', { name: 'Su', exact: true })).toBeVisible();
  await shot('12-revision-reponse');
  await page.getByRole('button', { name: 'Voir la fiche' }).click();
  await expect(page.getByRole('dialog', { name: 'Fiche' })).toBeVisible();
  await shot('12b-revision-fiche');
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
  await page.getByRole('button', { name: 'Hésité', exact: true }).click();

  // Review v2 (REVIEW_V2_PLAN.md): question with the field, compared answer, hint. The sample's first
  // new cards are French → Darija (their Darija → French card is learnt).
  const typed = page.getByLabel('Ta réponse en darija');
  await expect(typed).toBeVisible();
  await shot('11b-revision-champ');
  await typed.fill('flus');
  await page.getByRole('button', { name: 'Afficher la réponse' }).click();
  await expect(page.getByTestId('answer-tiles')).toBeVisible();
  await shot('12c-revision-comparee');
  await page.getByRole('button', { name: /^Oublié/ }).click();
  await page.getByRole('button', { name: 'Indice', exact: true }).click();
  await shot('11c-revision-indice');
  await page.getByRole('button', { name: 'Afficher la réponse' }).click();
  await shot('12d-revision-indice-reponse');
  await page.getByRole('button', { name: 'Hésité (avec indice)' }).click();
  const summary = page.getByRole('heading', { name: 'Séance terminée' });
  for (let i = 0; i < 6 && !(await summary.isVisible()); i++) {
    await page.getByRole('button', { name: 'Afficher la réponse' }).click();
    await page.getByRole('button', { name: 'Su', exact: true }).click();
    await page.waitForTimeout(200);
  }
  await expect(summary).toBeVisible();
  await shot('13-fin-de-seance');
  await page.getByRole('button', { name: 'Terminer' }).click();

  await page.goto('/bibliotheque');
  await page.getByLabel('Rechercher').fill('ghali');
  await page.getByRole('link', { name: /ghali/ }).first().click();
  await page.getByRole('link', { name: 'Modifier' }).click();
  await shot('14-modifier');
  await page.getByRole('button', { name: /^Thèmes/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/screens/14c-modifier-themes.png' });
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
  await page.getByLabel('Notes du prof').fill('ghalia au féminin');
  await expect(page.getByText('Modifications non enregistrées')).toBeVisible();
  await page.screenshot({ path: 'test-results/screens/14b-modifier-non-enregistre.png' });

  await page.goto('/pratiquer');
  await shot('15-pratiquer');

  // A card that resists: the seeded `daba` card comes due in a month.
  await page.clock.setFixedTime(new Date(Date.now() + 31 * 86_400_000));
  await page.goto('/revision');
  const leech = page.getByRole('heading', { name: 'Cette carte résiste' });
  for (let i = 0; i < 20 && !(await leech.isVisible()); i++) {
    await expect(page.getByRole('button', { name: 'Afficher la réponse' })).toBeVisible();
    if (await page.getByText('maintenant', { exact: true }).isVisible()) {
      await page.getByRole('button', { name: 'Je ne sais pas' }).click();
      await page.getByRole('button', { name: 'Continuer', exact: true }).click();
    } else {
      await page.getByRole('button', { name: 'Afficher la réponse' }).click();
      await page.getByRole('button', { name: 'Su', exact: true }).click();
    }
    await page.waitForTimeout(200);
  }
  await expect(leech).toBeVisible();
  await shot('12e-carte-qui-resiste');
  await page.getByRole('button', { name: 'Continuer', exact: true }).click();
  await page.goto('/pratiquer');
  await expect(page.getByText(/oubliée ou hésitée/)).toBeVisible();
  await shot('15b-pratiquer-avant-la-lecon');
  await page.goto('/pratiquer/constructeur');
  // Searched: the suggested chips put reviewed words first, and atay may not be among them.
  await page.getByLabel('Chercher un mot ou un verbe').fill('atay');
  await page.getByRole('button', { name: '+ atay · le thé' }).click();
  await expect(page.getByText('Je veux le thé')).toBeVisible();
  await page.getByRole('button', { name: 'Voir les exemples enregistrés' }).click();
  await shot('16-constructeur');
  await page.goto('/pratiquer/conjugaison');
  await expect(page.getByText('vouloir')).toBeVisible();
  await shot('16b-conjugaison');
  await page.getByLabel('Ta réponse en darija').fill('bghit');
  await page.getByRole('button', { name: 'Afficher la réponse' }).click();
  await shot('16c-conjugaison-reponse');
  await page.getByRole('button', { name: /^Hésité/ }).click();
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: 'Afficher la réponse' }).click();
    await page.getByRole('button', { name: /^Su/ }).click();
  }
  await expect(page.getByRole('heading', { name: 'Série terminée' })).toBeVisible();
  await shot('16d-conjugaison-fin');

  await page.goto('/reglages');
  await shot('17-reglages');

  await page.goto('/pratiquer/alphabet');
  await shot('19-alphabet');
  await page.getByRole('radio', { name: 'Milieu' }).click();
  await shot('20-alphabet-milieu');
  await page.goto('/pratiquer/alphabet?lettre=ayn');
  await expect(page.getByRole('dialog', { name: 'ʿayn' })).toBeVisible();
  await page.waitForTimeout(400); // let the sheet finish rising
  await page.screenshot({ path: 'test-results/screens/21-alphabet-fiche.png' });

  await page.goto('/pratiquer/nombres');
  await shot('21b-nombres');
  await page.goto('/pratiquer/nombres?nombre=5');
  await expect(page.getByRole('dialog', { name: 'Nombre 5' })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/screens/21c-nombres-fiche.png' });
  await page.goto('/pratiquer/nombres/construire');
  await shot('21d-nombres-construire');

  // Dictionary (DICTIONARY_PLAN.md §7): empty, results, nothing found.
  await page.goto('/dictionnaire');
  await shot('22-dictionnaire');
  await page.goto('/dictionnaire?q=go');
  await expect(page.getByRole('article').first()).toBeVisible();
  await shot('23-dictionnaire-resultats');
  await page.goto('/dictionnaire?q=xyzzy');
  await expect(page.getByRole('heading', { name: 'Introuvable' })).toBeVisible();
  await shot('24-dictionnaire-pas-trouve');

  await page.goto('/dev/ui');
  await shot('09-galerie');
  // Recording states of the pronunciation field (AUDIO_PLAN.md §3.1), from the gallery.
  await page
    .locator('section', { has: page.getByRole('heading', { name: 'Prononciation (enregistrement)' }) })
    .screenshot({ path: 'test-results/screens/25-prononciation.png' });

  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto('/lecons');
  await shot('10-bureau');
  await page.goto('/bibliotheque');
  await page.getByRole('row', { name: /ghali/ }).click();
  await shot('18-bibliotheque-bureau');
  await page.goto('/pratiquer/alphabet');
  await shot('22-alphabet-bureau');
});
