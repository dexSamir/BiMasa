import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {expect, test} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type {OkeyView} from '@bimasa/shared';
import {okey, type OkeyState} from '../../packages/game-okey/src/index';
import {addRenkPlayer, screenshot, type Player} from './helpers';

function chooseVisibleMove(board: OkeyView, actor: string) {
  // The browser driver supplies only what this seated player can see.
  const visible = {
    config:{players:[actor, board.takingFrom, 'other-seat-a', 'other-seat-b']},
    turn:0, stage:board.legal.includes('discard') ? 'discard' : 'draw',
    indicator:board.indicator, indicatorEligible:board.legal.includes('indicator') ? [actor] : [],
    hands:{[actor]:board.hand}, stock:Array(board.stock).fill(null),
    discards:{[board.takingFrom]:board.discards[board.takingFrom] ?? []},
    roundResult:null, indicatorClaim:null,
  } as OkeyState;
  return okey.bot(visible);
}

test('four isolated guests finish a standard Okey match and can switch games together', async ({browser, baseURL}, info) => {
  test.setTimeout(180_000);
  const players: Player[] = [];
  try {
    for (const name of ['Okey Bir','Okey İki','Okey Üç','Okey Dört']) {
      const player = await addRenkPlayer(browser, baseURL!, name);
      await player.page.keyboard.press('Escape');
      players.push(player);
    }
    for (const {wire} of players) {
      expect(await wire.command({type:'queue.join',game:'okey',mode:'classic',chat:true,language:'en',length:'standard'})).toEqual({ok:true});
    }
    await Promise.all(players.map(({wire})=>wire.wait(view=>view.room?.status==='ready')));
    for (const {wire} of players) expect(await wire.command({type:'room.ready'})).toEqual({ok:true});
    const initial = await Promise.all(players.map(({wire})=>wire.wait(view=>view.room?.board?.kind==='okey')));
    const roomId = initial[0].room!.id;
    for (const [index, view] of initial.entries()) {
      expect(view.room?.id).toBe(roomId);
      expect(view.room?.players.every(seat=>!seat.bot)).toBe(true);
      const payload = JSON.stringify(view);
      for (const [other, peer] of initial.entries()) if (index !== other) {
        for (const tile of peer.room!.board!.hand) expect(payload).not.toContain(JSON.stringify(tile.id));
      }
    }
    for (const {page,wire} of players) {
      const own = wire.view.profile.id;
      const seats = wire.view.room!.players.map(seat => seat.id);
      const index = seats.indexOf(own);
      const pile = (offset: number) => page.locator(`[data-discard-owner="${seats[(index + offset) % 4]}"]`);
      for (const [offset,position] of ['south','west','north','east'].entries()) {
        await expect(pile(offset)).toHaveAttribute('data-discard-position', position);
      }
      await expect(page.locator('.avatar-clock')).toHaveCount(1);
    }
    const observer = players[0].wire;
    const firstPage = players[0].page;
    await expect(firstPage.locator('.okey-table')).toBeVisible();
    const speaker = players[1];
    const preview = firstPage.locator(`[data-speech-author="${speaker.wire.view.profile.id}"]`);
    const sendPreview = async (text: string) => {
      expect(await speaker.wire.command({type:'chat.send',text})).toEqual({ok:true});
      await expect(preview).toHaveText(text);
      await expect(preview).toBeVisible();
    };
    await sendPreview('Tea first, tiles second.');
    const audit = await new AxeBuilder({page:firstPage}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    expect(audit.violations.map(({id,nodes}) => ({id,targets:nodes.map(({target}) => target)}))).toEqual([]);
    await screenshot(firstPage, info, 'okey-standard-table-desktop-dark');
    const opening = observer.view.room!.board! as OkeyView;
    const openingActor = players.find(peer => peer.wire.view.profile.id === opening.turn)!;
    const offered = openingActor.wire.view.room!.board!.hand[0];
    await openingActor.page.locator(`[data-piece-id="${offered.id}"]`).click();
    await openingActor.page.getByRole('button', { name: 'Discard here', exact: true }).click();
    await observer.wait(view => (view.room?.board?.version ?? 0) > opening.version);
    const confirmedDiscard = observer.view.room!.board! as OkeyView;
    const receiver = players.find(peer => peer.wire.view.profile.id === confirmedDiscard.turn)!;
    expect(confirmedDiscard.takingFrom).toBe(opening.turn);
    const pile = receiver.page.locator(`[data-discard-owner="${opening.turn}"]`);
    await expect(pile.getByRole('button', { name: /^Take discard/ })).toBeEnabled();
    for (const peer of players.filter(peer => peer !== receiver)) {
      await expect(peer.page.getByRole('button', { name: /^Take discard/ })).toHaveCount(0);
    }
    expect(await openingActor.wire.command({type:'game.action', roomId, version:confirmedDiscard.version, actionId:randomUUID(), action:{type:'take'}})).toEqual({ok:false,error:'not_your_turn'});
    await pile.getByRole('button', { name: /^Take discard/ }).click();
    const received = await receiver.wire.wait(view => (view.room?.board?.version ?? 0) > confirmedDiscard.version);
    expect(received.room!.board!.hand.some(tile => tile.id === offered.id)).toBe(true);

    let checkedRoundVictory = false;
    for (let moves = 0; moves < 3200; moves++) {
      const current = observer.view.room!.board!;
      if (current.result) break;
      if (current.roundResult) {
        if (!checkedRoundVictory && current.kind === 'okey' && current.winningHand) {
          const roundVictory = firstPage.getByRole('dialog', { name:/opened their hand/ });
          await expect(roundVictory.locator('.winning-piece')).toHaveCount(14);
          await roundVictory.getByRole('button', { name:'Next round', exact:true }).click();
          checkedRoundVictory = true;
        } else expect(await observer.command({type:'room.next'})).toEqual({ok:true});
      } else {
        const actor = players.find(({wire})=>wire.view.profile.id===current.turn)!.wire;
        const frame = await actor.wait(view=>(view.room?.board?.version ?? 0)>=current.version);
        const board = frame.room!.board! as OkeyView;
        let action = chooseVisibleMove(board, frame.profile.id);
        if (action?.type === 'take' && moves % 19 === 0) action = {type:'draw'};
        expect(action).not.toBeNull();
        if (!action) throw new Error('No supported Okey action');
        const command = {type:'game.action', roomId, version:board.version, actionId:randomUUID(), action} as const;
        if (moves === 0) {
          // A delayed game packet and an independent chat packet can both reach the table.
          const play = delay(180).then(()=>actor.command(command));
          const chat = players.find(({wire})=>wire!==actor)!.wire.command({type:'chat.send',text:'A good game to everyone.'});
          expect(await chat).toEqual({ok:true});
          expect(await play).toEqual({ok:true});
        } else {
          expect(await actor.command(command)).toEqual({ok:true});
        }
      }
      await observer.wait(view=>(view.room?.board?.version ?? 0)>current.version);
      await delay(38);
    }
    const final = observer.view.room!.board!;
    expect(final.round).toBeGreaterThan(1);
    expect(checkedRoundVictory).toBe(true);
    expect(final.result?.reason).toBe('finish');
    const finalReveal = firstPage.getByRole('dialog', {name:/opened their hand/});
    await expect(finalReveal.locator('.winning-piece')).toHaveCount(14);
    await finalReveal.getByRole('button', {name:'Continue', exact:true}).click();
    const results = firstPage.locator('.aftergame');
    const conversation = firstPage.locator('.aftergame-chat');
    await expect(conversation.getByRole('log').getByRole('heading', {name:'Table Challenges'})).toBeVisible();
    await results.getByRole('button', {name:'View winning hand'}).click();
    const details = firstPage.getByRole('dialog', {name:'Results'});
    await expect(details.locator('.winning-piece')).toHaveCount(14);
    await details.getByRole('button', {name:'Close', exact:true}).click();
    await sendPreview('Well played at this table.');
    await screenshot(firstPage, info, 'okey-standard-aftergame-desktop-dark');
    await results.getByRole('button', {name:'More table actions'}).click();
    await firstPage.getByRole('dialog', {name:'More table actions'}).getByRole('button', {name:'Suggest switching to UNO'}).click();
    const poll = conversation.getByRole('log').getByRole('region', {name:'Game switch vote'});
    await expect(poll.getByRole('button', {name:'Switch 1/4'})).toBeDisabled();
    const otherPoll = players[1].page.getByRole('log').getByRole('region', {name:'Game switch vote'});
    await otherPoll.getByRole('button', {name:'Stay with Okey 0/4'}).click();
    await expect(poll.getByRole('button', {name:'Stay with Okey 1/4'})).toBeVisible();
    expect(observer.view.room?.game).toBe('okey');
    for (const {wire} of players.slice(1)) {
      expect(await wire.command({type:'room.switch', game:'renk', poll:wire.view.room?.switchPollUntil})).toEqual({ok:true});
    }
    const switched = await observer.wait(view=>view.room?.game==='renk' && view.room.status==='waiting');
    expect(switched.room?.id).toBe(roomId);
    expect(switched.room?.players).toHaveLength(4);
    expect(switched.room?.messages.some(message=>message.text==='A good game to everyone.')).toBe(true);
    await expect(firstPage.getByRole('heading', {name:'Waiting for players'})).toBeVisible();
    await delay(900);
    await sendPreview('Keeping the same seats for UNO.');
    const home = firstPage.getByRole('link', {name:'BiMasa · Home'});
    await home.click();
    await expect(firstPage.getByRole('heading', {name:'Pick a table'})).toBeVisible();
  } finally {
    for (const player of players) {
      player.wire.close();
      await player.context.close();
    }
  }
});
