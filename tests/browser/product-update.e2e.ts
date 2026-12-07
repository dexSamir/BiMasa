import {mkdir} from 'node:fs/promises';
import {test,expect,type Browser,type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {english,fitsViewport,WireSession,type Player} from './helpers';
import {kelimeQuestions} from '../../packages/game-kelime/src/catalog';
import type {GameAction,KelimeView,GoygoyView} from '@bimasa/shared';

const evidence='/tmp/bimasa-product-update';
let visitor=0;
async function player(browser:Browser,baseURL:string,_index:number,width=1280):Promise<Player> {
 const context=await browser.newContext({baseURL,viewport:{width,height:width<600?900:1000}});
 // Adult synthetic test identity, independent of the user's real account.
 const response=await context.request.post('/api/guest',{data:{adult:true},headers:{'x-forwarded-for':`198.19.${process.pid%256}.${++visitor}`}});expect(response.ok()).toBe(true);
 const page=await context.newPage();await page.goto('/');await english(page);
 const wire=await WireSession.connect(page);expect(wire.view.profile.id).toBeTruthy();
 return {context,page,wire};
}
const cohorts=new WeakMap<Player,Player[]>();
const board=(p:Player)=>p.wire.view.room!.board as KelimeView;
async function action(p:Player,action:GameAction) {
 const room=p.wire.view.room!,version=room.board!.version;
 expect(await p.wire.command({type:'game.action',roomId:room.id,version,actionId:crypto.randomUUID(),action})).toEqual({ok:true});
 await Promise.all((cohorts.get(p)??[p]).map(peer=>peer.wire.wait(s=>(s.room?.board?.version??0)>version)));
}
async function startParty(players:Player[],capacity=players.length) {
 const host=players[0]!;
 for(const p of players)cohorts.set(p,players);
 expect(await host.wire.command({type:'room.create',game:'kelime',mode:'classic',capacity,chat:true,language:'en',kelime:{mode:'party',lives:1,turnSeconds:20,difficulty:'mixed'}})).toEqual({ok:true});
 const room=host.wire.view.room!;
 for(const p of players.slice(1))expect(await p.wire.command({type:'room.join',code:room.code!})).toEqual({ok:true});
 expect(await host.wire.command({type:'room.start'})).toEqual({ok:true});
 for(const p of players)expect(await p.wire.command({type:'room.ready'})).toEqual({ok:true});
 await Promise.all(players.map(p=>p.wire.wait(s=>s.room?.board?.rule==='kelime-2')));
}
async function capture(page:Page,name:string) {await page.waitForTimeout(650);await mkdir(evidence,{recursive:true});await page.screenshot({path:`${evidence}/${name}.png`,fullPage:true,animations:'disabled'});}

test('three-player Parti: jury, towers, five-round result, and mobile input',async({browser,baseURL})=>{
 const players:Player[]=[];
 try{
  for(let i=0;i<3;i++)players.push(await player(browser,baseURL!,i,i===0?390:1280));
  await startParty(players);
  const host=players[0]!;
  await expect(host.page.locator('.kelime-center')).toBeVisible();await fitsViewport(host.page);
  await capture(players[1]!.page,'kelime-desktop-dark');await capture(host.page,'kelime-mobile-dark');
  const first=players.find(p=>p.wire.view.profile.id===board(host).turn)!;
  await action(first,{type:'kelime.answer',text:'An original jury answer'});
  const voters=players.filter(p=>p!==first);
  for(const p of voters){await expect(p.page.getByRole('button',{name:'Accept',exact:true})).toBeVisible();await p.page.getByRole('button',{name:'Accept',exact:true}).click();await p.wire.wait(s=>s.room?.board?.kind==='kelime'&&Boolean(s.room.board.used.length)||Boolean(s.room?.board?.kind==='kelime'&&s.room.board.party?.jury?.voted.includes(p.wire.view.profile.id)));}
  await host.wire.wait(s=>s.room?.board?.kind==='kelime'&&s.room.board.used.length===1);
  await expect(host.page.locator('.rarity-reveal')).toContainText('Rare');await capture(players[1]!.page,'kelime-rarity-reveal');
  expect(board(host).scores[first.wire.view.profile.id]).toBe(50);
  for(let round=1;round<=5;round++) {
   while(!board(host).roundResult&&!board(host).result){const active=players.find(p=>p.wire.view.profile.id===board(host).turn)!;await action(active,{type:'kelime.skip'});}
   if(round===1)await capture(host.page,'kelime-tower-progression');
   if(round<5){expect(await host.wire.command({type:'room.next'})).toEqual({ok:true});await Promise.all(players.map(p=>p.wire.wait(s=>s.room?.board?.round===round+1)));expect(Object.values(board(host).lives)).toEqual([1,1,1]);}
  }
  await expect(host.page.locator('.aftergame-result')).toBeVisible();expect(host.wire.view.room?.status).toBe('aftergame');
 }finally{for(const p of players){p.wire.close();await p.context.close();}}
});

test('large Parti tables stay identifiable across phone, tablet, desktop, themes and reduced motion',async({browser,baseURL})=>{
 const p=await player(browser,baseURL!,0);
 try{
  for(const count of [3,4,6,8,10]) {
   expect(await p.wire.command({type:'room.practice',game:'kelime',mode:'classic',capacity:count,chat:false,language:'en',kelime:{mode:'party',lives:2,turnSeconds:20,difficulty:'mixed'}})).toEqual({ok:true});
   await expect(p.page.locator('.kelime-table .spatial-seats>li')).toHaveCount(count);
   for(const width of [320,375,390,430,768,1280,1920]) {
    await p.page.setViewportSize({width,height:width<600?900:1080});await fitsViewport(p.page);
    const names=p.page.locator('.kelime-table .seat-info>strong,.kelime-table .seat-name-trigger>strong');await expect(names).toHaveCount(count);
    if(count===10&&[320,1280].includes(width))await capture(p.page,`kelime-${count}-${width}-dark`);
   }
   expect(await p.wire.command({type:'room.leave'})).toEqual({ok:true});
  }
  expect(await p.wire.command({type:'room.practice',game:'kelime',mode:'classic',capacity:10,chat:false,language:'en',kelime:{mode:'party',lives:2,turnSeconds:20,difficulty:'mixed'}})).toEqual({ok:true});
  await p.page.emulateMedia({reducedMotion:'reduce'});await p.page.evaluate(()=>document.documentElement.dataset.theme='light');await capture(p.page,'kelime-ten-light');
  const axe=await new AxeBuilder({page:p.page}).include('.kelime-center').analyze();expect(axe.violations.filter(v=>v.impact==='critical'||v.impact==='serious')).toEqual([]);
 }finally{p.wire.close();await p.context.close();}
});

test('Kelime late joining waits for the round boundary and bot practice never fabricates a jury',async({browser,baseURL})=>{
 const players:Player[]=[];
 try{
  for(let i=0;i<4;i++)players.push(await player(browser,baseURL!,i,i===3?375:1280));
  await startParty(players.slice(0,3),4);for(const p of players)cohorts.set(p,players);
  const host=players[0]!,late=players[3]!;
  expect(await late.wire.command({type:'room.join',code:host.wire.view.room!.code!,inviteRoom:host.wire.view.room!.id})).toEqual({ok:true});
  await expect(late.page.locator('.late-join-notice')).toBeVisible();expect(board(late).legal).toEqual([]);
  for(let i=0;i<2;i++){const active=players.find(p=>p.wire.view.profile.id===board(host).turn)!;await action(active,{type:'kelime.skip'});}
  expect(await host.wire.command({type:'room.next'})).toEqual({ok:true});await late.wire.wait(s=>s.room?.board?.round===2);expect(board(late).scores[late.wire.view.profile.id]).toBe(0);await expect(late.page.locator('.late-join-notice')).toBeHidden();
  for(const p of players)expect(await p.wire.command({type:'room.leave'})).toEqual({ok:true});
  expect(await host.wire.command({type:'room.practice',game:'kelime',mode:'trio',capacity:3,chat:false,language:'en',kelime:{mode:'party',lives:2,turnSeconds:20,difficulty:'mixed'}})).toEqual({ok:true});
  await host.wire.wait(s=>s.room?.board?.turn===host.wire.view.profile.id);
  await host.page.getByRole('textbox',{name:'Your answer',exact:true}).fill('An unrecognized practice answer');await host.page.getByRole('button',{name:'Submit answer',exact:true}).click();
  await expect(host.page.locator('#kelime-error')).toContainText('not accepted');await expect(host.page.locator('.kelime-jury')).toHaveCount(0);
 }finally{for(const p of players){p.wire.close();await p.context.close();}}
});

test('daily challenge keeps a deadline across reload, completes seven answers and exports a spoiler-free card',async({browser,baseURL})=>{
 const p=await player(browser,baseURL!,0,390);
 try{
  await p.page.goto('/gunun-7si');await expect(p.page.getByRole('button',{name:'Build today’s tower'})).toBeVisible();await p.page.getByRole('button',{name:'Build today’s tower'}).click();
  const first=(await (await p.context.request.get('/api/kelime-daily')).json()) as {deadline:number};await p.page.reload();
  expect(((await (await p.context.request.get('/api/kelime-daily')).json()) as {deadline:number}).deadline).toBe(first.deadline);
  for(let i=0;i<7;i++) {
   const view=await (await p.context.request.get('/api/kelime-daily')).json() as {question:{text:string}};
   const q=kelimeQuestions.find(q=>q.text===view.question.text)!;
   await p.page.getByRole('textbox',{name:'Your answer',exact:true}).fill(q.answers[0]!.text);
   await p.page.getByRole('button',{name:'Submit answer',exact:true}).click();
   if(i<6)await expect(p.page.locator('.daily-kelime-status')).toContainText(`${i+2} / 7`);
  }
  await expect(p.page.locator('.daily-kelime-result')).toBeVisible();await fitsViewport(p.page);await capture(p.page,'daily-seven-result');
  const download=p.page.waitForEvent('download');await p.page.getByRole('button',{name:'Download card'}).click();const image=await download;expect(image.suggestedFilename()).toMatch(/bimasa-gunun-7si/);await image.saveAs(evidence+'/daily-result-card.png');
 }finally{p.wire.close();await p.context.close();}
});

test('public profiles have server metadata, private defaults, canonical URLs and safe sharing',async({browser,baseURL})=>{
 const p=await player(browser,baseURL!,0,390);
 try{
  const username=`player_${Date.now()}`;
  expect((await p.context.request.post('/api/public-profile/settings',{data:{username,visible:false}})).ok()).toBe(true);
  expect((await p.context.request.get(`/api/public-profiles/${username}`)).status()).toBe(404);
  expect((await p.context.request.post('/api/public-profile/settings',{data:{username,visible:true}})).ok()).toBe(true);
  const html=await (await p.context.request.get(`/@${username}`,{headers:{accept:'text/html'}})).text();expect(html).toContain('twitter:card');expect(html).toContain(`@${username}`);
  await p.page.goto(`/@${username}`);await expect(p.page.locator('.public-player-profile h1')).toHaveText(p.wire.view.profile.nickname);await fitsViewport(p.page);await capture(p.page,'public-profile');
  await p.page.getByRole('button',{name:'Copy profile link'}).click();
  const card=p.page.waitForEvent('download');await p.page.getByRole('button',{name:'Download card'}).click();await (await card).saveAs(evidence+'/profile-share-card.png');
 }finally{p.wire.close();await p.context.close();}
});

test('Goygoy writing keeps authors anonymous, waits for readiness, and admits a late guest',async({browser,baseURL})=>{
 const players:Player[]=[];
 try{
  for(let i=0;i<4;i++)players.push(await player(browser,baseURL!,i,i===0?390:1280));
  for(const p of players)cohorts.set(p,players);
  const host=players[0]!,read=()=>host.wire.view.room!.board as GoygoyView;
  expect(await host.wire.command({type:'room.create',game:'goygoy',goygoyMode:'writing',mode:'classic',capacity:4,chat:true,language:'en',length:'quick'})).toEqual({ok:true});
  for(const p of players.slice(1,3))expect(await p.wire.command({type:'room.join',code:host.wire.view.room!.code!})).toEqual({ok:true});
  expect(await host.wire.command({type:'room.start'})).toEqual({ok:true});for(const p of players.slice(0,3))expect(await p.wire.command({type:'room.ready'})).toEqual({ok:true});
  expect(await players[3]!.wire.command({type:'room.join',code:host.wire.view.room!.code!})).toEqual({ok:true});
  await expect(players[3]!.page.locator('.late-join-notice')).toBeVisible();
  for(const p of players.slice(0,3)){await expect(p.page.getByRole('textbox',{name:'Write your own caption for this situation'})).toBeVisible();await p.page.getByRole('textbox',{name:'Write your own caption for this situation'}).fill('A table story '+p.wire.view.profile.nickname);await p.page.getByRole('button',{name:'Submit answer',exact:true}).click();await p.wire.wait(s=>s.room?.board?.kind==='goygoy'&&s.room.board.completed.includes(p.wire.view.profile.id)||s.room?.board?.kind==='goygoy'&&s.room.board.phase==='voting');}
  await host.wire.wait(s=>s.room?.board?.kind==='goygoy'&&s.room.board.phase==='voting');
  expect(JSON.stringify(read().entries)).not.toContain('owner');
  for(const p of players.slice(0,3)){const b=p.wire.view.room!.board as GoygoyView;await action(p,{type:'goygoy.favorite',entry:b.eligible[0]!});}
  await expect(host.page.locator('.goygoy-reveal')).toBeVisible();await capture(host.page,'goygoy-winner-mobile');
  await expect(host.page.getByRole('button',{name:/ready/i})).toBeDisabled();await expect(host.page.getByRole('button',{name:/ready/i})).toBeEnabled({timeout:7000});
  for(const p of players.slice(0,3))await action(p,{type:'goygoy.ready'});
  await host.wire.wait(s=>s.room?.board?.kind==='goygoy'&&s.room.board.round===2);expect(host.wire.view.room!.players.find(p=>p.id===players[3]!.wire.view.profile.id)?.pending).toBeUndefined();
  await expect(players[3]!.page.getByRole('textbox',{name:'Write your own caption for this situation'})).toBeVisible();
 }finally{for(const p of players){p.wire.close();await p.context.close();}}
});
