import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { addRenkPlayer, fitsViewport, planMove, renkBoard, room, screenshot, type Player } from './helpers';

test('two players share a lobby moment and carry a challenge into aftergame chat', async ({ browser, baseURL }, info) => {
  const peers: Player[] = [];
  try {
    for (const name of ['Ece', 'Cem']) {
      const peer = await addRenkPlayer(browser, baseURL!, name);
      peers.push(peer);
      await peer.page.getByRole('dialog', { name:'Take a seat' }).getByRole('button', { name:'Close' }).click();
      const profile = peer.wire.view.profile;
      expect((await peer.page.request.post('/api/profile', { data:{
        nickname:profile.nickname, avatar:profile.avatar, language:'en', recentAllowed:true,
        details:{ bio:'', interests:['Science fiction'], preferredLanguages:['en'], favorites:['renk'], tone:'forest', share:true },
      } })).ok()).toBe(true);
    }
    const [a, b] = peers;
    expect(await a.wire.command({ type:'room.create', game:'renk', mode:'duel', chat:true, language:'en' })).toEqual({ ok:true });
    const code = room(a.wire.view).code!;
    expect(await b.wire.command({ type:'room.join', code })).toEqual({ ok:true });
    await expect(a.page.locator('.moment-card')).toContainText('Science fiction');
    const challenges = a.page.getByRole('checkbox', { name:'Table Challenges' });
    await expect(challenges).toBeChecked();
    await challenges.click();
    await expect(challenges).not.toBeChecked();
    await expect(b.page.getByRole('checkbox', { name:'Table Challenges' })).toHaveCount(0);
    await challenges.click();
    await expect(b.page.getByRole('checkbox', { name:'Table Challenges' })).toBeChecked();

    await a.page.getByRole('button', { name:'Share this question' }).click();
    const answer = b.page.locator('.moment-answer');
    const quick = answer.getByRole('group', { name:'Quick answers' }).getByRole('button').first();
    await expect(quick).toBeVisible();
    const option = (await quick.textContent())!.trim();
    await quick.click();
    await expect(answer.getByRole('textbox', {name:'Your answer'})).toHaveValue(option);
    expect(room(a.wire.view).messages).toHaveLength(0);
    await answer.getByRole('textbox', { name:'Your answer' }).fill('A new co-op game with friends.');
    await answer.getByRole('button', { name:'Share answer' }).click();
    await expect(a.page.locator('.chat-message')).toContainText('A new co-op game with friends.');
    await screenshot(a.page, info, 'social-moments-lobby');

    await a.page.getByRole('button', { name:'Player options · Cem' }).click();
    await a.page.getByRole('button', { name:'Send 👏 reaction' }).click();
    await expect(b.page.locator('.lobby-seat .moment-reaction-bubble')).toHaveText('👏');
    await a.page.getByRole('button', { name:'Close', exact:true }).click();
    await a.page.locator('.room-chat').getByRole('button', { name:'Choose emoji', exact:true }).click();
    await a.page.getByRole('button', { name:'Quick messages', exact:true }).click();
    await a.page.getByRole('button', { name:'Nice move!', exact:true }).click();
    await expect(b.page.locator('.chat-log').getByText('Nice move!', { exact:true })).toBeVisible();

    await a.page.getByRole('button', { name:'Start game' }).click();
    for (const peer of peers) await peer.page.getByRole('button', { name:'I’m ready' }).click();
    await a.wire.wait(value => value.room?.board?.kind === 'renk');
    for (const peer of peers) await peer.page.getByRole('button', {name:'Close chat', exact:true}).click();
    for (let n = 0; n < 500 && !renkBoard(a.wire.view).result; n++) {
      const publicBoard = renkBoard(a.wire.view);
      const actor = peers.find(peer => peer.wire.view.profile.id === (publicBoard.vulnerable ?? publicBoard.turn))!;
      const board = renkBoard(await actor.wire.wait(value => value.room?.board?.version === publicBoard.version));
      expect(await actor.wire.command({
        type:'game.action', roomId:room(actor.wire.view).id, version:board.version, actionId:randomUUID(), action:planMove(board),
      })).toEqual({ ok:true });
      await a.wire.wait(value => (value.room?.board?.version ?? 0) > board.version);
    }
    const finished = renkBoard(a.wire.view);
    expect(finished.result?.reason).toBe('finish');
    const winner = peers.find(peer => finished.result!.winners.includes(peer.wire.view.profile.id))!;
    const loser = peers.find(peer => peer !== winner)!;
    await loser.page.setViewportSize({ width:390, height:844 });
    await loser.page.emulateMedia({ reducedMotion:'reduce' });
    const desktopChat = winner.page.locator('.room-chat');
    const mobileChat = loser.page.locator('.room-chat');
    await expect(mobileChat.getByRole('textbox', { name:'Write a message' })).toBeVisible();
    await expect(mobileChat.getByRole('textbox', { name:'Write a message' })).not.toBeFocused();
    await expect(desktopChat.getByRole('log').getByRole('heading', { name:'Table Challenges' })).toBeVisible();
    expect((await desktopChat.boundingBox())!.width).toBeGreaterThan(600);
    await expect(mobileChat.getByRole('button', {name:'Close chat', exact:true})).toHaveCount(0);
    await mobileChat.getByRole('button', {name:'Good game! 👏', exact:true}).click();
    await expect(desktopChat.getByRole('log').getByText('Good game! 👏', {exact:true})).toBeVisible();
    const mobileComposer = mobileChat.getByRole('textbox', {name:'Write a message'});
    await mobileComposer.fill('A draft');
    await expect(desktopChat.getByRole('status').filter({hasText:'is typing'})).toBeVisible();
    await mobileComposer.clear();
    expect((await winner.page.locator('.challenge-card').boundingBox())!.height).toBeLessThan(180);
    await screenshot(winner.page,info,'compact-tasks-desktop');
    expect((await loser.page.locator('.challenge-card').boundingBox())!.height).toBeLessThan(100);
    await screenshot(loser.page,info,'compact-tasks-mobile');
    const bubbleBoxes=await loser.page.locator('.chat-message').evaluateAll(nodes=>nodes.map(node=>{const b=node.getBoundingClientRect();const c=node.querySelector('.message-content')!.getBoundingClientRect();return{top:b.top,bottom:b.bottom,contentBottom:c.bottom};}));
    for(let i=0;i<bubbleBoxes.length;i++){expect(bubbleBoxes[i].contentBottom).toBeLessThanOrEqual(bubbleBoxes[i].bottom+1);if(i)expect(bubbleBoxes[i].top).toBeGreaterThanOrEqual(bubbleBoxes[i-1].bottom);}
    await winner.page.getByRole('button', { name:'Join challenge' }).click();
    await loser.page.getByLabel('Challenge options',{exact:true}).focus();
    await loser.page.keyboard.press('Enter');
    await loser.page.getByRole('button', { name:'Volunteer to answer' }).click();
    const categories = winner.page.getByRole('group', { name:'Choose a challenge category' });
    await expect(categories.getByRole('button')).toHaveCount(6);
    for (const theme of ['light', 'dark']) {
      await winner.page.getByRole('button', {name:`Switch to ${theme} theme`}).click();
      await expect(winner.page.locator('html')).toHaveAttribute('data-theme', theme);
      const accessibility = await new AxeBuilder({page:winner.page}).include('.aftergame-chat').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
      expect(accessibility.violations.map(({id,nodes}) => ({id,targets:nodes.map(({target}) => target)}))).toEqual([]);
    }
    await screenshot(winner.page, info, 'aftergame-challenge-categories');
    await categories.getByRole('button', { name:'Guess it', exact:true }).click();
    const guess = winner.page.getByRole('group', { name:'Quick answers' }).getByRole('button').first();
    const preference = loser.page.getByRole('group', { name:'Quick answers' }).getByRole('button').first();
    await guess.focus();
    await winner.page.keyboard.press('Enter');
    await expect(guess).toHaveAttribute('aria-pressed', 'true');
    expect(room(loser.wire.view).messages.filter(message => message.challenge)).toHaveLength(0);
    await winner.page.getByRole('button', { name:'Confirm choice' }).click();
    await expect(winner.page.getByText('Choice saved. Waiting for the other player.')).toBeVisible();
    expect(room(loser.wire.view).aftergameChallenge?.reveal).toBeUndefined();
    expect(room(loser.wire.view).messages.filter(message => message.challenge)).toHaveLength(0);
    await preference.click();
    await loser.page.getByRole('button', { name:'Confirm choice' }).click();
    await expect(winner.page.getByText('It’s a match!')).toBeVisible();
    await expect(loser.page.getByText('It’s a match!')).toBeVisible();
    await expect(winner.page.locator('.chat-message').filter({hasText:'Preference'})).toHaveCount(1);
    await winner.page.getByRole('combobox', {name:'Language', exact:true}).selectOption('tr');
    await expect(winner.page.getByRole('heading', {name:'Masa Görevleri'})).toBeVisible();
    await screenshot(winner.page, info, 'aftergame-prediction-reveal');
    await winner.page.getByRole('combobox', {name:'Dil', exact:true}).selectOption('en');
    await desktopChat.getByRole('button', {name:'See answers in chat', exact:true}).click();
    await expect(desktopChat.locator('.chat-message').filter({hasText:'Preference'})).toBeFocused();
    await winner.page.getByRole('button', { name:'Choose another activity' }).click();
    await winner.page.getByRole('button', { name:'Get to know', exact:true }).click();
    const prompt = winner.page.locator('.challenge-question');
    await expect(prompt).toBeVisible();
    const first = await prompt.textContent();
    await expect(loser.page.locator('.challenge-question')).toHaveText(first!);
    await loser.page.getByRole('button', { name:'Another challenge' }).click();
    await expect(prompt).not.toHaveText(first!);
    const selected = await prompt.textContent();
    await loser.page.reload();
    await expect(loser.page.locator('.challenge-question')).toHaveText(selected!);
    await expect(loser.page.locator('.compact-answer-toggle')).toHaveAttribute('aria-expanded','false');
    expect((await loser.page.locator('.challenge-card').boundingBox())!.height).toBeLessThan(280);
    await screenshot(loser.page,info,'compact-question-mobile');
    await loser.page.locator('.compact-answer-toggle').click();
    for (const [width, height] of [[320, 700], [375, 812], [390, 844], [768, 1024], [1024, 768], [1440, 900]]) {
      await loser.page.setViewportSize({ width, height });
      await fitsViewport(loser.page);
      await expect(loser.page.locator('.challenge-card').getByRole('textbox', { name:'Your answer' })).toBeVisible();
    }
    await loser.page.setViewportSize({ width:390, height:844 });
    const answerText = 'My ideal afternoon involves making a big pot of tea.';
    await loser.page.locator('.challenge-card').getByRole('textbox', { name:'Your answer' }).fill(answerText);
    await screenshot(loser.page, info, 'aftergame-challenge-mobile-answer');
    await loser.page.locator('.challenge-card').getByRole('button', { name:'Share answer', exact:true }).click();
    const message = winner.page.locator('.chat-message').filter({ hasText:answerText });
    await expect(message.locator('blockquote')).toHaveText(selected!);
    await message.hover();
    await message.getByRole('button', { name:'React', exact:true }).click();
    await winner.page.getByRole('dialog',{name:'Message actions'}).getByRole('button', { name:'React 👏' }).click();
    await expect(loser.page.locator('.chat-message').filter({ hasText:answerText }).getByRole('button', { name:'React 👏' })).toHaveText('👏 1');
    await message.getByRole('button', { name:'Ask a follow-up' }).click();
    await expect(winner.page.locator('.compose-reply')).toContainText(answerText);
    await winner.page.getByRole('textbox', { name:'Write a message' }).fill('What kind of tea?');
    await winner.page.getByRole('button', { name:'Send', exact:true }).click();
    await expect(loser.page.locator('.chat-message').filter({ hasText:'What kind of tea?' }).locator('blockquote')).toContainText(answerText);
    const replied = await winner.wire.wait(view => view.room?.messages.some(message => message.text === 'What kind of tea?') ?? false);
    const replyTime = replied.room!.messages.find(message => message.text === 'What kind of tea?')!.time;
    await expect.poll(() => Date.now() - replyTime).toBeGreaterThanOrEqual(500);
    await winner.page.locator('.compact-answer-toggle').click();
    await winner.page.locator('.challenge-card').getByRole('textbox', { name:'Your answer' }).fill('I would watch a movie with friends.');
    await winner.page.locator('.challenge-card').getByRole('button', { name:'Share answer', exact:true }).click();
    await expect(loser.page.locator('.chat-message').filter({ hasText:'I would watch a movie with friends.' })).toContainText(selected!);
    await loser.page.setViewportSize({width:1280, height:900});
    for (const peer of peers) await peer.page.getByRole('button', { name:'Play again', exact:true }).click();
    await loser.wire.wait(view => view.room?.status === 'playing');
    const winnerName = winner.wire.view.profile.nickname;
    await loser.page.getByRole('button', {name:`View ${winnerName}'s profile`}).click();
    const playerPreview = loser.page.getByRole('dialog', {name:`${winnerName}'s profile`});
    await expect(playerPreview.getByRole('heading', {name:'Game statistics'})).toBeVisible();
    await expect(playerPreview.getByText('1 played · 1 won · 100%', {exact:true})).toBeVisible();
    await expect(playerPreview.locator('.profile-metrics').getByText('100%', {exact:true})).toBeVisible();
    const verifiedMatches = playerPreview.locator('.profile-metrics div').filter({hasText:'Verified matches'});
    await expect(verifiedMatches.locator('dd')).toHaveText('1');
    await screenshot(loser.page, info, 'rematch-player-profile-recorded-stats');
  } finally {
    for (const peer of peers) { peer.wire.close(); await peer.context.close(); }
  }
});
