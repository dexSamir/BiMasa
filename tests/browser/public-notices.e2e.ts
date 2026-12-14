import {join} from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import {expect, test, type Page} from '@playwright/test';
import {availableGames, type PortfolioFeatures, type PublicPlayerProfile, type PublicTable} from '@bimasa/shared';

async function checkAccessibility(page: Page, selector: string) {
  const {violations} = await new AxeBuilder({page}).include(selector)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map(({id, nodes}) => [id, nodes.map(node => node.target)])).toEqual([]);
}

for (const [language, guidelines, privacy, retention] of [
  ['tr', 'Topluluk kuralları', 'Gizlilik', 'Mesajların saklanması'],
  ['az', 'İcma qaydaları', 'Məxfilik', 'Mesajların saxlanması'],
  ['en', 'Community guidelines', 'Privacy', 'Message retention'],
] as const) {
  test(`public safety dialogs support keyboard reading in ${language}`, async ({page}) => {
    await page.setViewportSize({width: 390, height: 440});
    await page.emulateMedia({reducedMotion: 'reduce'});
    await page.goto('/');
    await page.locator('.language-control select').selectOption(language);
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    for (const name of [guidelines, privacy]) {
      if (name === privacy) await page.locator('.theme-button:visible').first().click();
      const opener = page.locator('.site-footer').getByRole('button', {name, exact:true});
      await opener.focus();
      await opener.press('Enter');
      const dialog = page.getByRole('dialog', {name, exact:true});
      const close = dialog.getByRole('button');
      await expect(close).toBeFocused();
      await expect(dialog.getByRole('heading', {level:3})).toHaveCount(3);
      if (name === privacy) {
        await expect(dialog.getByRole('heading', {name:retention})).toBeVisible();
        await expect(dialog.locator('p').nth(1)).toContainText('30');
        await expect(dialog.locator('p').last()).toContainText('90');
      }
      await checkAccessibility(page, 'dialog');
      expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      await page.keyboard.press('End');
      await expect(dialog.locator('p').last()).toBeInViewport({ratio: 1});
      await expect(close).toBeInViewport({ratio: 1});
      await page.keyboard.press('Escape');
      await expect(opener).toBeFocused();
    }
  });
}

test('community and offline information remain readable without client scripts', async ({page}) => {
  for (const [width, colorScheme] of [[360, 'light'], [1440, 'dark']] as const) {
    await page.setViewportSize({width, height: 800});
    await page.emulateMedia({colorScheme});
    for (const path of ['/topluluk', '/offline.html']) {
      await page.goto(path);
      await expect(page.locator('script:not([type="application/ld+json"])')).toHaveCount(0);
      await expect(page.getByRole('heading', {level:1})).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (path === '/topluluk') {
        await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /\/topluluk$/);
        await expect(page.getByRole('heading', {level:2})).toHaveCount(3);
        expect(await page.locator('main img').evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      }
      await checkAccessibility(page, 'body');
    }
  }
});

test('public guide directory identifies the current page and retains keyboard access', async ({page}) => {
  await page.setViewportSize({width: 360, height: 740});
  for (const path of ['/oyunlar', '/oyunlar/okey', '/nasil-oynanir']) {
    await page.goto(path);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', {name: 'İçeriğe geç'})).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    const directory = page.getByRole('navigation', {name: 'Oyun rehberleri'});
    await expect(directory.locator('[aria-current="page"]')).toHaveAttribute('href', path);
    await expect(page.locator('main section')).not.toHaveCount(0);
    await checkAccessibility(page, 'body');
  }
});

test('public reading controls keep their focus indicator, theme and language', async ({page}) => {
  await page.setViewportSize({width: 390, height: 700});
  await page.goto('/');
  const language = page.locator('.language-control select');
  await language.selectOption('az');
  const theme = page.locator('.reading-preferences .theme-button');
  await theme.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(language).toBeFocused();
  await expect(page.locator('.language-control')).toHaveCSS('outline-style', 'solid');
  await theme.click();
  await page.reload();
  await expect(language).toHaveValue('az');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await checkAccessibility(page, '.reading-preferences');
  const rules = page.locator('.site-footer').getByRole('button', {name: 'Oyun qaydaları'});
  await rules.click();
  const dialog = page.getByRole('dialog', {name: 'Oyun qaydaları'});
  await expect(dialog.getByRole('button')).toBeFocused();
  await page.keyboard.press('End');
  await expect(dialog.locator('p').last()).toBeInViewport({ratio: 1});
  await expect(dialog.getByRole('button')).toBeInViewport({ratio: 1});
  await checkAccessibility(page, 'dialog');
  await page.keyboard.press('Escape');
  await expect(rules).toBeFocused();
  const lastLink = page.locator('.public-guide-links a').last();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(lastLink).toBeInViewport({ratio: 1});
  expect(await lastLink.evaluate(link => {
    const rect = link.getBoundingClientRect();
    return link.contains(document.elementFromPoint(rect.left + 8, rect.bottom - 2));
  })).toBe(true);
});

