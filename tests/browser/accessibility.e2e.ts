import AxeBuilder from '@axe-core/playwright';
import {expect, test, type Page} from '@playwright/test';

const wcag = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function audit(page: Page) {
  const {violations} = await new AxeBuilder({page}).withTags(wcag).analyze();
  expect(violations.map(({id, nodes}) => ({id, targets: nodes.map(node => node.target)}))).toEqual([]);
}

test('landing and eligibility controls meet automated WCAG checks at 320px', async ({page}) => {
  await page.setViewportSize({width:320,height:720});
  await page.goto('/');
  await audit(page);
  await page.getByRole('button', {name:'UNO · Oyun Ayarları'}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('checkbox')).toBeVisible();
  await audit(page);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('button', {name:'UNO · Oyun Ayarları'})).toBeFocused();
});

test('light theme passes automated WCAG checks', async ({page}) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/');
  await page.getByRole('button', {name:'Açık temaya geç'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await audit(page);
});
