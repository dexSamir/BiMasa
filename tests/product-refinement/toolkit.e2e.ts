import {resolve} from 'node:path';
import {readFile,writeFile} from 'node:fs/promises';
import {test,expect,type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const evidence=resolve('docs/game-refinement');
async function setup(page:Page,stage='draw',count=5){await page.request.get(`/__fixture/setup?stage=${stage}&count=${count}`);await page.goto('/masa');await expect(page.locator('.cizgi-workspace,.cizgi-stories')).toBeVisible()}
async function drag(page:Page,from:[number,number],to:[number,number],shift=false){const canvas=page.locator('[data-drawing-canvas]');await canvas.scrollIntoViewIfNeeded();const box=(await canvas.boundingBox())!;if(shift)await page.keyboard.down('Shift');await page.mouse.move(box.x+box.width*from[0],box.y+box.height*from[1]);await page.mouse.down();for(let i=1;i<=12;i++)await page.mouse.move(box.x+box.width*(from[0]+(to[0]-from[0])*i/12),box.y+box.height*(from[1]+(to[1]-from[1])*i/12));await page.mouse.up();if(shift)await page.keyboard.up('Shift')}
async function chooseShape(page:Page,name:string,fill:boolean){
 const tools=page.getByRole('group',{name:'Şekiller',exact:true});
 await tools.getByRole('button',{name,exact:true}).click();
 await tools.getByRole('button',{name:fill?'İçi dolu':'İçi boş',exact:true}).click();
}
async function draft(page:Page){return page.evaluate(()=>JSON.parse(sessionStorage.getItem(Object.keys(sessionStorage).find(k=>k.startsWith('bimasa.cizgi.'))!)??'{}').drawing)}

test('all shape tools commit one bounded primitive per gesture; fill, reverse drag, Shift, history, picker and remembered colors',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:1440,height:1050});await setup(page);
 await expect(page.getByRole('heading',{name:'Şimdi çiz!',exact:true})).toHaveCount(1);
 const colors=page.getByRole('group',{name:'Renk paleti',exact:true});await expect(colors.locator('.cizgi-swatch')).toHaveCount(24);await expect(colors.getByRole('button',{name:'Beyaz',exact:true})).toBeVisible();
 await colors.getByRole('button',{name:'Kırmızı',exact:true}).click();
 const shapeNames=['Kare','Dikdörtgen','Daire','Elips','Üçgen'];let count=0;
 for(const [i,name] of shapeNames.entries())for(const filled of [false,true]){
  await chooseShape(page,name,filled);const x=.05+(i%3)*.31,y=.08+Math.floor(i/3)*.42+(filled?.18:0);await drag(page,filled?[x+.2,y+.16]:[x,y],filled?[x,y]:[x+.2,y+.16]);
  const data=await draft(page);expect(data.strokes).toHaveLength(++count);expect(data.strokes.at(-1).fill).toBe(filled);expect(data.strokes.at(-1).color).toBe('#E53935');expect(data.strokes.at(-1).points).toBeUndefined();
 }
 await page.getByRole('button',{name:'Düz çizgi',exact:true}).click();await drag(page,[.15,.65],[.8,.85],true);expect((await draft(page)).strokes).toHaveLength(++count);
 await page.getByRole('button',{name:'Geri al',exact:true}).click();expect((await draft(page)).strokes).toHaveLength(count-1);await page.getByRole('button',{name:'Yinele',exact:true}).click();expect((await draft(page)).strokes).toHaveLength(count);
 const brush=page.getByRole('slider',{name:'Kalınlık',exact:true});await brush.focus();await brush.press('End');await expect(brush).toHaveValue('32');
 await page.getByRole('button',{name:'Silgi',exact:true}).click();await drag(page,[.2,.2],[.5,.5]);expect((await draft(page)).strokes.at(-1).tool).toBe('eraser');
 await page.getByRole('button',{name:'Renk seçici',exact:true}).click();const canvas=page.locator('[data-drawing-canvas]');await canvas.click({position:{x:5,y:5}});expect((await draft(page)).strokes).toHaveLength(count+1);
 await colors.getByRole('button',{name:'Mavi',exact:true}).click();
 await page.getByRole('button',{name:'Kalem',exact:true}).click();await page.screenshot({path:`${evidence}/polish-desktop-dark.png`,fullPage:true});
 const before=await draft(page);await page.reload();await expect(page.getByRole('button',{name:'Geri al',exact:true})).toBeEnabled();expect(await draft(page)).toEqual(before);
 await expect(colors.getByRole('button',{name:'Mavi',exact:true})).toHaveAttribute('aria-pressed','true');await page.screenshot({path:`${evidence}/polish-palette-desktop.png`,fullPage:true});
 await chooseShape(page,'Dikdörtgen',true);await drag(page,[.05,.05],[.18,.18]);
 const pixel=await canvas.evaluate((el:HTMLCanvasElement)=>[...el.getContext('2d')!.getImageData(Math.floor(el.width*.1),Math.floor(el.height*.1),1,1).data]);expect(pixel.slice(0,3)).toEqual([25,118,210]);
 await page.getByRole('button',{name:'Silgi',exact:true}).click();await drag(page,[.05,.1],[.18,.1]);const erased=await canvas.evaluate((el:HTMLCanvasElement)=>[...el.getContext('2d')!.getImageData(Math.floor(el.width*.1),Math.floor(el.height*.1),1,1).data]);expect(erased.slice(0,3)).toEqual([255,253,246]);
 await page.getByRole('button',{name:'Geri al',exact:true}).click();const restored=await canvas.evaluate((el:HTMLCanvasElement)=>[...el.getContext('2d')!.getImageData(Math.floor(el.width*.1),Math.floor(el.height*.1),1,1).data]);expect(restored.slice(0,3)).toEqual([25,118,210]);
 const current=await draft(page),mod=await page.context().newPage();await mod.goto('/moderation.html');
 const moderationPixels=await mod.evaluate(async drawing=>{const url='/moderation.js';const {drawingEvidence}=await import(url);const preview=await drawingEvidence(JSON.stringify({kind:'drawing',drawing}));return [...preview.getContext('2d')!.getImageData(100,62,1,1).data]},current);expect(moderationPixels.slice(0,3)).toEqual([25,118,210]);await mod.close();
 expect(errors).toEqual([]);
});

