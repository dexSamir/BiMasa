import { randomUUID } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { addRenkPlayer, planMove, renkBoard, room, type Player } from './helpers';

test('UNO parks a submitted card through a slow server response and returns it only on rejection', async ({ browser, baseURL }) => {
  const peers: Player[] = [];
  try {
    for (const name of ['Su', 'Can']) {
      const peer = await addRenkPlayer(browser, baseURL!, name);
      peers.push(peer);
      await peer.page.getByRole('dialog', { name:'Take a seat' }).getByRole('button', { name:'Close' }).click();
    }
    const [local, other] = peers;
    let reject = true;
    let sendFrame: ((frame: string) => void) | undefined;
    await local.page.routeWebSocket('**/socket.io/**', client => {
      const server = client.connectToServer();
      sendFrame = frame => client.send(frame);
      client.onMessage(raw => {
        const wrapped = typeof raw === 'string' ? /^(42\d+)(\[.*)$/.exec(raw) : null;
        if (!wrapped || !wrapped[2].includes('"game.action"')) {
          server.send(raw);
          return;
        }
        const packet = JSON.parse(wrapped[2]);
        if (reject) packet[1].version = Math.max(0, packet[1].version - 1);
        setTimeout(() => server.send(wrapped[1] + JSON.stringify(packet)), 360);
      });
    });
    await local.page.reload();
    for (const { wire } of peers) expect(await wire.command({ type:'queue.join', game:'renk', mode:'duel', chat:false, language:'en' })).toEqual({ ok:true });
    await local.wire.wait(value => value.room?.status === 'ready');
    for (const { wire } of peers) expect(await wire.command({ type:'room.ready' })).toEqual({ ok:true });
    await local.wire.wait(value => value.room?.board?.kind === 'renk');
    let candidate;
    for (let n = 0; n < 55 && !candidate; n++) {
      const board = renkBoard(local.wire.view);
      if (board.turn === local.wire.view.profile.id) candidate = board.hand.find(card => card.color && board.playable.includes(card.id));
      if (candidate) break;
      const actor = (board.vulnerable ?? board.turn) === local.wire.view.profile.id ? local : other;
      const state = renkBoard(await actor.wire.wait(value => value.room?.board?.version === board.version));
      expect(await actor.wire.command({ type:'game.action', roomId:room(actor.wire.view).id,
        version:state.version, actionId:randomUUID(), action:planMove(state) })).toEqual({ ok:true });
      await local.wire.wait(value => (value.room?.board?.version ?? 0) > state.version);
    }
    if (!candidate) throw new Error('No playable colored card');
    const version = renkBoard(local.wire.view).version;
    const hand = local.page.locator(`.card-hand [data-piece-id="${candidate.id}"]`);
    const pile = local.page.locator('.target-pile');
    const parked = pile.locator(`[data-pending-piece="${candidate.id}"]`);
    await hand.click();
    await hand.click();
    await expect(parked).toBeVisible({ timeout:300 });
    await expect(hand).toBeHidden();
    expect(renkBoard(local.wire.view).version).toBe(version);
    await expect(parked).toHaveCount(0);
    await expect(hand).toBeVisible();
    expect(renkBoard(local.wire.view).version).toBe(version);

    const staleSession = `42${JSON.stringify(['session', local.wire.view])}`;
    reject = false;
    await local.page.evaluate(() => {
      document.body.dataset.localPlayFlights = '0';
      new MutationObserver(records => {
        for (const record of records) for (const node of record.addedNodes) {
          // A +2 play still animates two face-down penalty draws.
          if (node instanceof HTMLElement && node.matches('.table-flight-face[data-flight-kind=play]')) {
            document.body.dataset.localPlayFlights = String(Number(document.body.dataset.localPlayFlights) + 1);
          }
        }
      }).observe(document.body, { childList:true });
    });
    await hand.scrollIntoViewIfNeeded();
    const from = (await hand.boundingBox())!;
    const to = (await pile.locator('.renk-card').boundingBox())!;
    await local.page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await local.page.mouse.down();
    await local.page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps:10 });
    await local.page.mouse.up();
    await expect(parked).toBeVisible({ timeout:300 });
    await expect(hand).toBeHidden();
    const confirmed = renkBoard(await local.wire.wait(value => (value.room?.board?.version ?? 0) > version));
    expect(confirmed.top.id).toBe(candidate.id);
    await expect(pile.locator(`[data-discard-id="${candidate.id}"]`)).toBeVisible();
    await expect(hand).toHaveCount(0);
    await expect(parked).toHaveCount(0);
    await expect(local.page.locator('body')).toHaveAttribute('data-local-play-flights', '0');

    // Deliver the previous projection twice after its successor committed.
    sendFrame!(staleSession);
    sendFrame!(staleSession);
    await local.page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(pile.locator(`[data-discard-id="${candidate.id}"]`)).toBeVisible();
    await expect(hand).toHaveCount(0);
  } finally {
    for (const peer of peers) { peer.wire.close(); await peer.context.close(); }
  }
});

