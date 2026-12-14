import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {addRenkPlayer,confirmAge,english,fitsViewport,WireSession} from './helpers';
import {kelimeQuestions} from '../../packages/game-kelime/src/catalog';
import type {KelimeView} from '@bimasa/shared';

test('independent guests share a two-cycle category, reconnect, and use the mobile table',async({browser,baseURL})=>{
 const contexts=await Promise.all([browser.newContext({baseURL,viewport:{width:390,height:844},hasTouch:true,isMobile:true}),browser.newContext({baseURL,viewport:{width:1280,height:900}})]);
 const wires:WireSession[]=[];
 try{
  const pages=await Promise.all(contexts.map(c=>c.newPage()));
  for(const page of pages){
   const catalogRequests:string[]=[];
   page.on('request',r=>{if(/catalog|KelimeBoard/.test(r.url()))catalogRequests.push(r.url());});
   await page.goto('/');await english(page);
   expect(catalogRequests).toEqual([]);
   await expect(page.locator('.home-game')).toHaveCount(4);
   if(page.viewportSize()!.width>1000) await page.screenshot({path:'/tmp/bimasa-home-four-games.png',fullPage:true});
   await page.getByRole('button',{name:'Word Battle · Take a seat'}).click();await confirmAge(page);
   const settings=page.getByRole('dialog',{name:'Take a seat'});
   await settings.getByText('2',{exact:true}).click();
   await settings.getByText('30 s',{exact:true}).click();
   await settings.getByRole('button',{name:'Quick play',exact:true}).click();
   wires.push(await WireSession.connect(page));
  }
  await Promise.all(pages.map(p=>p.getByRole('button',{name:'I’m ready'}).click()));
  await Promise.all(wires.map(w=>w.wait(s=>s.room?.board?.kind==='kelime')));
  const board=()=>wires[0]!.view.room!.board as KelimeView;
  const question=board().question.id;
  for(let i=0;i<4;i++){
   const current=board();expect(current.question.id).toBe(question);expect(current.cycle).toBe(i<2?1:2);
   const index=wires.findIndex(w=>w.view.profile.id===current.turn);
   const active=pages[index]!;
   await expect(active.getByRole('textbox',{name:'Your answer',exact:true})).toBeVisible();
   await expect(pages[1-index]!.getByRole('textbox',{name:'Your answer',exact:true})).toHaveCount(0);
   await expect(pages[1-index]!.getByRole('textbox',{name:'Prepare your next answer',exact:true})).toBeVisible();
   await expect(pages[1-index]!.getByRole('button',{name:'Submit answer',exact:true})).toBeDisabled();
   if(i<2){
    const field=active.getByRole('textbox',{name:'Your answer',exact:true});
    const deadline=wires[index]!.view.room!.deadline;
    await field.fill(i===0?'a deliberately unrelated answer':current.used[0]!.text);
    await field.press('Enter');
    await expect(active.locator('#kelime-error')).toHaveText(i===0?'That answer was not accepted. Try again.':'That answer has already been used.');
    await expect(field).toHaveAttribute('aria-invalid','true');
    await expect(field).toBeFocused();
    await expect.poll(()=>field.evaluate(input=>({start:(input as HTMLInputElement).selectionStart,end:(input as HTMLInputElement).selectionEnd,length:(input as HTMLInputElement).value.length}))).toMatchObject({start:0,end:i===0?'a deliberately unrelated answer'.length:current.used[0]!.text.length});
    expect(wires[index]!.view.room!.deadline).toBe(deadline);
    expect((wires[index]!.view.room!.board as KelimeView).lives).toEqual(current.lives);
    if(i===0) {
     await active.screenshot({path:'/tmp/bimasa-kelime-rejected.png',fullPage:true});
     // The same rejection must work repeatedly, keeping the field editable.
     await active.waitForTimeout(450); // Server permits a retry every 400ms.
     await field.press('Enter');
     await expect(field).toBeEnabled();
     await expect(active.locator('#kelime-error')).toBeVisible();
    }
    await active.waitForTimeout(450); // Respect the authoritative retry interval.
   }
   const answer=kelimeQuestions.find(q=>q.id===question)!.answers.find(a=>!current.used.some(u=>u.id===a.id))!;
   if(i===0) await pages[1-index]!.getByRole('textbox',{name:'Prepare your next answer',exact:true}).fill('My prepared answer');
   if(i===0) await active.setViewportSize({width:390,height:500});
   await active.getByRole('textbox',{name:'Your answer',exact:true}).fill(answer.text);
   if(i===0){
    await active.getByRole('textbox',{name:'Your answer',exact:true}).scrollIntoViewIfNeeded();
    await expect(active.locator('.kelime-round .turn-time')).toBeInViewport();
    await active.screenshot({path:'/tmp/bimasa-kelime-input-compact.png',fullPage:false});
   }
   if(i===1) await active.getByRole('textbox',{name:'Your answer',exact:true}).press('Enter');
   else await active.getByRole('button',{name:'Submit answer',exact:true}).click();
   if(i===0) await active.setViewportSize(index===0?{width:390,height:844}:{width:1280,height:900});
   await Promise.all(wires.map(w=>w.wait(s=>(s.room?.board?.version??0)>current.version)));
   if(i===0) {
    await expect(pages[1-index]!.getByRole('textbox',{name:'Your answer',exact:true})).toHaveValue('My prepared answer');
    await expect(active.locator('.kelime-accepted')).toContainText(answer.text);
    await expect(active.locator('.kelime-answer[data-latest] small')).toHaveText(wires[index]!.view.profile.nickname);
    await active.screenshot({path:'/tmp/bimasa-kelime-accepted-author.png',fullPage:true});
   }
  }
  expect(board().question.id).not.toBe(question);
  for(const page of pages) await expect(page.locator('#kelime-answer')).toHaveValue('');
  await pages[0]!.reload();await expect(pages[0]!.locator('.kelime-question h2')).toHaveText(board().question.text);
  await fitsViewport(pages[0]!);await pages[0]!.screenshot({path:'/tmp/bimasa-kelime-mobile.png',fullPage:true});
  await pages[1]!.screenshot({path:'/tmp/bimasa-kelime-desktop.png',fullPage:true});
  await pages[0]!.setViewportSize({width:844,height:390});await fitsViewport(pages[0]!);
  await pages[0]!.screenshot({path:'/tmp/bimasa-kelime-landscape.png',fullPage:true});
 }finally{wires.forEach(w=>w.close());await Promise.all(contexts.map(c=>c.close()));}
});

