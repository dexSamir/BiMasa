import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { addRenkPlayer, screenshot } from './helpers'

test('an opponent avatar opens a compact profile while the turn timer keeps running', async ({ browser, baseURL }, info) => {
  const owner = await addRenkPlayer(browser, baseURL!, 'Profile Host')
  const peer = await addRenkPlayer(browser, baseURL!, 'Profile Opponent')
  try {
    for (const { page } of [owner, peer]) await page.keyboard.press('Escape')
    const ownerId = owner.wire.view.profile.id
    const details = { bio:'Ready for a friendly round.', interests:['Cinema'], preferredLanguages:['en'], favorites:['okey'], playStyle:'casual', tone:'forest', share:true }
    const updated = await peer.page.request.post('/api/profile', { data:{ nickname:'Profile Opponent', avatar:'rabbit', language:'en', details } })
    expect(updated.ok()).toBe(true)
    await owner.wire.command({ type:'room.create', game:'renk', mode:'duel', chat:true, language:'en' })
    const code = (await owner.wire.wait(view => Boolean(view.room?.code))).room!.code!
    await peer.wire.command({ type:'room.join', code })
    await owner.wire.command({ type:'room.start' })
    for (const { wire } of [owner, peer]) await wire.command({ type:'room.ready' })
    const current = await owner.wire.wait(view => view.room?.status === 'playing')
    const initial = current.room!
    expect(initial.deadline).toBeGreaterThan(Date.now())
    const observer = initial.board?.turn === ownerId ? peer : owner
    const opponent = observer === owner ? 'Profile Opponent' : 'Profile Host'
    const avatar = observer.page.getByRole('button', { name:`View ${opponent}'s profile` })
    await avatar.click()
    const profile = observer.page.getByRole('dialog', { name:`${opponent}'s profile` })
    await expect(profile).toBeVisible()
    await expect(profile.getByRole('button', { name:'Direct message' })).toHaveCount(0)
    const clock = observer.page.locator('.avatar-clock path')
    const initialClock = await clock.getAttribute('stroke-dashoffset')
    await expect.poll(() => clock.getAttribute('stroke-dashoffset')).not.toBe(initialClock)
    expect(observer.wire.view.room?.deadline).toBe(initial.deadline)
    await observer.page.keyboard.press('Escape')
    await expect(avatar).toBeFocused()

    const actor = observer === owner ? peer : owner
    const actorTarget = actor === owner ? 'Profile Opponent' : 'Profile Host'
    await actor.page.getByRole('button', { name:`View ${actorTarget}'s profile` }).click()
    await expect(actor.page.getByRole('dialog', { name:`${actorTarget}'s profile` })).toBeVisible()
    await actor.page.keyboard.press('Escape')

    await owner.page.setViewportSize({ width:390, height:844 })
    const openPeer = owner.page.getByRole('button', { name:"View Profile Opponent's profile" })
    await openPeer.click()
    const peerProfile = owner.page.getByRole('dialog', { name:"Profile Opponent's profile" })
    await expect(peerProfile.getByText(details.bio)).toBeVisible()
    await expect(peerProfile.locator('.profile-stats-empty > p').filter({hasText:'No recorded results yet.'})).toBeVisible()
    expect((await peerProfile.boundingBox())!.y).toBeGreaterThan(140)
    await expect.poll(async () => {
      const box = await peerProfile.boundingBox()
      return box ? Math.round(box.y + box.height) : null
    }).toBe(844)
    await owner.page.screenshot({ path:info.outputPath('in-game-profile-mobile.png'), animations:'disabled' })
    await owner.page.keyboard.press('Escape')
    await expect(openPeer).toBeFocused()
    await peer.page.request.post('/api/profile', { data:{ nickname:'Profile Opponent', avatar:'rabbit', language:'en', details:{ ...details, share:false } } })
    await openPeer.click()
    await expect(peerProfile.getByRole('status')).toHaveCount(0)
    await expect(peerProfile.getByText(details.bio)).toHaveCount(0)
    await expect(peerProfile.getByText('Game statistics')).toHaveCount(0)
    await peer.wire.command({ type:'friend.request', player:ownerId })
    await peerProfile.getByRole('button', { name:'Accept request' }).click()
    await expect(peerProfile.getByText('Already friends')).toBeVisible()
    await owner.page.bringToFront()
    expect(await peer.wire.command({ type:'dm.send', player:ownerId, text:'One more round?' })).toEqual({ ok:true })
    await peerProfile.getByRole('button', { name:'Open conversation with Profile Opponent' }).click()
    const direct = owner.page.getByRole('dialog', { name:'Direct message' })
    await expect(direct.getByRole('log').getByText('One more round?',{exact:true})).toBeVisible()
    expect(owner.wire.view.room?.deadline).toBe(initial.deadline)
  } finally {
    for (const { wire, context } of [owner, peer]) { wire.close(); await context.close() }
  }
})

test('Okey bot avatars have a limited profile without a network lookup', async ({ browser, baseURL }) => {
  const guest = await addRenkPlayer(browser, baseURL!, 'Okey Profile')
  try {
    await guest.page.keyboard.press('Escape')
    await guest.page.setViewportSize({ width:320, height:760 })
    expect(await guest.wire.command({ type:'room.practice', game:'okey', mode:'classic', chat:false, language:'en' })).toEqual({ ok:true })
    const view = await guest.wire.wait(view => view.room?.board?.kind === 'okey')
    const bot = view.room!.players.find(seat => seat.bot)!
    const requested: string[] = []
    guest.page.on('request', request => { if (request.url().includes('/api/profile/')) requested.push(request.url()) })
    const avatar = guest.page.getByRole('button', { name:`View ${bot.nickname}'s profile` }).first()
    await avatar.click()
    const profile = guest.page.getByRole('dialog', { name:`${bot.nickname}'s profile` })
    await expect(profile.getByText('BiMasa controls this player.')).toBeVisible()
    await expect(profile.getByText('Game statistics')).toHaveCount(0)
    await expect(profile.getByRole('button')).toHaveCount(1)
    expect(requested).toEqual([])
    await guest.page.keyboard.press('Escape')
    await expect(avatar).toBeFocused()
  } finally {
    guest.wire.close()
    await guest.context.close()
  }
})

