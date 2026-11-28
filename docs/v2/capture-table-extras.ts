import {chromium, expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {confirmAge, english, WireSession, planMove, renkBoard} from '../../tests/browser/helpers';

const url = process.env.BIMASA_VISUAL_URL ?? 'http://127.0.0.1:43288';
const browser = await chromium.launch({channel:'chrome'});
const aContext = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
let bContext = await browser.newContext();
const aPage = await aContext.newPage();
let bPage = await bContext.newPage();
const screenshot = async (name: string) => aPage.screenshot({path:new URL(`./screenshots/${name}.png`,import.meta.url).pathname,fullPage:true,animations:'disabled'});
async function guest(page: typeof aPage) {
  await page.goto(url);
  await english(page);
  await page.getByRole('button',{name:/· Profile$/}).click();
  await confirmAge(page);
  await expect(page.getByRole('dialog',{name:'Profile'})).toBeVisible();
  await page.getByRole('button',{name:'Close',exact:true}).click();
  return WireSession.connect(page);
}
async function command(wire: WireSession, input: Parameters<WireSession['command']>[0]) {
  expect(await wire.command(input)).toEqual({ok:true});
}
let a: WireSession | undefined;
let b: WireSession | undefined;
try {
  a = await guest(aPage);
  b = await guest(bPage);
  await command(a,{type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'});
  const code = (await a.wait(view=>Boolean(view.room?.code))).room!.code!;
  await bPage.goto(new URL(`/?join=${code}`,url).href);
  await expect(bPage.locator('dialog input')).toHaveValue(code);
  await bPage.getByRole('dialog').getByRole('button',{name:'Join with a code',exact:true}).click();
  await a.wait(view=>view.room?.players.length===2);
  await command(a,{type:'room.start'});
  await command(a,{type:'room.ready'});
  await command(b,{type:'room.ready'});
  await a.wait(view=>view.room?.board?.kind==='renk');
  async function growTo(target: number) {
  if (!a || !b) throw new Error('Player sessions missing');
  for (let i=0;i<100 && renkBoard(a.view).hand.length<target;i++) {
    const current = renkBoard(a.view);
    const active = current.turn === a.view.profile.id ? a : b;
    const view = await active.wait(view=>(view.room?.board?.version ?? 0)>=current.version);
    const board = renkBoard(view);
    const action = board.legal.includes('draw') ? {type:'draw' as const}
      : board.legal.includes('pass') ? {type:'pass' as const} : planMove(board);
    await command(active,{type:'game.action',roomId:view.room!.id,version:board.version,actionId:randomUUID(),action});
    await a.wait(view=>(view.room?.board?.version ?? 0)>current.version);
  }
  await expect(aPage.locator('.card-hand .renk-card')).toHaveCount(target);
  }
  await growTo(14);
  await screenshot('renk-14-card-hand-mobile-dark');
  await growTo(20);
  await expect(aPage.locator('.card-hand .renk-card')).toHaveCount(20);
  await screenshot('renk-20-card-hand-mobile-dark');
  await aPage.getByRole('button',{name:'Expand hand'}).click();
  await expect(aPage.locator('.card-hand.expanded .renk-card')).toHaveCount(20);
  await screenshot('renk-20-card-expanded-mobile-dark');
  for (const width of [320,360,390,430,768,1024,1440]) {
    await aPage.setViewportSize({width,height:844});
    await expect(aPage.locator('.card-hand.expanded .renk-card')).toHaveCount(20);
    expect(await aPage.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await aPage.setViewportSize({width:390,height:844});

  await growTo(22);
  await screenshot('renk-22-card-expanded-mobile-dark');
  const peer = b.view.profile.id;
  const peerStorage = await bContext.storageState();
  b.close();
  await bContext.close();
  await a.wait(view=>Boolean(view.room?.players.find(seat=>seat.id===peer)?.reconnectUntil));
  await expect(aPage.locator('.table-seats .turn-time')).toBeVisible();
  await screenshot('reconnecting-player-mobile-dark');
  bContext = await browser.newContext({storageState:peerStorage});
  bPage = await bContext.newPage();
  await bPage.goto(url);
  b = await WireSession.connect(bPage);
  await a.wait(view=>view.room?.players.find(seat=>seat.id===peer)?.connected === true);
  await command(b,{type:'room.leave'});
  await a.wait(view=>Boolean(view.room?.canContinue));
  await expect(aPage.getByRole('button',{name:'Start a new match with bots'})).toBeVisible();
  await screenshot('continuation-consent-mobile-dark');
  await aPage.getByRole('button',{name:'Start a new match with bots'}).click();
  await a.wait(view=>Boolean(view.room?.casualRestart && view.room?.players.find(seat=>seat.bot)));
  await expect(aPage.locator('.renk-table')).toBeVisible();
  await screenshot('casual-restart-bot-mobile-dark');
  await command(a,{type:'room.leave'});
  await command(a,{type:'room.practice',game:'okey',mode:'classic',chat:false,language:'en'});
  const okey = await a.wait(view=>view.room?.board?.kind==='okey' && view.room.board.turn===view.profile.id);
  await aPage.getByRole('button',{name:'Group matching tiles',exact:true}).click();
  await expect(aPage.getByRole('button',{name:'Undo rack move',exact:true})).toBeVisible();
  await aPage.getByRole('button',{name:'Undo rack move',exact:true}).click();
  expect(a.view.room?.board?.version).toBe(okey.room!.board!.version);
  console.log('Verified deep link, 14, 20 and 22-card hands at seven widths, disconnect status, explicit bot vote, fresh casual deal, and rack grouping/undo without mutation.');
} finally {
  a?.close();
  b?.close();
  await browser.close();
}
