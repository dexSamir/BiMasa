import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {addRenkPlayer,fitsViewport,room,type Player} from './helpers';
import {curatedKelimeQuestions} from '../../packages/game-kelime/src/curated';
import type {KelimeView,OkeyView,RenkView} from '@bimasa/shared';

test('2v2 keeps teammate cards visible and swaps through a real seat; zero traces rotation',async({browser,baseURL})=>{
 const peers:Player[]=[];
 try{
  for(const name of ['Host','West','Partner','East']){
   const peer=await addRenkPlayer(browser,baseURL!,name);peers.push(peer);
   await peer.page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click();
  }
  const [host,west,partner,east]=peers;
  await host.page.request.post('/__fixtures/gameplay-polish',{data:{player:host.wire.view.profile.id}});
  expect(await host.wire.command({type:'room.create',game:'renk',mode:'teams',capacity:4,sevenZero:true,chat:true,language:'en'})).toEqual({ok:true});
  const table=room(host.wire.view);
  for(const peer of peers.slice(1))expect(await peer.wire.command({type:'room.join',code:table.code!,inviteRoom:table.id})).toEqual({ok:true});
  expect(await host.wire.command({type:'room.start'})).toEqual({ok:true});
  for(const peer of peers)expect(await peer.wire.command({type:'room.ready'})).toEqual({ok:true});
  await host.wire.wait(v=>v.room?.board?.kind==='renk');
  const board=()=>room(host.wire.view).board as RenkView;
  await expect(host.page.getByRole('region',{name:'Teammate’s cards'})).toContainText('Partner');
  expect(board().teammate?.player).toBe(partner.wire.view.profile.id);
  await expect(host.page.locator('.uno-teammate-cards .renk-card')).toHaveCount(board().teammate!.hand.length);
  await expect(host.page.locator('.renk-table [data-team=ours]')).toHaveCount(2);
  await expect(host.page.locator('.renk-table .uno-opponent-hand')).toHaveCount(2);
  await host.page.setViewportSize({width:390,height:844});await fitsViewport(host.page);
  await expect(host.page.locator('.table-flight')).toHaveCount(0);
  await host.page.screenshot({path:'/tmp/bimasa-polish-renk-mobile.png',fullPage:true});
  const seven=board().hand.find(c=>c.number===7)!;
  const card=host.page.locator(`[data-piece-id="${seven.id}"]`);
  await card.click();await card.click();
  await expect(host.page.locator('[data-swap-target]')).toHaveCount(3);
  await expect(host.page.locator('.uno-seat-instruction')).toBeVisible();
  await host.page.locator(`[data-seat-id="${east.wire.view.profile.id}"] .seat-avatar button`).click();
  await expect(host.page.locator('.uno-transfer-receipt')).toContainText('East');
  await expect(host.page.locator('.uno-transfer-paths path')).toHaveCount(2);
  await expect(host.page.locator('[data-swap-target]')).toHaveCount(0);
  const after=await west.wire.wait(v=>v.room?.board?.turn===west.wire.view.profile.id&&!((v.room?.board as RenkView).swapPending));
  const next=after.room!.board as RenkView;
  expect(await west.wire.command({type:'game.action',roomId:table.id,version:next.version,actionId:randomUUID(),action:{type:'play',id:next.hand.find(c=>c.number===0)!.id}})).toEqual({ok:true});
  await expect(host.page.locator('.uno-transfer-paths path')).toHaveCount(4);
  await expect(host.page.locator('.uno-transfer-receipt')).toContainText('→');
  const rotated=await partner.wire.wait(v=>v.room?.board?.turn===partner.wire.view.profile.id);
  const partnerBoard=rotated.room!.board as RenkView;
  expect(await partner.wire.command({type:'game.action',roomId:table.id,version:partnerBoard.version,actionId:randomUUID(),action:{type:'play',id:partnerBoard.hand.find(c=>c.kind==='reverse')!.id}})).toEqual({ok:true});
  await expect(host.page.locator('.renk-flow')).toHaveAttribute('aria-label','Counterclockwise');
  await host.page.setViewportSize({width:1280,height:900});await fitsViewport(host.page);
  await expect(host.page.locator('.renk-flow')).toHaveCSS('opacity','1');
  await expect(host.page.locator('.uno-transfer-paths')).toHaveCount(0);
  const boxes=await host.page.locator('.renk-table').evaluate(table=>({cards:table.querySelector('.uno-teammate')!.getBoundingClientRect().bottom,piles:table.querySelector('.table-center')!.getBoundingClientRect().top,padding:getComputedStyle(table).paddingTop,main:table.closest('main')!.className}));
  expect(boxes.cards,JSON.stringify(boxes)).toBeLessThan(boxes.piles);
  await expect(host.page.locator('.table-flight')).toHaveCount(0);
  await host.page.screenshot({path:'/tmp/bimasa-polish-renk-desktop.png',fullPage:true});
 }finally{for(const peer of peers){peer.wire.close();await peer.context.close();}}
});


