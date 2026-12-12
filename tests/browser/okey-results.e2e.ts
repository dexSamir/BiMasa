import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { addRenkPlayer, fitsViewport, type Player } from './helpers';

test('four independent guests inspect an authoritative Okey hand before Aftergame', async ({ browser, baseURL }) => {
  const players: Player[] = [];
  try {
    for (const name of ['Reveal Ada', 'Reveal Deniz', 'Reveal Ece', 'Reveal Cem']) {
      const player = await addRenkPlayer(browser, baseURL!, name);
      await player.page.keyboard.press('Escape');
      players.push(player);
    }
    const host = players[0];
    await host.page.request.post('/__fixtures/okey-finish', { data: { player: host.wire.view.profile.id } });
    for (const { wire } of players) expect(await wire.command({ type:'queue.join', game:'okey', mode:'classic', chat:true, language:'en', length:'quick' })).toEqual({ok:true});
    for (const { wire } of players) await wire.wait(view => view.room?.status === 'ready');
    for (const { wire } of players) expect(await wire.command({type:'room.ready'})).toEqual({ok:true});
    const state = await host.wire.wait(view => view.room?.board?.kind === 'okey');
    const board = state.room!.board!;
    if (board.kind !== 'okey') throw new Error('Expected Okey');
    const discard = board.hand.find(tile => tile.joker)!;
    await host.page.setViewportSize({width:390, height:844});
    await expect(host.page.locator('.rack-tile')).toHaveCount(15);
    await fitsViewport(host.page);
    for (const width of [320, 360, 375, 390, 412, 430]) {
      await host.page.setViewportSize({width, height:844});
      await fitsViewport(host.page);
      const tile = await host.page.locator('.rack-tile').first().boundingBox();
      expect(tile!.width).toBeGreaterThanOrEqual(31);
      expect(tile!.height).toBeGreaterThanOrEqual(42);
      await expect(host.page.locator('.rack-slot')).toHaveCount(32);
    }
    await host.page.setViewportSize({width:844, height:390});
    await fitsViewport(host.page);
    await host.page.setViewportSize({width:390, height:844});
    await expect(host.page.locator('.table-flight')).toHaveCount(0);
    await host.page.screenshot({path:'/tmp/bimasa-okey-mobile.png', animations:'disabled'});
    expect(await host.wire.command({type:'game.action', roomId:state.room!.id, version:board.version,
      actionId:randomUUID(), action:{type:'finish', id:discard.id}})).toEqual({ok:true});
    for (const {page, wire} of players) {
      const reveal = await wire.wait(view => Boolean(view.room?.board?.result));
      expect(reveal.room?.status).toBe('playing');
      const dialog = page.getByRole('dialog', {name:/opened their hand/});
      await expect(dialog.locator('.winning-piece')).toHaveCount(14);
      await expect(dialog.locator('.winning-finish .okey-tile')).toBeVisible();
    }
    await host.page.screenshot({path:'/tmp/bimasa-okey-winning-hand.png', animations:'disabled'});
    await players[1].page.reload();
    const recovered = players[1].page.getByRole('dialog', {name:/opened their hand/});
    await expect(recovered.locator('.winning-piece')).toHaveCount(14);
    for (const {page} of players) {
      await page.getByRole('dialog', {name:/opened their hand/}).getByRole('button', {name:'Continue', exact:true}).click();
    }
    for (const {page, wire} of players) {
      await wire.wait(view => view.room?.status === 'aftergame');
      await expect(page.locator('.aftergame')).toBeVisible();
    }
  } finally {
    for (const {wire, context} of players) { wire.close(); await context.close(); }
  }
});
