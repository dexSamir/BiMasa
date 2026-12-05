import {expect,test} from '@playwright/test';
import {addRenkPlayer,fitsViewport,type Player} from './helpers';

async function peers(browser:Parameters<typeof addRenkPlayer>[0],baseURL:string) {
 const result:Player[]=[];
 for(const name of ['Practice Guest','Live Host']) {
  const p=await addRenkPlayer(browser,baseURL,name);result.push(p);
  await p.page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click();
 }
 return result as [Player,Player];
}
const options={game:'renk' as const,mode:'classic' as const,capacity:4,chat:true,language:'en' as const};

test('practice discovery receives real-time rooms, ignores private tables, and safely joins',async({browser,baseURL})=>{
 const players=await peers(browser,baseURL!);const [guest,host]=players;
 try {
  expect(await guest.wire.command({type:'room.practice',...options})).toEqual({ok:true});
  expect(await host.wire.command({type:'room.create',...options})).toEqual({ok:true});
  const notice=guest.page.getByRole('complementary',{name:'A live table is waiting!'});
  await expect(notice).toHaveCount(0);
  expect(await host.wire.command({type:'room.leave'})).toEqual({ok:true});
  expect(await host.wire.command({type:'queue.join',...options})).toEqual({ok:true});
  await expect(notice).toBeVisible();await expect(notice).toContainText('UNO · 1/4 human players');
  await guest.page.screenshot({path:'/tmp/bimasa-live-notice-desktop.png',fullPage:true});
  const destination=host.wire.view.room!.id;
  await notice.getByRole('button',{name:'Join table',exact:true}).click();
  await guest.wire.wait(s=>s.room?.id===destination);
  expect(guest.wire.view.room?.practice).toBe(false);
  await expect(notice).toHaveCount(0);
  await expect(guest.page.getByRole('heading',{name:'Waiting for players'})).toBeVisible();
 } finally {for(const p of players){p.wire.close();await p.context.close();}}
});

for(const dismissal of ['button','keyboard','swipe','expiry'] as const) {
 test(`live notices support ${dismissal} dismissal and survive reconnect without repeats`,async({browser,baseURL})=>{
  const players=await peers(browser,baseURL!);const [guest,host]=players;
  try {
   await guest.page.setViewportSize({width:390,height:844});
   if(dismissal==='expiry') await guest.page.clock.install();
   expect(await guest.wire.command({type:'room.practice',...options})).toEqual({ok:true});
   expect(await host.wire.command({type:'queue.join',...options})).toEqual({ok:true});
   const notice=guest.page.getByRole('complementary',{name:'A live table is waiting!'});
   await expect(notice).toBeVisible();await fitsViewport(guest.page);
   await guest.page.screenshot({path:`/tmp/bimasa-live-notice-mobile-${dismissal}.png`,fullPage:true});
   if(dismissal==='button') await notice.getByRole('button',{name:'Dismiss live table notification'}).click();
   else if(dismissal==='keyboard') await guest.page.keyboard.press('Escape');
   else if(dismissal==='expiry') await guest.page.clock.fastForward(8001);
   else {
    const box=(await notice.boundingBox())!;
    const touch=await guest.page.context().newCDPSession(guest.page);
    await touch.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+25,y:box.y+30}]});
    for(let step=1;step<=8;step++) await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:box.x+25+step*16,y:box.y+30}]});
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.detach();
   }
   await expect(notice).toHaveCount(0);
   await guest.page.reload();await expect(guest.page.locator('.renk-table,.uno-table')).toBeVisible();
   await expect(notice).toHaveCount(0);
   expect(guest.wire.view.room?.practice).toBe(true);
  } finally {for(const p of players){p.wire.close();await p.context.close();}}
 });
}

test('stale offers disappear and a failed destination preserves the practice session',async({browser,baseURL})=>{
 const players=await peers(browser,baseURL!);const [guest,host]=players;
 try {
  expect(await guest.wire.command({type:'room.practice',...options})).toEqual({ok:true});const practice=guest.wire.view.room!.id;
  expect(await host.wire.command({type:'queue.join',...options})).toEqual({ok:true});const destination=host.wire.view.room!.id;
  const notice=guest.page.getByRole('complementary',{name:'A live table is waiting!'});await expect(notice).toBeVisible();
  expect(await host.wire.command({type:'room.leave'})).toEqual({ok:true});await expect(notice).toHaveCount(0);
  expect(await guest.wire.command({type:'room.public.join',roomId:destination})).toEqual({ok:false,error:'match_unavailable'});
  expect(guest.wire.view.room!.id).toBe(practice);expect(guest.wire.view.room!.practice).toBe(true);
 } finally {for(const p of players){p.wire.close();await p.context.close();}}
});