test('scrolling mobile toolbar, touch shapes, countdown urgency, chat, themes and focus preserve the workspace',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'}),page=await context.newPage();
 try{await page.addInitScript(()=>localStorage.setItem('bimasa.theme','light'));await setup(page);await chooseShape(page,'Daire',true);const canvas=page.locator('[data-drawing-canvas]');await canvas.scrollIntoViewIfNeeded();const box=(await canvas.boundingBox())!;
  const input=await context.newCDPSession(page);await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+30,y:box.y+30}]});await input.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:box.x+160,y:box.y+140}]});await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  expect((await draft(page)).strokes).toHaveLength(1);expect((await draft(page)).strokes[0].tool).toBe('circle');
  await page.getByRole('button',{name:'Kalem',exact:true}).click();await canvas.scrollIntoViewIfNeeded();const pen=(await canvas.boundingBox())!;await input.send('Input.dispatchMouseEvent',{type:'mousePressed',x:pen.x+40,y:pen.y+40,button:'left',clickCount:1,pointerType:'pen'});await input.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:pen.x+120,y:pen.y+90,buttons:1,pointerType:'pen'});await input.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:pen.x+120,y:pen.y+90,button:'left',clickCount:1,pointerType:'pen'});await input.detach();expect((await draft(page)).strokes).toHaveLength(2);
  for(const el of await page.locator('.cizgi-toolbar button').all()){const rect=(await el.boundingBox())!;expect(rect.width).toBeGreaterThanOrEqual(44);expect(rect.height).toBeGreaterThanOrEqual(44)}
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`${evidence}/polish-mobile-light.png`,fullPage:true});
  await page.getByRole('group',{name:'Renk paleti',exact:true}).getByRole('button',{name:'Mavi',exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:`${evidence}/polish-palette-mobile-light.png`,fullPage:true});const audit=await new AxeBuilder({page}).include('.cizgi-board').withTags(['wcag2a','wcag2aa']).analyze();expect(audit.violations).toEqual([]);
  await page.setViewportSize({width:844,height:390});await expect(page.locator('.cizgi-workspace')).toHaveCSS('padding','18px');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect((await draft(page)).strokes).toHaveLength(2);await page.screenshot({path:`${evidence}/polish-landscape-light.png`,fullPage:true});
  await page.setViewportSize({width:390,height:844});await expect(page.locator('.cizgi-workspace')).toHaveCSS('padding','12px');const before=await canvas.boundingBox();const chat=page.getByRole('button',{name:'Sohbeti aç',exact:true});if(await chat.isVisible())await chat.click();const after=await canvas.boundingBox();expect(after!.width).toBe(before!.width);expect(after!.height).toBe(before!.height);await page.getByRole('textbox',{name:'Mesaj yaz',exact:true}).focus();await page.setViewportSize({width:390,height:500});await expect(page.locator('.cizgi-workspace')).toHaveCSS('padding','12px');expect((await canvas.boundingBox())!.width).toBe(before!.width);expect((await canvas.boundingBox())!.height).toBe(before!.height);await page.setViewportSize({width:390,height:844});
  const clock=await (await page.request.get('/__fixture/view')).json();await page.request.get(`/__fixture/advance?ms=${Math.max(0,clock.room.deadline-clock.serverNow-9000)}`);await page.reload();await expect(page.locator('.cizgi-countdown')).toHaveAttribute('data-urgent','true');
 }finally{await context.close()}
});

