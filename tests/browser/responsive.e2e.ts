import { expect, test } from '@playwright/test';
import { fitsViewport, screenshot } from './helpers';

const viewports = [
  { name: '320-portrait', width: 320, height: 700 },
  { name: '360-portrait', width: 360, height: 800 },
  { name: '375-portrait', width: 375, height: 812 },
  { name: '390-portrait', width: 390, height: 844 },
  { name: '430-portrait', width: 430, height: 932 },
  { name: '768-tablet', width: 768, height: 1024 },
  { name: '844-landscape', width: 844, height: 390 },
  { name: '1024-desktop', width: 1024, height: 768 },
  { name: '1440-desktop', width: 1440, height: 900 },
];

test('the production page serves its JavaScript and CSS assets', async ({ request }) => {
  const response = await request.get('/');
  expect(response.ok()).toBe(true);
  const html = await response.text();
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(js|css))"/g)];
  expect(assets.map(([, , extension]) => extension)).toEqual(expect.arrayContaining(['js', 'css']));
  for (const [, path, extension] of assets) {
    const asset = await request.get(path);
    expect(asset.status(), path).toBe(200);
    expect(asset.headers()['content-type']).toContain(extension === 'js' ? 'javascript' : 'text/css');
    if (extension === 'css') {
      const css = await asset.text();
      expect(css).not.toContain('data:font/');
      const fonts = new Set([...css.matchAll(/url\((\/assets\/[^)]+\.woff2)\)/g)].map(([, font]) => font));
      expect(fonts.size).toBeGreaterThan(0);
      for (const font of fonts) expect((await request.get(font)).ok(), font).toBe(true);
    }
  }
});

test('the app shell reserves the first viewport while its script loads', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/assets/*.js', route => route.abort());
  await page.goto('/');
  await expect(page.locator('#root')).toBeEmpty();
  const guides = page.locator('.public-guide-links');
  await expect(guides).toBeAttached();
  expect(await guides.evaluate(element => element.getBoundingClientRect().top)).toBeGreaterThanOrEqual(844);
});

for (const { name, width, height } of viewports) {
  test(`landing fits ${name}, with working dark and light themes`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Oyun zamanı!' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hemen Oyna', exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await fitsViewport(page);
    await screenshot(page, info, `landing-${name}-dark`);

    await page.getByRole('button', { name: 'Açık temaya geç' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await fitsViewport(page);
    await screenshot(page, info, `landing-${name}-light`);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
}
