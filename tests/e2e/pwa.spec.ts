import { expect, test } from '@playwright/test';

// PWA_PLAN.md §10, against `vite preview` (the service worker is off on the dev server).

test('manifest: name, standalone display, start URL and icons', async ({ request }) => {
  const res = await request.get('/manifest.webmanifest');
  expect(res.ok()).toBe(true);
  const m = await res.json();
  expect(m).toMatchObject({ short_name: 'Darija', display: 'standalone', start_url: '/', id: '/', lang: 'fr' });
  const icons = m.icons as { src: string; sizes: string; purpose?: string }[];
  expect(icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  expect(icons.some((i) => i.purpose === 'maskable')).toBe(true);
  for (const icon of icons) expect((await request.get('/' + icon.src)).ok()).toBe(true);
});

test('works offline after the first visit: deep links, Arabic suggestions, saved items', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Ahlan.' })).toBeVisible();
  // Precache done once the worker is active. It takes control of pages loaded after that.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);

  await page.goto('/revision');
  await expect(page.locator('body')).not.toBeEmpty();
  await page.goto('/reglages');
  await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();

  // The lexicon chunk was precached: a word the notebook doesn't hold still gets its Arabic.
  await page.goto('/');
  await page.getByRole('button', { name: '+ Ajouter un mot' }).click();
  const sheet = page.getByRole('dialog');
  await page.getByLabel('Sens en français').fill("l'argent");
  await page.getByLabel('Darija (lettres latines)').fill('l-flous');
  await sheet.getByRole('button', { name: /Ajouter des détails/ }).click();
  await expect(sheet.getByRole('button', { name: 'Utiliser la suggestion الفلوس' })).toBeVisible();
  await sheet.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByRole('status').getByText("Enregistré : l'argent")).toBeVisible();
  await sheet.getByRole('button', { name: 'Fermer' }).click();
  await expect(sheet).toBeHidden();

  await page.reload();
  await page.goto('/bibliotheque');
  await expect(page.getByRole('link', { name: /l-flous/ })).toBeVisible();
});

test('« Écoute et répète » works offline: the speech model and its runtime are precached', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  const cached = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys())
      for (const req of await (await caches.open(name)).keys()) urls.push(new URL(req.url).pathname);
    return urls;
  });
  expect(cached.filter((u) => /\.(onnx|wasm)$/.test(u))).toHaveLength(2);
});

test('back closes a bottom sheet before leaving the page', async ({ page }) => {
  await page.goto('/reglages');
  await page.goto('/');
  await page.getByRole('button', { name: '+ Ajouter un mot' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/reglages$/);
});