test('practice preferences disable notices and a cooldown prevents consecutive advertisements',async({browser,baseURL})=>{
 const players=await peers(browser,baseURL!);const [guest,host]=players;
 try {
  await guest.page.evaluate(id=>localStorage.setItem(`bimasa.live-tables.enabled.${id}`,'false'),guest.wire.view.profile.id);
  expect(await guest.wire.command({type:'room.practice',...options})).toEqual({ok:true});
  expect(await host.wire.command({type:'queue.join',...options})).toEqual({ok:true});
  const notice=guest.page.getByRole('complementary',{name:'A live table is waiting!'});
  await expect(guest.page.locator('.renk-table')).toBeVisible();await expect(notice).toHaveCount(0);
  await guest.page.getByRole('button',{name:'Friends',exact:true}).filter({visible:true}).click();
  const friends=guest.page.getByRole('dialog',{name:'Friends',exact:true});
  const preference=friends.getByRole('checkbox',{name:'Live table notices during practice'});
  await expect(preference).not.toBeChecked();await preference.check();
  await friends.getByRole('button',{name:'Close',exact:true}).click();
  await expect(notice).toBeVisible();
  await notice.getByRole('button',{name:'Dismiss live table notification'}).click();
  expect(await host.wire.command({type:'room.leave'})).toEqual({ok:true});
  expect(await host.wire.command({type:'queue.join',...options,game:'kelime'})).toEqual({ok:true});
  await guest.wire.wait(s=>s.liveTables?.[0]?.game==='kelime');
  await expect(notice).toHaveCount(0);
 } finally {for(const p of players){p.wire.close();await p.context.close();}}
});

test('host edits settings in place and other participants receive them',async({browser,baseURL})=>{
 const players=await peers(browser,baseURL!);const [guest,host]=players;
 try {
  expect(await host.wire.command({type:'room.create',...options})).toEqual({ok:true});
  const original=host.wire.view.room!;
  expect(await guest.wire.command({type:'room.join',code:original.code!})).toEqual({ok:true});
  expect(await guest.wire.command({type:'chat.send',text:'Keep this table conversation'})).toEqual({ok:true});
  await expect(guest.page.getByRole('button',{name:'Table settings',exact:true})).toHaveCount(0);
  await host.page.getByRole('button',{name:'Table settings',exact:true}).click();
  const dialog=host.page.getByRole('dialog',{name:'Table settings',exact:true});
  await dialog.locator('.capacity-option select').selectOption('6');
  await dialog.getByRole('checkbox',{name:/7-0 rule/}).check();
  await host.page.screenshot({path:'/tmp/bimasa-waiting-room-editor-desktop.png',fullPage:true});
  await host.page.setViewportSize({width:390,height:844});await fitsViewport(host.page);
  await host.page.screenshot({path:'/tmp/bimasa-waiting-room-editor-mobile.png',fullPage:true});
  await dialog.getByRole('button',{name:'Apply settings',exact:true}).click();await expect(dialog).toBeHidden();
  await guest.wire.wait(s=>s.room?.capacity===6 && s.room.sevenZero===true);
  expect(guest.wire.view.room).toMatchObject({id:original.id,code:original.code,capacity:6,sevenZero:true});
  expect(guest.wire.view.room!.players).toHaveLength(2);
  await expect(guest.page.getByRole('status',{name:'Current table settings'})).toContainText('7-0 rule');
  await expect(guest.page.getByRole('log',{name:'Chat'})).toContainText('Keep this table conversation');
  await host.page.screenshot({path:'/tmp/bimasa-waiting-room-settings.png',fullPage:true});
 } finally {for(const p of players){p.wire.close();await p.context.close();}}
});

test('a participant joining invalidates an open settings editor without changing the table',async({browser,baseURL})=>{
 const players=await peers(browser,baseURL!);const [guest,host]=players;
 try {
  expect(await host.wire.command({type:'room.create',...options})).toEqual({ok:true});const original=host.wire.view.room!;
  await host.page.getByRole('button',{name:'Table settings',exact:true}).click();
  const dialog=host.page.getByRole('dialog',{name:'Table settings',exact:true});
  await dialog.getByRole('combobox',{name:'Maximum seats'}).selectOption('6');
  expect(await guest.wire.command({type:'room.join',code:original.code!})).toEqual({ok:true});
  await dialog.getByRole('button',{name:'Apply settings',exact:true}).click();
  await expect(dialog).toBeVisible();await expect(dialog.getByRole('alert')).toContainText('Settings were not saved');
  expect(host.wire.view.room).toMatchObject({id:original.id,code:original.code,capacity:4});
  expect(host.wire.view.room!.players).toHaveLength(2);
 } finally {for(const p of players){p.wire.close();await p.context.close();}}
});

test('a discovery notice remains visible while a mobile practice player is scrolled to meme cards',async({browser,baseURL})=>{
 const players=await peers(browser,baseURL!);const [guest,host]=players;
 try {
  await guest.page.setViewportSize({width:390,height:700});
  expect(await guest.wire.command({type:'room.practice',...options,game:'goygoy',mode:'trio',capacity:3})).toEqual({ok:true});
  const last=guest.page.locator('.goygoy-hand>li').last();await last.scrollIntoViewIfNeeded();
  expect(await guest.page.evaluate(()=>scrollY)).toBeGreaterThan(80);
  expect(await host.wire.command({type:'queue.join',...options})).toEqual({ok:true});
  const notice=guest.page.getByRole('complementary',{name:'A live table is waiting!'});
  await expect(notice).toBeInViewport();
  await expect.poll(async()=>(await notice.boundingBox())?.y??-1000).toBeGreaterThanOrEqual(0);
  const top=(await notice.boundingBox())!;expect(top.y).toBeGreaterThanOrEqual(0);expect(top.y).toBeLessThan(24);
  const card=(await last.boundingBox())!;expect(card.y).toBeGreaterThanOrEqual(top.y+top.height);
  await expect(notice).toHaveCSS('opacity','1');
  await guest.page.screenshot({path:'/tmp/bimasa-live-notice-scrolled-mobile.png'});
 } finally {for(const p of players){p.wire.close();await p.context.close();}}
});