test('Okey keeps draws and discards in place while the server confirms them', async ({ browser, baseURL }) => {
  const peers: Player[] = [];
  const release: Array<(reject?: boolean) => void> = [];
  const board = (peer: Player) => {
    const view = room(peer.wire.view).board;
    if (view?.kind !== 'okey') throw new Error('Expected Okey gameplay');
    return view;
  };
  const piece = (peer: Player, id: string) => peer.page.locator(`.rack-tile[data-piece-id="${id}"]`);
  const pending = (page: Page, id: string) => page.locator(`[data-pending-piece="${id}"]`);

  async function holdActions(page: Page) {
    await page.routeWebSocket('**/socket.io/**', route => {
      const server = route.connectToServer();
      route.onMessage(raw => {
        const wrapped = typeof raw === 'string' ? /^(42\d+)(\[.*)$/.exec(raw) : null;
        if (!wrapped || !wrapped[2].includes('"game.action"')) {
          server.send(raw);
          return;
        }
        release.push(reject => {
          const packet = JSON.parse(wrapped[2]);
          if (reject) packet[1].version -= 1;
          server.send(wrapped[1] + JSON.stringify(packet));
        });
      });
    });
    await page.reload();
  }

  async function drop(page: Page, source: Locator, target: Locator) {
    await source.scrollIntoViewIfNeeded();
    const from = (await source.boundingBox())!;
    const to = (await target.boundingBox())!;
    const x = from.x + from.width / 2, y = from.y + from.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 9, y + 1, { steps:3 });
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps:10 });
    await page.mouse.up();
    await expect.poll(() => release.length).toBe(1);
  }

  try {
    for (const nickname of ['Ada', 'Ece', 'Bora', 'Deniz']) {
      const peer = await addRenkPlayer(browser, baseURL!, nickname);
      peers.push(peer);
      await peer.page.keyboard.press('Escape');
    }
    for (const { wire } of peers) expect(await wire.command({ type:'queue.join', game:'okey', mode:'classic', chat:false, language:'en' })).toEqual({ ok:true });
    await Promise.all(peers.map(({ wire }) => wire.wait(view => view.room?.status === 'ready')));
    for (const { wire } of peers) expect(await wire.command({ type:'room.ready' })).toEqual({ ok:true });
    await Promise.all(peers.map(({ wire }) => wire.wait(view => view.room?.board?.kind === 'okey')));

    const dealer = peers.find(peer => peer.wire.view.profile.id === board(peers[0]).turn)!;
    const opening = board(dealer);
    expect(await dealer.wire.command({ type:'game.action', actionId:randomUUID(), roomId:room(dealer.wire.view).id,
      version:opening.version, action:{ type:'discard', id:opening.hand[0].id } })).toEqual({ ok:true });
    await Promise.all(peers.map(({ wire }) => wire.wait(view => (view.room?.board?.version ?? 0) > opening.version)));

    const drawer = peers.find(peer => peer.wire.view.profile.id === board(dealer).turn)!;
    const beforeDraw = board(drawer);
    await holdActions(drawer.page);
    const rack = drawer.page.locator('.rack-scroll');
    const target = rack.locator('.rack-slot:has(.rack-space)').last();
    const slotIndex = (await target.getAttribute('data-slot'))!;
    const drawSlot = rack.locator(`[data-slot="${slotIndex}"]`);
    await drop(drawer.page, drawer.page.locator('.stock-tile'), drawSlot);
    await expect(drawSlot.locator('[data-pending-piece="closed-stock"] .okey-tile-back')).toBeVisible();
    await expect(drawSlot.locator('.tile-print')).toHaveCount(0);
    expect(board(drawer).version).toBe(beforeDraw.version);
    release.shift()!();
    await drawer.wire.wait(view => (view.room?.board?.version ?? 0) > beforeDraw.version);
    const drawn = board(drawer).hand.find(tile => !beforeDraw.hand.some(previous => previous.id === tile.id))!;
    await expect(drawSlot.locator(`[data-piece-id="${drawn.id}"]`)).toBeVisible();

    const discard = drawer.page.locator('[data-discard-position="south"] .okey-piece-target');
    const drawnTile = piece(drawer, drawn.id);
    const beforeDiscard = board(drawer).version;
    await drop(drawer.page, drawnTile, discard);
    await expect(pending(drawer.page, drawn.id)).toBeVisible();
    await expect(drawnTile).toHaveCount(0);
    release.shift()!(true);
    await expect(drawSlot.locator(`[data-piece-id="${drawn.id}"]`)).toBeVisible();
    await expect.poll(() => drawnTile.evaluate(node => node.getAnimations().length)).toBe(0);
    expect(board(drawer).version).toBe(beforeDiscard);

    await drop(drawer.page, drawnTile, discard);
    await expect(pending(drawer.page, drawn.id)).toHaveCount(1);
    release.shift()!();
    await Promise.all(peers.map(({ wire }) => wire.wait(view => (view.room?.board?.version ?? 0) > beforeDiscard)));
    await expect(drawnTile).toHaveCount(0);
    await expect(pending(drawer.page, drawn.id)).toHaveCount(0);
    await expect(drawer.page.locator('.table-flight[data-flight-kind="discard"]')).toHaveCount(0);

    const taker = peers.find(peer => peer.wire.view.profile.id === board(drawer).turn)!;
    const beforeTake = board(taker).version;
    await holdActions(taker.page);
    const free = (await taker.page.locator('.rack-slot:has(.rack-space)').first().getAttribute('data-slot'))!;
    const takeSlot = taker.page.locator(`[data-slot="${free}"]`);
    const taken = taker.page.getByRole('button', { name:/^Take discard/ });
    await drop(taker.page, taken, takeSlot);
    await expect(takeSlot.locator(`[data-pending-piece="${drawn.id}"]`)).toBeVisible();
    await expect(taken).toHaveCount(0);
    expect(board(taker).version).toBe(beforeTake);
    release.shift()!();
    await expect(takeSlot.locator(`[data-piece-id="${drawn.id}"]`)).toBeVisible();
    await taker.page.reload();
    await expect(takeSlot.locator(`[data-piece-id="${drawn.id}"]`)).toBeVisible();
  } finally {
    for (const peer of peers) { peer.wire.close(); await peer.context.close(); }
  }
});
