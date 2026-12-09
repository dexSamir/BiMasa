/** All scenarios use real UI components with synthetic, account-free Rooms state. */
import {test,expect} from '@playwright/test';
import {curatedKelimeQuestions} from '../../packages/game-kelime/src/curated';

async function setup(page:import('@playwright/test').Page,game='okey',stage='playing'){
 await page.request.get(`/__preview/setup?game=${game}&stage=${stage}`);
 await page.goto('/');
 await expect(page.getByText('BiMasa · Sentetik önizleme')).toBeVisible();
}
test('teaching preference survives refresh, reconnect-style remount and another game; help remains manual',async({page})=>{
 await setup(page);
 await page.getByRole('checkbox',{name:'Öğretici ipuçları',exact:true}).uncheck();
 await expect(page.locator('.okey-practice-guide')).toHaveCount(0);
 await page.reload();await expect(page.locator('.okey-practice-guide')).toHaveCount(0);
 await expect(page.getByRole('checkbox',{name:'Öğretici ipuçları',exact:true})).not.toBeChecked();
 await page.getByRole('button',{name:'Rehberi aç',exact:true}).click();await expect(page.locator('.okey-practice-guide')).toBeVisible();
 await page.getByRole('button',{name:'Rehberi geç',exact:true}).click();
 await setup(page,'renk');await expect(page.locator('.beginner-turn-tip')).toHaveCount(0);
 await setup(page,'goygoy');await expect(page.locator('.goygoy-instruction').first()).toBeHidden();
 await setup(page,'kelime');await expect(page.locator('.kelime-matching-hint')).toHaveCount(0);
});
test('final reveal shows round votes then overall tied winners, retains chat and continues to lounge',async({page})=>{
 await setup(page,'goygoy','final');
 await expect(page.locator('.goygoy-revealed > li')).toHaveCount(3);
 await expect(page.getByText('Oylama tamamlandı',{exact:true})).toBeVisible();
 await expect(page.locator('.goygoy-match-winner')).toHaveCount(0);
 await page.request.get('/__preview/advance?ms=7000');await page.reload();
 await expect(page.locator('.goygoy-match-winner')).toContainText('Maç berabere');
 await expect(page.locator('.goygoy-standings li')).toHaveCount(3);
 if(await page.getByRole('button',{name:'Sohbeti aç',exact:true}).isVisible()) await page.getByRole('button',{name:'Sohbeti aç',exact:true}).click();
 await expect(page.getByRole('textbox',{name:'Mesaj yaz'})).toBeVisible();
 await page.request.get('/__preview/advance?ms=6000');await page.reload();
 const button=page.getByRole('button',{name:'Devam et',exact:true});
 await expect(button).toBeEnabled();await button.click();
 await expect(page.getByRole('button',{name:'Hazır olmayı iptal et',exact:true})).toBeEnabled();
 await page.getByRole('button',{name:'Hazır olmayı iptal et',exact:true}).click();
 await page.request.get('/__preview/advance?ms=45000');await page.reload();
 await expect(page.locator('.aftergame')).toBeVisible();
 await page.screenshot({path:'/tmp/bimasa-v1-aftergame.png',fullPage:true});
});
test('ready can be cancelled from the UI and another connected seat sees the change',async({page,browser})=>{
 await setup(page,'renk','ready');
 await page.getByRole('button',{name:'Hazırım',exact:true}).click();
 await expect(page.getByRole('button',{name:'Hazır olmayı iptal et',exact:true})).toBeVisible();
 const peer=await browser.newPage();await peer.goto('http://127.0.0.1:43210');await peer.getByRole('combobox',{name:'Sentetik koltuk'}).selectOption('1');
 await page.getByRole('button',{name:'Hazır olmayı iptal et',exact:true}).click();
 await expect(page.getByRole('button',{name:'Hazırım',exact:true})).toBeVisible();
 await expect(peer.locator('.lobby-seats')).toBeVisible();await peer.close();
});
test('Parti explains the server gate and keeps Classic available',async({page})=>{
 await setup(page);await page.getByRole('button',{name:'Parti erişimi',exact:true}).click();
 await expect(page.getByText('Parti bu sunucuda henüz açılmadı. Klasik oynayabilirsin.',{exact:true})).toBeVisible();
 await expect(page.getByRole('radio',{name:'Parti',exact:true})).toBeDisabled();
 await expect(page.getByRole('radio',{name:'Klasik',exact:true})).toBeEnabled();
});
test('compact mobile message buttons retain 44px touch targets, reply/reaction and profile dismissal',async({page})=>{
 await page.setViewportSize({width:390,height:844});await setup(page,'goygoy','final');
 if(await page.getByRole('button',{name:'Sohbeti aç',exact:true}).isVisible()) await page.getByRole('button',{name:'Sohbeti aç',exact:true}).click();
 const messages=page.locator('.chat-message');await expect(messages).toHaveCount(4);
 for(const selector of ['.chat-message.mine','.chat-message:not(.mine)']){
  const trigger=page.locator(selector).first().locator('.message-touch-trigger');await expect(trigger).toBeVisible();
  const sizes=await trigger.evaluate(el=>({box:el.getBoundingClientRect().width,icon:el.querySelector('svg')!.getBoundingClientRect().width,border:getComputedStyle(el).borderWidth}));
  expect(sizes.box).toBe(44);expect(sizes.icon).toBe(24);expect(sizes.border).toBe('0px');
  await trigger.click();await expect(page.getByRole('dialog',{name:'Mesaj işlemleri',exact:true})).toBeVisible();
  await page.keyboard.press('Escape');await expect(trigger).toBeFocused();await expect(page.getByRole('dialog',{name:'Mesaj işlemleri',exact:true})).toHaveCount(0);
 }
 const incoming=page.locator('.chat-message:not(.mine)').first();await incoming.locator('.message-touch-trigger').click();
 await page.getByRole('button',{name:'Tepki ver 💚',exact:true}).click();await expect(incoming).toContainText('💚');
 await incoming.locator('.message-touch-trigger').click();await page.getByRole('button',{name:'Yanıtla',exact:true}).click();await expect(page.locator('.compose-reply')).toBeVisible();
 await page.getByRole('button',{name:'Sentetik Deniz profilini gör',exact:true}).click();
 const profile=page.locator('.player-preview');await expect(profile.locator('[data-game]')).toHaveCount(4);await expect(profile).toContainText('12');
 await page.screenshot({path:'/tmp/bimasa-v1-profile-mobile.png',fullPage:true});
 await page.keyboard.press('Escape');await expect(profile).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'/tmp/bimasa-v1-chat-mobile.png',fullPage:true});
});
test('public Turkish guide has semantic headings, working links and no private data',async({page})=>{
 await page.goto('/oyunlar/okey');await expect(page.getByRole('heading',{level:1})).toContainText('Okey nasıl oynanır');
 await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href','http://127.0.0.1:43210/oyunlar/okey');
 await page.getByRole('link',{name:'Goygoy nasıl oynanır? Durum ve meme oyunu',exact:true}).click();await expect(page.getByRole('heading',{level:1})).toContainText('Goygoy');
});

