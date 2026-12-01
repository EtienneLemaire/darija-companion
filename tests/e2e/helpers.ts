import { expect, test, type Page } from '@playwright/test';

/**
 * Expected failure (XFAIL) on the `iphone` project: Playwright's WebKit on Windows, not a real iPhone.
 * Listed with the reason in tests/e2e/KNOWN_FAILURES.md. If the test starts passing there, Playwright
 * reports it as a failure: remove the call and the line in KNOWN_FAILURES.md.
 */
export function xfailOnIphone(reason: string) {
  test.fail(test.info().project.name === 'iphone', reason);
}

/** Load the design's sample lessons (dev tools are always visible on the dev server). */
export async function loadSample(page: Page) {
  await page.goto('/reglages');
  await page.getByRole('button', { name: "Charger les données d'exemple" }).click();
  await expect(page.getByText('Données d’exemple chargées')).toBeVisible();
}

/** Answer every card with `rating` until the summary appears. */
export async function finishSession(page: Page, rating: RegExp = /^Su$/, max = 40) {
  for (let i = 0; i < max; i++) {
    if (await page.getByRole('heading', { name: 'Séance terminée' }).isVisible()) return;
    const reveal = page.getByRole('button', { name: 'Afficher la réponse' });
    await reveal.click();
    await page.getByRole('button', { name: rating }).click();
    // Wait for the next card (or the summary) before looping.
    await expect(page.getByRole('button', { name: rating })).toBeHidden();
  }
  await expect(page.getByRole('heading', { name: 'Séance terminée' })).toBeVisible();
}