test('reveal metadata loads only authorized content, caches unchanged drawings, shows comparison and overview, and exports shapes with consent',async({page})=>{
 await page.setViewportSize({width:1440,height:1050});await setup(page,'reveal',5);
 const reads:string[]=[];page.on('request',request=>{if(request.url().includes('/api/cizgi/'))reads.push(request.url())});
 const view=await (await page.request.get('/__fixture/view')).json();expect(JSON.stringify(view.room.board)).not.toContain('"strokes"');
 await page.locator('.cizgi-timeline button').nth(1).click();await expect(page.locator('.cizgi-story-card canvas')).toBeVisible();expect(reads).toHaveLength(1);await expect(page.locator('.cizgi-story-card')).toHaveCSS('opacity','1');await page.screenshot({path:`${evidence}/polish-reveal-desktop.png`,fullPage:true});
 await page.getByRole('button',{name:'Tepki ver 👏',exact:true}).click();await expect(page.getByRole('button',{name:'Tepki ver 👏',exact:true})).toHaveAttribute('aria-pressed','true');expect(reads).toHaveLength(1);
 await page.locator('.cizgi-timeline button').nth(0).click();await page.locator('.cizgi-timeline button').nth(1).click();await expect(page.locator('.cizgi-story-card canvas')).toBeVisible();expect(reads).toHaveLength(1);
 await page.locator('.cizgi-timeline button').last().click();await expect(page.getByRole('region',{name:'Başlangıç ve son'})).toBeVisible();await page.screenshot({path:`${evidence}/polish-comparison-desktop.png`,fullPage:true});
 await page.getByRole('button',{name:'Hikâyenin tamamını gör',exact:true}).click();await expect(page.locator('.cizgi-story-overview li')).toHaveCount(5);await expect(page.locator('.cizgi-story-overview canvas')).toHaveCount(2);await page.screenshot({path:`${evidence}/polish-overview-desktop.png`,fullPage:true});
 await page.getByText('Bir hatıra sakla',{exact:true}).click();await expect(page.getByRole('button',{name:'Hikâyeyi resim olarak kaydet'})).toBeDisabled();await page.request.get('/__fixture/consent');await expect(page.getByRole('button',{name:'Hikâyeyi resim olarak kaydet'})).toBeEnabled();
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Hikâyeyi resim olarak kaydet'}).click();await (await download).saveAs(`${evidence}/polish-chain-export.png`);
 const pixels=await readFile(`${evidence}/polish-chain-export.png`),drawing=await (await page.request.get(`/api/cizgi/${view.room.id}/${view.room.rackKey}/0/1?export=1`)).json();
 const matches=await page.evaluate(async({bytes,drawing})=>{const url='/drawing-renderer.js';const {renderDrawing}=await import(url),image=await createImageBitmap(new Blob([Uint8Array.from(bytes)],{type:'image/png'}));const exported=document.createElement('canvas');exported.width=image.width;exported.height=image.height;exported.getContext('2d')!.drawImage(image,0,0);const actual=exported.getContext('2d')!.getImageData(50,725,800,500).data;const reference=document.createElement('canvas');reference.width=800;reference.height=500;renderDrawing(reference.getContext('2d'),drawing,800,500);const expected=reference.getContext('2d')!.getImageData(0,0,800,500).data;let changed=0,total=0,max=0;for(let i=0;i<actual.length;i++){const delta=Math.abs(actual[i]-expected[i]);if(delta)changed++;total+=delta;max=Math.max(max,delta)}return {changedFraction:changed/actual.length,meanAbsoluteError:total/actual.length,maxDelta:max}},{bytes:[...pixels],drawing});await writeFile(`${evidence}/polish-export-parity.json`,JSON.stringify(matches,null,2)+'\n');expect(matches.changedFraction).toBeLessThan(.0001);expect(matches.meanAbsoluteError).toBeLessThan(.001);expect(matches.maxDelta).toBeLessThanOrEqual(2);
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:`${evidence}/polish-overview-mobile.png`,fullPage:true});
 expect(reads.filter(url=>!url.includes('?export=1'))).toHaveLength(2);
});

