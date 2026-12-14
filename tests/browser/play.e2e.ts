import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import {
  addRenkPlayer, confirmAge, english, fitsViewport, planMove,
  renkBoard, room, screenshot, setup, WireSession, type Player,
} from './helpers';

async function sendMessage(page: Page, text: string) {
  const composer = page.getByRole('textbox', { name: 'Write a message' });
  await composer.fill(text);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
}

async function firstRenkMove(player: Player) {
  const { page, wire } = player;
  const board = renkBoard(wire.view);
  let chooseColor = board.legal.includes('chooseColor');
  if (chooseColor) {
    await page.getByRole('button', { name: 'Choose color', exact: true }).click();
  } else if (board.playable.length) {
    const card = page.locator('.card-hand .playable').last();
    chooseColor = await card.evaluate((element) => element.classList.contains('card-wild'));
    await card.click();
    await page.getByRole('button', { name: 'Play card', exact: true }).click();
  } else {
    await page.getByRole('button', { name: /^Draw a card ·/ }).click();
  }
  if (chooseColor) {
    const colorPicker = page.getByRole('dialog', { name: 'Choose color' });
    await colorPicker.getByRole('button', { name: 'Red', exact: true }).click();
  }
  await wire.wait((view) => (view.room?.board?.version ?? 0) > board.version);
}

