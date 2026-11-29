import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { addRenkPlayer, fitsViewport, planMove, renkBoard, screenshot, type Player } from './helpers';

test('ten-player UNO lobby, directions and turn progression in independent browsers', async ({ browser, baseURL }, info) => {
  test.skip(!process.env.BIMASA_LARGE_E2E, 'Run separately against a fresh server to stay within the guest-creation rate limit.');
  const players: Player[] = [];
  try {
    for (let index = 0; index < 10; index++) {
      const peer = await addRenkPlayer(browser, baseURL!, `Player ${index + 1}`);
      players.push(peer);
      const dialog = peer.page.getByRole('dialog', { name:'Take a seat' });
      await dialog.getByRole('combobox', { name:'Maximum seats' }).selectOption('10');
      await dialog.getByRole('button', { name:'Quick play' }).click();
      const host = players[0].page;
      await expect(host.locator('.lobby-seat.lobby-occupied')).toHaveCount(index + 1);
      if (index === 0) {
        await expect(host.locator('.lobby-seat.lobby-empty')).toHaveCount(9);
        await expect(host.getByRole('button', { name:'Start game', exact:true })).toBeDisabled();
        await host.getByRole('button', { name:'Add bot', exact:true }).click();
        await expect(host.locator('.lobby-seat.lobby-occupied')).toHaveCount(2);
        await host.getByRole('button', { name:/Remove bot/ }).click();
        await expect(host.locator('.lobby-seat.lobby-occupied')).toHaveCount(1);
      }
      if (index === 5) await screenshot(host, info, 'uno-ten-seat-lobby');
    }
    for (const { page } of players) await page.getByRole('button', { name:'I’m ready', exact:true }).click();
    const { page, wire } = players[0];
    await expect(page.locator('.many-seats [data-seat-id]')).toHaveCount(10);
    const initial = renkBoard(await wire.wait(view => view.room?.board?.kind === 'renk'));
    const actor = players.find(peer => peer.wire.view.profile.id === initial.turn)!;
    const actorBoard = renkBoard(actor.wire.view);
    expect(await actor.wire.command({ type:'game.action', roomId:wire.view.room!.id, version:initial.version, actionId:randomUUID(), action:planMove(actorBoard) })).toEqual({ ok:true });
    await wire.wait(view => (view.room?.board?.version ?? 0) > initial.version);
    for (const [width, height] of [[320,700], [375,812], [390,844], [768,1024], [1024,768], [1440,900]]) {
      await page.setViewportSize({ width, height });
      await fitsViewport(page);
      await expect(page.locator('.seat-turn')).toHaveCount(1);
      await expect(page.locator('.table-direction')).toBeVisible();
    }
    await screenshot(page, info, 'uno-ten-player-desktop');
    await page.setViewportSize({ width:390, height:844 });
    await page.getByRole('button', { name:'Close chat', exact:true }).click();
    await expect(page.locator('.card-hand')).toBeInViewport();
    await screenshot(page, info, 'uno-ten-player-mobile');

    for (let capacity = 2; capacity <= 9; capacity++) {
      expect(await wire.command({ type:'room.leave' })).toEqual({ ok:true });
      expect(await wire.command({ type:'room.practice', game:'renk', mode:'classic', capacity, chat:false, language:'en' })).toEqual({ ok:true });
      const seats = page.locator('.renk-table [data-seat-id]');
      await expect(seats).toHaveCount(capacity);
      await expect(page.locator('.card-hand')).toBeInViewport();
      await expect(page.locator('.table-direction')).toBeVisible();
      expect(await seats.evaluateAll(nodes => {
        const boxes = nodes.map(node => node.getBoundingClientRect());
        return boxes.every((box, index) => boxes.slice(index + 1).every(other =>
          box.right <= other.left || other.right <= box.left || box.bottom <= other.top || other.bottom <= box.top));
      })).toBe(true);
    }
  } finally {
    for (const peer of players) { peer.wire.close(); await peer.context.close(); }
  }
});