test('pointer-to-frame response stays local and does not create history entries per move',async({page})=>{
 await page.setViewportSize({width:1440,height:1050});await setup(page);const before=(await (await page.request.get('/__fixture/view')).json()).room.board.version;
 await page.evaluate(()=>{const samples:number[]=[];(window as unknown as {cizgiFrames:number[]}).cizgiFrames=samples;document.querySelector('[data-drawing-canvas]')!.addEventListener('pointermove',()=>{const now=performance.now();requestAnimationFrame(()=>samples.push(performance.now()-now))})});
 await drag(page,[.1,.2],[.8,.7]);expect((await draft(page)).strokes).toHaveLength(1);expect((await (await page.request.get('/__fixture/view')).json()).room.board.version).toBe(before);
 const renderTimes=await page.evaluate(async()=>{
  const url='/drawing-renderer.js';const {renderDrawing,paintMarks}=await import(url);const el=document.createElement('canvas');el.width=1000;el.height=625;const ctx=el.getContext('2d')!;
  const drawing={strokes:Array.from({length:40},(_,i)=>({tool:'pencil',color:'#1976D2',size:5,points:Array.from({length:60},(_,p)=>[Math.round(p/59*1000)/1000,Math.round((.5+Math.sin(p*.2+i)*.3)*1000)/1000])}))};
  function legacy(){ctx.clearRect(0,0,1000,625);ctx.fillStyle='#fffdf6';ctx.fillRect(0,0,1000,625);ctx.lineCap='round';ctx.lineJoin='round';for(const stroke of drawing.strokes){ctx.strokeStyle=stroke.color;ctx.fillStyle=stroke.color;ctx.lineWidth=stroke.size;ctx.beginPath();ctx.moveTo(stroke.points[0][0]*1000,stroke.points[0][1]*625);for(const [x,y] of stroke.points.slice(1))ctx.lineTo(x*1000,y*625);ctx.stroke()}}
  const layer=document.createElement('canvas');layer.width=1000;layer.height=625;renderDrawing(layer.getContext('2d'),{strokes:drawing.strokes.slice(0,-1)},1000,625);
  const before:number[]=[],after:number[]=[],cached:number[]=[];for(let i=0;i<40;i++){let start=performance.now();legacy();ctx.getImageData(0,0,1,1);before.push(performance.now()-start);start=performance.now();renderDrawing(ctx,drawing,1000,625);ctx.getImageData(0,0,1,1);after.push(performance.now()-start);start=performance.now();ctx.clearRect(0,0,1000,625);ctx.drawImage(layer,0,0);paintMarks(ctx,{strokes:drawing.strokes.slice(-1)},1000,625);ctx.getImageData(0,0,1,1);cached.push(performance.now()-start)}
  const summarize=(values:number[])=>{values.sort((a,b)=>a-b);return {p50:values[20],p95:values[38]}};
  return {method:'40 interleaved renders of the original stroke renderer and shared renderer, same 2,400 points, 1000×625 canvas, forced 1-pixel readback; render microbenchmark, not end-to-end production input latency',before:summarize(before),sharedFullRender:summarize(after),afterCachedLivePreview:summarize(cached)};
 });
 const frames=await page.evaluate(()=>(window as unknown as {cizgiFrames:number[]}).cizgiFrames);const sorted=[...frames].sort((a,b)=>a-b);await writeFile(`${evidence}/polish-interaction.json`,JSON.stringify({method:'Real mouse pointer events to the next requestAnimationFrame callback; not a production INP claim',renderMicrobenchmark:renderTimes,samples:frames.length,p50:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor(sorted.length*.95)]},null,2)+'\n');expect(frames.length).toBeGreaterThan(5);
 await page.getByRole('button',{name:'Kalem',exact:true}).click();const skip=page.locator('.skip-link');expect(await skip.evaluate(el=>el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);await page.keyboard.press('Tab');await skip.focus();expect(await skip.evaluate(el=>el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);await page.getByRole('button',{name:'Kalem',exact:true}).click();expect(await skip.evaluate(el=>el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
});
