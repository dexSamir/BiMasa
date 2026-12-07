import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {addRenkPlayer,planMove,renkBoard,room,type Player} from './helpers';
import type {GameAction} from '@bimasa/shared';

test('Seven-O target selection survives reload and transfers only private hands across independent sessions',async({browser,baseURL})=>{
 const peers:Player[]=[];
 try {
  for(const nickname of ['Ada','Deniz','Ekin']) peers.push(await addRenkPlayer(browser,baseURL!,nickname));
  const host=peers[0];
  for(const {page} of peers) await page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click();
  expect(await host.wire.command({type:'room.create',game:'renk',mode:'trio',capacity:3,sevenZero:true,chat:false,language:'en',length:'standard'})).toEqual({ok:true});
  const code=room(await host.wire.wait(view=>!!view.room?.code)).code!;
  for(const peer of peers.slice(1)) expect(await peer.wire.command({type:'room.join',code})).toEqual({ok:true});
  expect(await host.wire.command({type:'room.start'})).toEqual({ok:true});
  for(const {wire} of peers) expect(await wire.command({type:'room.ready'})).toEqual({ok:true});
  await host.wire.wait(view=>view.room?.board?.kind==='renk');
  let sawSwap=false, sawRotation=false;
  for(let i=0;i<220 && (!sawSwap || !sawRotation);i++) {
   const latest=renkBoard(host.wire.view), actor=peers.find(peer=>peer.wire.view.profile.id===latest.turn)!;
   const board=renkBoard(await actor.wire.wait(view=>view.room?.board?.version===latest.version));
   if(board.roundResult) {
    expect(await host.wire.command({type:'room.next'})).toEqual({ok:true});
    await host.wire.wait(view=>(view.room?.board?.version??0)>board.version);continue;
   }
   if(board.swapPending) {
    await expect(actor.page.getByRole('region',{name:'Choose a player to swap hands with'})).toBeVisible();
    await expect(actor.page.locator('.uno-swap-targets button')).toHaveCount(2);
    const before=board.hand.map(card=>card.id), target=peers.find(peer=>peer.wire.view.profile.id===board.swapPending!.targets[0])!;
    const targetHand=renkBoard(await target.wire.wait(view=>view.room?.board?.version===board.version)).hand.map(card=>card.id);
    await actor.page.setViewportSize({width:390,height:844});
    await actor.page.reload();
    await actor.page.evaluate(() => {
      const backs:boolean[]=[];
      new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
        if(node instanceof HTMLElement && node.dataset.flightKind === 'chooseSwap') {
          backs.push(node.classList.contains('uno-back') && node.getAttribute('aria-hidden') === 'true' && !node.textContent);
          document.body.dataset.swapBacks=JSON.stringify(backs);
        }
      }))).observe(document.body,{childList:true});
    });
    await expect(actor.page.locator('.uno-swap-targets button')).toHaveCount(2);
    await actor.page.screenshot({path:'/tmp/bimasa-uno-seven-selection-mobile.png',fullPage:true});
    const reduced=await actor.page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
    const button=actor.page.locator('.uno-swap-targets').getByRole('button',{name:`Swap hands with ${target.wire.view.profile.nickname}`});
    await button.click();
    await actor.wire.wait(view=>(view.room?.board?.version??0)>board.version);
    await target.wire.wait(view=>(view.room?.board?.version??0)>board.version);
    expect(renkBoard(actor.wire.view).hand.map(card=>card.id)).toEqual(targetHand);
    expect(renkBoard(target.wire.view).hand.map(card=>card.id)).toEqual(before);
    await expect(actor.page.locator('.uno-transfer-receipt')).toContainText('swapped hands');
    await expect(actor.page.locator('.uno-transfer-receipt')).toHaveCSS('opacity','1');
    await actor.page.screenshot({path:'/tmp/bimasa-uno-seven-transfer-mobile.png',fullPage:true});
    if(reduced) expect(await actor.page.locator('body').getAttribute('data-swap-backs')).toBeNull();
    else await expect.poll(() => actor.page.locator('body').getAttribute('data-swap-backs')).toBe(JSON.stringify(Array(6).fill(true)));
    await actor.page.emulateMedia({reducedMotion:'reduce'});
    sawSwap=true;continue;
   }
   const desired=board.hand.find(card=>board.playable.includes(card.id)&&card.kind==='number'&&card.number===(!sawSwap?7:0));
   const action:GameAction=desired?{type:'play',id:desired.id,declare:true}:planMove(board);
   expect(await actor.wire.command({type:'game.action',roomId:room(actor.wire.view).id,version:board.version,actionId:randomUUID(),action})).toEqual({ok:true});
   const after=renkBoard(await host.wire.wait(view=>(view.room?.board?.version??0)>board.version));
   if(after.move?.handTransfer?.kind==='rotate') {
    sawRotation=true;
    await expect(host.page.locator('.uno-transfer-receipt')).toContainText('direction of play');
    await expect(host.page.locator('.uno-transfer-receipt')).toHaveCSS('opacity','1');
    await host.page.screenshot({path:'/tmp/bimasa-uno-zero-rotation-desktop.png',fullPage:true});
   }
  }
  expect(sawSwap).toBe(true);expect(sawRotation).toBe(true);
 } finally {for(const peer of peers){peer.wire.close();await peer.context.close();}}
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
   if(board.turn===snapshot.profile.id) {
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
