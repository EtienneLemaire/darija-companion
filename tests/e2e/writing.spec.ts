import { expect, test, type Page } from '@playwright/test';

// Écriture: Pratiquer → Écrire l'arabe → discover a letter → three tries → next; Faire le point → dictation;
// the dot quiz and the first words. Progress is in localStorage, so each test starts from a fresh page.

async function scribble(page: Page) {
  const pad = page.getByRole('img', { name: /Zone d’écriture/ });
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.6, { steps: 5 });
  await page.mouse.up();
}

async function tryOnce(page: Page, ok: boolean) {
  await scribble(page);
  await page.getByRole('button', { name: 'Comparer au modèle' }).click();
  await page.getByRole('button', { name: ok ? 'Ça va' : 'À refaire' }).click();
}

test('the path: discover alif, three tries lower the help, then the next letter', async ({ page }) => {
  await page.goto('/pratiquer');
  await page.getByRole('link', { name: /Écrire l’arabe/ }).click();
  await expect(page).toHaveURL(/\/pratiquer\/ecriture$/);
  await expect(page.getByText('ÉTAPE 1 SUR 7')).toBeVisible();

  await page.getByRole('link', { name: /Continuer avec/ }).click();
  await expect(page).toHaveURL(/\/lettre\/alif$/);
  await expect(page.getByRole('heading', { name: 'alif' })).toBeVisible();
  await expect(page.getByText('L’ordre des traits')).toBeVisible();

  await page.getByRole('link', { name: /M’exercer à écrire/ }).click();
  await expect(page.getByText('Essai 1 sur 3')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Guidé' })).toHaveAttribute('aria-checked', 'true');
  await tryOnce(page, true);
  await tryOnce(page, true);
  await expect(page.getByText(/on passe en mode copie/)).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Copie' })).toHaveAttribute('aria-checked', 'true');
  await tryOnce(page, false);
  await expect(page.getByText('Fini pour aujourd’hui')).toBeVisible();

  // The next letter of the step is discovered next; Back to the path shows the letter started.
  await page.getByRole('link', { name: /Lettre suivante/ }).click();
  await expect(page).toHaveURL(/\/lettre\/dal$/);
  await page.getByRole('main').getByRole('link', { name: 'Écriture' }).click();
  await expect(page).toHaveURL(/\/pratiquer\/ecriture$/);
  await expect(page.getByText('en mode copie')).toBeVisible();
});

test('Faire le point: a dictation validates a group, the path moves on; then Back', async ({ page }) => {
  await page.goto('/pratiquer/ecriture');
  await page.getByRole('link', { name: /Tu connais déjà des lettres/ }).click();
  await page.getByRole('button', { name: /Étape 1/ }).click();
  await expect(page.getByText('1 groupe à vérifier')).toBeVisible();
  await page.getByRole('link', { name: 'Commencer la dictée' }).click();
  await expect(page.getByText('Lettre 1 sur 2')).toBeVisible();
  await tryOnce(page, true);
  await tryOnce(page, true);
  await expect(page.getByText('Étape validée : 1.')).toBeVisible();
  await page.getByRole('link', { name: 'Voir mon parcours' }).click();
  await expect(page.getByText('ÉTAPE 2 SUR 7')).toBeVisible();

  // Step 1 is done: its row opens its words.
  await page.getByRole('link', { name: /Acquis/ }).click();
  await expect(page).toHaveURL(/\/mots\?etape=1$/);
  await expect(page.getByRole('heading', { name: 'dar', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/pratiquer\/ecriture$/);
});

test('reconnaître les points, then the first words with the short vowel not written', async ({ page }) => {
  // Steps 1 and 2 learnt: the words only use learnt letters.
  await page.addInitScript(() => {
    const ids = ['alif', 'dal', 'dhal', 'ra', 'zay', 'waw', 'ba', 'ta', 'nun', 'ya', 'tha'];
    const lp = { level: 'memoire', streak: 0, lastAt: 0, learntAt: 0, reviewStep: 1, dueAt: 9e15 };
    if (!localStorage.getItem('darija.writing.v1'))
      localStorage.setItem(
        'darija.writing.v1',
        JSON.stringify({ letters: Object.fromEntries(ids.map((id) => [id, lp])) }),
      );
  });
  await page.goto('/pratiquer/ecriture/points?etape=2');
  await expect(page.getByText('Question 1 sur 5')).toBeVisible();
  for (let i = 0; i < 5; i++) {
    await page.getByRole('group', { name: 'Choisis la lettre' }).getByRole('button').first().click();
    await expect(page.getByText(/c’est/)).toBeVisible();
    await page.getByRole('button', { name: 'Suivant' }).click();
  }
  await expect(page.getByText(/sur 5 reconnues/)).toBeVisible();
  await page.getByRole('link', { name: 'Écrire tes premiers mots' }).click();
  await expect(page.getByRole('heading', { name: 'bant', exact: true })).toBeVisible();
  await expect(page.getByText('Le a est une voyelle courte')).toBeVisible();
  await tryOnce(page, true);
  await page.getByRole('button', { name: /bab/ }).click();
  await expect(page.getByRole('heading', { name: 'bab', exact: true })).toBeVisible();
});

test('the first words never use a letter not learnt yet', async ({ page }) => {
  // Nothing learnt: step 2's page has no word to offer.
  await page.goto('/pratiquer/ecriture/mots?etape=2');
  await expect(page.getByText('Pas encore de mot à écrire avec ces lettres')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'bant', exact: true })).toHaveCount(0);
});

test('Repères', async ({ page }) => {
  await page.goto('/pratiquer/ecriture/reperes');
  await expect(page.getByText('Tu entends b-a-n-t')).toBeVisible();
  await expect(page.getByText('l’article al-')).toBeVisible();
});
