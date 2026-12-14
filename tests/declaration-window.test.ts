import { expect, test } from 'vitest';
import { randomUUID } from 'node:crypto';
import { GameRooms, gameDriver } from '../apps/server/src/game-room';
import { Store } from '../apps/server/src/store';
import { renk, type RenkState } from '../packages/game-renk/src/index';
import type { Card, GameAction, RenkView } from '../packages/shared/src/index';

const top: Card = { id: 'old-top', color: 'red', kind: 'number', number: 4 };
const last: Card = { id: 'private-last', color: 'blue', kind: 'number', number: 6 };

function setup({ turnMs, capacity = 2, humans = false }: { turnMs?: number; capacity?: number; humans?: boolean } = {}) {
  let now = 10_000;
  const store = new Store();
  const player = 'a';
  const opponent = 'b';
  store.data.profiles[player] = { id: player, nickname: 'Ada', avatar: 'cat', language: 'tr' };
  store.data.profiles[opponent] = { id: opponent, nickname: 'Deniz', avatar: 'fox', language: 'tr' };
  const rooms = new GameRooms(store, () => now, undefined, { renk: gameDriver(renk) }, turnMs);
  rooms.connect(player);
  const options = { game: 'renk', mode: 'duel', language: 'tr', chat: false, capacity } as const;
  rooms.command(player, { type: humans ? 'room.create' : 'room.practice', ...options });
  const room = rooms.roomFor(player)!;
  if (humans) {
    rooms.connect(opponent);
    rooms.command(opponent, { type: 'room.join', code: room.code! });
    rooms.command(player, { type: 'room.start' });
    rooms.command(player, { type: 'room.ready' });
    rooms.command(opponent, { type: 'room.ready' });
  }
  const match = room.match!;
  const state = match.state as RenkState;
  match.state = {
    // This fixture tests declaration timing, so bots must accept rather than randomly stack a dealt +4.
    ...state, stacking:false, turn: 0, direction: 1, color: 'red', drawn: null, pending: null,
    discards: [top],
    hands: [[{ id: 'penalty', color: null, kind: 'wild4' }, last], ...state.hands.slice(1)],
  } satisfies RenkState;
  const next = room.players[1]!.id;
  const view = (id = player) => rooms.view(room, id).board as RenkView;
  const act = (id: string, action: GameAction, actionId = randomUUID(), version = match.version) => rooms.command(id, {
    type: 'game.action', roomId: room.id, version, actionId, action,
  });
  return {
    act, next, player, view, room, rooms,
    advance: (elapsed: number) => { now += elapsed; },
    tick: (elapsed: number, unoOnly = false) => { now += elapsed; return rooms.tick(unoOnly); },
  };
}

test('keeps rapid bots out of the human UNO window', () => {
  const { act, next, player, tick, view, rooms } = setup({ capacity: 10 });
  act(player, { type: 'play', id: 'penalty', color: 'green' });
  expect(view()).toMatchObject({ vulnerable: player, declarationUntil: 12_000, penalty: true });
  expect(rooms.nextUnoActionAt()).toBe(12_000);
  const version = view().version;
  tick(1_999, true);
  expect(view().version).toBe(version);
  act(player, { type: 'declare' });
  expect(view()).toMatchObject({ vulnerable: null, move: { action: 'declare', actor: player, declared: true } });
  expect(view().declarationUntil).toBeUndefined();
  expect(view().hand).toEqual([last]);
  expect(tick(999, true)).toBe(false);
  tick(1, true);
  expect(view().penalty).toBe(false);
  expect(view().moves?.filter(move => move.penaltyTarget === player)).toEqual([]);
  expect(view().counts[next]).toBe(11);
});

test('rejects a legacy catch throughout the window and after one automatic penalty', () => {
  const { act, next, player, tick, view } = setup({ humans: true });
  act(player, { type: 'play', id: 'penalty', color: 'green' });
  expect(() => act(next, { type: 'catch' })).toThrow('nothing_to_catch');
  expect(() => act(next, { type: 'accept' })).toThrow('declaration_window');
  tick(1_999, true);
  expect(() => act(next, { type: 'catch' })).toThrow('nothing_to_catch');
  const version = view().version;
  tick(1, true);
  expect(view()).toMatchObject({
    version: version + 1, vulnerable: null, counts: { [player]: 2 },
    move: { action: 'unoPenalty', actor: player, penalty: 'uno', penaltyTarget: player, draws: [{ player, count: 1 }] },
  });
  expect(() => act(next, { type: 'catch' })).toThrow('nothing_to_catch');
  expect(() => act(player, { type: 'declare' }, randomUUID(), version)).toThrow('stale_state');
  expect(tick(1_000, true)).toBe(false);
  expect(view().version).toBe(version + 1);
  expect(view(next).hand.map(card => card.id)).not.toContain(last.id);
});

test('expires on time on an all-human table even if a late declaration is processed before the timer', () => {
  const { act, next, player, tick, advance, view, rooms } = setup({ humans: true });
  expect(rooms.nextUnoActionAt()).toBe(Infinity);
  act(player, { type: 'play', id: 'penalty', color: 'green' });
  expect(rooms.nextUnoActionAt()).toBe(12_000);
  tick(1_999, true);
  expect(view().hand).toHaveLength(1);
  advance(1);
  expect(() => act(player, { type: 'declare' })).toThrow('declaration_window');
  expect(() => act(next, { type: 'accept' })).toThrow('declaration_window');
  expect(tick(0, true)).toBe(true);
  expect(view()).toMatchObject({
    vulnerable: null, counts: { [player]: 2 }, penalty: true,
    move: { action: 'unoPenalty', actor: player, penalty: 'uno', penaltyTarget: player, draws: [{ player, count: 1 }] },
  });
  expect(tick(0, true)).toBe(false);
  expect(rooms.nextUnoActionAt()).toBe(Infinity);
  act(next, { type: 'accept' });
  expect(view().penalty).toBe(false);
});

