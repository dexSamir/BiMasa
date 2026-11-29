import { expect, test } from 'vitest';
import { randomUUID } from 'node:crypto';
import { GameRooms, gameDriver } from '../apps/server/src/game-room';
import { Store } from '../apps/server/src/store';
import { renk, type RenkState } from '../packages/game-renk/src/index';
import type { GameAction, RenkView } from '../packages/shared/src/index';

function setup(turnMs?:number) {
  let now = 10_000;
  const store = new Store();
  const player = 'a';
  store.data.profiles[player] = {id:player,nickname:'Ada',avatar:'cat',language:'tr'};
  const rooms = new GameRooms(store, () => now, undefined, {renk:gameDriver(renk)}, turnMs);
  rooms.connect(player);
  rooms.command(player, {type:'room.practice',game:'renk',mode:'duel',language:'tr',chat:false});
  const room = rooms.roomFor(player)!;
  const match = room.match!;
  const state = match.state as RenkState;
  match.state = {
    ...state, turn:0, direction:1, color:'red', drawn:null, pending:null,
    discards:[{id:'top',color:'red',kind:'number',number:4}],
    hands:[[{id:'penalty',color:null,kind:'wild4'}, {id:'last',color:'blue',kind:'number',number:6}],state.hands[1]],
  } satisfies RenkState;
  const bot = room.players[1]!.id;
  rooms.membership.set(bot, room.id);
  const view = () => rooms.view(room, player).board as RenkView;
  const act = (id: string, action: GameAction) => rooms.command(id, {
    type:'game.action',roomId:room.id,version:match.version,actionId:randomUUID(),action,
  });
  return {act, bot, player, view, room, rooms, tick:(elapsed:number) => {now += elapsed; return rooms.tick();}};
}

test('Renk gives the declaring player the first 600 ms before catches and delays the automatic penalty', () => {
  const { act, bot, player, tick, view } = setup();
  act(player,{type:'play',id:'penalty',color:'green'});
  expect(view()).toMatchObject({vulnerable:player,catchOpensAt:10_600,declarationUntil:11_600,penalty:true});
  expect(() => act(bot,{type:'catch'})).toThrow('declaration_window');
  const version = view().version;
  tick(550);
  expect(view().version).toBe(version);
  expect(() => act(bot,{type:'accept'})).toThrow('declaration_window');
  act(player,{type:'declare'});
  expect(view().vulnerable).toBeNull();
  expect(view().declarationUntil).toBeUndefined();
  act(bot,{type:'accept'});
  expect(view().penalty).toBe(false);
});

test('Renk permits catches after the declaration head start and resumes automation after the protected period', () => {
  const missed = setup();
  missed.act(missed.player,{type:'play',id:'penalty',color:'green'});
  missed.tick(600);
  missed.act(missed.bot,{type:'catch'});
  expect(missed.view().hand).toHaveLength(3);

  const elapsed = setup();
  expect(elapsed.rooms.nextUnoBotAt()).toBe(Infinity);
  elapsed.act(elapsed.player,{type:'play',id:'penalty',color:'green'});
  expect(elapsed.rooms.nextUnoBotAt()).toBe(11_600);
  elapsed.tick(1_599);
  expect(elapsed.view().penalty).toBe(true);
  elapsed.tick(1);
  expect(elapsed.view().penalty).toBe(false);
});


test('a short configured turn cannot cut the declaration window short', () => {
  const {act, player, room, tick, view} = setup(750);
  act(player,{type:'play',id:'penalty',color:'green'});
  expect(room.deadline).toBe(11_600);
  tick(1_500);
  expect(view().penalty).toBe(true);
  act(player,{type:'declare'});
  expect(view().vulnerable).toBeNull();
});