test('four independent guests complete UNO, keep chatting, and rematch', async ({ browser, baseURL }, info) => {
  const players: Player[] = [];
  try {
    for (const nickname of ['Masa Bir', 'Masa İki', 'Masa Üç', 'Masa Dört']) {
      players.push(await addRenkPlayer(browser, baseURL!, nickname));
    }
    expect(new Set(players.map(({ wire }) => wire.view.profile.id)).size).toBe(4);
    await players[0].page.getByRole('dialog').getByRole('button', { name: 'Quick play' }).click();
    await expect(players[0].page.getByRole('heading', { name: 'Waiting for players' })).toBeVisible();
    await screenshot(players[0].page, info, 'renk-queue-desktop-dark');
    await Promise.all(players.slice(1).map(({ page }) =>
      page.getByRole('dialog').getByRole('button', { name: 'Quick play' }).click()));

    await Promise.all(players.map(async ({ page }) => {
      await expect(page.getByRole('heading', { name: 'Ready to play?' })).toBeVisible();
      await page.getByRole('button', { name: 'I’m ready' }).click();
    }));

    await Promise.all(players.map(({ wire }) => wire.wait((view) => view.room?.board?.kind === 'renk')));
    const openings = players.map(({ wire }) => renkBoard(wire.view));
    expect(new Set(players.map(({ wire }) => room(wire.view).id)).size).toBe(1);
    expect(players.every(({ wire }) => room(wire.view).players.every((seat) => !seat.bot))).toBe(true);
    expect(new Set(openings.flatMap(({ hand }) => hand.map(({ id }) => id))).size)
      .toBe(openings.reduce((total, board) => total + board.hand.length, 0));
    for (const [index, { wire }] of players.entries()) {
      const payload = JSON.stringify(wire.view);
      const otherCards = openings.filter((_, seat) => seat !== index).flatMap(({ hand }) => hand);
      for (const { id } of otherCards) expect(payload).not.toContain(JSON.stringify(id));
    }

    await Promise.all(players.map(({ page }, index) =>
      expect(page.locator('.card-hand button')).toHaveCount(openings[index].hand.length)));
    for (const [index, { page, wire }] of players.entries()) {
      const local = wire.view.profile.id;
      for (const [id, count] of Object.entries(openings[index].counts)) {
        if (id !== local) await expect(page.locator(`[data-seat-id="${id}"] .uno-opponent-card`)).toHaveCount(count);
      }
      await expect(page.locator(`[data-seat-id="${openings[index].turn}"] .avatar-clock`)).toHaveCount(1);
      await expect(page.locator('.avatar-clock')).toHaveCount(1);
    }
    const firstBoard = openings[0];
    expect(openings.every((board) => board.top.id === firstBoard.top.id)).toBe(true);

    const [one, two] = players;
    await fitsViewport(one.page);
    await expect.poll(() => one.page.getByRole('button', { name: 'Send', exact: true }).evaluate((button) => {
      const panel = button.closest('.room-chat')!;
      return button.getBoundingClientRect().right - panel.getBoundingClientRect().right;
    }), { message: 'the desktop chat composer stays inside its panel' }).toBeLessThanOrEqual(0);
    await screenshot(one.page, info, 'renk-table-and-chat-desktop-dark');
    for (const [width, height] of [[320, 700], [375, 812], [390, 844], [768, 1024], [1024, 768], [1440, 900]]) {
      await one.page.setViewportSize({ width, height });
      await fitsViewport(one.page);
      await expect(one.page.locator('.uno-opponent-hand')).toHaveCount(3);
    }
    await one.page.getByRole('button', { name: 'Switch to light theme' }).click();
    await expect(one.page.locator('html')).toHaveAttribute('data-theme', 'light');
    await screenshot(one.page, info, 'uno-table-desktop-light');
    await one.page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await one.page.setViewportSize({ width: 1280, height: 900 });
    const resumeProfile = two.wire.view.profile.id;
    const resumeBoard = renkBoard(two.wire.view);
    two.wire.close();
    await two.page.reload();
    await expect(two.page.locator('.card-hand button')).toHaveCount(openings[1].hand.length);
    two.wire = await WireSession.connect(two.page);
    expect(two.wire.view.profile.id).toBe(resumeProfile);
    expect(renkBoard(two.wire.view)).toMatchObject({ version: resumeBoard.version, hand: resumeBoard.hand });

    await sendMessage(one.page, 'Good luck at this table!');
    await expect(two.page.getByRole('log', { name:'Chat' }).getByText('Good luck at this table!', { exact: true })).toBeVisible();
    await expect(one.page.locator('.avatar-clock')).toHaveAttribute('data-deadline', String(room(one.wire.view).deadline));
    await expect(two.page.locator('.avatar-clock')).toHaveAttribute('data-deadline', String(room(one.wire.view).deadline));

    await two.page.getByRole('button', { name: 'Close chat', exact: true }).click();
    await sendMessage(players[2].page, 'Ready when you are');
    await expect(two.page.locator('.room-chat .unread')).toHaveText('1');
    await two.page.bringToFront();
    await two.page.getByRole('button', { name: 'Open chat', exact: true }).click();
    const original = two.page.locator('.chat-message').filter({
      has: two.page.locator('.message-body').and(two.page.getByText('Ready when you are', { exact: true })),
    });
    await original.scrollIntoViewIfNeeded();
    await original.hover();
    await original.getByRole('button', { name: 'React', exact: true }).click();
    await two.page.getByRole('dialog', { name: 'Message actions' }).getByRole('button', { name: 'React 💚' }).click();
    await expect(one.page.getByRole('button', { name: 'React 💚' })).toHaveText('💚 1');
    const composer = two.page.getByRole('textbox', { name: 'Write a message' });
    await composer.fill('A saved draft');
    await original.locator('.message-body').dblclick();
    await expect.poll(() => two.page.evaluate(() => window.getSelection()?.toString() ?? '')).not.toBe('');
    await expect(two.page.locator('.compose-reply')).toHaveCount(0);
    await expect(composer).toHaveValue('A saved draft');
    await original.hover();
    await original.getByRole('button', { name: 'Reply', exact: true }).click();
    await expect(two.page.locator('.compose-reply')).toContainText('Ready when you are');
    await expect(composer).toHaveValue('A saved draft');
    await two.page.getByRole('button', { name:'Cancel reply' }).click();
    await composer.clear();

    await original.hover();
    await original.getByRole('button', { name: 'Reply' }).click();
    await expect(two.page.locator('.compose-reply')).toContainText('Ready when you are');
    await two.page.getByRole('button', { name: 'Cancel reply' }).click();
    await expect(two.page.locator('.compose-reply')).toHaveCount(0);
    await original.hover();
    await original.getByRole('button', { name: 'Reply' }).click();
    await two.page.getByRole('button', { name: 'Choose emoji', exact: true }).click();
    await two.page.getByRole('group', { name: 'Choose emoji' }).getByRole('button', { name: '🎉', exact: true }).click();
    await expect(two.page.getByRole('textbox', { name: 'Write a message' })).toHaveValue('🎉');
    await two.page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(one.page.locator('.chat-message').filter({ hasText: '🎉' }).locator('blockquote')).toContainText('Ready when you are');

    await two.page.setViewportSize({ width: 390, height: 844 });
    await two.page.getByRole('button', { name: 'Close chat', exact: true }).click();
    await expect(two.page.getByRole('heading', { name: 'Your hand' })).toBeVisible();
    await fitsViewport(two.page);
    await screenshot(two.page, info, 'renk-table-mobile-dark');
    await two.page.getByRole('button', { name: 'Open chat', exact: true }).click();
    await expect(two.page.getByRole('textbox', { name: 'Write a message' })).toBeInViewport({ ratio: 1 });
    await screenshot(two.page, info, 'renk-mobile-chat-dark');
    const touch = await two.page.context().newCDPSession(two.page);
    await original.scrollIntoViewIfNeeded();
    async function swipe(dx: number, dy: number) {
      const bounds = (await original.boundingBox())!;
      const origin = { x: Math.max(85, bounds.x + bounds.width / 2), y: bounds.y + 12 };
      await touch.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[origin] });
      for (const fraction of [.3, .65, 1]) {
        await touch.send('Input.dispatchTouchEvent', { type:'touchMove', touchPoints:[{ x:origin.x + fraction * dx, y:origin.y + fraction * dy }] });
      }
      await touch.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
    }
    for (const dx of [75, -75]) {
      await swipe(dx, 1);
      await expect(two.page.locator('.compose-reply')).toContainText('Ready when you are');
      await two.page.getByRole('button', { name:'Cancel reply' }).click();
    }
    await swipe(18, 0);
    await expect(two.page.locator('.compose-reply')).toHaveCount(0);
    await swipe(2, -58);
    await expect(two.page.locator('.compose-reply')).toHaveCount(0);
    await touch.detach();

    await two.page.setViewportSize({ width: 1280, height: 900 });
    const starter = players.find(({ wire }) => wire.view.profile.id === firstBoard.turn)!;
    await firstRenkMove(starter);
    await one.wire.wait((view) => (view.room?.board?.version ?? 0) > firstBoard.version);

    for (let turn = 0; turn < 850 && !renkBoard(one.wire.view).result; turn++) {
      const publicBoard = renkBoard(one.wire.view);
      const active = players.find(({ wire }) => wire.view.profile.id === (publicBoard.vulnerable ?? publicBoard.turn))!;
      const frame = renkBoard(await active.wire.wait((view) =>
        (view.room?.board?.version ?? 0) >= publicBoard.version));
      if (frame.version > publicBoard.version) {
        await one.wire.wait((view) => (view.room?.board?.version ?? 0) >= frame.version);
        continue;
      }
      const command = {
        type: 'game.action' as const,
        roomId: room(active.wire.view).id,
        version: frame.version,
        actionId: randomUUID(),
        action: planMove(frame),
      };
      const ack = await active.wire.command(command);
      expect(ack, `valid Renk action at server version ${frame.version}`).toEqual({ ok: true });
      await one.wire.wait((view) => (view.room?.board?.version ?? 0) > frame.version);
    }

    const result = renkBoard(one.wire.view).result;
    expect(result).toMatchObject({ reason: 'finish' });
    const finishedVersion = renkBoard(one.wire.view).version;
    const finishBoard = renkBoard(one.wire.view);
    const winner = players.find(({ wire }) => wire.view.profile.id === result?.winners[0])!;
    const winnerText = `${winner.wire.view.profile.nickname} won!`;
    await expect(one.page.locator('[data-result-pending=true] .target-pile .renk-card')).toHaveAttribute('data-discard-id', finishBoard.top.id);
    await expect(one.page.locator('.result-celebration').getByText(winnerText, { exact:true })).toHaveCount(0);

    for (const { page, wire } of players) {
      const stats = await page.request.get('/api/profile/me').then(response => response.json());
      const won = result?.winners.includes(wire.view.profile.id);
      expect(stats.statistics.renk).toEqual({played:1, wins:Number(won),
        ...(!won && (result?.winners.length ? {losses:1} : {draws:1}))});
      expect(stats.statistics.okey).toBeUndefined();
    }

    await Promise.all(players.map(({ page }) =>
      expect(page.locator('.result-celebration').getByText(winnerText, { exact:true })).toBeVisible()));
    await expect(two.page.getByRole('log', { name:'Chat' }).getByText('Good luck at this table!', { exact: true })).toBeVisible();
    await expect(two.page.locator('.aftergame-chat').getByRole('textbox', {name:'Write a message'})).toBeVisible();
    await sendMessage(two.page, 'That was a close hand.');
    await expect(one.page.getByRole('log', { name:'Chat' }).getByText('That was a close hand.', { exact: true })).toBeVisible();
    const speech = one.page.locator(`[data-speech-author="${two.wire.view.profile.id}"]`);
    await expect(speech).toHaveText('That was a close hand.');
    await expect(speech).toBeVisible();
    await winner.page.getByRole('button', {name:/· Profile$/}).click();
    const verifiedProfile = winner.page.getByRole('dialog', {name:'Profile',exact:true});
    await expect(verifiedProfile.getByText('Verified matches',{exact:true})).toBeVisible();
    await expect(verifiedProfile.getByText('100%',{exact:true})).toBeVisible();
    await screenshot(winner.page, info, 'profile-verified');
    await verifiedProfile.getByRole('button', {name:'Close',exact:true}).click();
    await expect(verifiedProfile).toBeHidden();
    const [first, second, spectator] = players.filter(candidate => candidate !== winner);
    const spectatorChallenge = spectator.page.locator('.challenge-card');
    await spectatorChallenge.getByLabel('Challenge options', {exact:true}).click();
    await spectatorChallenge.getByRole('button', {name:'Skip for now', exact:true}).click();
    for (const peer of [winner, first, second]) await peer.page.getByRole('button', {name:'Join challenge', exact:true}).click();
    await winner.page.getByRole('button', {name:'Either or', exact:true}).click();
    const recentChat = room(one.wire.view).messages.find(message => message.text === 'That was a close hand.')!;
    await expect.poll(() => Date.now() - recentChat.time).toBeGreaterThanOrEqual(500);
    for (const [index, peer] of [first, second].entries()) {
      const options = peer.page.getByRole('group', {name:'Quick answers'}).getByRole('button');
      await options.nth(index).click();
      await peer.page.locator('.challenge-card').getByRole('button', {name:'Share answer', exact:true}).click();
    }
    await expect(winner.page.getByRole('list', {name:'Choices at the table'}).locator('strong')).toHaveText(['1','1']);
    await expect(spectator.page.getByRole('list', {name:'Choices at the table'})).toHaveCount(0);
    const oneId = one.wire.view.profile.id;
    const twoId = two.wire.view.profile.id;
    await one.page.locator('.aftergame-participants').getByRole('button', { name:'Player options · Masa İki' }).click();
    const twoProfile = one.page.getByRole('dialog', { name:'Player options · Masa İki' });
    await twoProfile.getByRole('button', { name:'Add friend', exact:true }).click();
    await expect(twoProfile.getByRole('button', { name:'Request sent', exact:true })).toBeDisabled();
    expect(room(one.wire.view).liked).toContain(twoId);
    expect(room(two.wire.view).liked).not.toContain(oneId);
    expect(two.wire.view.friends).toHaveLength(0);
    expect((await two.page.request.get(`/api/dm/${oneId}`)).status()).toBe(403);
    await two.page.locator('.aftergame-participants').getByRole('button', { name:'Player options · Masa Bir' }).click();
    const oneProfile = two.page.getByRole('dialog', { name:'Player options · Masa Bir' });
    await oneProfile.getByRole('button', { name:'Add friend', exact:true }).click();
    await expect(oneProfile.getByRole('button', { name:'Direct message', exact:true })).toBeVisible();
    await expect(twoProfile.getByRole('button', { name:'Direct message', exact:true })).toBeVisible();
    await oneProfile.getByRole('button', { name:'Close', exact:true }).click();
    await twoProfile.getByRole('button', { name:'Close', exact:true }).click();
    await one.wire.wait((view) => view.friends.some(({id}) => id === twoId));
    const latestOwn = room(one.wire.view).messages.findLast(message => message.author.id === oneId)!;
    await expect.poll(() => Date.now() - latestOwn.time).toBeGreaterThanOrEqual(500);
    expect(await one.wire.command({type:'dm.send',player:twoId,text:'See you at another table.'})).toEqual({ok:true});
    const direct = await two.page.request.get(`/api/dm/${oneId}`);
    expect(direct.ok()).toBe(true);
    expect((await direct.json()).messages[0].text).toBe('See you at another table.');
    await screenshot(one.page, info, 'renk-aftergame-and-chat-desktop-dark');
    await two.page.setViewportSize({ width: 390, height: 844 });
    await expect(two.page.locator('.aftergame-chat').getByRole('textbox', {name:'Write a message'})).toBeVisible();
    await fitsViewport(two.page);
    await screenshot(two.page, info, 'renk-aftergame-mobile-dark');

    await one.page.getByRole('button', { name: 'Play again', exact: true }).click();
    const readiness = two.page.getByRole('list', { name: 'Rematch readiness' });
    await expect(readiness.getByText('Masa Bir · Ready', { exact: true })).toBeVisible();
    await expect(readiness.getByText('Masa İki · Waiting', { exact: true })).toBeVisible();
    await expect(two.page.locator('.aftergame-chat').getByRole('textbox', { name:'Write a message' })).toBeVisible();
    await Promise.all(players.filter(peer => peer !== one).map(({ page }) => page.getByRole('button', { name: 'Play again', exact: true }).click()));
    await Promise.all(players.map(({ wire, page }) => Promise.all([
      wire.wait((view) => view.room?.status === 'playing' &&
        (view.room.board?.version ?? 0) > finishedVersion),
      expect(page.locator('.card-hand')).toBeVisible(),
    ])));
    expect(new Set(players.map(({ wire }) => room(wire.view).id)).size).toBe(1);
    await expect(one.page.getByRole('log', { name:'Chat' }).getByText('That was a close hand.', { exact: true })).toBeVisible();
  } finally {
    for (const { wire, context } of players) {
      wire.close();
      await context.close();
    }
  }
});