test('reconnect preserves the active declaration and does not replay the penalty', () => {
  const { act, next, player, tick, view, rooms } = setup({ humans: true });
  act(player, { type: 'play', id: 'penalty', color: 'green' });
  rooms.disconnect(player);
  tick(1_500);
  rooms.connect(player);
  expect(view().declarationUntil).toBe(12_000);
  expect(view().legal).toContain('declare');
  rooms.disconnect(player);
  rooms.disconnect(next);
  tick(500, true);
  const version = view().version;
  rooms.connect(player);
  expect(view().counts[player]).toBe(2);
  expect(view().declarationUntil).toBeUndefined();
  expect(tick(1_000, true)).toBe(false);
  expect(view().version).toBe(version);
});

test('requires a human to declare separately and allows the bot to declare on its play', () => {
  const human = setup();
  human.act(human.player, { type: 'play', id: 'penalty', color: 'green', declare: true });
  expect(human.view()).toMatchObject({ vulnerable: human.player, declarationUntil: 12_000 });
  expect(human.view().move?.declared).toBeUndefined();
  const actionId = randomUUID(), version = human.view().version;
  expect(human.act(human.player, {type:'declare'}, actionId, version)).toBe(true);
  expect(human.act(human.player, {type:'declare'}, actionId, version)).toBe(false);
  expect(human.view().hand).toHaveLength(1);

  const { tick, view, next, room } = setup();
  const state = room.match!.state as RenkState;
  state.turn = 1;
  state.hands[1] = [{ id: 'bot-play', color: 'red', kind: 'number', number: 2 }, last];
  expect(tick(999, true)).toBe(false);
  tick(1, true);
  expect(view()).toMatchObject({ vulnerable: null, move: { actor: next, declared: true }, counts: { [next]: 1 } });
  expect(view().declarationUntil).toBeUndefined();
});

test('a short configured turn cannot cut the declaration window short', () => {
  const { act, player, room, tick, view } = setup({ turnMs: 750 });
  act(player, { type: 'play', id: 'penalty', color: 'green' });
  expect(room.deadline).toBe(12_000);
  tick(1_999);
  expect(view().penalty).toBe(true);
  act(player, { type: 'declare' });
  expect(view().vulnerable).toBeNull();
});

test('a duel reverse keeps the same turn and cannot skip the one-card penalty or reuse its window', () => {
  const { act, player, room, tick, view } = setup({ humans: true });
  const state = room.match!.state as RenkState;
  state.hands[0] = [{ id: 'reverse', color: 'red', kind: 'reverse' }, top];
  state.discards = [{ id: 'opening', color: 'red', kind: 'number', number: 7 }];
  act(player, { type: 'play', id: 'reverse' });
  expect(view()).toMatchObject({ turn: player, direction: -1, vulnerable: player, declarationUntil: 12_000 });
  expect(() => act(player, { type: 'play', id: top.id })).toThrow('declaration_window');
  tick(2_000, true);
  expect(view()).toMatchObject({ turn: player, direction: -1, vulnerable: null, counts: { [player]: 2 } });
  act(player, { type: 'play', id: top.id });
  expect(view()).toMatchObject({ vulnerable: player, declarationUntil: 14_000 });
  act(player, { type: 'declare' });
  expect(view().moves?.filter(move => move.penalty === 'uno')).toHaveLength(1);
});

test('an empty stock recycles the old discard for the single private UNO penalty card', () => {
  const { act, player, next, room, tick, view } = setup({ humans: true });
  (room.match!.state as RenkState).stock = [];
  act(player, { type: 'play', id: 'penalty', color: 'green' });
  tick(2_000, true);
  expect(view().hand).toEqual([last, top]);
  expect(view().top.id).toBe('penalty');
  expect(view(next).move?.draws).toEqual([{ player, count: 1 }]);
  expect(JSON.stringify(view(next))).not.toContain(top.id);
});

test.each([0, 7])('an expired UNO window wins the race with a final %s in a duel', rank => {
  const { act, player, room, advance, tick, view } = setup({humans:true});
  const state = room.match!.state as RenkState;
  state.sevenZero = true;
  state.hands[0] = [{id:'reverse', color:'red', kind:'reverse'}, {id:'last', color:'red', kind:'number', number:rank}];
  act(player,{type:'play',id:'reverse'});
  advance(2_000);
  expect(() => act(player,{type:'play',id:'last'})).toThrow('declaration_window');
  expect(tick(0,true)).toBe(true);
  expect(view().hand).toHaveLength(2);
  expect(view().roundResult).toBeNull();
});

test('a restored match uses the original absolute UNO deadline', () => {
  const { act, player, room } = setup({humans:true});
  act(player,{type:'play',id:'penalty',color:'green'});
  const store = new Store();
  store.data.rooms = [structuredClone(room)];
  const rooms = new GameRooms(store, () => 12_000, undefined, {renk:gameDriver(renk)});
  const restored = rooms.roomFor(player)!;
  expect(rooms.nextUnoActionAt()).toBe(12_000);
  expect(rooms.tick(true)).toBe(true);
  expect((rooms.view(restored,player).board as RenkView).hand).toHaveLength(2);
  expect(rooms.tick(true)).toBe(false);
});