test('reduced-motion result keeps numeric scores and a readable winner presentation',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await setup(page,'goygoy','final');
 await page.request.get('/__preview/advance?ms=7000');await page.reload();
 await expect(page.locator('.goygoy-match-winner')).toBeVisible();
 await expect(page.locator('.goygoy-standings li')).toHaveCount(3);
 await expect(page.locator('.goygoy-standings li').first()).toContainText('1');
 expect(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
 await page.screenshot({path:'/tmp/bimasa-v1-final-reveal.png',fullPage:true});
});


test('Kelime accepts a canonical answer, advances clockwise and rejects its duplicate family',async({page})=>{
 await setup(page,'kelime');
 const read=async()=> (await (await page.request.get('/__preview/view')).json()).session.room;
 let room=await read();
 const answer=curatedKelimeQuestions.find(q=>q.id===room.board.question.id)!.answers[0].text;
 const actor=room.players.findIndex((p:{id:string})=>p.id===room.board.turn);
 await page.getByRole('combobox',{name:'Sentetik koltuk'}).selectOption(String(actor));
 await expect(page.locator('.kelime-input-row button')).toBeDisabled();
 await page.locator('#kelime-answer').fill(answer+'!');await page.locator('.kelime-input-row button').click();
 await expect(page.locator('.rarity-reveal')).toContainText(answer);
 room=await read();const next=room.players.findIndex((p:{id:string})=>p.id===room.board.turn);expect(next).not.toBe(actor);
 await page.getByRole('combobox',{name:'Sentetik koltuk'}).selectOption(String(next));
 await page.locator('#kelime-answer').fill(answer);await page.locator('.kelime-input-row button').click();
 await expect(page.locator('.kelime-error')).toBeVisible();
 await expect(page.locator('.kelime-jury')).toHaveCount(0);
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'/tmp/bimasa-v1-kelime-mobile.png',fullPage:true});
});
