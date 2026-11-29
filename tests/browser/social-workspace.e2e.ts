import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { addRenkPlayer, screenshot } from './helpers'

test('mobile social workspace preserves a direct-message draft and the active table', async ({browser,baseURL}, info) => {
  const host = await addRenkPlayer(browser,baseURL!,'Masa Ev Sahibi')
  const guest = await addRenkPlayer(browser,baseURL!,'Masa Arkadaşı')
  try {
    for (const {page} of [host,guest]) await page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click()
    expect(await host.wire.command({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true})
    const room = (await host.wire.wait(view=>Boolean(view.room?.code))).room!
    expect(await guest.wire.command({type:'room.join',code:room.code!})).toEqual({ok:true})
    expect(await host.wire.command({type:'friend.request',player:guest.wire.view.profile.id})).toEqual({ok:true})
    expect(await guest.wire.command({type:'friend.accept',player:host.wire.view.profile.id})).toEqual({ok:true})
    await host.wire.command({type:'room.start'})
    await host.wire.command({type:'room.ready'})
    await guest.wire.command({type:'room.ready'})
    await host.wire.wait(view=>view.room?.status==='playing')
    await expect(host.page.locator('.renk-table')).toBeVisible()
    await host.page.setViewportSize({width:390,height:844})
    const open = () => host.page.getByRole('button',{name:'Friends',exact:true}).filter({visible:true}).first().click()
    const workspace = host.page.getByRole('dialog')
    const gameAudit = await new AxeBuilder({page:host.page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
    expect(gameAudit.violations.map(violation=>({id:violation.id,targets:violation.nodes.map(node=>node.target)}))).toEqual([])
    await open()
    await workspace.getByRole('button',{name:/Direct message/}).click()
    const textbox = workspace.getByRole('textbox',{name:'Write a message'})
    await textbox.fill('Bir sonraki el için taslak')
    await workspace.getByRole('button',{name:'Back',exact:true}).click()
    await workspace.getByRole('button',{name:/Direct message/}).click()
    await expect(textbox).toHaveValue('Bir sonraki el için taslak')
    const audit = await new AxeBuilder({page:host.page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
    expect(audit.violations.map(violation=>({id:violation.id,targets:violation.nodes.map(node=>node.target)}))).toEqual([])
    await screenshot(host.page, info, 'mobile-social-workspace')
    await workspace.getByRole('button',{name:'Close',exact:true}).click()
    await expect(host.page.locator('.renk-table')).toBeVisible()
    expect(host.wire.view.room?.id).toBe(room.id)
    const hostId = host.wire.view.profile.id
    expect(await host.wire.command({type:'social.block',player:guest.wire.view.profile.id})).toEqual({ok:true})
    expect((await guest.page.request.get(`/api/dm/${hostId}`)).status()).toBe(403)
    expect(await guest.wire.command({type:'dm.send',player:hostId,text:'Can you still see this?'})).toEqual({ok:false,error:'friend_required'})
    for (const {wire} of [host,guest]) {
      if (wire.view.room) expect(await wire.command({type:'room.leave'})).toEqual({ok:true})
      await wire.wait(view=>!view.room)
      expect(await wire.command({type:'queue.join',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true})
    }
    expect(host.wire.view.room?.status).toBe('waiting')
    expect(guest.wire.view.room?.status).toBe('waiting')
    expect(host.wire.view.room?.id).not.toBe(guest.wire.view.room?.id)
  } finally {
    for (const player of [host,guest]) {
      player.wire.close()
      await player.context.close()
    }
  }
})

test('profile preview randomizes only chosen fields and saves private preferences explicitly', async ({ browser, baseURL }, info) => {
  const owner = await addRenkPlayer(browser, baseURL!, 'Profile Owner');
  const peer = await addRenkPlayer(browser, baseURL!, 'Profile Peer');
  try {
    for (const { page } of [owner, peer]) await page.getByRole('dialog').getByRole('button', {name:'Close',exact:true}).click();
    const { page } = owner;
    await page.setViewportSize({ width: 390, height: 844 });
    const open = () => page.getByRole('button', { name: /· Profile$/ }).click();
    const current = () => page.request.get('/api/profile/me').then(response => response.json());
    const before = await current();
    await open();
    const profile = page.getByRole('dialog', { name:'Profile', exact:true });
    await profile.getByText('Randomize settings', { exact:true }).click();
    await profile.getByRole('checkbox', { name:'Display name', exact:true }).uncheck();
    await profile.getByText('About you', { exact:true }).click();
    await profile.getByLabel('Short bio').fill('I enjoy a calm table.');
    const checked = profile.locator('.avatar-grid input:checked');
    const starting = await checked.evaluate(node => node.parentElement!.textContent);
    await profile.getByRole('button', { name:'Randomize', exact:true }).click();
    await expect(profile.getByRole('textbox', { name:'Nickname' })).toHaveValue('Profile Owner');
    await expect(profile.getByLabel('Short bio')).toHaveValue('I enjoy a calm table.');
    expect(await checked.evaluate(node => node.parentElement!.textContent)).not.toBe(starting);
    await profile.getByRole('button', { name:'Close', exact:true }).click();
    expect(await current()).toEqual(before);

    await open();
    await profile.getByText('About you', { exact:true }).click();
    await profile.getByLabel('Short bio').fill('I enjoy a calm table.');
    await profile.getByLabel('Interests (comma separated)').fill('Music, Tea');
    await profile.getByRole('checkbox', { name:'Okey', exact:true }).check();
    await profile.getByRole('checkbox', { name:'English', exact:true }).check();
    await profile.getByLabel('Play style').selectOption('casual');
    await profile.getByRole('button', { name:'Save', exact:true }).click();
    await expect(profile).toBeHidden();
    expect((await current()).details).toMatchObject({
      bio:'I enjoy a calm table.', interests:['Music','Tea'], favorites:['okey'], preferredLanguages:['en'], playStyle:'casual', share:false,
    });
    const ownerId = owner.wire.view.profile.id;
    expect((await peer.page.request.get(`/api/profile/${ownerId}`)).status()).toBe(404);
    expect(await owner.wire.command({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true});
    const code = (await owner.wire.wait(view=>Boolean(view.room?.code))).room!.code!;
    expect(await peer.wire.command({type:'room.join',code})).toEqual({ok:true});
    expect((await peer.page.request.get(`/api/profile/${ownerId}`).then(response=>response.json())).details).toBeUndefined();

    await open();
    await profile.getByRole('checkbox', { name:/Share profile details/ }).check();
    await profile.getByRole('button', { name:'Randomize', exact:true }).click();
    const nickname = await profile.getByRole('textbox', { name:'Nickname' }).inputValue();
    const tone = await profile.locator('.profile-identity').getAttribute('data-tone');
    expect(nickname).not.toBe('Profile Owner');
    await screenshot(page, info, 'profile-editor-mobile');
    await profile.getByRole('button', { name:'Save', exact:true }).click();
    await expect(profile).toBeHidden();
    expect((await peer.page.request.get(`/api/profile/${ownerId}`).then(response=>response.json())).details.bio).toBe('I enjoy a calm table.');
    const me = await current();
    expect(me.nickname).toBe(nickname);
    expect(me.details.tone).toBe(tone);
    const rejected = await page.request.post('/api/profile', {data:{ nickname:me.nickname, avatar:me.avatar, language:'en', details:{...me.details,bio:'https://example.com'} }});
    expect(rejected.status()).toBe(400);
    expect((await current()).details.bio).toBe('I enjoy a calm table.');
    expect(await owner.wire.command({type:'social.block',player:peer.wire.view.profile.id})).toEqual({ok:true});
    expect((await peer.page.request.get(`/api/profile/${ownerId}`)).status()).toBe(404);
  } finally {
    for (const { wire, context } of [owner, peer]) { wire.close(); await context.close(); }
  }
});