test('mobile Okey practice keeps rack edits local and commits a legal discard', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await english(page);
  await page.goto('/#oyunlar');
  await page.getByRole('button', { name: /^Practice\b/ }).click();
  await page.getByRole('dialog', { name: 'Choose a game' }).getByRole('button', { name: /^Okey\b/ }).click();
  await confirmAge(page);
  await setup(page).getByText('2v2 partners', { exact: true }).click();
  await setup(page).getByRole('button', { name: 'Practice', exact: true }).click();
  await expect(page.locator('.okey-table')).toBeVisible();
  const wire = await WireSession.connect(page);
  try {
    const ready = await wire.wait((view) => view.room?.board?.kind === 'okey' &&
      view.room.board.turn === view.profile.id);
    const active = room(ready).board!;
    expect(room(ready).players.filter((player) => player.bot)).toHaveLength(3);
    await expect(page.locator('.seat-partner')).toHaveText('Partner');
    const rack = page.locator('.okey-rack');
    const rows = rack.locator('.rack-row');
    await expect(rows).toHaveCount(2);
    await expect(rack.locator('.rack-tile')).toHaveCount(active.hand.length);
    const geometry = await rows.first().locator('.rack-slot').evaluateAll(slots => {
      const boxes = slots.slice(0, 2).map(slot => slot.getBoundingClientRect());
      const tile = slots[0].querySelector('.rack-tile')!.getBoundingClientRect();
      return { gap: boxes[1].left - boxes[0].right, width: tile.width - boxes[0].width, height: tile.height - boxes[0].height };
    });
    expect(Object.values(geometry).every(delta => Math.abs(delta) < 1)).toBe(true);
    await expect(rack.locator('.rack-space').first()).toHaveCSS('border-top-width', '0px');
    const indicator = page.locator('.okey-center .tile-print');
    await expect(indicator.locator('.tile-dot')).toBeVisible();
    expect(await indicator.evaluate(node =>
      getComputedStyle(node).color === getComputedStyle(node.querySelector('.tile-dot')!).backgroundColor)).toBe(true);
    await fitsViewport(page);
    await screenshot(page, info, 'okey-rack-mobile-dark');
    if (await page.getByRole('button', { name:'Table controls' }).isVisible()) await page.getByRole('button', { name:'Table controls' }).click();
    await page.getByRole('button', { name: 'Switch to light theme' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await screenshot(page, info, 'okey-rack-mobile-light');

    const columns = await rows.first().locator('[data-slot]').count();
    expect(columns).toBe(16);
    const slots = Array<string | null>(columns * 2).fill(null);
    const fixtureSlots = [0, 1, 2, 3, 4, 5, 6, 7, columns + 2, columns + 3, columns + 4, columns + 7, columns + 9, columns + 14, columns + 15];
    active.hand.forEach((tile, index) => { slots[fixtureSlots[index]] = tile.id; });
    await page.evaluate(({ key, slots }) => sessionStorage.setItem('bimasa.okey-rack', JSON.stringify({ key, slots })),
      { key: `${wire.view.profile.id}:${room(ready).rackKey}`, slots });
    await page.reload();
    await expect(rack.locator('[data-slot="0"] .rack-tile')).toHaveAttribute('data-piece-id', slots[0]!);
    const firstRow = rows.first();
    const initialRowSize = await firstRow.locator('.rack-tile').count();
    await firstRow.locator('.rack-tile').first().press('Enter');
    await page.getByRole('button', { name: 'Change row', exact: true }).click();
    await expect(firstRow.locator('.rack-tile')).toHaveCount(initialRowSize - 1);
    expect(room(wire.view).board?.version).toBe(active.version);
    const selectedTile = await firstRow.locator('.rack-tile').first().getAttribute('data-piece-id');
    await firstRow.locator('.rack-tile').first().press('Enter');
    const gap = rows.last().getByRole('button', { name: 'Row 2, slot 11', exact: true });
    const manualSpot = columns + 10;
    await gap.click();
    await expect(rack.locator(`[data-slot="${manualSpot}"] [data-piece-id="${selectedTile}"]`)).toHaveCount(1);
    await page.reload();
    await expect(rack.locator(`[data-slot="${manualSpot}"] [data-piece-id="${selectedTile}"]`)).toHaveCount(1);
    await expect(rack.locator('[data-slot]')).toHaveCount(columns * 2);
    const pointer = async (sourceSlot: number, targetSlot: number | null) => {
      const source = rack.locator(`[data-slot="${sourceSlot}"] .rack-tile`);
      await source.scrollIntoViewIfNeeded();
      const start = (await source.boundingBox())!;
      const target = targetSlot === null ? null : await rack.locator(`[data-slot="${targetSlot}"]`).boundingBox();
      const x = start.x + start.width / 2, y = start.y + start.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 8, y + 3, { steps: 3 });
      await page.mouse.move(target ? target.x + target.width * .72 : 3, target ? target.y + target.height / 2 : 160, { steps: 12 });
      await expect(rack.locator('.slot-valid').first()).toBeVisible();
      if (targetSlot !== null) {
        await expect(rack.locator(`[data-slot="${targetSlot}"].slot-over`)).toBeVisible();
        // Hover marks the destination without shifting neighboring tiles (the jitter fix).
        await expect(rack.locator(`[data-slot="${targetSlot}"] .rack-tile`)).toHaveCSS('transform', 'none');
        const stable = (await rack.locator(`[data-slot="${targetSlot}"]`).boundingBox())!;
        expect(Math.abs(stable.x - target!.x) + Math.abs(stable.y - target!.y)).toBeLessThan(1);
      }
      await page.mouse.up();
      await expect(rack.locator('.slot-valid')).toHaveCount(0);
    };
    const firstSlot = Number(await firstRow.locator('.rack-slot:has(.rack-tile)').first().getAttribute('data-slot'));
    const firstTile = await rack.locator(`[data-slot="${firstSlot}"] .rack-tile`).getAttribute('data-piece-id');
    const targetSlot = columns + 4;
    const oppositeTile = await rack.locator(`[data-slot="${targetSlot}"] .rack-tile`).getAttribute('data-piece-id');
    await pointer(firstSlot, targetSlot);
    await expect(rack.locator(`[data-slot="${targetSlot}"] [data-piece-id="${firstTile}"]`)).toHaveCount(1);
    await expect(rack.locator(`[data-slot="${targetSlot - 1}"] [data-piece-id="${oppositeTile}"]`)).toHaveCount(1);
    await expect(rack.locator(`[data-slot="${firstSlot}"] .rack-space`)).toHaveCount(1);
    await pointer(targetSlot, null);
    await expect(rack.locator(`[data-slot="${targetSlot}"] [data-piece-id="${firstTile}"]`)).toHaveCount(1);
    expect(room(wire.view).board?.version).toBe(active.version);

    const source = (await rack.locator(`[data-slot="${targetSlot}"] .rack-tile`).boundingBox())!;
    const destination = rack.locator(`[data-slot="${columns + 8}"]`);
    const target = (await destination.boundingBox())!;
    const touch = await page.context().newCDPSession(page);
    const contact = (box: typeof source) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
    await touch.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[contact(source)] });
    await page.waitForTimeout(165);
    await touch.send('Input.dispatchTouchEvent', { type:'touchMove', touchPoints:[contact(target)] });
    await touch.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
    await expect(destination.locator(`[data-piece-id="${firstTile}"]`)).toHaveCount(1);
    await touch.detach();
    // dnd-kit suppresses synthetic clicks for 50ms after a gesture.
    await page.waitForTimeout(65);
    if (active.legal.includes('draw')) {
      await page.getByRole('button', { name: /^Draw a tile ·/ }).click();
      await expect(rack.locator('.rack-tile')).toHaveCount(15);
      await expect(rack.locator(`[data-slot="${manualSpot}"] [data-piece-id="${selectedTile}"]`)).toHaveCount(1);
    }
    await rack.locator('.rack-tile').first().press('Escape');
    await rack.locator('.rack-tile').first().press('Enter');
    await expect(rack.locator('.rack-tile[aria-pressed=true]')).toHaveCount(1);
    const beforeDiscard = room(wire.view).board!.version;
    await page.getByRole('button', { name: 'Discard tile', exact: true }).click();
    await wire.wait((view) => view.room?.board?.kind === 'okey' &&
      view.room.board.version > beforeDiscard && view.room.board.hand.length === 14);
    await expect(rack.locator('.rack-tile')).toHaveCount(14);
    await expect(rack.locator(`[data-slot="${manualSpot}"] [data-piece-id="${selectedTile}"]`)).toHaveCount(1);
    for (const name of ['Arrange pairs', 'Arrange sets']) {
      await page.getByRole('button', { name }).click();
      await expect(rack.locator('.rack-tile')).toHaveCount(14);
    }
    await fitsViewport(page);
    for (const [width, height] of [[375,812], [768,1024], [1024,768], [1440,900], [320,700]]) {
      await page.setViewportSize({ width, height });
      await fitsViewport(page);
      await expect(page.locator('.okey-discard')).toHaveCount(4);
      await rack.evaluate(element => { element.scrollLeft = 0 });
      const shelf = (await rack.boundingBox())!;
      const slotsOnShelf = (await rows.first().boundingBox())!;
      expect(slotsOnShelf.x - shelf.x).toBeGreaterThanOrEqual(0);
      expect(slotsOnShelf.x - shelf.x).toBeLessThanOrEqual(8);
      await rack.evaluate(element => { element.scrollLeft = element.scrollWidth });
      const finalSlot = (await rows.first().locator('.rack-slot').last().boundingBox())!;
      expect(finalSlot.x + finalSlot.width).toBeLessThanOrEqual(shelf.x + shelf.width + 1);
      expect(finalSlot.x).toBeGreaterThanOrEqual(shelf.x);
      await rack.evaluate(element => { element.scrollLeft = 0 });
      expect(await page.locator('.okey-discard .okey-piece-target').evaluateAll(elements => elements.every(element => {
        const outer = element.getBoundingClientRect();
        const tile = element.firstElementChild!;
        const inner = tile.getBoundingClientRect();
        return Math.abs(outer.x - inner.x) < 1 && Math.abs(outer.y - inner.y) < 1 &&
          Math.abs(outer.width - inner.width) < 1 && Math.abs(outer.height - inner.height) < 1 &&
          getComputedStyle(element).borderRadius === getComputedStyle(tile).borderRadius;
      }))).toBe(true);
    }
    await expect.poll(() => rows.evaluateAll((elements) => elements.every((row) => {
      const edge = row.getBoundingClientRect();
      return [...row.querySelectorAll('.rack-tile')].some((tile) => {
        const face = tile.getBoundingClientRect();
        return face.left >= edge.left && face.right <= edge.right;
      });
    })), { message: 'both Okey rack rows keep tiles visible at 320px' }).toBe(true);
    await screenshot(page, info, 'okey-rack-320-portrait-light');
    await page.setViewportSize({ width: 844, height: 390 });
    await fitsViewport(page);
    await screenshot(page, info, 'okey-rack-844-landscape-light');
  } finally {
    wire.close();
  }
});

