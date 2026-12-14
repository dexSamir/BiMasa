import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {addRenkPlayer,planMove,renkBoard,room,type Player} from './helpers';
import type {GameAction} from '@bimasa/shared';

test('Seven-O target selection survives reload and transfers only private hands across independent sessions', async ({browser, baseURL}) => {
  const peers: Player[] = [];
  try {
    for (const nickname of ['Ada','Deniz','Ekin']) peers.push(await addRenkPlayer(browser, baseURL!, nickname));
    const [host, next, target] = peers;
    const id = (peer: Player) => peer.wire.view.profile.id;
    for (const {page} of peers) await page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click();
    expect((await host.page.request.post('/__fixtures/gameplay-polish',{data:{player:id(host)}})).status()).toBe(204);
    expect(await host.wire.command({type:'room.create',game:'renk',mode:'trio',capacity:3,sevenZero:true,chat:false,language:'en',length:'standard'})).toEqual({ok:true});
    const code = room(await host.wire.wait(view => !!view.room?.code)).code!;
    for (const peer of peers.slice(1)) expect(await peer.wire.command({type:'room.join',code})).toEqual({ok:true});
    expect(await host.wire.command({type:'room.start'})).toEqual({ok:true});
    for (const {wire} of peers) expect(await wire.command({type:'room.ready'})).toEqual({ok:true});
    await host.wire.wait(view => view.room?.board?.kind === 'renk');

    const send = async (peer: Player, boardVersion: number, action: GameAction) => {
      expect(await peer.wire.command({type:'game.action',roomId:room(peer.wire.view).id,version:boardVersion,actionId:randomUUID(),action})).toEqual({ok:true});
    };
    const playCard = async (peer: Player, rank: number | 'reverse') => {
      const snapshot = await peer.wire.wait(({room}) => room?.board?.kind === 'renk' &&
        room.board.turn === id(peer) && room.board.legal.includes('play'));
      const board = renkBoard(snapshot);
      const card = board.hand.find(piece => rank === 'reverse' ? piece.kind === 'reverse' : piece.number === rank)!;
      expect(board.playable).toContain(card.id);
      await send(peer,board.version,{type:'play',id:card.id});
    };
    const declare = async (peer: Player) => {
      const board = renkBoard(await peer.wire.wait(({room}) => room?.board?.legal.includes('declare') === true));
      await send(peer,board.version,{type:'declare'});
    };

    await playCard(host,7);
    const pending = renkBoard(await host.wire.wait(view => view.room?.board?.kind === 'renk' && Boolean(view.room.board.swapPending)));
    const targetHand = renkBoard(await target.wire.wait(view => view.room?.board?.version === pending.version)).hand;
    await host.page.setViewportSize({width:390,height:844});
    await host.page.reload();
    await expect(host.page.locator('.uno-swap-targets button')).toHaveCount(2);
    await host.page.locator('.uno-swap-targets').getByRole('button',{name:'Swap hands with Ekin'}).click();
    const [hostAfter, targetAfter] = await Promise.all([host,target].map(peer => peer.wire.wait(view => (view.room?.board?.version ?? 0) > pending.version)));
    expect(renkBoard(hostAfter).hand).toEqual(targetHand);
    expect(renkBoard(targetAfter).hand).toEqual(pending.hand);
    const exchange = host.page.locator('[data-transfer=swap]');
    await expect(exchange).toContainText('swapped hands');
    await expect(exchange.locator('.uno-transfer-stack .uno-back')).toHaveCount(6);
    await expect(exchange.locator('[data-transfer-from]').first()).toHaveAttribute('data-transfer-to',id(target));
    await expect(exchange.locator('[data-transfer-from]').last()).toHaveAttribute('data-transfer-to',id(host));

    await host.page.emulateMedia({reducedMotion:'reduce'});
    await playCard(next,'reverse');
    await playCard(host,4);
    await declare(host);
    await playCard(target,6);
    await declare(target);
    await expect(host.page.locator('.uno-effects').getByText('Ekin called UNO!')).toBeVisible();
    await playCard(next,0);
    const rotated = renkBoard(await host.wire.wait(view => view.room?.board?.move?.handTransfer?.kind === 'rotate'));
    expect(rotated.direction).toBe(-1);
    expect(rotated.vulnerable).toBe(id(host));
    const rotation = host.page.locator('[data-transfer=rotate]');
    await expect(rotation).toHaveAttribute('data-direction','-1');
    await expect(rotation).toHaveAttribute('data-reduced','true');
    await expect(rotation).toContainText('direction of play');
    await expect(rotation.locator('[data-transfer-from]').first()).toHaveAttribute('data-transfer-to',id(target));
    await expect(rotation.locator('.uno-transfer-stack')).toHaveCount(0);
  } finally {
    for (const {wire,context} of peers) {
      wire.close();
      await context.close();
    }
  }
});

test('live consecutive UNO bots publish readable action intervals',async({browser,baseURL})=>{
 const peer=await addRenkPlayer(browser,baseURL!,'Pacing');
 try {
  await peer.page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click();
  expect(await peer.wire.command({type:'room.practice',game:'renk',mode:'classic',capacity:4,chat:false,language:'en'})).toEqual({ok:true});
  await peer.wire.wait(view=>view.room?.board?.kind==='renk');
  const intervals:number[]=[];
  for(let step=0;step<24&&intervals.length<5;step++) {
   const snapshot=peer.wire.view, board=renkBoard(snapshot);
   if(board.roundResult) break;
   if((board.vulnerable ?? board.turn)===snapshot.profile.id) {
    expect(await peer.wire.command({type:'game.action',roomId:room(snapshot).id,version:board.version,actionId:randomUUID(),action:planMove(board)})).toEqual({ok:true});
   }
   const next=await peer.wire.wait(view=>(view.room?.board?.version??0)>board.version);
   if(board.turn!==snapshot.profile.id && next.room?.board?.move?.actor!==snapshot.profile.id && board.move?.actor && board.move.actor!==snapshot.profile.id) {
    const interval=next.serverNow-snapshot.serverNow;
    intervals.push(interval);expect(interval).toBeGreaterThanOrEqual(950);expect(interval).toBeLessThan(2_500);
   }
  }
  expect(intervals.length).toBeGreaterThanOrEqual(3);
  console.log(`UNO measured bot publication intervals (ms): ${intervals.join(', ')}`);
  await peer.page.screenshot({path:'/tmp/bimasa-uno-bot-pacing-desktop.png',fullPage:true});
 } finally {peer.wire.close();await peer.context.close();}
});
