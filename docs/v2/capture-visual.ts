import { chromium, expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { confirmAge, english, WireSession, planMove, renkBoard } from '../../tests/browser/helpers';

const origin = process.env.BIMASA_VISUAL_URL ?? 'http://127.0.0.1:43183';
const directory = new URL('./screenshots/', import.meta.url);
const browser = await chromium.launch({channel:'chrome'});
const evidence: Array<Record<string, unknown>> = [];
await mkdir(directory, {recursive:true});

async function command(wire: WireSession, input: Parameters<WireSession['command']>[0]) {
  const ack = await wire.command(input);
  expect(ack, JSON.stringify(input)).toEqual({ok:true});
}

async function sweep(device: string, theme: string) {
  const mobile = device === 'mobile';
  const context = await browser.newContext({viewport: mobile ? {width:390,height:844} : {width:1440,height:1000}, isMobile:mobile, hasTouch:mobile});
  const companion = await browser.newContext();
  const page = await context.newPage();
  const friend = await companion.newPage();
  let a: WireSession | undefined;
  let b: WireSession | undefined;
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const shot = async (screen: string, target?: string) => {
    if (target) await expect(page.locator(target).first()).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    await page.evaluate(() => document.fonts.ready);
    const metrics = await page.evaluate(() => ({
      viewport:{width:innerWidth,height:innerHeight}, dpr:devicePixelRatio,
      pageWidth:document.documentElement.scrollWidth,
      lang:document.documentElement.lang,
      smallTargets:[...document.querySelectorAll('button')].filter(el => el.getClientRects().length && !el.disabled).map(el => ({name:el.getAttribute('aria-label') ?? el.textContent?.trim(),w:Math.round(el.getBoundingClientRect().width),h:Math.round(el.getBoundingClientRect().height)})).filter(x => x.w < 44 || x.h < 44).slice(0,18),
    }));
    const name = `${screen}-${device}-${theme}.png`;
    await page.screenshot({path: new URL(name,directory).pathname, fullPage: true, animations:'disabled'});
    evidence.push({screen, device, theme, name, ...metrics, pageErrors:[...errors], captured:new Date().toISOString()});
    console.log(name);
  };
  try {
    await page.goto(origin);
    await english(page);
    if (theme === 'light') await page.getByRole('button',{name:'Switch to light theme'}).click();
    await shot('landing','main h1');
    await page.getByRole('button',{name:/· Profile$/}).click();
    await shot('guest-onboarding','dialog[open]');
    await confirmAge(page);
    await expect(page.getByRole('dialog',{name:'Profile'})).toBeVisible();
    await shot('profile-settings','dialog[open]');
    await page.getByRole('button',{name:'Close',exact:true}).click();

    await page.getByRole('button',{name:'Renk · Take a seat'}).click();
    await shot('lobby','dialog[open]');
    a = await WireSession.connect(page);
    await page.getByRole('dialog').getByRole('button',{name:'Quick play',exact:true}).click();
    await a.wait(v=>!!v.queue);
    await shot('matchmaking','main h1');
    await command(a,{type:'queue.cancel'});
    await a.wait(v=>!v.queue);

    await command(a,{type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'});
    const privateRoom = (await a.wait(v=>!!v.room?.code)).room!;
    await expect(page.getByText(privateRoom.code!, {exact:true})).toBeVisible();
    await shot('private-room','main h1');

    await friend.goto(origin);
    await english(friend);
    await friend.getByRole('button',{name:/· Profile$/}).click();
    await confirmAge(friend);
    await expect.poll(async () => (await companion.cookies(origin)).some(cookie => cookie.name === "bimasa_session")).toBe(true);
    b = await WireSession.connect(friend);
    await command(b,{type:'room.join',code:privateRoom.code!});
    await command(a,{type:'room.start'});
    await command(a,{type:'room.ready'});
    await command(b,{type:'room.ready'});
    await a.wait(v=>v.room?.board?.kind==='renk');
    await shot('renk-table','.renk-table');
    await command(b,{type:'chat.send',text:'Good luck at this table!'});
    const open = page.getByRole('button',{name:'Open chat',exact:true});
    if (await open.isVisible()) await open.click();
    await expect(page.getByText('Good luck at this table!',{exact:true})).toBeVisible();
    await shot('in-game-chat','.chat-log');
    for (let i=0;i<500 && !renkBoard(a.view).result;i++) {
      const board = renkBoard(a.view);
      const active = board.turn === a.view.profile.id ? a : b;
      const ready = await active.wait(v=>(v.room?.board?.version ?? 0)>=board.version);
      const frame = renkBoard(ready);
      await command(active,{type:'game.action',roomId:ready.room!.id,version:frame.version,actionId:randomUUID(),action:planMove(frame)});
      await a.wait(v=>(v.room?.board?.version ?? 0)>frame.version);
    }
    await expect(page.getByRole('heading',{name:'Aftergame',exact:true})).toBeVisible();
    if (await page.getByRole('button',{name:'Close chat',exact:true}).isVisible() && mobile) await page.getByRole('button',{name:'Close chat',exact:true}).click();
    await shot('aftergame','main h1');

    await command(a,{type:'social.like',player:b.view.profile.id});
    await command(b,{type:'social.like',player:a.view.profile.id});
    await a.wait(v=>v.friends.length===1);
    await page.waitForTimeout(1300);    await command(a,{type:'dm.send',player:b.view.profile.id,text:'See you at another table.'});
    await page.getByRole('button',{name:'Friends',exact:true}).filter({visible:true}).first().click();
    await shot('friends','dialog[open]');
    await page.getByRole('dialog').getByRole('button',{name:/Direct message/}).click();
    await expect(page.getByText('See you at another table.',{exact:true})).toBeVisible();
    await shot('direct-messages','dialog[open]');
    await page.getByRole('button',{name:'Close',exact:true}).click();
    await command(a,{type:'room.leave'});
    await a.wait(v=>!v.room);
    await command(a,{type:'room.practice',game:'okey',mode:'classic',chat:false,language:'en'});
    await a.wait(v=>v.room?.board?.kind==='okey');
    await shot('okey-table','.okey-table');
  } finally {
    await writeFile(new URL('../visual-evidence.json', directory), JSON.stringify(evidence,null,2)+'\n');
    a?.close(); b?.close(); await context.close(); await companion.close();
  }
}

try {
  for (const device of ['desktop','mobile']) for (const theme of ['dark','light']) await sweep(device, theme);
} finally {
  await browser.close();
}