test('public notices state eligibility in each language before sign-in', async ({page}) => {
  await page.setViewportSize({width: 360, height: 760});
  await page.goto('/');
  for (const [language, phrase] of [['az', '18 yaşı'], ['en', '18 and over'], ['tr', '18 yaş ve üzeri']]) {
    await page.locator('.language-control select').selectOption(language);
    const notice = page.locator('.home-hero p');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText(phrase);
    expect(await notice.evaluate(el => el.clientHeight >= el.scrollHeight)).toBe(true);
  }
});

test('missing public pages are localized without changing API errors', async ({browser, baseURL, request}) => {
  for (const lang of ['tr','en','az']) {
    const context = await browser.newContext({baseURL, locale:lang, viewport:{width:360,height:760}});
    const page = await context.newPage();
    const response = await page.goto('/missing-public-article');
    expect(response?.status()).toBe(404);
    expect(response?.headers()['x-robots-tag']).toContain('noindex');
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.getByRole('heading',{level:1})).toBeVisible();
    await expect(page.getByRole('link')).toHaveAttribute('href','/topluluk');
    await checkAccessibility(page, 'body');
    await context.close();
  }
  const api = await request.get('/api/missing-article', {headers:{accept:'text/html'}});
  expect(api.status()).toBe(404);
  expect(await api.json()).toEqual({error:'not_found'});
});

test('unavailable public profiles show a neutral notice', async ({page}) => {
  await page.setViewportSize({width:360,height:780});
  await page.route('**/api/public-profiles/**', route => route.fulfill({status:404,json:{error:'profile_unavailable'}}));
  await page.goto('/@missing_example');
  await expect(page.getByRole('heading',{name:'Bu profil kullanılamıyor'})).toBeVisible();
  await expect(page.locator('.public-unavailable')).not.toContainText('missing_example');
  await checkAccessibility(page, '.public-unavailable');
});

test('public articles keep a readable index, artwork and chapters at every width', async ({page}) => {
  const sizes = [360,390,430,768,1024,1280,1440,1920];
  for (const path of ['/topluluk','/oyunlar','/nasil-oynanir','/oyunlar/okey','/oyunlar/renk',
    '/oyunlar/goygoy','/oyunlar/cizgi-zinciri','/oyunlar/kelime-savasi']) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    if(path==='/oyunlar/okey' && process.env.BIMASA_VISUALS) {
      await page.setViewportSize({width:390,height:844});
      await page.emulateMedia({colorScheme:'dark'});
      await page.screenshot({path:join(process.env.BIMASA_VISUALS,'guide-mobile.png'),fullPage:true});
    }
    const chapters = page.locator('.chapters section');
    if (await chapters.count() > 1) {
      await page.locator('.chapters nav a').last().press('Enter');
      await expect(chapters.last()).toBeFocused();
    }
    for (const width of sizes) {
      await page.setViewportSize({width,height:850});
      await page.emulateMedia({colorScheme:width%3===0?'light':'dark'});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
        !!document.querySelector<HTMLImageElement>('.intro img')?.naturalWidth),path+' '+width).toBe(true);
    }
  }
});

test('signed-out hero and service notice fit the public layout', async ({page}) => {
  await page.goto('/');
  const hero=page.locator('.home-hero');
  await expect(hero).toBeVisible();
  await page.evaluate(()=>document.fonts.ready);
  for (const width of [1440,390]) {
    await page.setViewportSize({width,height:width===390?844:940});
    if (process.env.BIMASA_VISUALS) await page.screenshot({
      path:join(process.env.BIMASA_VISUALS,'home-'+width+'.png'), animations:'disabled'
    });
    await checkAccessibility(page,'.home-hero');
    await page.locator('.reading-preferences .theme-button').click();
  }
  for (const language of ['tr','en','az']) {
    await page.locator('.language-control select').selectOption(language);
    for (const width of [360,390,430,768,1024,1280,1440,1920]) {
      await page.setViewportSize({width,height:844});
      await expect(hero).toBeVisible();
      await expect(hero.getByRole('button').first()).toBeInViewport();
      await expect(page.locator('.home-games h2')).toBeInViewport();
      expect(await hero.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
        document.documentElement.scrollWidth <= innerWidth),language+' '+width).toBe(true);
    }
  }
});

