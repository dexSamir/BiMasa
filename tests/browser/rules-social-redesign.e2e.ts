import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {addRenkPlayer,fitsViewport} from './helpers';

const evidence=resolve('test-results/game-social-redesign');

test('all supported game launch panels keep defaults fast and rules discoverable across desktop, mobile and reduced motion',async({browser,baseURL})=>{
 const p=await addRenkPlayer(browser,baseURL!,'Synthetic Lobby');
 try{
  await p.page.keyboard.press('Escape');
  await p.page.getByRole('link',{name:'All games',exact:true}).click();
  for(const name of ['UNO','Okey','Goygoy']){
   const card=p.page.getByRole('button',{name:`${name} · Game settings`});
   await card.click();const panel=p.page.getByRole('dialog',{name:'Take a seat'});
   await expect(panel.locator('.launch-preview')).toBeVisible();
   await expect(panel.locator('.launch-advanced')).toHaveCount(0);
   await panel.getByRole('button',{name:'Table settings & house rules'}).click();
   if(name==='UNO')await expect(panel.getByRole('checkbox',{name:/Stack draw penalties/})).toBeChecked();
   if(name==='Okey')await expect(panel.getByRole('checkbox',{name:/Circular runs/})).toBeChecked();
   await fitsViewport(p.page);await p.page.keyboard.press('Escape');
  }
  await p.page.getByRole('button',{name:'Okey · Game settings'}).click();
  await mkdir(evidence,{recursive:true});
  await expect(p.page.locator('.game-launch')).toHaveCSS('opacity','1');
  await expect(p.page.getByRole('dialog')).toHaveCSS('opacity','1');
  await p.page.screenshot({path:`${evidence}/setup-desktop-dark.png`});
  await p.page.emulateMedia({reducedMotion:'reduce'});await p.page.setViewportSize({width:390,height:844});
  await fitsViewport(p.page);await p.page.screenshot({path:`${evidence}/setup-mobile-dark.png`});
  await p.page.keyboard.press('Escape');await p.page.setViewportSize({width:1280,height:900});
  await p.page.getByRole('button',{name:'Switch to light theme'}).click();
  await p.page.getByRole('button',{name:'Okey · Game settings'}).click();
  await expect(p.page.locator('.game-launch')).toHaveCSS('opacity','1');
  await p.page.screenshot({path:`${evidence}/setup-desktop-light.png`});
  await p.page.setViewportSize({width:390,height:844});await fitsViewport(p.page);
  await p.page.screenshot({path:`${evidence}/setup-mobile-light.png`});
  const audit=await new AxeBuilder({page:p.page}).withTags(['wcag2a','wcag2aa']).analyze();
  expect(audit.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))).toEqual([]);
 }finally{p.wire.close();await p.context.close()}
});

test('authorized messages have real delivery/read receipts, privacy, replies, search and mobile back navigation',async({browser,baseURL})=>{
 const a=await addRenkPlayer(browser,baseURL!,'Synthetic Rowan'),b=await addRenkPlayer(browser,baseURL!,'Synthetic Deniz');
 try{
  for(const p of [a,b])await p.page.keyboard.press('Escape');
  const aid=a.wire.view.profile.id,bid=b.wire.view.profile.id;
  // Reachability is established by a real shared room, then mutual consent.
  await a.wire.command({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'});
  const room=(await a.wire.wait(s=>Boolean(s.room?.code))).room!;
  await b.wire.command({type:'room.join',code:room.code!});
  expect(await a.wire.command({type:'friend.request',player:bid})).toEqual({ok:true});
  expect(await b.wire.command({type:'friend.accept',player:aid})).toEqual({ok:true});
  const open=async(p:typeof a,name:string)=>{await p.page.getByRole('button',{name:/^Friends/}).first().click();await p.page.getByRole('button',{name:`Direct message · ${name}`}).click()};
  await a.page.bringToFront();
  await open(a,'Synthetic Deniz');
  const composer=a.page.getByRole('dialog').getByRole('textbox',{name:'Write a message'});
  await composer.fill('A seat and a good conversation.');await expect(composer).toHaveValue('A seat and a good conversation.');await a.page.getByRole('dialog').getByRole('button',{name:'Send',exact:true}).click();
  await expect(a.page.getByRole('img',{name:'Delivered',exact:true})).toBeVisible();
  await b.page.bringToFront();await open(b,'Synthetic Rowan');
  await expect(a.page.getByRole('img',{name:'Read',exact:true})).toBeVisible();
  await mkdir(evidence,{recursive:true});
  await a.page.screenshot({path:`${evidence}/messages-desktop-dark.png`});
  await b.wire.command({type:'dm.receipts',enabled:false});
  await expect(a.page.getByRole('img',{name:'Read',exact:true})).toHaveCount(0);
  await expect(a.page.getByRole('img',{name:'Delivered',exact:true})).toBeVisible();
  await b.page.setViewportSize({width:390,height:844});
  await fitsViewport(b.page);await b.page.screenshot({path:`${evidence}/messages-mobile-dark.png`});
  await b.page.getByRole('button',{name:'Back',exact:true}).click();
  await b.page.getByRole('searchbox',{name:'Search friends and conversations'}).fill('Nobody');
  await expect(b.page.getByRole('button',{name:'Direct message · Synthetic Rowan'})).toHaveCount(0);
  await b.page.getByRole('searchbox').fill('Rowan');
  await b.page.getByRole('button',{name:'Direct message · Synthetic Rowan'}).click();
  await expect(b.page.locator('.chat-log .message-body').getByText('A seat and a good conversation.',{exact:true})).toBeVisible();
  await expect(b.page.locator('.social-thread > .direct-conversation')).toHaveCSS('opacity','1');
  const audit=await new AxeBuilder({page:b.page}).withTags(['wcag2a','wcag2aa']).analyze();
  expect(audit.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))).toEqual([]);
  await a.page.bringToFront();await a.page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click();
  await a.page.getByRole('button',{name:'Switch to light theme'}).click();
  await open(a,'Synthetic Deniz');await a.page.screenshot({path:`${evidence}/messages-desktop-light.png`});
  await a.page.setViewportSize({width:390,height:844});await fitsViewport(a.page);
  await a.page.screenshot({path:`${evidence}/messages-mobile-light.png`});
  await a.wire.command({type:'social.block',player:bid});
  expect((await b.page.request.get(`/api/dm/${aid}`)).status()).toBe(403);
 }finally{for(const p of [a,b]){p.wire.close();await p.context.close()}}
});

