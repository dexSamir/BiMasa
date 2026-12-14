import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import type { GameAction } from '@bimasa/shared';
import { addRenkPlayer, planMove, renkBoard, room, type Player } from './helpers';

async function play(actor: Player, action: GameAction, version = renkBoard(actor.wire.view).version) {
  const actionId = randomUUID();
  const command = { type: 'game.action', roomId: room(actor.wire.view).id, version, actionId, action } as const;
  expect(await actor.wire.command(command)).toEqual({ ok: true });
}

async function nextPenultimatePlay(peers: Player[]) {
  const host = peers[0]!;
  for (let i = 0; i < 250; i++) {
    const version = renkBoard(host.wire.view).version;
    const {turn, vulnerable} = renkBoard(host.wire.view);
    const actor = peers.find(({ wire }) => wire.view.profile.id === (vulnerable ?? turn))!;
    const board = renkBoard(await actor.wire.wait(value => value.room?.board?.version === version));
    const action = planMove(board);
    if (board.hand.length === 2 && action.type === 'play') return { actor, board, action };
    const reserveLastCard = board.hand.length === 1 && action.type === 'play';
    const move = reserveLastCard && board.legal.includes('draw') ? { type: 'draw' } as const
      : reserveLastCard && board.legal.includes('pass') ? { type: 'pass' } as const : action;
    await play(actor, move, version);
    await host.wire.wait(value => (value.room?.board?.version ?? 0) > version);
  }
  throw new Error('No penultimate card was available');
}

async function observePenaltyFlight(page: Page) {
  await page.evaluate(() => {
    const flights: { back: boolean; hidden: string | null; text: string | null; cardId: string }[] = [];
    const observer = new MutationObserver(records => {
      for (const record of records) {
        for (const element of record.addedNodes) {
          if (!(element instanceof HTMLElement) || element.dataset.flightKind !== 'unoPenalty') continue;
          flights.push({
            back: element.classList.contains('uno-back'),
            hidden: element.getAttribute('aria-hidden'),
            text: element.textContent,
            cardId: element.dataset.pieceId ?? element.id,
          });
        }
      }
      document.body.dataset.unoPenaltyFlights = JSON.stringify(flights);
    });
    observer.observe(document.body, { childList: true });
  });
}

async function observeSound(page: Page) {
  await page.evaluate(() => {
    const notes: number[] = [];
    const createOscillator = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      const oscillator = createOscillator.call(this);
      const setFrequency = oscillator.frequency.setValueAtTime.bind(oscillator.frequency);
      oscillator.frequency.setValueAtTime = (frequency, when) => {
        if (this.state === 'running') {
          notes.push(frequency);
          document.body.dataset.unoNotes = notes.join(',');
        }
        return setFrequency(frequency, when);
      };
      return oscillator;
    };
  });
  await page.getByRole('button', { name: 'Turn game sound on' }).click();
}

const notes = (page: Page) => page.locator('body').getAttribute('data-uno-notes').then(value => value?.split(',').map(Number) ?? []);

