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
    const observer = players[0].wire;
    const firstPage = players[0].page;
    await expect(firstPage.locator('.okey-table')).toBeVisible();
    const audit = await new AxeBuilder({page:firstPage}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
    expect(audit.violations.map(({id,nodes}) => ({id,targets:nodes.map(({target}) => target)}))).toEqual([]);
    await screenshot(firstPage, info, 'okey-standard-table-desktop-dark');
    for (let moves = 0; moves < 3200; moves++) {
      const current = observer.view.room!.board!;
      if (current.result) break;
      if (current.roundResult) {
        expect(await observer.command({type:'room.next'})).toEqual({ok:true});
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
    expect(final.result?.reason).toBe('finish');
    await expect(players[0].page.getByRole('heading',{name:'Aftergame',exact:true})).toBeVisible();
    await screenshot(firstPage, info, 'okey-standard-aftergame-desktop-dark');
    for (const [index, {wire}] of players.entries()) {
      expect(await wire.command({type:'room.switch',game:'renk'})).toEqual({ok:true});
      if (index < players.length-1) expect(wire.view.room?.game).toBe('okey');
    }
    const switched = await observer.wait(view=>view.room?.game==='renk' && view.room.status==='waiting');
    expect(switched.room?.id).toBe(roomId);
    expect(switched.room?.players).toHaveLength(4);
    expect(switched.room?.messages.some(message=>message.text==='A good game to everyone.')).toBe(true);
  } finally {
    for (const player of players) {
      player.wire.close();
      await player.context.close();
    }
  }
});
