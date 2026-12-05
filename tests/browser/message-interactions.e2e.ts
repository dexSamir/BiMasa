import { expect, test } from '@playwright/test';
import { addRenkPlayer } from './helpers';

test('shared chat exposes direct controls, keyboard replies and cancellable touch holds', async ({browser, baseURL}) => {
  const player = await addRenkPlayer(browser, baseURL!, 'Chat interactions');
  const {page, wire} = player;
  try {
    await page.getByRole('dialog', {name:'Take a seat'}).getByRole('button', {name:'Close'}).click();
    expect(await wire.command({type:'room.create', game:'renk', mode:'duel', chat:true, language:'en'})).toEqual({ok:true});
    expect(await wire.command({type:'chat.send', text:'A message for interaction checks'})).toEqual({ok:true});
    const bubble = page.locator('.chat-message').filter({hasText:'A message for interaction checks'});
    const picker = page.getByRole('dialog', {name:'Message actions'});
    await bubble.hover();
    await bubble.getByRole('button', {name:'React', exact:true}).click();
    await expect(picker).toBeVisible();
    await page.screenshot({path:'/tmp/bimasa-chat-desktop.png'});
    await picker.getByRole('button', {name:'React 👏', exact:true}).click();
    await expect(picker).toHaveCount(0);
    await expect(bubble.locator('.reaction-row button')).toHaveText('👏 1');
    await expect(bubble.getByRole('button', {name:'React', exact:true})).toBeFocused();
    await bubble.getByRole('button', {name:'Reply', exact:true}).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('textbox', {name:'Write a message'})).toBeFocused();
    await expect(page.locator('.compose-reply')).toContainText('A message for interaction checks');
    await page.getByRole('button', {name:'Cancel reply'}).click();
    await page.setViewportSize({width:390,height:844});
    await bubble.scrollIntoViewIfNeeded();
    const touch = {pointerType:'touch', pointerId:7, isPrimary:true, button:0, clientX:80, clientY:150};
    await bubble.dispatchEvent('pointerdown', touch);
    await bubble.dispatchEvent('pointermove', {...touch, clientY:175});
    await page.waitForTimeout(500);
    await expect(picker).toHaveCount(0);
    await bubble.dispatchEvent('pointerup', touch);
    await bubble.dispatchEvent('pointerdown', touch);
    await bubble.dispatchEvent('pointercancel', touch);
    await page.waitForTimeout(500);
    await expect(picker).toHaveCount(0);
    await bubble.dispatchEvent('pointerdown', touch);
    await page.waitForTimeout(500);
    await expect(picker).toBeVisible();
    await bubble.dispatchEvent('pointerup', touch);
    await page.screenshot({path:'/tmp/bimasa-chat-mobile.png'});
    const bounds = await picker.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
    await page.getByRole('textbox', {name:'Write a message'}).click();
    await expect(picker).toHaveCount(0);
    const touchSession = await page.context().newCDPSession(page);
    await touchSession.send('Emulation.setTouchEmulationEnabled', {enabled:true, maxTouchPoints:1});
    const box = (await bubble.boundingBox())!;
    await touchSession.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:box.x + 3, y:box.y + 3}]});
    await page.waitForTimeout(500);
    await touchSession.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
    await expect(picker).toBeVisible();
    await page.screenshot({path:'/tmp/bimasa-chat-mobile-touch.png'});
    await page.keyboard.press('Escape');
    await expect(picker).toHaveCount(0);
    await expect(bubble.getByRole('button', {name:'React', exact:true})).toBeFocused();
    await touchSession.detach();
  } finally { wire.close(); await player.context.close(); }
});

test('direct-message reactions stay interactive inside the modal and survive refresh', async ({browser, baseURL}) => {
  const host = await addRenkPlayer(browser, baseURL!, 'Direct Host');
  const guest = await addRenkPlayer(browser, baseURL!, 'Direct Guest');
  try {
    for (const {page} of [host, guest]) await page.getByRole('dialog', {name:'Take a seat'}).getByRole('button', {name:'Close'}).click();
    expect(await host.wire.command({type:'room.create', game:'renk', mode:'duel', chat:true, language:'en'})).toEqual({ok:true});
    expect(await guest.wire.command({type:'room.join', code:host.wire.view.room!.code!})).toEqual({ok:true});
    expect(await host.wire.command({type:'friend.request', player:guest.wire.view.profile.id})).toEqual({ok:true});
    expect(await guest.wire.command({type:'friend.accept', player:host.wire.view.profile.id})).toEqual({ok:true});
    expect(await host.wire.command({type:'dm.send', player:guest.wire.view.profile.id, text:'A private message to react to'})).toEqual({ok:true});
    const {page} = guest;
    async function openDirect() {
      await page.getByRole('button', {name:/^Friends(?: ·|$)/}).filter({visible:true}).first().click();
      await page.getByRole('button', {name:'Direct message · Direct Host'}).click();
    }
    await openDirect();
    const bubble = page.locator('.direct-conversation .chat-message').filter({hasText:'A private message to react to'});
    await bubble.hover();
    await bubble.getByRole('button', {name:'React', exact:true}).click();
    const picker = page.getByRole('dialog', {name:'Message actions'});
    await picker.getByRole('button', {name:'React 💚', exact:true}).click();
    await expect(bubble.locator('.reaction-row button')).toHaveText('💚 1');
    await page.screenshot({path:'/tmp/bimasa-chat-direct.png'});
    await page.reload();
    await openDirect();
    await expect(bubble.locator('.reaction-row button')).toHaveText('💚 1');
    await bubble.getByRole('button', {name:'React 💚', exact:true}).click();
    await expect(bubble.locator('.reaction-row button')).toHaveCount(0);
  } finally {
    for (const {wire, context} of [host, guest]) { wire.close(); await context.close(); }
  }
});