test('timeout, category exclusion and elimination remain distinct on the board',async({browser,baseURL})=>{
 const players:Awaited<ReturnType<typeof addRenkPlayer>>[]=[];
 try{
  for(const name of ['Life One','Life Two','Life Three']) players.push(await addRenkPlayer(browser,baseURL!,name));
  for(const {page} of players) await page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click();
  const host=players[0]!;
  expect(await host.wire.command({type:'room.create',game:'kelime',mode:'classic',capacity:3,chat:true,language:'en',kelime:{lives:2,turnSeconds:5,difficulty:'mixed'}})).toEqual({ok:true});
  for(const p of players.slice(1)) expect(await p.wire.command({type:'room.join',code:host.wire.view.room!.code!})).toEqual({ok:true});
  expect(await host.wire.command({type:'room.start'})).toEqual({ok:true});
  for(const p of players) expect(await p.wire.command({type:'room.ready'})).toEqual({ok:true});
  await Promise.all(players.map(p=>p.wire.wait(s=>s.room?.board?.kind==='kelime')));
  const board=()=>host.wire.view.room!.board as KelimeView;
  const first=board().turn;
  const timedOut=players.find(p=>p.wire.view.profile.id===first)!;
  await timedOut.wire.wait(s=>(s.room?.board as KelimeView)?.lives[first]===1);
  await expect(timedOut.page.locator('.kelime-life-loss')).toContainText('ran out of time and lost one life');
  await expect(timedOut.page.locator('.kelime-wait')).toContainText('You return next question');
  await expect(timedOut.page.locator(`[data-seat-id="${first}"]`)).toHaveClass(/seat-excluded/);
  const skip=async()=>{
   const current=board();
   const p=players.find(p=>p.wire.view.profile.id===current.turn)!;
   expect(await p.wire.command({type:'game.action',roomId:p.wire.view.room!.id,version:current.version,actionId:crypto.randomUUID(),action:{type:'kelime.skip'}})).toEqual({ok:true});
   await Promise.all(players.map(p=>p.wire.wait(s=>(s.room?.board?.version??0)>current.version)));
  };
  await host.wire.wait(s=>(s.room?.board as KelimeView)?.lives[first]===1);
  const question=board().question.id;
  await skip();
  expect(board().question.id).not.toBe(question);
  await expect(host.page.locator('.kelime-question')).toContainText('New category');
  await expect(host.page.locator('.kelime-life-loss')).toContainText('Back in play for the new category');
  // The rotating starter is the second player who lost a life above.
  const second=board().turn;
  expect(board().lives[second]).toBe(1);
  await skip();
  const eliminated=players.find(p=>p.wire.view.profile.id===second)!;
  await expect(eliminated.page.locator('.kelime-wait')).toContainText('You are out of lives');
  await expect(eliminated.page.locator(`[data-seat-id="${second}"]`)).toHaveClass(/seat-eliminated/);
  await expect(host.page.locator('.kelime-life-loss')).toContainText('Eliminated');
  await host.page.screenshot({path:'/tmp/bimasa-kelime-life-loss.png',fullPage:true});
 }finally{for(const p of players){p.wire.close();await p.context.close();}}
});

