import { randomUUID } from 'node:crypto';
import { test, expect, type Page, type Locator } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { addRenkPlayer, fitsViewport, planMove, renkBoard, room, screenshot, WireSession, type Player } from './helpers';

type Trace = {kind: string; text: string; ariaHidden: string | null; hasId: boolean};
type Tone = { frequency: number; at: number; state: AudioContextState };
declare global { interface Window { tableFlightTrace?: Trace[]; tableTones?: Tone[]; } }

async function observeAudio(page: Page) {
  await page.evaluate(() => {
    const create = AudioContext.prototype.createOscillator;
    window.tableTones = [];
    AudioContext.prototype.createOscillator = function () {
      const oscillator = create.call(this);
      const set = oscillator.frequency.setValueAtTime.bind(oscillator.frequency);
      oscillator.frequency.setValueAtTime = (frequency, when) => {
        window.tableTones?.push({ frequency, at: when, state: this.state });
        return set(frequency, when);
      };
      return oscillator;
    };
  });
  await page.getByRole('button', { name:'Turn game sound on' }).click();
}
const tones = (page: Page) => page.evaluate(() => window.tableTones ?? []);

async function observeFlights(page: Page) {
  await page.evaluate(() => {
    window.tableFlightTrace = [];
    new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof HTMLElement) || !node.classList.contains('table-flight')) continue;
          window.tableFlightTrace?.push({
            kind: node.dataset.flightKind ?? '',
            text: node.textContent ?? '',
            ariaHidden: node.getAttribute('aria-hidden'),
            hasId: node.hasAttribute('id') || node.hasAttribute('data-piece-id'),
          });
        }
      }
    }).observe(document.body, {childList: true});
  });
}

const trace = (page: Page) => page.evaluate(() => window.tableFlightTrace ?? []);
const game = (page: Page): Locator => page.locator('.game-board');

