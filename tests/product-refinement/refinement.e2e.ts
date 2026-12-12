import {resolve} from 'node:path';
import {test,expect,type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const evidence=resolve('docs/game-refinement');
async function setup(page:Page,game='cizgi',stage='draw',count=5){await page.request.get(`/__fixture/setup?game=${game}&stage=${stage}&count=${count}`);await page.goto('/masa');await expect(page.locator('.game-board')).toBeVisible();}
async function draw(page:Page){const canvas=page.locator('[data-drawing-canvas]');await canvas.scrollIntoViewIfNeeded();const box=(await canvas.boundingBox())!;await page.mouse.move(box.x+box.width*.2,box.y+box.height*.7);await page.mouse.down();for(let i=0;i<=30;i++)await page.mouse.move(box.x+box.width*(.2+i*.02),box.y+box.height*(.5+Math.sin(i*.2)*.2));await page.mouse.up();}
test('normal entry has a usable private canvas, local drafts, bounded one-shot submission and chronological reveal',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:1440,height:1050});await setup(page);await expect(page.locator('.cizgi-board')).toBeVisible();
 const initialVersion=(await (await page.request.get('/__fixture/view')).json()).room.board.version;
 await draw(page);await expect(page.getByRole('button',{name:'Geri al',exact:true})).toBeEnabled();
 const read=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem(Object.keys(sessionStorage).find(k=>k.startsWith('bimasa.cizgi.'))!)??'{}'));
 const before=await read();expect(before.drawing.strokes).toHaveLength(1);
 await page.setViewportSize({width:900,height:900});await page.reload();await expect(page.getByRole('button',{name:'Geri al',exact:true})).toBeEnabled();expect((await read()).drawing).toEqual(before.drawing);
 await page.getByRole('button',{name:'Geri al',exact:true}).click();await expect(page.getByRole('button',{name:'Yinele',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Yinele',exact:true}).click();
 await page.getByRole('button',{name:'Çizimi temizle',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('button',{name:'İptal et',exact:true}).click();expect((await read()).drawing.strokes).toHaveLength(1);
 await page.setViewportSize({width:1440,height:1050});await page.getByRole('button',{name:'Kalem',exact:true}).focus();await page.screenshot({path:`${evidence}/cizgi-desktop-dark.png`,fullPage:true});
 const view=await (await page.request.get('/__fixture/view')).json();expect(view.room.board.version).toBe(initialVersion);expect(view.room.board.chains).toBeUndefined();expect(view.room.board.previous.kind).toBe('text');
 await page.getByRole('button',{name:'Çizimini gönder',exact:true}).click();await expect(page.getByRole('button',{name:'Çizimin gönderildi.',exact:true})).toBeDisabled();
 for(let i=1;i<5;i++)await page.request.get(`/__fixture/submit?seat=${i}`);await expect(page.getByRole('heading',{level:1,name:'Bu çizimde ne oluyor?'})).toBeVisible();
 await page.request.get('/__fixture/finish');await expect(page.locator('.cizgi-stories')).toBeVisible();await expect(page.locator('.cizgi-timeline button')).toHaveCount(5);expect(await page.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.startsWith('bimasa.cizgi.')))).toEqual([]);
 await page.locator('.cizgi-timeline button').nth(1).click();await expect(page.locator('.cizgi-story-card canvas')).toBeVisible();await expect(page.locator('.cizgi-story-card')).toHaveCSS('opacity','1');await page.locator('.cizgi-chain-tabs button').first().focus();await page.screenshot({path:`${evidence}/cizgi-reveal-drawing-desktop.png`,fullPage:true});
 await page.locator('.cizgi-timeline button').nth(2).click();await expect(page.locator('.cizgi-story-card blockquote')).toContainText('Uzay kedisi');await expect(page.locator('.cizgi-story-card')).toHaveCSS('opacity','1');await page.locator('.cizgi-chain-tabs button').first().focus();await page.screenshot({path:`${evidence}/cizgi-reveal-caption-desktop.png`,fullPage:true});
 await page.getByText('Bir hatıra sakla',{exact:true}).click();await expect(page.getByRole('button',{name:'Hikâyeyi resim olarak kaydet',exact:true})).toBeDisabled();await page.request.get('/__fixture/consent');await expect(page.getByRole('button',{name:'Hikâyeyi resim olarak kaydet',exact:true})).toBeEnabled();
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Hikâyeyi resim olarak kaydet',exact:true}).click();await (await download).saveAs(`${evidence}/synthetic-chain-export.png`);
 await page.getByRole('button',{name:'Baştan oynat',exact:true}).click();await expect(page.locator('.cizgi-timeline [aria-current=step]')).toContainText('1');
 await page.getByRole('checkbox',{name:'Katkılarımın bu masadan dışa aktarılmasına izin veriyorum.',exact:true}).uncheck();await page.request.get('/__fixture/aftergame');await expect(page.locator('.aftergame')).toBeVisible();await page.locator('.aftergame-result-link').click();const archived=page.getByRole('dialog',{name:'Hikâyeler',exact:true});await archived.getByText('Bir hatıra sakla',{exact:true}).click();const consent=archived.getByRole('checkbox',{name:'Katkılarımın bu masadan dışa aktarılmasına izin veriyorum.',exact:true});await consent.check();await expect(consent).toBeChecked();
 expect(errors).toEqual([]);
});
test('touch drawing, landscape resize, light theme, reduced motion, and chat remain usable without page overflow',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2,reducedMotion:'reduce'}),page=await context.newPage();
 try{await page.addInitScript(()=>{localStorage.setItem('bimasa.theme','light');localStorage.setItem('bimasa.teachingHints','off')});await setup(page);
  const el=page.locator('[data-drawing-canvas]');await el.scrollIntoViewIfNeeded();const box=(await el.boundingBox())!;
  await el.dispatchEvent('pointerdown',{pointerId:1,pointerType:'touch',button:0,clientX:box.x+30,clientY:box.y+30,isPrimary:true});
  await el.dispatchEvent('pointermove',{pointerId:1,pointerType:'touch',clientX:box.x+100,clientY:box.y+70,isPrimary:true});await el.dispatchEvent('pointerup',{pointerId:1,pointerType:'touch',clientX:box.x+130,clientY:box.y+90,isPrimary:true});
  await expect(page.getByRole('button',{name:'Geri al',exact:true})).toBeEnabled();
  expect(await el.evaluate(e=>getComputedStyle(e).touchAction)).toBe('none');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`${evidence}/cizgi-mobile-light.png`,fullPage:true});
  await page.setViewportSize({width:844,height:390});await expect(page.getByRole('button',{name:'Geri al',exact:true})).toBeEnabled();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`${evidence}/cizgi-landscape-light.png`,fullPage:true});
  await page.setViewportSize({width:390,height:844});await page.request.get('/__fixture/finish');await expect(page.locator('.cizgi-stories')).toBeVisible();await page.locator('.cizgi-timeline button').nth(1).click();await page.screenshot({path:`${evidence}/cizgi-reveal-mobile-light.png`,fullPage:true});
  const chat=page.getByRole('button',{name:'Sohbeti aç',exact:true});if(await chat.isVisible())await chat.click();await expect(page.getByRole('textbox',{name:'Mesaj yaz',exact:true})).toBeVisible();
  const audit=await new AxeBuilder({page}).include('.cizgi-board').withTags(['wcag2a','wcag2aa']).analyze();expect(audit.violations).toEqual([]);
 }finally{await context.close()}
});
test('exact screenshot instruction disappears from actual Okey layout while manual help and invalid-action feedback remain',async({page,context})=>{
 await setup(page,'okey','write');const instruction='Bitişi kontrol etmek için atacağın taşı seç.';
 await page.evaluate(()=>{localStorage.setItem('bimasa.teachingHints','on');window.dispatchEvent(new Event('bimasa:teaching-hints'))});await expect(page.getByText(instruction,{exact:true})).toBeVisible();
 await page.evaluate(()=>{localStorage.setItem('bimasa.teachingHints','off');window.dispatchEvent(new Event('bimasa:teaching-hints'))});
 const quiet=async()=>{await expect(page.locator('.okey-table')).toBeVisible();await expect(page.getByText(instruction,{exact:true})).toHaveCount(0);await expect(page.locator('section.okey-finish-help')).toHaveCount(0);await expect(page.locator('.okey-practice-guide')).toHaveCount(0);await expect(page.locator('.table-connection')).toBeVisible()};
 await quiet();await page.reload();await quiet();await context.setOffline(true);await context.setOffline(false);await quiet();
 await page.getByRole('button',{name:'Rehberi aç',exact:true}).click();await expect(page.locator('.okey-practice-guide')).toBeVisible();await page.getByRole('button',{name:'Rehberi geç',exact:true}).click();await quiet();
 await page.locator('.okey-rack [data-piece-id]').first().click();await page.getByRole('button',{name:'Eli bitir',exact:true}).click();await expect(page.locator('.game-receipt')).not.toBeEmpty();await expect(page.getByText(instruction,{exact:true})).toHaveCount(0);
 await page.screenshot({path:`${evidence}/okey-teaching-off.png`,fullPage:true});
 await page.request.get('/__fixture/okey-rematch');await quiet();await setup(page,'okey','practice');await quiet();await page.reload();await quiet();
 await setup(page,'renk','write',3);await setup(page,'okey','write');await quiet();
});
test('disabled portfolio removes Kelime from discovery and saved Quick Play; Çizgi release stays controlled by server configuration',async({page})=>{
 await page.request.get('/__fixture/setup?stage=landing&release=off');await page.addInitScript(()=>localStorage.setItem('bimasa.quickGame','kelime'));await page.goto('/');
 await expect(page.locator('.game-card')).toHaveCount(3);await expect(page.locator('.game-card.kelime')).toHaveCount(0);await expect(page.locator('.game-card.cizgi')).toHaveCount(0);await expect(page.locator('a[href="/gunun-7si"]')).toHaveCount(0);
 await page.request.get('/__fixture/setup?stage=landing');await page.reload();await expect(page.locator('.game-card.cizgi')).toBeVisible();await page.locator('.game-card.cizgi .game-settings-link').click();await expect(page.locator('.launch-cizgi')).toBeVisible();await expect(page.getByRole('radio',{name:'10',exact:true})).toBeVisible();
});
test('Goygoy intermediate results enable the next round without waiting for animations',async({page})=>{await setup(page,'goygoy','results',3);await expect(page.getByRole('button',{name:'Sonraki tur',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Sonraki tur',exact:true}).click();await expect(page.getByRole('button',{name:'Hazır olmayı iptal et',exact:true})).toBeEnabled();});
