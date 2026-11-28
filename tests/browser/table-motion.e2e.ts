import { randomUUID } from 'node:crypto';
import { test, expect, type Page, type Locator } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { addRenkPlayer, fitsViewport, planMove, renkBoard, room, screenshot, type Player } from './helpers';

type Trace = {kind: string; text: string; ariaHidden: string | null; hasId: boolean};
declare global { interface Window { tableFlightTrace?: Trace[]; } }

async function observeFlights(page: Page) {
  await page.evaluate(() => {
    window.tableFlightTrace = [];
    new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof HTMLElement) || !node.classList.contains('table-flight')) continue;
          window.tableFlightTrace?.push({
            kind: node.dataset.flightKind ?? '',
            text: node.textContent ?? '',
            ariaHidden: node.getAttribute('aria-hidden'),
            hasId: node.hasAttribute('id') || node.hasAttribute('data-piece-id'),
          });
        }
      }
    }).observe(document.body, {childList: true});
  });
}

const trace = (page: Page) => page.evaluate(() => window.tableFlightTrace ?? []);
const game = (page: Page): Locator => page.locator('.game-board');

test('authoritative Renk flights conceal draws, respect reduced motion and do not replay on reconnect', async ({ browser, baseURL }, info) => {
  const peers: Player[] = [];
  try {
    const recordVideo = process.env.BIMASA_CAPTURE_MOTION
      ? {dir: info.outputPath('video'), size: {width: 960, height: 675}}
      : undefined;
    for (const name of ['Deniz', 'Ada']) peers.push(await addRenkPlayer(browser, baseURL!, name, recordVideo));
    const [a, b] = peers;
    await Promise.all(peers.map(async ({page}) => {
      await page.getByRole('button', {name: 'Close', exact: true}).click();
      await observeFlights(page);
    }));
    expect(await a.wire.command({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true});
    const code = room(await a.wire.wait(view => !!view.room?.code)).code!;
    expect(await b.wire.command({type:'room.join',code})).toEqual({ok:true});
    expect(await a.wire.command({type:'room.start'})).toEqual({ok:true});
    await Promise.all(peers.map(({page}) => expect(page.getByRole('button',{name:'I’m ready'})).toBeVisible()));
    for (const {wire} of peers) expect(await wire.command({type:'room.ready'})).toEqual({ok:true});
    await Promise.all(peers.map(({page}) => expect(game(page).locator('.card-hand')).toBeVisible()));
    const dealt = Object.values(renkBoard(a.wire.view).counts).reduce((total,count) => total + count, 0);
    await expect.poll(async () => (await trace(a.page)).filter(move => move.kind === 'deal')).toEqual(
      Array.from({length:dealt}, () => ({kind:'deal',text:'',ariaHidden:'true',hasId:false})),
    );
    let board = renkBoard(a.wire.view);
    let actor = peers.find(({wire}) => wire.view.profile.id === board.turn)!;
    if (renkBoard(await actor.wire.wait(view => view.room?.board?.version === board.version)).legal.includes('chooseColor')) {
      expect(await actor.wire.command({type:'game.action',roomId:room(actor.wire.view).id,version:board.version,actionId:randomUUID(),action:{type:'chooseColor',color:'green'}})).toEqual({ok:true});
      board = renkBoard(await a.wire.wait(view => (view.room?.board?.version ?? 0) > board.version));
      actor = peers.find(({wire}) => wire.view.profile.id === board.turn)!;
    }
    const observer = actor === a ? b : a;
    await actor.page.emulateMedia({reducedMotion:'reduce'});
    const version = board.version;
    const command = {type:'game.action',roomId:room(actor.wire.view).id,version, actionId:randomUUID(),action:{type:'draw'}} as const;
    expect(await actor.wire.command(command)).toEqual({ok:true});
    await expect.poll(async () => (await trace(observer.page)).filter(move => move.kind === 'draw')).toEqual([
      {kind:'draw',text:'',ariaHidden:'true',hasId:false},
    ]);
    expect((await trace(actor.page)).some(move => move.kind === 'draw')).toBe(false);
    const observed = renkBoard(await observer.wire.wait(view => (view.room?.board?.version ?? 0) > version));
    expect(observed.move).toEqual({action:'draw',actor:actor.wire.view.profile.id,version:observed.version,draws:[{player:actor.wire.view.profile.id,count:1}]});
    expect(await actor.wire.command(command)).toEqual({ok:true});
    const width = 390;
    await observer.page.setViewportSize({width,height:844});
    await observer.page.screenshot({path:info.outputPath('renk-authoritative-table.png'),fullPage:true});
    expect((await trace(observer.page)).filter(move=>move.kind==='draw')).toHaveLength(1);
    await observer.page.addInitScript(() => {
      new MutationObserver((records) => {
        if (records.some(record => [...record.addedNodes].some(node => node instanceof HTMLElement && node.classList.contains('table-flight'))))
          document.documentElement.dataset.replayedFlight = 'yes';
      }).observe(document, {childList:true,subtree:true});
    });
    await observer.page.reload();
    await expect(game(observer.page).locator('.card-hand')).toBeVisible();
    for (const size of [{width:320,height:660},{width:360,height:740},{width:390,height:844},{width:430,height:932},{width:844,height:390}]) {
      await observer.page.setViewportSize(size);
      expect(await observer.page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
    }
    await expect(observer.page.locator('html')).not.toHaveAttribute('data-replayed-flight','yes');
    await observer.page.setViewportSize({width,height:844});
    const audit = await new AxeBuilder({page:observer.page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    expect(audit.violations.map(({id,nodes})=>({id,targets:nodes.map(node=>node.target)}))).toEqual([]);
    for (let step = 0; step < 80 && renkBoard(observer.wire.view).hand.length < 20; step++) {
      const current = renkBoard(observer.wire.view);
      const active = peers.find(({wire}) => wire.view.profile.id === current.turn)!.wire;
      const view = await active.wait(({room}) => (room?.board?.version ?? 0) >= current.version);
      const board = renkBoard(view);
      const action = board.legal.includes('draw') ? {type:'draw' as const}
        : board.legal.includes('pass') ? {type:'pass' as const} : planMove(board);
      expect(await active.command({type:'game.action',roomId:room(view).id,version:board.version,actionId:randomUUID(),action})).toEqual({ok:true});
      await observer.wire.wait(({room}) => (room?.board?.version ?? 0) > current.version);
    }
    await observer.page.setViewportSize({width:320,height:660});
    await observer.page.getByRole('button',{name:'Expand hand'}).click();
    await expect(observer.page.locator('.card-hand.expanded .renk-card')).toHaveCount(20);
    await fitsViewport(observer.page);
    await screenshot(observer.page,info,'renk-expanded-20-card-mobile-dark');
  } finally {
    for (const {wire,context} of peers) {
      wire.close();
      await context.close();
    }
  }
});