test('the mobile homepage shows four released games in a scrollable row', async ({page}) => {
  await page.setViewportSize({width:360,height:760});
  await page.route('**/api/config', async route => {
    const response = await route.fetch();
    const config = await response.json();
    await route.fulfill({response,json:{...config,features:{...config.features,cizgi:true,kelime:false}}});
  });
  await page.goto('/');
  const row = page.locator('.home-games ul');
  await expect(row.locator('button')).toHaveCount(4);
  await expect(row.locator('button span').nth(3)).toHaveText('Çizgi Zinciri');
  expect(await row.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
  await expect(page.getByRole('link',{name:'Tüm oyunlar',exact:true})).toHaveAttribute('href','/#oyunlar');
});

test('the public catalogue filters released games and preserves the eligibility prompt', async ({page, request}) => {
  const {features} = await (await request.get('/api/config')).json() as {features:PortfolioFeatures};
  const table: PublicTable = {id:'public-example', game:'okey', humans:1, capacity:4, openSeats:3, status:'waiting'};
  await page.route('**/api/presence', route => route.fulfill({json:{online:1,tables:[table]}}));
  await page.goto('/');
  await page.locator('.language-control select').selectOption('en');
  await page.getByRole('link', {name:'All games', exact:true}).click();
  const catalogue = page.locator('#oyunlar');
  const categories = catalogue.getByRole('group', {name:'Category'});
  const search = catalogue.getByRole('searchbox', {name:'Search games'});
  const cards = catalogue.locator('.game-card');
  const originalCount = availableGames(features).length;
  await expect(cards).toHaveCount(originalCount);

  await categories.getByRole('button', {name:'Tiles'}).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Okey');
  await search.fill('does not exist');
  await expect(catalogue.getByRole('status')).toHaveText('No games match your search.');
  await catalogue.getByRole('button', {name:'Clear filters'}).click();
  await expect(search).toHaveValue('');
  await expect(categories.locator('[aria-pressed=true]')).toHaveText('All');
  await expect(cards).toHaveCount(originalCount);

  for (const [width, columns] of [[390, 1], [768, 3], [864, 3], [1440, 5]]) {
    await page.setViewportSize({width, height:850});
    const nav = page.getByRole('navigation', {name:'Main navigation', exact:true});
    await expect(nav.getByRole('link', {name:'Tables', exact:true})).toBeVisible();
    expect(await catalogue.locator('.game-grid').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(columns);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  const tables = page.getByRole('navigation', {name:'Main navigation', exact:true}).getByRole('link', {name:'Tables', exact:true});
  await tables.click();
  await expect(page).toHaveURL(/view=masalar#canli-masalar$/);
  await expect(tables).toHaveAttribute('aria-current', 'page');
  const lobby = page.locator('#canli-masalar');
  await lobby.getByRole('button', {name:'List view'}).click();
  const publicRow = lobby.locator('.discovery-tables.list li');
  await expect(publicRow).toContainText('Okey');
  await expect(publicRow).toContainText('1 / 4');
  await catalogue.locator('.game-card.okey .game-open').click();
  await expect(page.getByRole('dialog', {name:'Welcome to the table'})).toBeVisible();
});

test('a visible public profile uses the editorial layout and optional controls from the public response', async ({page}) => {
  const profile: PublicPlayerProfile = {
    username:'public_example', nickname:'Deniz', avatar:'fox', banner:'coast',
    bio:'Vapur eskizleri, demli çay ve pazar bulmacaları.', interests:['İllüstrasyon'],
    favorites:['okey'], badges:['firstMatch'],
  };
  await page.route('**/api/public-profiles/public_example', route => route.fulfill({json:profile}));
  await page.goto('/@public_example');
  const article = page.locator('.public-profile-article');
  await expect(article.getByRole('heading', {name:profile.nickname, exact:true})).toBeVisible();
  await expect(article).toHaveAttribute('data-banner', profile.banner!);
  await expect(article).toContainText(profile.bio);
  await expect(article.locator('.profile-public-games')).toContainText('Okey');
  await expect(article.locator('.public-badge-collection')).toContainText('İlk maç');
  await expect(article.getByRole('button', {name:'Profil bağlantısını kopyala'})).toBeVisible();
  await article.getByLabel('Profil seçenekleri').click();
  await expect(article.getByRole('button', {name:'Profili bildir'})).toBeVisible();
  await expect(article.getByRole('button', {name:'Engelle', exact:true})).toHaveCount(0);
  await article.getByLabel('Profil seçenekleri').click();
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({width, height:850});
    expect(await article.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await checkAccessibility(page, '.public-profile-article');
  }
});