test('a true Okey joker flips privately and can be dragged and discarded facedown', async ({ page }, info) => {
  await page.goto('/');
  await english(page);
  await page.getByRole('button', { name: /· Profile$/ }).click();
  await confirmAge(page);
  await page.getByRole('link',{name:'BiMasa · Home'}).click();
  const wire = await WireSession.connect(page);
  try {
    let live;
    let joker;
    for (let deal = 0; deal < 40 && !joker; deal++) {
      if (wire.view.room) expect(await wire.command({ type: 'room.leave' })).toEqual({ ok: true });
      expect(await wire.command({ type: 'room.practice', game: 'okey', mode: 'classic', chat: false, language: 'en' })).toEqual({ ok: true });
      const view = await wire.wait(value => value.room?.board?.kind === 'okey' && value.room.board.turn === value.profile.id);
      live = view.room!.board!;
      joker = live.kind === 'okey' ? live.hand.find(tile => tile.joker) : undefined;
    }
    if (!joker || live?.kind !== 'okey') throw new Error('No dealt true joker found');
    const rack = page.locator('.okey-rack');
    const piece = rack.locator(`[data-piece-id="${joker.id}"]`);
    const face = piece.locator('.rack-tile-face');
    const ordinary = rack.locator('.rack-tile:has(.tile-dot)').first();
    const slot = await piece.locator('..').getAttribute('data-slot');
    await expect(face).toHaveAttribute('data-facedown', 'true');
    await ordinary.click();
    await piece.dblclick();
    await expect(face).toHaveAttribute('data-facedown', 'false');
    await expect(piece.locator('b')).toHaveText(String(live.joker.number));
    await expect(piece.locator('..')).toHaveAttribute('data-slot', slot!);
    await page.getByRole('button', { name: 'Arrange sets' }).click();
    await expect(face).toHaveAttribute('data-facedown', 'false');
    await piece.dblclick();
    await expect(face).toHaveAttribute('data-facedown', 'true');
    await piece.press('Escape');
    await piece.press('Enter');
    await page.getByRole('button', { name: 'Flip joker' }).click();
    await expect(face).toHaveAttribute('data-facedown', 'false');

    await page.setViewportSize({ width: 390, height: 844 });
    const touch = await page.context().newCDPSession(page);
    for (let tap = 0; tap < 2; tap++) {
      await piece.scrollIntoViewIfNeeded();
      const box = (await piece.boundingBox())!;
      await touch.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{ x:box.x + box.width / 2, y:box.y + box.height / 2 }] });
      await touch.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
    }
    await touch.detach();
    await expect(face).toHaveAttribute('data-facedown', 'true');
    await expect.poll(() => wire.view.room?.board?.version).toBe(live.version);

    await page.setViewportSize({ width: 1280, height: 900 });
    await screenshot(page, info, 'okey-compact-rack-joker');
    await piece.scrollIntoViewIfNeeded();
    const origin = (await piece.boundingBox())!;
    const empty = await rack.locator('.rack-slot:has(.rack-space)').first().getAttribute('data-slot');
    const targetSlot = rack.locator(`[data-slot="${empty}"]`);
    const destination = (await targetSlot.boundingBox())!;
    await page.mouse.move(origin.x + origin.width / 2, origin.y + origin.height / 2);
    await page.mouse.down();
    await page.mouse.move(destination.x + destination.width / 2, destination.y + destination.height / 2, { steps: 8 });
    const preview = page.locator('.okey-drag-preview');
    await expect(preview.locator('.okey-tile-back')).toBeVisible();
    const box = (await preview.boundingBox())!;
    expect([Math.abs(box.width - destination.width), Math.abs(box.height - destination.height)].every(delta => delta < 1)).toBe(true);
    await page.mouse.up();
    await expect(targetSlot.locator('.rack-tile')).toHaveAttribute('data-piece-id', joker.id);
    await expect(face).toHaveAttribute('data-facedown', 'true');
    await page.reload();
    await expect(face).toHaveAttribute('data-facedown', 'true');
    const reloaded = wire.view.room!.board!;
    if (reloaded.legal.includes('draw')) {
      await page.getByRole('button', { name: /^Draw a tile ·/ }).click();
      await wire.wait(view => (view.room?.board?.version ?? 0) > reloaded.version && view.room?.board?.legal.includes('discard') === true);
      await expect(piece).toBeEnabled();
    }
    await piece.press('Escape');
    await piece.press('Enter');
    await expect(piece).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Discard tile', exact: true }).click();
    await wire.wait(view => view.room?.board?.kind === 'okey' && view.room.board.discards[view.profile.id]?.at(-1)?.id === joker.id);
    await expect(piece).toHaveCount(0);
  } finally {
    wire.close();
  }
});