test('authoritative Renk flights conceal draws, respect reduced motion and do not replay on reconnect', async ({ browser, baseURL }, info) => {
  const peers: Player[] = [];
  try {
    const recordVideo = process.env.BIMASA_CAPTURE_MOTION
      ? {dir: info.outputPath('video'), size: {width: 960, height: 675}}
      : undefined;
    for (const name of ['Deniz', 'Ada']) peers.push(await addRenkPlayer(browser, baseURL!, name, recordVideo));
    const [a, b] = peers;
    await Promise.all(peers.map(async ({page}) => {
      await page.getByRole('button', {name: 'Close', exact: true}).click();
      await observeFlights(page);
    }));
    expect(await a.wire.command({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true});
    const code = room(await a.wire.wait(view => !!view.room?.code)).code!;
    expect(await b.wire.command({type:'room.join',code})).toEqual({ok:true});
    expect(await a.wire.command({type:'room.start'})).toEqual({ok:true});
    await Promise.all(peers.map(({page}) => expect(page.getByRole('button',{name:'I’m ready'})).toBeVisible()));
    for (const {wire} of peers) expect(await wire.command({type:'room.ready'})).toEqual({ok:true});
    await Promise.all(peers.map(({page}) => expect(game(page).locator('.card-hand')).toBeVisible()));
    const dealt = Object.values(renkBoard(a.wire.view).counts).reduce((total,count) => total + count, 0);
    await expect.poll(async () => (await trace(a.page)).filter(move => move.kind === 'deal')).toEqual(
      Array.from({length:dealt}, () => ({kind:'deal',text:'',ariaHidden:'true',hasId:false})),
    );
    let board = renkBoard(a.wire.view);
    let actor = peers.find(({wire}) => wire.view.profile.id === board.turn)!;
    if (renkBoard(await actor.wire.wait(view => view.room?.board?.version === board.version)).legal.includes('chooseColor')) {
      expect(await actor.wire.command({type:'game.action',roomId:room(actor.wire.view).id,version:board.version,actionId:randomUUID(),action:{type:'chooseColor',color:'green'}})).toEqual({ok:true});
      board = renkBoard(await a.wire.wait(view => (view.room?.board?.version ?? 0) > board.version));
      actor = peers.find(({wire}) => wire.view.profile.id === board.turn)!;
    }
    const observer = actor === a ? b : a;
    await actor.page.emulateMedia({reducedMotion:'reduce'});
    const version = board.version;
    const command = {type:'game.action',roomId:room(actor.wire.view).id,version, actionId:randomUUID(),action:{type:'draw'}} as const;
    expect(await actor.wire.command(command)).toEqual({ok:true});
    await expect.poll(async () => (await trace(observer.page)).filter(move => move.kind === 'draw')).toEqual([
      {kind:'draw',text:'',ariaHidden:'true',hasId:false},
    ]);
    expect((await trace(actor.page)).some(move => move.kind === 'draw')).toBe(false);
    const observed = renkBoard(await observer.wire.wait(view => (view.room?.board?.version ?? 0) > version));
    expect(observed.move).toEqual({action:'draw',actionId:command.actionId,actor:actor.wire.view.profile.id,version:observed.version,draws:[{player:actor.wire.view.profile.id,count:1}]});
    expect(await actor.wire.command(command)).toEqual({ok:true});
    const width = 390;
    await observer.page.setViewportSize({width,height:844});
    await observer.page.screenshot({path:info.outputPath('renk-authoritative-table.png'),fullPage:true});
    expect((await trace(observer.page)).filter(move=>move.kind==='draw')).toHaveLength(1);
    await observer.page.addInitScript(() => {
      new MutationObserver((records) => {
        if (records.some(record => [...record.addedNodes].some(node => node instanceof HTMLElement && node.classList.contains('table-flight'))))
          document.documentElement.dataset.replayedFlight = 'yes';
      }).observe(document, {childList:true,subtree:true});
    });
    await observer.page.reload();
    await expect(game(observer.page).locator('.card-hand')).toBeVisible();
    for (const size of [{width:320,height:660},{width:360,height:740},{width:390,height:844},{width:430,height:932},{width:844,height:390}]) {
      await observer.page.setViewportSize(size);
      expect(await observer.page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
    }
    await expect(observer.page.locator('html')).not.toHaveAttribute('data-replayed-flight','yes');
    await observer.page.setViewportSize({width,height:844});
    const audit = await new AxeBuilder({page:observer.page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    expect(audit.violations.map(({id,nodes})=>({id,targets:nodes.map(node=>node.target)}))).toEqual([]);
    for (let step = 0; step < 80 && renkBoard(observer.wire.view).hand.length < 20; step++) {
      const current = renkBoard(observer.wire.view);
      const active = peers.find(({wire}) => wire.view.profile.id === current.turn)!.wire;
      const view = await active.wait(({room}) => (room?.board?.version ?? 0) >= current.version);
      const board = renkBoard(view);
      const action = board.legal.includes('draw') ? {type:'draw' as const}
        : board.legal.includes('pass') ? {type:'pass' as const} : planMove(board);
      expect(await active.command({type:'game.action',roomId:room(view).id,version:board.version,actionId:randomUUID(),action})).toEqual({ok:true});
      await observer.wire.wait(({room}) => (room?.board?.version ?? 0) > current.version);
    }
    await observer.page.setViewportSize({width:320,height:660});
    await observer.page.getByRole('button',{name:'Expand hand'}).click();
    await expect(observer.page.locator('.card-hand.expanded .renk-card')).toHaveCount(20);
    await fitsViewport(observer.page);
    await screenshot(observer.page,info,'renk-expanded-20-card-mobile-dark');
  } finally {
    for (const {wire,context} of peers) {
      wire.close();
      await context.close();
    }
  }
});

test('UNO duel matchmaking, paused timer, and special-card effects track confirmed moves', async ({ browser, baseURL }, info) => {
  const peers: Player[] = [];
  try {
    for (const name of ['Ekin', 'Irmak']) peers.push(await addRenkPlayer(browser, baseURL!, name));
    const [a, b] = peers;
    for (const { page } of peers) {
      const setup = page.getByRole('dialog', { name: 'Take a seat' });
      await setup.getByText('2 players', { exact: true }).click();
      await expect(setup.getByRole('radio', { name: '2 players' })).toBeChecked();
      if (page === a.page) {
        await page.setViewportSize({ width: 375, height: 812 });
        await fitsViewport(page);
        await expect.poll(() => setup.evaluate(node => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1);
        await screenshot(page, info, 'uno-matchmaking-mobile');
        await page.setViewportSize({ width: 1280, height: 900 });
      }
      await setup.getByRole('button', { name: 'Quick play' }).click();
    }
    await Promise.all(peers.map(({ page }) => page.getByRole('button', { name: 'I’m ready' }).click()));
    await Promise.all(peers.map(({ wire }) => wire.wait(view => view.room?.board?.kind === 'renk')));
    const active = peers.find(peer => peer.wire.view.profile.id === renkBoard(a.wire.view).turn)!;
    const watching = active === a ? b : a;
    const turnId = active.wire.view.profile.id;
    const tableId = room(a.wire.view).id;
    const clock = watching.page.locator(`[data-seat-id="${turnId}"] .avatar-clock`);
    await expect(clock).toHaveAttribute('data-deadline', String(room(a.wire.view).deadline));
    await active.page.getByRole('textbox', { name: 'Write a message' }).fill('A draft for the table');
    active.wire.close();
    await active.page.goto('about:blank');
    await watching.wire.wait(view => view.room?.deadline === null);
    await expect(clock).toHaveAttribute('aria-label', 'Turn paused');
    await active.page.goto('/');
    active.wire = await WireSession.connect(active.page);
    await expect(active.page.getByRole('textbox', { name: 'Write a message' })).toHaveValue('A draft for the table');
    await watching.wire.wait(view => view.room?.deadline !== null);
    await expect(clock).toHaveAttribute('data-deadline', String(room(watching.wire.view).deadline));

    await Promise.all(peers.map(({ page }) => observeAudio(page)));
    const firstTone = { number: 410, skip: 490, reverse: 195, draw2: 540, wild: 440, wild4: 650 };
    const wanted = new Set(['number', 'skip', 'reverse', 'draw2', 'wild', 'wild4']);
    for (let step = 0; wanted.size && step < 320; step++) {
      const publicBoard = renkBoard(a.wire.view);
      if (publicBoard.result) {
        for (const { wire } of peers) expect(await wire.command({ type: 'room.rematch' })).toEqual({ ok: true });
        await a.wire.wait(view => view.room?.status === 'playing');
        continue;
      }
      const actor = peers.find(peer => peer.wire.view.profile.id === publicBoard.turn)!;
      const observer = actor === a ? b : a;
      const version = publicBoard.version;
      const state = renkBoard(await actor.wire.wait(view => view.room?.board?.version === version));
      const card = state.hand.find(({ id, kind }) =>
        state.hand.length > 1 && wanted.has(kind) && state.playable.includes(id));
      if (!card) {
        const action = state.hand.length === 1 && state.legal.includes('draw')
          ? { type: 'draw' as const }
          : planMove(state);
        expect(await actor.wire.command({ type: 'game.action', roomId: tableId, version, actionId: randomUUID(), action })).toEqual({ ok: true });
        await a.wire.wait(view => (view.room?.board?.version ?? 0) > version);
        continue;
      }

      const toneCount = (await tones(observer.page)).length;
      if (state.hand.length === 2) await actor.page.getByRole('button', { name: 'UNO!', exact: true }).click();
      await actor.page.locator(`[data-piece-id="${card.id}"]`).click();
      await actor.page.getByRole('button', { name: 'Play card', exact: true }).click();
      if (!card.color) {
        await actor.page.getByRole('dialog', { name: 'Choose color' }).getByRole('button', { name: 'Blue' }).click();
      }

      const confirmed = renkBoard(await a.wire.wait(view => (view.room?.board?.version ?? 0) > version));
      expect(confirmed.top.id).toBe(card.id);
      await expect.poll(async () => (await tones(observer.page)).slice(toneCount)
        .filter(tone => tone.frequency === firstTone[card.kind] && tone.state === 'running')).toHaveLength(1);
      if (card.kind !== 'number') {
        const effect = observer.page.locator(`.uno-effect[data-effect="${card.kind}"]`);
        await expect(effect).toBeVisible();
        if (card.kind === 'skip') {
          expect(confirmed.turn).toBe(actor.wire.view.profile.id);
          const skipped = observer.wire.view.profile.id;
          expect(confirmed.move?.skipped).toBe(skipped);
          await expect(observer.page.locator(`[data-seat-id="${skipped}"]`).getByLabel('Turn skipped')).toBeVisible();
        }
        if (card.kind === 'reverse') {
          expect(confirmed.direction).toBe(-state.direction);
          expect(confirmed.turn).toBe(actor.wire.view.profile.id);
        }
        if (!card.color) {
          await expect(observer.page.locator('.active-color')).toHaveText(/Blue/);
        }
        if (card.kind === 'draw2' || card.kind === 'wild4') {
          const target = observer.wire.view.profile.id;
          expect(confirmed.move?.penaltyTarget).toBe(target);
          await expect(observer.page.locator(`[data-seat-id="${target}"]`)).toHaveClass(/seat-affected/);
          if (card.kind === 'wild4') {
            expect(await effect.evaluate(node =>
              node.getBoundingClientRect().top >= document.querySelector('.active-color')!.getBoundingClientRect().bottom)).toBe(true);
            await observer.page.getByRole('button', { name: 'Accept penalty', exact: true }).click();
            const settled = renkBoard(await a.wire.wait(view => (view.room?.board?.version ?? 0) > confirmed.version));
            expect(settled.move?.draws).toEqual([{ player: target, count: 4 }]);
          } else {
            expect(confirmed.move?.draws).toEqual([{ player: target, count: 2 }]);
          }
        }
      }
      const opponentId = actor.wire.view.profile.id;
      const shown = Math.min(renkBoard(observer.wire.view).counts[opponentId], 9);
      await expect(observer.page.locator(`[data-seat-id="${opponentId}"] .uno-opponent-card`)).toHaveCount(shown);
      wanted.delete(card.kind);
    }
    expect([...wanted], 'all ordinary and special card types exercised through the browser').toEqual([]);
  } finally {
    for (const { wire, context } of peers) {
      wire.close();
      await context.close();
    }
  }
});

test('UNO bot wins hold the last card through points rounds and match completion', async ({ browser, baseURL }, info) => {
  const { page, wire, context } = await addRenkPlayer(browser, baseURL!, 'Practice guest');
  try {
    await page.getByRole('dialog', { name:'Take a seat' }).getByRole('button', { name:'Close' }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await observeFlights(page);
    expect(await wire.command({ type:'room.practice', game:'renk', mode:'duel', chat:false, language:'en', length:'standard' })).toEqual({ ok:true });
    await observeAudio(page);

    for (let round = 0; round < 8; round++) {
      const start = renkBoard(wire.view);
      for (let step = 0; step < 300 && !renkBoard(wire.view).roundResult; step++) {
        const board = renkBoard(wire.view);
        if (board.turn === wire.view.profile.id) {
          if (board.declarationUntil && Date.now() < board.declarationUntil) {
            await page.waitForTimeout(board.declarationUntil - Date.now() + 25);
            continue;
          }
          const action = board.legal.includes('draw') ? { type:'draw' } as const
            : board.legal.includes('pass') ? { type:'pass' } as const : planMove(board);
          expect(await wire.command({ type:'game.action', roomId:room(wire.view).id, version:board.version, actionId:randomUUID(), action })).toEqual({ ok:true });
        }
        await wire.wait(value => (value.room?.board?.version ?? 0) > board.version);
      }

      const ending = renkBoard(wire.view);
      const bot = room(wire.view).players.find(seat => seat.bot)!;
      expect(ending.roundResult?.winners).toEqual([bot.id]);
      expect(ending.scores[bot.id]).toBeGreaterThan(start.scores[bot.id]);
      expect(room(wire.view).status).toBe(ending.result ? 'aftergame' : 'playing');
      await expect(page.locator('[data-result-pending=true] .target-pile .renk-card')).toHaveAttribute('data-discard-id', ending.top.id);
      if (round === 0) {
        expect((await trace(page)).some(move => move.kind === 'play' && move.text.length > 0)).toBe(true);
        expect((await tones(page)).some(tone => tone.frequency === 465)).toBe(false);
        await page.screenshot({ path:info.outputPath('uno-bot-final-card.png'), fullPage:true });
        await expect.poll(async () => (await tones(page)).filter(tone => tone.frequency === 465)).toHaveLength(1);
        const sound = await tones(page);
        const finish = sound.findIndex(tone => tone.frequency === 465);
        expect(finish).toBeGreaterThan(1);
        expect(sound[finish].at).toBeGreaterThan(sound[finish - 1].at);
      }
      if (ending.result) {
        const result = page.locator('.aftergame').getByRole('heading', { name:`${bot.nickname} won!`, exact:true });
        await expect(result).toBeVisible();
        await page.reload();
        await expect(result).toBeVisible();
        await expect(page.locator('[data-result-pending], .table-flight')).toHaveCount(0);
        return;
      }
      await expect(page.locator('.round-summary')).toBeVisible();
      if (round === 0) {
        await page.getByRole('button', { name:'Mute game sound' }).click();
        await page.emulateMedia({ reducedMotion:'reduce' });
      }
      const before = await tones(page);
      expect(await wire.command({ type:'room.next' })).toEqual({ ok:true });
      await wire.wait(value => (value.room?.board?.version ?? 0) > ending.version);
      await expect(page.locator('[data-result-pending]')).toHaveCount(0);
      expect(await tones(page)).toHaveLength(before.length);
    }
    throw new Error('Bot did not reach the points target');
  } finally {
    wire.close();
    await context.close();
  }
});
