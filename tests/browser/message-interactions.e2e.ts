import { expect, test } from '@playwright/test';
import { addRenkPlayer, confirmAge, english, fitsViewport, WireSession } from './helpers';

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
    const assertOwnSide = async () => {
      const message = (await bubble.boundingBox())!;
      const tools = (await bubble.locator(page.viewportSize()!.width<600?'.message-touch-trigger':'.message-hover-tools').boundingBox())!;
      expect(tools.x + tools.width).toBeLessThanOrEqual(message.x + 1);
      const time=(await bubble.locator('time').boundingBox())!;
      expect(time.x+time.width).toBeLessThanOrEqual(message.x+message.width);
      expect(time.y+time.height).toBeLessThanOrEqual(message.y+message.height);
      expect(time.y).toBeGreaterThanOrEqual(message.y);
      if(page.viewportSize()!.width<600)expect(Math.abs(message.x-tools.x-tools.width-4)).toBeLessThan(2);
      expect(tools.x).toBeGreaterThanOrEqual(0);
      if(page.viewportSize()!.width>=600)expect(await bubble.locator('.message-hover-tools').evaluate(node => getComputedStyle(node).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
    };
    await assertOwnSide();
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
    await assertOwnSide();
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
    await expect(bubble.locator('.message-touch-trigger')).toBeFocused();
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
    const messageBox = (await bubble.boundingBox())!;
    const toolsBox = (await bubble.locator('.message-hover-tools').boundingBox())!;
    expect(toolsBox.x).toBeGreaterThanOrEqual(messageBox.x + messageBox.width - 1);
    expect(toolsBox.x + toolsBox.width).toBeLessThanOrEqual(page.viewportSize()!.width);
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

test('touch chat keeps actions on the correct side of short and long messages', async ({browser,baseURL}) => {
  const context=await browser.newContext({baseURL,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const guest=await addRenkPlayer(browser,baseURL!,'Other author');
  let wire:WireSession|undefined;
  try {
    const page=await context.newPage();
    await page.goto('/');await english(page);
    await page.goto('/#oyunlar');
    await page.getByRole('button',{name:'UNO · Game settings'}).click();await confirmAge(page);
    for(const p of [page,guest.page]) await p.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click();
    wire=await WireSession.connect(page);
    expect(await wire.command({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true});
    expect(await guest.wire.command({type:'room.join',code:wire.view.room!.code!})).toEqual({ok:true});
    await page.getByRole('button',{name:'Open chat',exact:true}).click();
    for(const [author,text] of [[wire,'Hi'],[guest.wire,'A longer incoming message that wraps across several lines and still leaves room for reply and reaction controls.']] as const) {
      expect(await author.command({type:'chat.send',text})).toEqual({ok:true});
    }
    for(const mine of [true,false]) {
      const bubble=page.locator(mine?'.chat-message.mine':'.chat-message:not(.mine)');
      await expect(bubble).toBeVisible();
      const message=(await bubble.boundingBox())!;
      const tools=(await bubble.locator('.message-touch-trigger').boundingBox())!;
      if(mine) expect(tools.x+tools.width).toBeLessThanOrEqual(message.x+1);
      else expect(tools.x).toBeGreaterThanOrEqual(message.x+message.width-1);
      const time=(await bubble.locator('time').boundingBox())!;
      expect(time.x+time.width).toBeLessThanOrEqual(message.x+message.width);
      expect(time.y+time.height).toBeLessThanOrEqual(message.y+message.height);
      expect(time.y).toBeGreaterThanOrEqual(message.y);
      expect(Math.abs((mine?message.x-tools.x-tools.width:tools.x-message.x-message.width)-4)).toBeLessThan(2);
      expect(tools.x).toBeGreaterThanOrEqual(0);
      expect(tools.x+tools.width).toBeLessThanOrEqual(390);
      await expect(bubble.locator('.message-touch-trigger')).toBeVisible();
      await bubble.locator('.message-touch-trigger').click();
      await expect(page.getByRole('dialog',{name:'Message actions'}).getByRole('button',{name:'Reply',exact:true})).toBeVisible();
      await expect(page.getByRole('dialog',{name:'Message actions'}).getByRole('button',{name:'React 👏',exact:true})).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog',{name:'Message actions'})).toHaveCount(0);
    }
    await fitsViewport(page);
    await page.screenshot({path:'/tmp/bimasa-chat-touch-placement.png',fullPage:true});
  } finally {
    wire?.close();guest.wire.close();await guest.context.close();await context.close();
  }
});

test('chat palettes remain private, customizable and persistent in both themes', async ({browser,baseURL}) => {
  const host=await addRenkPlayer(browser,baseURL!,'Palette Host');
  const guest=await addRenkPlayer(browser,baseURL!,'Palette Guest');
  try {
    for(const {page} of [host,guest]) await page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click();
    expect(await host.wire.command({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true});
    expect(await guest.wire.command({type:'room.join',code:host.wire.view.room!.code!})).toEqual({ok:true});
    const background=async(page:typeof host.page)=>page.getByRole('log',{name:'Chat'}).evaluate(node=>getComputedStyle(node).backgroundColor);
    const untouched=await background(guest.page);
    const editor=host.page.getByRole('dialog',{name:'Chat theme'});
    const palettes:string[][]=[];
    for(const mode of ['dark','light']) {
      if(mode==='light') await host.page.getByRole('button',{name:'Switch to light theme',exact:true}).click();
      await host.page.getByRole('button',{name:'Chat theme',exact:true}).click();
      const colors:string[]=[];
      for(const preset of ['BiMasa','Night','Lavender','Sunset','Ocean','Coffee','Cherry','Minimal']) {
        await editor.getByRole('radio',{name:preset,exact:true}).check();
        colors.push(await editor.locator('.chat-theme-preview').evaluate(node=>getComputedStyle(node).backgroundColor));
      }
      expect(new Set(colors).size).toBe(8);
      palettes.push(colors);
      if(mode==='dark') await editor.getByRole('button',{name:'Cancel',exact:true}).click();
    }
    expect(palettes[0]).not.toEqual(palettes[1]);
    await editor.getByRole('radio',{name:'Ocean',exact:true}).check();
    await editor.getByRole('button',{name:'Apply',exact:true}).click();
    await expect(editor).toBeHidden();
    expect(await background(guest.page)).toBe(untouched);
    expect(await background(host.page)).toBe(palettes[1]![4]);
    await host.page.reload();
    await expect.poll(()=>background(host.page)).toBe(palettes[1]![4]);
  } finally {
    for(const p of [host,guest]) {p.wire.close();await p.context.close();}
  }
});
