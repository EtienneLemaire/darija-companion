import { expect, test, type Page } from '@playwright/test';
import { finishSession, loadSample } from './helpers';

// REVIEW_V2_PLAN.md §8: typed answer, hint, a card that resists, end of session, mistakes.

/**
 * The sample's first new cards, French → Darija: words whose Darija → French card is already learnt
 * (they come before words never seen).
 */
const SAMPLE: Record<string, string> = {
  "l'argent": 'l-flous',
  'la monnaie': 's-sarf',
  'les légumes': 'l-khodra',
  cher: 'ghali',
  'bon marché': 'rkhis',
};

const field = (page: Page) => page.getByLabel('Ta réponse en darija');

/**
 * Rate "Su" until a Français → Darija card (with the answer field) is on screen. Card order differs
 * between browsers: when the session ends first, ask for 5 more new cards.
 */
async function untilTypedCard(page: Page) {
  const reveal = page.getByRole('button', { name: 'Afficher la réponse' });
  const more = page.getByRole('button', { name: /^Ajouter \d+ nouvelles? cartes?$/ });
  for (let i = 0; i < 15; i++) {
    await expect(reveal.or(more)).toBeVisible();
    if (await more.isVisible()) {
      await more.click();
      continue;
    }
    if (await field(page).isVisible()) return;
    await reveal.click();
    await page.getByRole('button', { name: 'Su', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Su', exact: true })).toBeHidden();
  }
  throw new Error('No Français → Darija card');
}

/** The Darija answer of the French prompt on screen. */
async function expectedAnswer(page: Page): Promise<string> {
  for (const [french, darija] of Object.entries(SAMPLE))
    if (await page.getByText(french, { exact: true }).isVisible()) return darija;
  throw new Error('Unknown prompt');
}

test('typed answer: compared tiles, a suggested rating the learner can override', async ({ page }) => {
  await loadSample(page);
  await page.goto('/revision');
  await untilTypedCard(page);

  // Optional: the keyboard never opens by itself.
  await expect(field(page)).not.toBeFocused();
  await expect(page.getByText('Ou dis-le à voix haute, puis affiche la réponse.')).toBeVisible();

  const answer = await expectedAnswer(page);
  // One letter short: "Presque", ring on Hésité.
  await field(page).fill(answer.slice(0, -1));
  await field(page).press('Enter');
  await expect(page.getByTestId('answer-tiles')).toBeVisible();
  await expect(page.getByText('Presque : 1 lettre manquante')).toBeVisible();
  await expect(page.getByText('Suggestion entourée, à toi de choisir')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hésité (suggéré)' })).toBeVisible();

  // The learner still decides: Su works and the next card (or the summary) shows.
  await page.getByRole('button', { name: 'Su', exact: true }).click();
  await expect(page.getByTestId('answer-tiles')).toBeHidden();
  await expect(page.getByRole('button', { name: /^(Afficher la réponse|Terminer)$/ })).toBeVisible();

  // Something unrelated: "Pas tout à fait", Oublié suggested.
  await untilTypedCard(page);
  await field(page).fill('zzzz');
  await page.getByRole('button', { name: 'Afficher la réponse' }).click();
  await expect(page.getByText('Pas tout à fait')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Oublié (suggéré)' })).toBeVisible();
});

test('hint: first letter and length, then Su is greyed out', async ({ page }) => {
  await loadSample(page);
  await page.goto('/revision');
  await untilTypedCard(page);
  const answer = await expectedAnswer(page);

  await page.getByRole('button', { name: 'Indice', exact: true }).click();
  const pill = page.getByRole('note', { name: /^Indice : commence par / });
  await expect(pill).toBeVisible();
  // `l-flous` → `l-·····`: separators kept.
  await expect(pill).toContainText(answer[0] + answer.slice(1).replace(/[a-z0-9]/gi, '·'));
  await expect(page.getByRole('button', { name: 'Indice', exact: true })).toBeDisabled();

  await page.getByRole('button', { name: 'Afficher la réponse' }).click();
  await expect(page.getByText(/Tu as utilisé un indice/)).toBeVisible();
  const su = page.getByRole('button', { name: 'Su', exact: true });
  await expect(su).toHaveAttribute('aria-disabled', 'true');
  await su.click({ force: true });
  await expect(su).toBeVisible(); // ignored
  await page.getByRole('button', { name: 'Hésité (avec indice)' }).click();
  // Next card, or the summary when it was the last one.
  await expect(page.getByRole('button', { name: 'Hésité (avec indice)' })).toBeHidden();
});

test('a card that resists → Demander au prof → the question is on À demander', async ({ page }) => {
  await loadSample(page);
  // The seeded `daba` card (3 lapses) is due in a month.
  await page.clock.setFixedTime(new Date(Date.now() + 31 * 86_400_000));
  await page.goto('/revision');
  await expect(page.getByText('maintenant', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Je ne sais pas' }).click();
  await page.getByRole('button', { name: 'Continuer', exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Cette carte résiste' })).toBeVisible();
  await expect(page.getByText(/4 oublis depuis la Leçon 05/)).toBeVisible();
  await page.getByRole('button', { name: 'Demander au prof' }).click();
  await expect(page.getByText('Ajouté à « À demander »')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Afficher la réponse' })).toBeVisible();

  await page.goto('/a-demander');
  await expect(page.getByText(/daba \(دابا\) — maintenant : je n’arrive pas à la retenir/)).toBeVisible();
  await page.goto('/pratiquer');
  await expect(page.getByText(/1 question pour le prof, dont 1 carte qui résiste/)).toBeVisible();
});

test('a card that resists → Mettre en pause drops it from the session', async ({ page }) => {
  await loadSample(page);
  await page.clock.setFixedTime(new Date(Date.now() + 31 * 86_400_000));
  await page.goto('/revision');
  await expect(page.getByText('1 / 6')).toBeVisible();
  await page.getByRole('button', { name: 'Je ne sais pas' }).click();
  await page.getByRole('button', { name: 'Continuer', exact: true }).click();
  // Three choices in view; pausing is behind "Autres options".
  await expect(page.getByRole('heading', { name: 'Cette carte résiste' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Mettre en pause/ })).toBeHidden();
  await page.getByRole('button', { name: 'Autres options' }).click();
  await page.getByRole('button', { name: /Mettre en pause/ }).click();
  await expect(page.getByText(/En pause (jusqu’à|pour)/)).toBeVisible();
  // The "Oublié" copy put back at the end is gone: 6 cards, not 7.
  await expect(page.getByText('2 / 6')).toBeVisible();
});

test('summary: Su tile, Demain, 7 days, À demander → Noté', async ({ page }) => {
  await loadSample(page);
  await page.goto('/revision');
  await page.getByRole('button', { name: 'Afficher la réponse' }).click();
  await page.getByRole('button', { name: 'Hésité', exact: true }).click();
  await finishSession(page);

  const main = page.getByRole('main');
  await expect(main.getByText('Su', { exact: true })).toBeVisible();
  await expect(main.getByText('Demain')).toBeVisible();
  await expect(main.getByText(/\d+ cartes? · environ \d+ min/)).toBeVisible();
  await expect(main.getByText('Tes 7 derniers jours')).toBeVisible();
  await expect(main.getByText('1 jour sur 7. Un jour sauté ne casse rien.')).toBeVisible();

  const ask = main.getByRole('button', { name: /^Demander au prof : / });
  await expect(ask).toHaveCount(1);
  await ask.click();
  await expect(page.getByText('Ajouté à « À demander »')).toBeVisible();
  await expect(main.getByRole('button', { name: /^Noté : / })).toBeDisabled();
  await page.getByRole('button', { name: 'Terminer' }).click();
  await page.goto('/a-demander');
  await expect(page.getByText(/: à revoir avec toi$/)).toBeVisible();
});

test('Pratiquer › Revoir mes erreurs: dates unchanged, back on /pratiquer', async ({ page }) => {
  await loadSample(page);
  await page.goto('/pratiquer');
  await expect(page.getByText('Aucune erreur cette semaine.')).toBeVisible();

  await page.goto('/revision');
  await page.getByRole('button', { name: 'Afficher la réponse' }).click();
  await page.getByRole('button', { name: 'Oublié', exact: true }).click();
  await finishSession(page);
  await page.getByRole('button', { name: 'Terminer' }).click();

  await page.goto('/pratiquer');
  await expect(page.getByText(/^1 carte oubliée ou hésitée cette semaine/)).toBeVisible();
  await page.getByRole('link', { name: /Revoir mes erreurs/ }).click();
  await expect(page).toHaveURL(/\/revision\?erreurs/);
  await expect(page.getByText('Revoir mes erreurs — tes dates de révision ne changent pas.')).toBeVisible();
  await finishSession(page);
  await expect(page.getByText('Revoir mes erreurs', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /nouvelles cartes/ })).toBeHidden();
  await page.getByRole('button', { name: 'Terminer' }).click();
  await expect(page).toHaveURL(/\/pratiquer$/);
  // Practice ratings don't feed the next list.
  await expect(page.getByText(/^1 carte oubliée ou hésitée cette semaine/)).toBeVisible();
});
