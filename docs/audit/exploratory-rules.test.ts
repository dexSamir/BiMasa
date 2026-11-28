import { expect, test } from 'vitest';
import { createOkeyTiles, okey } from '../../packages/game-okey/src/index';
import { renk } from '../../packages/game-renk/src/index';

const players = ['north', 'east', 'south', 'west'];
function rng(seed: number) {
  return (max: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % max;
  };
}

test('Okey draws the hand on the eighth complete lap without a stock draw', () => {
  const random = rng(81);
  let state = okey.start({ players, teams: false, length: 'quick' }, random);
  const first = players[state.turn];
  const circulating = state.hands[first][0];
  state = okey.apply(state, first, { type: 'discard', id: circulating.id }, random);
  const initial = state.stock.length;
  for (let turn = 0; turn < 32; turn++) {
    const id = players[state.turn];
    state = okey.apply(state, id, { type: 'take' }, random);
    expect(state.hands[id].at(-1)?.id).toBe(circulating.id);
    state = okey.apply(state, id, { type: 'discard', id: circulating.id }, random);
    if (turn < 31) expect(state.result).toBeNull();
  }
  expect(state.stock).toHaveLength(initial);
  expect(state.result).toMatchObject({ reason: 'draw', winners: [] });
  expect(okey.project(state, first, 1)).toMatchObject({ drawCause: 'no_stock_progress' });
});

test('Okey gives a nonstarter an indicator bonus after first discard and before their first draw', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const random = rng(seed);
    const state = okey.start({ players, teams: true, length: 'standard' }, random);
    const first = players[state.turn];
    const eligible = state.indicatorEligible.find(id => id !== first);
    if (!eligible) continue;
    const next = okey.apply(state, first, { type: 'discard', id: state.hands[first][0].id }, random);
    const claimed = okey.apply(next, eligible, { type: 'indicator' }, random);
    expect(claimed.indicatorClaim?.player).toBe(eligible);
    for (const [index, id] of players.entries()) {
      expect(claimed.scores[id]).toBe(index % 2 === players.indexOf(eligible) % 2 ? 20 : 19);
    }
    return;
  }
  throw new Error('Expected an opening indicator claim in seeds 1–100');
});

test('Renk conserves all 108 physical cards through a complete independent partnership simulation', () => {
  const random = rng(235);
  let state = renk.start({ players, teams: true, length: 'standard' }, random);
  for (let step = 0; step < 1600; step++) {
    const ownership = [...state.hands.flat(), ...state.stock, ...state.discards];
    expect(new Set(ownership.map(card => card.id)).size).toBe(108);
    expect(ownership).toHaveLength(108);
    if (state.result) {
      expect(state.result.winners).toHaveLength(2);
      expect(state.scores[state.players.indexOf(state.result.winners[0])]).toBeGreaterThanOrEqual(500);
      return;
    }
    if (state.roundResult) { state = renk.next(state, random); continue; }
    const id = state.players[state.turn];
    const board = renk.project(state, id, step);
    const color = 'blue';
    const action = board.legal.includes('chooseColor') ? { type: 'chooseColor' as const, color }
      : board.legal.includes('challenge') && step % 2 === 0 ? { type: 'challenge' as const }
      : board.legal.includes('accept') ? { type: 'accept' as const }
      : board.playable.length ? { type: 'play' as const, id: board.playable.at(-1)!, color, declare: true }
      : board.legal.includes('pass') ? { type: 'pass' as const } : { type: 'draw' as const };
    state = renk.apply(state, id, action, random);
  }
  throw new Error('Expected a full match within the fixed action budget');
});

test('Renk rejects a second penalty played by the targeted seat while Wild Draw Four is pending', () => {
  for (let seed = 1; seed <= 120; seed++) {
    const random = rng(seed);
    const state = renk.start({ players, teams: false, length: 'quick' }, random);
    const hand = state.hands[state.turn];
    const wild = hand.find(card => card.kind === 'wild4');
    if (!wild || !state.color) continue;
    const pending = renk.apply(state, players[state.turn], { type: 'play', id: wild.id, color: 'red' }, random);
    const target = players[pending.turn];
    expect(() => renk.apply(pending, target, { type: 'play', id: pending.hands[pending.turn][0].id }, random)).toThrow('penalty_pending');
    const accepted = renk.apply(pending, target, { type: 'accept' }, random);
    expect(accepted.hands[pending.turn]).toHaveLength(pending.hands[pending.turn].length + 4);
    return;
  }
  throw new Error('Expected a starting Wild Draw Four in seeds 1–120');
});

test('Okey terminal partnership finish recognizes a false joker and reveals only the winning rack', () => {
  const random = rng(55);
  const seed = okey.start({ players, teams: true, length: 'standard' }, random);
  const tiles = createOkeyTiles();
  const tile = (id: string) => tiles.find(item => item.id === id)!;
  const indicator = tile('tile-black-13-0');
  if (indicator.color === null) throw new Error('Invalid fixture indicator');
  const starter = players[seed.turn];
  const group = (color: string, ranks: number[]) => ranks.map(rank => tile(`tile-${color}-${rank}-0`));
  const winningRack = [
    tile('tile-false-0'), ...group('black', [2, 3]), ...group('yellow', [4, 5, 6, 7]),
    ...group('blue', [1, 2, 3]), ...group('red', [5, 6, 7, 8]),
  ];
  const finishingJoker = tile('tile-black-1-0');
  const held = [...winningRack, finishingJoker];
  const unused = tiles.filter(item => !held.includes(item) && item.id !== indicator.id);
  const hands = Object.fromEntries(players.map(id => [id, id === starter ? held : unused.splice(0, 14)]));
  const scores = Object.fromEntries(players.map((id, index) => [id, index % 2 === seed.turn % 2 ? 20 : 4]));
  const state = { ...seed, indicator, hands, stock: unused, scores, indicatorEligible: [] };
  const after = okey.apply(state, starter, { type: 'finish', id: finishingJoker.id }, random);
  const opponent = players[(seed.turn + 1) % 4];
  expect(after.result?.winners).toEqual(players.filter((_, index) => index % 2 === seed.turn % 2));
  expect(after.scores[opponent]).toBe(0);
  const board = okey.project(after, opponent, 2);
  expect(Object.keys(board.revealed ?? {})).toEqual([starter]);
  expect(board.revealed?.[starter].map(item => item.id)).toEqual(winningRack.map(item => item.id));
  expect(board.winningHand).toMatchObject({player: starter, kind: 'melds', debit: 4,
    jokerDiscard: true, discard: {id: finishingJoker.id}, charged: players.filter(id => !after.result?.winners.includes(id))});
  const groups = board.winningHand!.groups;
  expect(groups.map(group => group.kind)).toEqual(['run', 'run', 'run', 'run']);
  expect(groups.flatMap(group => group.tiles.map(({tile}) => tile.id)).sort()).toEqual(winningRack.map(tile => tile.id).sort());
  expect(groups.flatMap(group => group.tiles).find(({tile}) => tile.id === 'tile-false-0')?.as).toEqual({color:'black',number:1});
  expect(board.hand).toEqual(expect.arrayContaining(hands[opponent].map(item => expect.objectContaining({id:item.id}))));
});