test('ten-player practice renders every seat, life state and reduced motion without overflow',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/');await english(page);
 await page.getByRole('button',{name:'Word Battle · Take a seat'}).click();await confirmAge(page);
 const settings=page.getByRole('dialog',{name:'Take a seat'});
 await settings.getByText('10',{exact:true}).click();
 await settings.getByRole('button',{name:'Close',exact:true}).click();
 await expect(settings).toBeHidden();
 const wire=await WireSession.connect(page);
 try{
  const options={game:'kelime' as const,mode:'classic' as const,capacity:10,chat:false,language:'en' as const,kelime:{lives:3,turnSeconds:30 as const,difficulty:'mixed' as const}};
  expect(await wire.command({type:'room.practice',...options})).toEqual({ok:true});
  await expect(page.locator('.kelime-table')).toBeVisible();
  await expect(page.locator('.kelime-table .table-seats>li')).toHaveCount(10);
  await fitsViewport(page);
  const seats=await page.locator('.kelime-table .table-seats>li').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));
  expect(seats.every(r=>r.x>=-1 && r.x+r.w<=391)).toBe(true);
  for(let i=0;i<seats.length;i++) for(let j=i+1;j<seats.length;j++){
   const a=seats[i]!,b=seats[j]!;
   expect(Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>1 && Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>1, `seat ${i} overlaps ${j}`).toBe(false);
  }
  await page.screenshot({path:'/tmp/bimasa-kelime-ten-mobile.png',fullPage:true});
  await page.setViewportSize({width:1280,height:900});await fitsViewport(page);
  await page.screenshot({path:'/tmp/bimasa-kelime-ten-desktop.png',fullPage:true});
  await page.getByRole('button',{name:'Switch to light theme',exact:true}).click();
  const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(audit.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))).toEqual([]);
  await page.screenshot({path:'/tmp/bimasa-kelime-light.png',fullPage:true});
 }finally{wire.close();}
});