test('UNO shows a private one-card penalty and keeps an always-visible declaration button', async ({ browser, baseURL }) => {
  const peers: Player[] = [];
  try {
    for (const nickname of ['Ada', 'Deniz']) peers.push(await addRenkPlayer(browser, baseURL!, nickname));
    const [a, b] = peers;
    for (const { page } of peers) await page.getByRole('dialog', { name: 'Take a seat' }).getByRole('button', { name: 'Close' }).click();
    expect(await a.wire.command({ type: 'room.create', game: 'renk', mode: 'duel', chat: false, language: 'en' })).toEqual({ ok: true });
    const code = room(await a.wire.wait(view => !!view.room?.code)).code!;
    expect(await b.wire.command({ type: 'room.join', code })).toEqual({ ok: true });
    expect(await a.wire.command({ type: 'room.start' })).toEqual({ ok: true });
    for (const { wire } of peers) expect(await wire.command({ type: 'room.ready' })).toEqual({ ok: true });
    await a.wire.wait(value => value.room?.board?.kind === 'renk');
    await Promise.all(peers.map(({ page }) => observeSound(page)));

    const missed = await nextPenultimatePlay(peers);
    const playerId = missed.actor.wire.view.profile.id;
    const observer = peers.find(peer => peer !== missed.actor)!;
    const call = missed.actor.page.locator('.table-header').getByRole('button', {name:'UNO!', exact:true});
    for (const width of [360, 430, 768, 1024, 1440, 1920]) {
      await missed.actor.page.setViewportSize({width,height:844});
      await expect(call).toBeInViewport();
      await expect(call).toBeDisabled();
      const button = await call.boundingBox();
      const hand = await missed.actor.page.locator('.card-hand').boundingBox();
      expect(button!.y + button!.height).toBeLessThan(hand!.y);
    }
    await missed.actor.page.setViewportSize({width:390,height:844});
    await expect(call).toBeInViewport();
    await expect(call).toBeDisabled();
    const before = await call.boundingBox();
    const activeAvatar = missed.actor.page.locator('.seat-turn .seat-avatar');
    await expect(activeAvatar.locator('.avatar-clock')).toBeVisible();
    expect(await activeAvatar.evaluate(element => getComputedStyle(element, '::after').content)).toBe('none');
    await expect(missed.actor.page.locator('.table-direction svg')).toBeVisible();

    await observePenaltyFlight(observer.page);
    await play(missed.actor, { ...missed.action, declare: false }, missed.board.version);
    const open = renkBoard(await missed.actor.wire.wait(value => value.room?.board?.kind === 'renk' && !!value.room.board.declarationUntil));
    expect(open.hand).toHaveLength(1);
    await expect(call).toBeEnabled();
    await expect(call.locator('.uno-call-state')).toHaveText('2s');
    const during = await call.boundingBox();
    expect(during?.x).toBe(before?.x);
    expect(during?.y).toBe(before?.y);
    const cards = await missed.actor.page.locator('.card-hand').boundingBox();
    expect(during!.y + during!.height).toBeLessThan(cards!.y);
    const snapshot = await observer.wire.wait(value => value.room?.board?.move?.penalty === 'uno');
    expect(renkBoard(snapshot).move).toMatchObject({ action: 'unoPenalty', penaltyTarget: playerId, draws: [{ player: playerId, count: 1 }] });
    const affected = observer.page.locator(`[data-seat-id="${playerId}"]`);
    await expect(observer.page.locator('[data-effect=uno]')).toContainText('+1');
    await expect(affected).toHaveClass(/seat-affected/);
    await expect(affected.locator('.uno-opponent-card')).toHaveCount(2);
    await expect.poll(() => observer.page.locator('body').getAttribute('data-uno-penalty-flights')).toBe(
      JSON.stringify([{ back: true, hidden: 'true', text: '', cardId: '' }]),
    );
    await expect.poll(async () => (await notes(observer.page)).filter(note => note === 350)).toHaveLength(1);

    const declared = await nextPenultimatePlay(peers);
    const declaringId = declared.actor.wire.view.profile.id;
    const watcher = peers.find(peer => peer !== declared.actor)!;
    await play(declared.actor, { ...declared.action, declare: false }, declared.board.version);
    await declared.actor.wire.wait(value => value.room?.board?.kind === 'renk' && value.room.board.vulnerable === declaringId);
    await declared.actor.page.locator('.table-header').getByRole('button', { name: 'UNO!', exact: true }).click();
    await expect(declared.actor.page.getByRole('button',{name:'UNO!',exact:true})).toHaveAttribute('data-declared','true');
    const confirmation = await watcher.wire.wait(value => value.room?.board?.move?.declared === true);
    expect(renkBoard(confirmation).move).toMatchObject({ action: 'declare', actor: declaringId, declared: true });
    expect(renkBoard(confirmation).counts[declaringId]).toBe(1);
    await expect(watcher.page.locator('[data-effect=declare]')).toContainText('UNO!');
    await expect(watcher.page.locator(`[data-seat-id="${declaringId}"]`)).toHaveClass(/seat-affected/);
    await expect.poll(async () => (await notes(watcher.page)).filter(note => note === 520 || note === 740)).toEqual([520, 740]);

    await watcher.page.reload();
    await expect(watcher.page.locator('.renk-table')).toBeVisible();
    await expect(watcher.page.locator('[data-effect=declare]')).toHaveCount(0);
  } finally {
    for (const { context, wire } of peers) {
      wire.close();
      await context.close();
    }
  }
});
