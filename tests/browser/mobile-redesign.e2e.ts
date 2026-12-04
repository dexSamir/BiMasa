import { expect, test } from '@playwright/test';
import { addRenkPlayer, fitsViewport, room, type Player } from './helpers';

test('mobile gameplay keeps its colors, compact controls and complete chat history', async ({ browser, baseURL }) => {
  const peers: Player[] = [];
  try {
    for (const name of ['Mobile Host', 'Mobile Guest']) {
      const peer = await addRenkPlayer(browser, baseURL!, name);
      peers.push(peer);
      await peer.page.getByRole('dialog', { name:'Take a seat' }).getByRole('button', { name:'Close' }).click();
      await expect(peer.page.getByRole('dialog', { name:'Take a seat' })).toHaveCount(0);
    }
    const [host, guest] = peers;
    const shared = await host.page.request.post('/api/profile',{data:{...host.wire.view.profile,details:{bio:'',interests:[],preferredLanguages:[],favorites:[],tone:'forest',share:true}}});
    expect(shared.ok()).toBe(true);

    expect(await host.wire.command({type:'room.create', game:'renk', mode:'duel', chat:true, language:'en'})).toEqual({ok:true});
    const table = room(host.wire.view);
    expect(await guest.wire.command({type:'room.join', code:table.code!, inviteRoom:table.id})).toEqual({ok:true});
    expect(await host.wire.command({type:'room.start'})).toEqual({ok:true});
    for (const peer of peers) expect(await peer.wire.command({type:'room.ready'})).toEqual({ok:true});
    const page = guest.page;
    await page.setViewportSize({width:390,height:844});
    await expect(page.locator('.renk-table')).toBeVisible();
    const headerChat = page.getByRole('button',{name:'Chat · Close chat',exact:true});
    if (await headerChat.isVisible()) await headerChat.click();
    await page.screenshot({animations:'disabled',path:process.env.BIMASA_BEFORE ? '/tmp/bimasa-before-uno.png' : '/tmp/bimasa-mobile-uno.png', fullPage:true});
    for (const width of [320,360,375,390,412,430]) {
      await page.setViewportSize({width,height:844});
      await fitsViewport(page);
      expect(await page.locator('.table-header').evaluate(el => el.getBoundingClientRect().height)).toBeLessThanOrEqual(72);
    }
    await expect(page.locator('.uno-face[data-suit]')).toHaveCount(0);
    const full = 'Esra dünyanın en güzel tatlı ve zeki kızı. Birlikte oyun oynamak çok güzel 👨‍👩‍👧‍👦';
    expect(await host.wire.command({type:'chat.send',text:full})).toEqual({ok:true});
    const bubble = page.locator(`[data-speech-author="${host.wire.view.profile.id}"]`);
    await expect(bubble).toBeVisible();
    await expect(bubble).toContainText('…');
    expect(await bubble.innerText()).not.toBe(full);
    await page.screenshot({path:'/tmp/bimasa-long-message.png',fullPage:true,animations:'disabled'});
    const openChat = page.getByRole('button',{name:'Open chat',exact:true});
    if (await openChat.isVisible()) await openChat.click();
    await expect(page.getByRole('log',{name:'Chat'}).getByText(full,{exact:true})).toBeVisible();
    await page.locator('.seat-profile-trigger').first().click();
    await expect(page.locator('.profile-statistics')).toBeVisible();
    await page.screenshot({path:'/tmp/bimasa-player-profile.png',animations:'disabled'});
    await page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click();
    await page.reload();
    await expect(page.locator('.renk-table')).toBeVisible();
    await expect(page.locator('[data-speech-author]')).toHaveCount(0);
  } finally {
    for (const peer of peers) { peer.wire.close(); await peer.context.close(); }
  }
});

test('UNO color selector preserves authoritative color choice and restores brightness', async ({ browser, baseURL }) => {
  const {page, context, wire} = await addRenkPlayer(browser, baseURL!, 'Wild Player');
  try {
    await page.getByRole('dialog', {name:'Take a seat'}).getByRole('button',{name:'Close'}).click();
    await expect(page.getByRole('dialog',{name:'Take a seat'})).toHaveCount(0);
    await page.setViewportSize({width:390,height:844});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.request.post('/__fixtures/uno-bot-finish',{data:{player:wire.view.profile.id}});
    expect(await wire.command({type:'room.practice',game:'renk',mode:'duel',chat:false,language:'en'})).toEqual({ok:true});
    const view = await wire.wait(value => value.room?.board?.turn === value.profile.id);
    const board = view.room!.board!;
    if (board.kind !== 'renk') throw new Error('Expected UNO');
    const wild = board.hand.find(card => card.kind === 'wild')!;
    const card = page.locator(`[data-piece-id="${wild.id}"]`);
    await card.click();
    await page.getByRole('button',{name:'Play card',exact:true}).click();
    const picker = page.getByRole('dialog',{name:'Choose color'});
    await expect(picker).toBeVisible();
    await expect(picker.locator('.color-option svg')).toHaveCount(0);
    await expect(picker.locator('.color-option')).toHaveCount(4);
    await page.screenshot({path:'/tmp/bimasa-uno-color-selector.png',animations:'disabled'});
    await picker.getByRole('button',{name:'Blue',exact:true}).click();
    await expect(picker).toHaveCount(0);
    await wire.wait(value => value.room?.board?.kind === 'renk' && value.room.board.color === 'blue');
    await expect(page.locator('.active-color')).toHaveText('Blue');
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    const top = page.locator('.table-pile .renk-card');
    await top.screenshot({path:'/tmp/bimasa-card-normal.png',animations:'disabled'});
    const box = (await top.boundingBox())!;
    const clip = {x:Math.floor(box.x + 6),y:Math.floor(box.y + box.height / 2),width:1,height:1};
    const normalArtwork = await page.screenshot({clip,animations:'disabled'});
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setAutoDarkModeOverride',{enabled:true});
    expect(await top.evaluate(element => getComputedStyle(element).colorScheme.split(' ').sort())).toEqual(['light','only']);
    await top.screenshot({path:'/tmp/bimasa-card-auto-dark.png',animations:'disabled'});
    const autoDarkArtwork = await page.screenshot({clip,animations:'disabled'});
    expect(autoDarkArtwork.equals(normalArtwork)).toBe(true);
    await cdp.send('Emulation.setAutoDarkModeOverride',{enabled:false});
    const artwork = await page.locator('.renk-table').evaluate(element => {
      const chain = [];
      for (let node: Element | null = element; node; node = node.parentElement) chain.push({opacity:getComputedStyle(node).opacity,filter:getComputedStyle(node).filter});
      return chain;
    });
    expect(artwork.every(style => style.opacity === '1' && style.filter === 'none')).toBe(true);
  } finally { wire.close(); await context.close(); }
});

