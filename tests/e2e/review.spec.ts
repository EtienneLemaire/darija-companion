import { expect, test } from '@playwright/test';
import { finishSession, loadSample } from './helpers';

// Journey B (spec §12): daily review.
test('daily review: reveal, "Je ne sais pas", ratings, resume after reload, summary', async ({ page }) => {
  await loadSample(page);

  await page.goto('/');
  const main = page.getByRole('main');
  await expect(main.getByText('5 cartes', { exact: true })).toBeVisible();
  await expect(main.getByText(/Environ 3 minutes · dont 5 nouvelles/)).toBeVisible();
  await page.getByRole('button', { name: 'Commencer la révision' }).click();

  // No navigation bar in a session; progress "1 / 5".
  await expect(page.getByText('1 / 5')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeHidden();
  await expect(page.getByText('Dis-le à voix haute')).toBeVisible();

  // "Je ne sais pas": shows the answer, then "Continuer" re-queues the card at the end.
  await page.getByRole('button', { name: 'Je ne sais pas' }).click();
  await expect(page.getByRole('button', { name: /^Su$/ })).toBeHidden();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByText('2 / 6')).toBeVisible();

  // Three plain self-ratings, no interval shown.
  await page.getByRole('button', { name: 'Afficher la réponse' }).click();
  await expect(page.getByRole('button', { name: 'Oublié' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hésité' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Facile' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Su', exact: true }).click();
  await expect(page.getByText('3 / 6')).toBeVisible();

  // The app is killed mid-session: ratings are saved, the session resumes where it stopped.
  await page.reload();
  await expect(page.getByText('3 / 6')).toBeVisible();

  await finishSession(page);
  await expect(page.getByText('Révision du jour', { exact: true })).toBeVisible();
  await expect(page.getByText('5 cartes · 1 min')).toBeVisible();
  const tiles = page.getByRole('main');
  await expect(tiles.getByText('Su', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'À retravailler' })).toBeVisible();
  // New cards are never added automatically, only on request.
  await expect(page.getByRole('button', { name: 'Ajouter 5 nouvelles cartes' })).toBeVisible();
  await page.getByRole('button', { name: 'Terminer' }).click();

  await expect(page.getByText('À jour', { exact: true })).toBeVisible();

  // The library shows review status dots.
  await page.goto('/bibliotheque');
  await expect(page.getByText('En apprentissage').first()).toBeVisible();
});

test('opt-in extra cards and the review status / reset on a fiche', async ({ page }) => {
  await loadSample(page);
  await page.goto('/revision');
  await finishSession(page);
  await page.getByRole('button', { name: 'Ajouter 5 nouvelles cartes' }).click();
  await expect(page.getByText('1 / 5')).toBeVisible();
  await page.getByRole('button', { name: 'Quitter la révision' }).click();
  await expect(page.getByText('Ahlan.')).toBeVisible();

  // A reviewed word: status callout, then reset.
  await page.goto('/bibliotheque?statut=learning');
  const first = page.getByRole('main').locator('a[href^="/element/"]').first();
  await first.click();
  // Plain text on the fiche; resetting is in Modifier (SIMPLIFICATION_PLAN.md §4.3).
  await expect(page.getByText(/^Révision : (demain|dans )/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Réinitialiser/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'Modifier' }).click();
  await page.getByRole('button', { name: /^Révision et archivage/ }).click();
  page.once('dialog', (d) => void d.accept());
  await page.getByRole('dialog').getByRole('button', { name: 'Réinitialiser la révision' }).click();
  await expect(page.getByRole('dialog').getByText('Révision : pas encore commencée')).toBeVisible();
});

test('read-only fiche in a drawer: after the reveal only, back closes it, summary rows open it', async ({
  page,
}) => {
  await loadSample(page);
  await page.goto('/revision');
  await expect(page.getByText('1 / 5')).toBeVisible();

  // Before the reveal the fiche would give the answer away.
  await expect(page.getByRole('button', { name: 'Voir la fiche' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Afficher la réponse' }).click();
  await page.getByRole('button', { name: 'Voir la fiche' }).click();

  const sheet = page.getByRole('dialog', { name: 'Fiche' });
  await expect(sheet).toBeVisible();
  // Read-only: no review schedule, no editing, but À demander stays.
  await expect(sheet.getByRole('button', { name: 'Réinitialiser' })).toHaveCount(0);
  await expect(sheet.getByRole('link', { name: 'Modifier' })).toHaveCount(0);
  // The AskBox closes the drawer (a verb's conjugation line may offer its own "Demander au prof").
  await sheet.getByRole('button', { name: 'Demander au prof' }).last().click();
  await expect(sheet.getByLabel('À demander au prof')).toHaveValue(/^« .+ » : $/);
  await sheet.getByLabel('À demander au prof').pressSequentially('masculin ou féminin ?');
  await sheet.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(page.getByText('Noté pour la prochaine leçon')).toBeVisible();

  // Back closes the drawer, not the session; the card is still waiting to be rated.
  await page.goBack();
  await expect(sheet).toBeHidden();
  await expect(page.getByText('1 / 5')).toBeVisible();
  await page.getByRole('button', { name: 'Su', exact: true }).click();
  await expect(page.getByText('2 / 5')).toBeVisible();

  await page.getByRole('button', { name: 'Je ne sais pas' }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await finishSession(page);
  await expect(page.getByRole('heading', { name: 'À retravailler' })).toBeVisible();
  await page
    .getByRole('main')
    .getByRole('button')
    .filter({ hasNotText: /Terminer|Ajouter/ })
    .first()
    .click();
  await expect(page.getByRole('dialog', { name: 'Fiche' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
  await expect(page.getByText('Séance terminée')).toBeVisible();
});

// REVIEW_V4_PLAN.md §2: "Dans une phrase", a sentence linked to the word, after the reveal only.
test('"Dans une phrase": a linked sentence after the reveal, none for an unlinked word', async ({ page }) => {
  test.setTimeout(90_000);
  await loadSample(page);
  await page.goto('/revision');
  const reveal = page.getByRole('button', { name: 'Afficher la réponse' });
  const more = page.getByRole('button', { name: /^Ajouter \d+ nouvelles? cartes?$/ });
  const su = page.getByRole('button', { name: 'Su', exact: true });
  const block = page.getByText('Dans une phrase', { exact: true });
  // Card order depends on ties between items added in the same millisecond: look for both cards.
  let flousSeen = false;
  let unlinkedSeen = false;
  for (let i = 0; i < 15 && !(flousSeen && unlinkedSeen); i++) {
    await expect(reveal.or(more)).toBeVisible();
    if (await more.isVisible()) {
      // The daily session is over: 5 more new cards (the extra session continues the split).
      await page.goto('/revision?nouvelles=5');
      continue;
    }
    await expect(block).toHaveCount(0);
    const flous = await page.getByText("l'argent", { exact: true }).isVisible();
    const unlinked = await page.getByText(/^(bon marché|les légumes|la monnaie)$/).isVisible();
    await reveal.click();
    await expect(su).toBeVisible();
    if (flous) {
      await expect(block).toBeVisible();
      await expect(page.getByText('Ma 3ndich l-flous.', { exact: true })).toBeVisible();
      await expect(page.getByText("Je n'ai pas d'argent.", { exact: true })).toBeVisible();
      flousSeen = true;
    } else if (unlinked) {
      await expect(block).toHaveCount(0);
      unlinkedSeen = true;
    }
    await su.click();
    await expect(su).toBeHidden();
  }
  expect(flousSeen).toBe(true);
  expect(unlinkedSeen).toBe(true);
});
