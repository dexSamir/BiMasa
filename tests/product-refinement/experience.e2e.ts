/** Real App/components; loopback synthetic identities, no account or eligibility changes. */
import {resolve} from 'node:path';
import {test,expect,type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const evidence=resolve('docs/experience-upgrade');
async function setup(page:Page,stage='draw'){
 await page.request.get(`/__fixture/setup?game=cizgi&stage=${stage}&count=3`);
 await page.goto(stage==='landing'?'/':'/masa');
}
async function view(page:Page){return (await page.request.get('/__fixture/view')).json()}
async function draw(page:Page,release=true){
 const canvas=page.locator('[data-drawing-canvas]');await canvas.scrollIntoViewIfNeeded();const box=(await canvas.boundingBox())!;
 await page.mouse.move(box.x+box.width*.2,box.y+box.height*.4);await page.mouse.down();await page.mouse.move(box.x+box.width*.65,box.y+box.height*.6,{steps:30});if(release)await page.mouse.up();
}
test('partial in-progress strokes checkpoint, recover from server after refresh, and finalize while disconnected',async({page,context})=>{
 await page.setViewportSize({width:390,height:844});await setup(page);await draw(page,false);
 await expect.poll(async()=>((await view(page)).room.board.draft?.action.drawing.strokes.length)).toBe(1);await page.mouse.up();
 await expect.poll(async()=>((await view(page)).room.board.draft?.revision)).toBeGreaterThan(1);
 await page.evaluate(()=>sessionStorage.clear());await page.reload();await expect(page.getByRole('button',{name:'Geri al',exact:true})).toBeEnabled();
 await page.screenshot({path:`${evidence}/drawing-mobile-dark.png`,fullPage:true});
 const before=await view(page);await context.setOffline(true);
 await page.request.get(`/__fixture/advance?ms=${before.room.deadline-before.serverNow+1}`);
 expect((await view(page)).room.board.autoSubmitted).toEqual({step:1,kind:'drawing'});
 await context.setOffline(false);await expect(page.getByText('Süre doldu, çizimin otomatik gönderildi.',{exact:true})).toBeVisible();
 await page.screenshot({path:`${evidence}/drawing-auto-submitted-mobile.png`,fullPage:true});
});
test('sentence drafts finalize under frozen browser timers without a submit click',async({page})=>{
 await setup(page,'write');await page.locator('#cizgi-sentence').fill('Sentetik bir cümle');
 await expect.poll(async()=>((await view(page)).room.board.draft?.action.text)).toBe('Sentetik bir cümle');
 await page.clock.pauseAt(new Date());const before=await view(page);
 await page.request.get(`/__fixture/advance?ms=${before.room.deadline-before.serverNow+1}`);
 expect((await view(page)).room.board.autoSubmitted).toEqual({step:0,kind:'text'});
 await page.clock.resume();await expect(page.getByText('Cevabın otomatik gönderildi.',{exact:true})).toBeVisible();
});
test('profile identity, historical statistics, privacy controls and editor fit both themes and mobile',async({page})=>{
 await setup(page,'landing');await page.getByRole('button',{name:/Sentetik Ada · Profil/}).click();
 const profile=page.getByRole('dialog',{name:'Profil',exact:true});await expect(profile.locator('.profile-favorite-games')).toBeVisible();
 await expect(profile.locator('[data-game=kelime]').last()).toContainText('Geçmiş oyun');
 await expect(profile.locator('[data-game=cizgi] progress')).toHaveCount(0);
 for(const theme of ['dark','light'])for(const width of [1280,390]){
  await page.setViewportSize({width,height:900});await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
  expect(await profile.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:`${evidence}/profile-${width===390?'mobile':'desktop'}-${theme}.png`});
 }
 await page.emulateMedia({reducedMotion:'reduce'});
 const analysis=await new AxeBuilder({page}).include('.player-preview').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(analysis.violations).toEqual([]);
 await profile.getByRole('button',{name:'Avatarı düzenle',exact:true}).click();await expect(page.getByRole('textbox',{name:'Takma ad',exact:true})).toBeVisible();await page.keyboard.press('Escape');await expect(profile).toBeVisible();
});
test('empty and creative-only profiles omit fabricated competitive numbers',async({page})=>{
 for(const kind of ['empty','creative']){
  await setup(page,'landing');await page.request.get(`/__fixture/profile?kind=${kind}`);await page.getByRole('button',{name:/Sentetik Ada · Profil/}).click();
  const profile=page.getByRole('dialog',{name:'Profil',exact:true});await expect(profile.getByText('Kazanma oranı',{exact:true})).toHaveCount(0);
  if(kind==='empty'){await expect(profile.locator('.profile-stats-empty')).toBeVisible();await expect(profile.locator('.profile-game-stats li')).toHaveCount(0)}
  else await expect(profile.locator('.profile-game-stats li')).toHaveCount(1);
 }
});
test('game cards play directly, settings remain available, and game selection precedes live discovery',async({page})=>{
 await setup(page,'landing');await expect(page.locator('.game-card')).toHaveCount(4);
 expect(await page.locator('.games-section').evaluate(e=>Boolean(e.compareDocumentPosition(document.querySelector('.live-lobby')!)&Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
 await page.getByRole('button',{name:'Okey · Oyun Ayarları',exact:true}).click();await expect(page.locator('.game-launch')).toBeVisible();await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'UNO · Hemen Oyna',exact:true}).click();await expect.poll(async()=>((await view(page)).room?.game??(await view(page)).queue?.game)).toBe('renk');
});
test('unfinished setup survives closing and refresh while invalid stored options fall back safely',async({page})=>{
 await setup(page,'landing');
 const open=()=>page.getByRole('button',{name:'Okey · Oyun Ayarları',exact:true}).click();
 await open();await page.locator('input[name=length][value=standard]').check({force:true});await page.keyboard.press('Escape');
 await open();await expect(page.locator('input[name=length][value=standard]')).toBeChecked();await page.keyboard.press('Escape');
 await page.reload();await open();await expect(page.locator('input[name=length][value=standard]')).toBeChecked();await page.keyboard.press('Escape');
 await page.evaluate(()=>sessionStorage.setItem('bimasa.setupDraft.quick.okey',JSON.stringify({game:'okey',mode:'duel',chat:true,language:'tr',length:'extended'})));
 await open();await expect(page.locator('input[name=length][value=quick]')).toBeChecked();
 expect((await view(page)).room).toBeNull();
});