test('Google entry keeps optional guest access and uses recognizable branding', async ({ page }) => {
  // An enabled-provider configuration exercises the real UI; no external login is attempted.
  await page.route('**/api/config', async route => {
    const response = await route.fetch();
    const config = await response.json();
    await route.fulfill({response,json:{...config,supabase:{google:true}}});
  });
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.getByRole('button',{name:/· Profil$/}).click();
  const age = page.getByRole('dialog');
  await expect(age.getByRole('button',{name:'Misafir olarak devam et'})).toBeDisabled();
  const google = age.getByRole('button',{name:'Google ile devam et'});
  await expect(google).toBeDisabled();
  await age.getByRole('checkbox').check();
  await expect(google).toBeEnabled();
  await expect(google.locator('svg')).toHaveCount(1);
  await page.screenshot({path:'/tmp/bimasa-google-auth.png',animations:'disabled'});
});

for (const game of ['okey','goygoy'] as const) {
  test(`${game} shows long speech previews in independent waiting and playing sessions`, async ({browser,baseURL}) => {
    const peers: Player[] = [];
    try {
      for (let index = 0; index < (game === 'okey' ? 4 : 3); index++) {
        const peer = await addRenkPlayer(browser,baseURL!,`Speech ${index}`);
        peers.push(peer);
        await peer.page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click();
        await expect(peer.page.getByRole('dialog',{name:'Take a seat'})).toHaveCount(0);
      }
      const [host,guest] = peers;
      expect(await host.wire.command({type:'room.create',game,mode:'classic',capacity:peers.length,chat:true,language:'en'})).toEqual({ok:true});
      const table = room(host.wire.view);
      for (const peer of peers.slice(1)) expect(await peer.wire.command({type:'room.join',code:table.code!,inviteRoom:table.id})).toEqual({ok:true});
      const bubble = guest.page.locator(`[data-speech-author="${host.wire.view.profile.id}"]`);
      expect(await host.wire.command({type:'chat.send',text:'Merhaba 👋'})).toEqual({ok:true});
      await expect(bubble).toBeVisible();
      await expect(bubble).toHaveText('Merhaba 👋');
      expect(await host.wire.command({type:'room.start'})).toEqual({ok:true});
      for (const peer of peers) expect(await peer.wire.command({type:'room.ready'})).toEqual({ok:true});
      if (game === 'okey') {
        await guest.page.setViewportSize({width:390,height:844});
        await guest.page.emulateMedia({reducedMotion:'reduce'});
        const tile = guest.page.locator('.okey-rack .rack-tile').first();
        await expect(tile).toBeVisible();
        expect(await tile.evaluate(element => getComputedStyle(element).colorScheme.split(' ').sort())).toEqual(['light','only']);
        const box = (await tile.boundingBox())!;
        const clip = {x:Math.floor(box.x + 3),y:Math.floor(box.y + box.height / 2),width:1,height:1};
        const normal = await guest.page.screenshot({clip,animations:'disabled'});
        const cdp = await guest.context.newCDPSession(guest.page);
        await cdp.send('Emulation.setAutoDarkModeOverride',{enabled:true});
        const forced = await guest.page.screenshot({clip,animations:'disabled'});
        expect(forced.equals(normal)).toBe(true);
        await cdp.send('Emulation.setAutoDarkModeOverride',{enabled:false});
      }
      for (const viewport of [{width:390,height:844},{width:844,height:390},{width:1024,height:768},{width:1440,height:900}]) {
        await guest.page.setViewportSize(viewport);
        const text = `Birlikte oynamak çok güzel! ${viewport.width} ekranında uzun mesajımız da görünüyor 👨‍👩‍👧‍👦`;
        await expect.poll(async () => (await host.wire.command({type:'chat.send',text})).ok).toBe(true);
        await expect(bubble).toBeVisible();
        await expect(bubble).toContainText('…');
        await fitsViewport(guest.page);
      }
      await guest.page.reload();
      await expect(guest.page.locator('[data-speech-seat]').first()).toBeVisible();
      await expect(guest.page.locator('[data-speech-author]')).toHaveCount(0);
    } finally { for (const peer of peers) {peer.wire.close();await peer.context.close();} }
  });
}
