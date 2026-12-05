import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {confirmAge,english,fitsViewport,WireSession} from './helpers';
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
   await expect(page.locator('.game-card')).toHaveCount(4);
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
   const answer=kelimeQuestions.find(q=>q.id===question)!.answers.find(a=>!current.used.some(u=>u.id===a.id))!;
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
  }
  expect(board().question.id).not.toBe(question);
  await pages[0]!.reload();await expect(pages[0]!.locator('.kelime-question h2')).toHaveText(board().question.text);
  await fitsViewport(pages[0]!);await pages[0]!.screenshot({path:'/tmp/bimasa-kelime-mobile.png',fullPage:true});
  await pages[1]!.screenshot({path:'/tmp/bimasa-kelime-desktop.png',fullPage:true});
  await pages[0]!.setViewportSize({width:844,height:390});await fitsViewport(pages[0]!);
  await pages[0]!.screenshot({path:'/tmp/bimasa-kelime-landscape.png',fullPage:true});
 }finally{wires.forEach(w=>w.close());await Promise.all(contexts.map(c=>c.close()));}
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