test('disabled teaching hints stay absent in real Okey components after refresh, reconnect and another match',async({browser,baseURL})=>{
 const p=await addRenkPlayer(browser,baseURL!,'Synthetic Tiles');
 try{
  await p.page.keyboard.press('Escape');
  await p.page.evaluate(()=>{localStorage.setItem('bimasa.teachingHints','false');window.dispatchEvent(new StorageEvent('storage',{key:'bimasa.teachingHints'}))});
  await p.page.request.post('/__fixtures/okey-finish',{data:{player:p.wire.view.profile.id}});
  expect(await p.wire.command({type:'room.practice',game:'okey',mode:'classic',chat:false,language:'en',beginner:true})).toEqual({ok:true});
  await p.wire.wait(s=>s.room?.board?.kind==='okey');
  const quiet=async()=>{
   await expect(p.page.locator('.okey-table')).toBeVisible();
   await expect(p.page.locator('.okey-practice-guide')).toHaveCount(0);
   await expect(p.page.locator('section.okey-finish-help')).toHaveCount(0);
   await expect(p.page.locator('.okey-turn-help')).toHaveCount(0);
   await expect(p.page.getByText('To pick up a draggable item, press the space bar.')).toHaveCount(0);
   await expect(p.page.getByText('Why can’t I finish?',{exact:true})).toBeVisible();
  };
  await quiet();
  await p.page.setViewportSize({width:390,height:844});
  await p.page.locator('.table-more').click();
  const settings=p.page.getByRole('dialog');
  await settings.getByRole('checkbox',{name:'Teaching hints',exact:true}).check();
  await settings.getByRole('checkbox',{name:'Teaching hints',exact:true}).uncheck();
  await settings.getByRole('button',{name:'Close',exact:true}).click();
  await quiet();await p.page.reload();await quiet();
  await p.context.setOffline(true);await p.context.setOffline(false);await quiet();
  await p.wire.command({type:'room.leave'});
  await p.wire.command({type:'room.practice',game:'renk',mode:'duel',chat:false,language:'en'});
  await p.wire.wait(s=>s.room?.board?.kind==='renk');
  await p.wire.command({type:'room.leave'});
  await p.wire.command({type:'room.practice',game:'okey',mode:'classic',chat:false,language:'en',beginner:true});
  await p.wire.wait(s=>s.room?.board?.kind==='okey');await quiet();
 }finally{p.wire.close();await p.context.close()}
});

test('exact circular rack finishes through the normal Okey UI after selecting black 1',async({browser,baseURL})=>{
 const p=await addRenkPlayer(browser,baseURL!,'Synthetic Circular');
 try{
  await p.page.keyboard.press('Escape');
  await p.page.evaluate(()=>localStorage.setItem('bimasa.teachingHints','off'));
  await p.page.request.post('/__fixtures/okey-circular',{data:{player:p.wire.view.profile.id}});
  expect(await p.wire.command({type:'room.practice',game:'okey',mode:'classic',chat:false,language:'en',circularSequences:true})).toEqual({ok:true});
  const room=(await p.wire.wait(s=>s.room?.board?.kind==='okey')).room!,board=room.board!;
  if(board.kind!=='okey')throw Error('Expected Okey fixture');
  const discard=board.hand.find(t=>t.color==='black'&&t.number===1)!;
  await p.page.locator(`[data-piece-id="${discard.id}"]`).click();
  await mkdir(evidence,{recursive:true});await p.page.screenshot({path:`${evidence}/okey-circular-selected-discard.png`});
  await p.page.getByRole('button',{name:'Submit winning hand',exact:true}).click();
  await p.wire.wait(s=>s.room?.board?.result?.winners.includes(p.wire.view.profile.id)===true);
  await expect(p.page.locator('.okey-victory')).toBeVisible();
  expect(await p.wire.command({type:'room.next',ready:true})).toEqual({ok:true});
  await p.wire.wait(s=>s.room?.status==='aftergame');
  expect(await p.wire.command({type:'room.rematch',ready:true})).toEqual({ok:true});
  await p.wire.wait(s=>s.room?.board?.result===null);
  await expect(p.page.locator('.okey-practice-guide')).toHaveCount(0);
  await expect(p.page.locator('section.okey-finish-help')).toHaveCount(0);
 }finally{p.wire.close();await p.context.close()}
});