test('private messages surface outside a thread and restore unread counts after refresh', async ({ browser, baseURL }, info) => {
  const sender = await addRenkPlayer(browser, baseURL!, 'Message Sender')
  const recipient = await addRenkPlayer(browser, baseURL!, 'Message Recipient')
  try {
    for (const { page } of [sender, recipient]) await page.keyboard.press('Escape')
    const from = sender.wire.view.profile.id
    const to = recipient.wire.view.profile.id
    await sender.wire.command({ type:'room.create', game:'renk', mode:'duel', chat:true, language:'en' })
    const room = (await sender.wire.wait(view => Boolean(view.room?.code))).room!
    await recipient.wire.command({ type:'room.join', code:room.code! })
    expect(await sender.wire.command({ type:'friend.request', player:to })).toEqual({ ok:true })
    expect(await recipient.wire.command({ type:'friend.accept', player:from })).toEqual({ ok:true })
    await recipient.wire.command({ type:'room.leave' })
    await recipient.wire.wait(view => !view.room)
    await recipient.page.bringToFront()
    expect(await sender.wire.command({ type:'dm.send', player:to, text:'I saved you a seat.' })).toEqual({ ok:true })
    const notice = recipient.page.getByRole('button', { name:'Open conversation with Message Sender' })
    await expect(notice).toBeVisible()
    await expect(notice).toContainText('I saved you a seat.')
    await screenshot(recipient.page, info, 'direct-message-notification')
    const secondTab = await recipient.context.newPage()
    await secondTab.goto('/')
    const unreadName = 'Friends · 1 unread message'
    await expect(secondTab.getByRole('button', { name:unreadName }).filter({ visible:true })).toBeVisible()
    await recipient.page.reload()
    await recipient.page.bringToFront()
    const unread = recipient.page.getByRole('button', { name:unreadName }).filter({ visible:true })
    await expect(unread).toBeVisible()
    await unread.click()
    await recipient.page.getByRole('button', { name:'Direct message · Message Sender' }).click()
    const thread = recipient.page.getByRole('dialog')
    await expect(thread.getByText('I saved you a seat.')).toBeVisible()
    await recipient.wire.wait(view => view.unread[from] === 0)
    await expect(secondTab.getByRole('button', { name:unreadName })).toHaveCount(0)
    await thread.locator('.direct-header').getByRole('button', { name:'Message actions', exact:true }).click()
    await thread.getByRole('button', { name:'Mute message notifications' }).click()
    await expect(thread.getByRole('button', { name:'Unmute message notifications' })).toBeVisible()
    await thread.getByRole('button', { name:'Close', exact:true }).click()
    await recipient.context.setOffline(true)
    expect(await sender.wire.command({ type:'dm.send', player:to, text:'I will be here next round.' })).toEqual({ ok:true })
    await recipient.context.setOffline(false)
    await recipient.page.reload()
    await expect(unread).toBeVisible()
    await expect(notice).toHaveCount(0)
  } finally {
    for (const { wire, context } of [sender, recipient]) { wire.close(); await context.close() }
  }
})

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
    const open = async () => {
      await host.page.locator('.table-more').click()
      await host.page.getByRole('button',{name:'Friends',exact:true}).filter({visible:true}).first().click()
    }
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
    await workspace.getByRole('button',{name:'Back',exact:true}).click()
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
    const open = async () => {
      const trigger = owner.wire.view.room ? page.locator('.profile-button') : page.locator('.mobile-main-nav').getByRole('button',{name:'Profile',exact:true});
      await trigger.click();
      const editing = page.getByRole('button', {name:'Edit profile', exact:true}).or(page.getByRole('button',{name:'Edit avatar',exact:true}));
      await editing.click();
    };
    const current = () => page.request.get('/api/profile/me').then(response => response.json());
    const before = await current();
    await open();
    const profile = page.getByRole('dialog', {name:'Edit profile', exact:true});
    await profile.getByText('Randomize settings', { exact:true }).click();
    await profile.getByRole('group', {name:'Lock fields to keep them'}).getByRole('checkbox', {name:'Display name', exact:true}).check();
    await profile.getByLabel('Short bio').fill('I enjoy a calm table.');
    const checked = profile.locator('.avatar-grid input:checked');
    const starting = await checked.evaluate(node => node.parentElement!.textContent);
    await profile.getByRole('button', { name:'Randomize', exact:true }).click();
    await expect(profile.getByRole('textbox', { name:'Nickname' })).toHaveValue('Profile Owner');
    await expect(profile.getByLabel('Short bio')).toHaveValue('I enjoy a calm table.');
    expect(await checked.evaluate(node => node.parentElement!.textContent)).not.toBe(starting);
    await profile.getByRole('button', { name:'Close', exact:true }).click();
    await expect(profile).toBeHidden();
    expect(await current()).toEqual(before);
    await page.getByRole('link',{name:'BiMasa · Home'}).click();

    await open();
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
    await page.getByRole('link',{name:'BiMasa · Home'}).click();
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