test('Party accepts a punctuation variant, shows the canonical reveal and advances the table queue',async({browser,baseURL})=>{
 const peers:Player[]=[];
 try{
  for(const name of ['Ada','Deniz','Ekin']){const peer=await addRenkPlayer(browser,baseURL!,name);await peer.page.setViewportSize({width:390,height:844});peers.push(peer);await peer.page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click();}
  const host=peers[0];
  expect(await host.wire.command({type:'room.create',game:'kelime',mode:'classic',capacity:3,chat:false,language:'en',kelime:{mode:'party',lives:2,turnSeconds:20,difficulty:'mixed'}})).toEqual({ok:true});
  const table=room(host.wire.view);
  for(const peer of peers.slice(1))expect(await peer.wire.command({type:'room.join',code:table.code!,inviteRoom:table.id})).toEqual({ok:true});
  expect(await host.wire.command({type:'room.start'})).toEqual({ok:true});
  for(const peer of peers)expect(await peer.wire.command({type:'room.ready'})).toEqual({ok:true});
  const board=(await host.wire.wait(v=>v.room?.board?.kind==='kelime')).room!.board as KelimeView;
  const actor=peers.find(p=>p.wire.view.profile.id===board.turn)!;
  await expect(actor.page.locator('.kelime-turn-order [aria-current=step]')).toContainText(actor.wire.view.profile.nickname);
  const answer=curatedKelimeQuestions.find(q=>q.id===board.question.id)!.answers[0];
  await actor.page.bringToFront();
  const answerField=actor.page.getByRole('textbox',{name:'Your answer',exact:true});
  await answerField.click();
  await answerField.pressSequentially(answer.text+'!');
  await expect(actor.page.getByRole('textbox',{name:'Your answer',exact:true})).toHaveValue(answer.text+'!');
  await actor.page.getByRole('button',{name:'Submit answer',exact:true}).click();
  await expect(actor.page.locator('.rarity-reveal')).toContainText(answer.text);
  await expect(actor.page.locator('.kelime-jury')).toHaveCount(0);
  await expect(actor.page.locator('.kelime-turn-order [aria-current=step]')).not.toContainText(actor.wire.view.profile.nickname);
  await fitsViewport(actor.page);
  await actor.page.screenshot({path:'/tmp/bimasa-polish-kelime-party-mobile.png',fullPage:true});
 }finally{for(const peer of peers){peer.wire.close();await peer.context.close();}}
});


test('Okey explains the screenshot hand and its false joker without changing finish rules',async({browser,baseURL})=>{
 const peer=await addRenkPlayer(browser,baseURL!,'Okey host');
 try{
  await peer.page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click();
  await peer.page.request.post('/__fixtures/gameplay-polish',{data:{player:peer.wire.view.profile.id}});
  expect(await peer.wire.command({type:'room.practice',game:'okey',mode:'classic',chat:false,language:'en'})).toEqual({ok:true});
  const board=(await peer.wire.wait(v=>v.room?.board?.kind==='okey')).room!.board as OkeyView;
  const tutorial=peer.page.getByRole('dialog');
  if(await tutorial.isVisible())await peer.page.keyboard.press('Escape');
  const discard=board.hand.find(t=>t.color==='red'&&t.number===6)!;
  await peer.page.locator(`[data-piece-id="${discard.id}"]`).click();
  await expect(peer.page.locator('.okey-finish-help')).toContainText('remaining 14 tiles');
  await peer.page.getByText('Why can’t I finish?',{exact:true}).click();
  await expect(peer.page.locator('.okey-finish-help')).toContainText('13–1–2 is not');
  await expect(peer.page.locator('.okey-finish-help')).toContainText('Black 13');
  await expect(peer.page.locator('.okey-leftovers .okey-tile')).toHaveCount(5);
  await peer.page.setViewportSize({width:390,height:844});await fitsViewport(peer.page);
  await peer.page.screenshot({path:'/tmp/bimasa-polish-okey-helper.png',fullPage:true});
 }finally{peer.wire.close();await peer.context.close();}
});
