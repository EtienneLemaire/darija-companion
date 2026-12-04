import { expect, test } from '@playwright/test';
import { finishSession, loadSample } from './helpers';

// Journey C (spec §12): prepare for a situation.
test('prepare a situation: words, sentences, questions, test, note what is missing', async ({ page }) => {
  await loadSample(page);

  // 1–2. Open Practise, choose "Au café".
  await page.goto('/pratiquer');
  await page.getByRole('link', { name: /Au café/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Au café' })).toBeVisible();

  // 3. Words and verbs.
  await expect(page.getByRole('heading', { name: 'Mots' })).toBeVisible();
  await expect(page.getByRole('link', { name: /atay\s*le thé/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /bgha\s*vouloir/ })).toBeVisible();

  // 4. Useful sentences (teacher-verified) and questions you might hear, with an answer.
  await expect(page.getByRole('heading', { name: 'Phrases utiles' })).toBeVisible();
  await expect(page.getByText('Bghit wa7d atay, 3afak.')).toBeVisible();
  await expect(page.getByText('Vérifiée par le prof').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'À comprendre' })).toBeVisible();
  await expect(page.getByText('Shnou bghiti ?')).toBeVisible();
  await expect(page.getByRole('link', { name: /Réponse possible.*Bghit atay b n-na3na3/ })).toBeVisible();

  // 5. Test recall on this situation (practice mode: not-due cards don't move).
  await page.getByRole('link', { name: 'Me tester sur cette situation' }).click();
  await expect(page.getByText(/Entraînement · Au café/)).toBeVisible();
  await finishSession(page);
  await expect(page.getByText('Entraînement · Au café')).toBeVisible();
  await expect(page.getByRole('button', { name: /nouvelles cartes/ })).toBeHidden();
  await page.getByRole('button', { name: 'Terminer' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Au café' })).toBeVisible();

  // 6. Note a missing word for the next lesson.
  await page.getByRole('button', { name: 'Demander au prof' }).click();
  await page.getByLabel('À demander au prof').fill("Comment dit-on « l'addition » ?");
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Déjà noté' })).toBeVisible();

  // It shows on the latest lesson, where it will be asked.
  await page.goto('/lecons');
  await page.getByRole('link', { name: /Au café/ }).click();
  await expect(page.getByRole('heading', { name: 'À demander au prof' })).toBeVisible();
  await expect(page.getByText("Comment dit-on « l'addition » ?")).toBeVisible();
  await page.getByText("Comment dit-on « l'addition » ?").click();
  await expect(page.getByRole('heading', { name: 'À demander au prof' })).toBeHidden();

  // Practice did not consume the daily new cards.
  await page.goto('/');
  await expect(page.getByRole('main').getByText('5 cartes', { exact: true })).toBeVisible();
});

test('sentence builder: intention, assemble from known words, compare with saved examples', async ({
  page,
}) => {
  await loadSample(page);
  await page.goto('/pratiquer');
  await page.getByRole('link', { name: /Constructeur de phrases/ }).click();
  await page.getByRole('radio', { name: 'Je veux ___' }).click();
  await page.getByLabel('Chercher un mot ou un verbe').fill('atay');
  await page.getByRole('button', { name: '+ atay · le thé' }).click();
  await expect(page.getByText('Je veux le thé')).toBeVisible();
  // Typed, then completed with a known word.
  await page.getByLabel('Ma phrase').fill('bghit');
  await page.getByRole('button', { name: /Ajouter atay/ }).click();
  await expect(page.getByLabel('Ma phrase')).toHaveValue('bghit atay');
  await page.getByRole('button', { name: 'Voir les exemples enregistrés' }).click();
  await expect(page.getByText("Ta phrase n'est pas corrigée automatiquement")).toBeVisible();
  await expect(page.getByText('Bghit wa7d atay, 3afak.')).toBeVisible();
  await expect(page.getByText('avec « atay »').first()).toBeVisible();
  await page.getByRole('button', { name: 'Demander au prof de vérifier' }).click();
  await expect(page.getByText('Noté pour la prochaine leçon')).toBeVisible();
});
