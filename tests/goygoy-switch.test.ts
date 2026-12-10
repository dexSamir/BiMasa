import {randomUUID} from 'node:crypto';
import {describe, expect, it} from 'vitest';
import {gameDriver} from '../apps/server/src/game-room';
import {SocialRooms} from '../apps/server/src/social';
import {Store} from '../apps/server/src/store';
import {ordinaryRenkStart} from './renk-fixture';
import {goygoyFixture as goygoy} from './goygoy-fixture';
import {createOkeyTiles, okey, type OkeyState} from '../packages/game-okey/src';
import {renk, type RenkState} from '../packages/game-renk/src';

function completedTable(game: 'renk' | 'okey', capacity: number) {
  const store = new Store();
  const rooms = new SocialRooms(store, Date.now, undefined, {
    renk:{...gameDriver(renk),start:ordinaryRenkStart}, okey:gameDriver(okey), goygoy:gameDriver(goygoy),
  });
  const players = Array.from({length:capacity}, (_, index) => {
    const id = randomUUID();
    store.data.profiles[id] = {id, nickname:`Player ${index + 1}`, avatar:'owl', language:'en'};
    rooms.connect(id);
    return id;
  });
  const host = players[0]!;
  rooms.command(host, {type:'room.create',game,mode:'classic',capacity,length:'quick',chat:true,language:'en'});
  const room = rooms.roomFor(host)!;
  for (const player of players.slice(1)) rooms.command(player, {type:'room.join',code:room.code!});
  rooms.command(host, {type:'room.start'});
  for (const player of players) rooms.command(player, {type:'room.ready'});
  rooms.command(host, {type:'chat.send',text:'Let’s play another game at this table.'});
  const match = room.match!;
  const move = {type:'game.action',roomId:room.id,actionId:randomUUID(),version:match.version} as const;

  // Put the live room one legal move from a short match's end.
  if (game === 'renk') {
    const state = match.state as RenkState;
    const winner = state.players[state.turn]!;
    const card = {id:'last-card',kind:'number',color:'red',number:5} as const;
    match.state = {...state,color:card.color,hands:state.hands.map((hand, index) => index === state.turn ? [card] : hand)} satisfies RenkState;
    rooms.command(winner, {...move,action:{type:'play',id:card.id}});
  } else {
    const state = match.state as OkeyState;
    const winner = state.config.players[state.turn]!;
    const tiles = createOkeyTiles();
    const indicator = tiles.find(tile => tile.color === 'red' && tile.number === 13)!;
    if (indicator.color === null) throw new Error('Fixture indicator must be numbered');
    const pairs = tiles.filter(tile => tile.color === 'yellow' && tile.number <= 7);
    const discard = tiles.find(tile => tile.color === 'black' && tile.number === 10)!;
    match.state = {...state,indicator,hands:{...state.hands,[winner]:[...pairs,discard]},indicatorEligible:[]} satisfies OkeyState;
    rooms.command(winner, {...move,action:{type:'finish',id:discard.id}});
  }

  if (game === 'okey') for(const id of players) rooms.command(id, {type:'room.next'});
  expect(rooms.view(room,host)).toMatchObject({status:'aftergame',board:{kind:game,result:{reason:'finish'}}});
  return {rooms, room, players, host};
}

describe('switching a completed table to Goygoy', () => {
  it.each([['renk',8],['okey',4]] as const)('preserves all players and chat when %s players agree to switch', (game, capacity) => {
    const {rooms, room, players, host} = completedTable(game, capacity);
    const before = rooms.view(room,host);
    const matchId = room.matchId;
    expect(before.switchGames).toContain('goygoy');
    rooms.command(host, {type:'room.switch',game:'goygoy'});
    const poll = rooms.view(room,host).switchPollUntil!;
    for (const player of players.slice(1,-1)) rooms.command(player, {type:'room.switch',game:'goygoy',poll});
    expect(rooms.view(room,host)).toMatchObject({status:'aftergame',game,switchPollGame:'goygoy'});
    rooms.command(players.at(-1)!, {type:'room.switch',game:'goygoy',poll});

    const waiting = rooms.view(room,host);
    expect(waiting).toMatchObject({id:before.id,code:before.code,host,game:'goygoy',status:'waiting',capacity,chat:true,board:null});
    expect(waiting.players.map(player => ({id:player.id,ready:player.ready}))).toEqual(players.map(id => ({id,ready:false})));
    expect(waiting.messages).toEqual(before.messages);
    for (const player of players) expect(rooms.roomFor(player)?.id).toBe(before.id);

    rooms.command(host,{type:'room.start'});
    for (const player of players) rooms.command(player,{type:'room.ready'});
    const started = rooms.view(room,host);
    expect(started).toMatchObject({id:before.id,game:'goygoy',status:'playing',board:{kind:'goygoy',phase:'selection'}});
    expect(started.board?.hand).toHaveLength(7);
    expect(started.board!.version).toBeGreaterThan(before.board!.version);
    expect(room.matchId).not.toBe(matchId);
    expect(started.messages).toEqual(before.messages);
  });

  it('rejects switching a completed nine-human UNO table without altering the room', () => {
    const {rooms, room, host} = completedTable('renk', 9);
    const before = rooms.view(room,host);
    expect(before.switchGames).not.toContain('goygoy');
    expect(() => rooms.command(host, {type:'room.switch',game:'goygoy'})).toThrow('rematch_unavailable');
    expect(rooms.view(room,host)).toEqual(before);
  });
});

it('projects only the public situation and phase to a consented Goygoy spectator', () => {
  const {rooms, room, players, host} = completedTable('okey',4);
  const watcher = randomUUID();
  rooms.store.data.profiles[watcher] = {id:watcher,nickname:'Watcher',avatar:'owl',language:'en'};
  rooms.store.data.friends[watcher] = [host];
  rooms.store.data.friends[host] = [watcher];
  rooms.connect(watcher);
  rooms.command(host,{type:'room.switch',game:'goygoy'});
  const poll = room.switchPollUntil!;
  for (const player of players.slice(1)) rooms.command(player,{type:'room.switch',game:'goygoy',poll});
  rooms.command(host,{type:'room.start'});
  for (const player of players) rooms.command(player,{type:'room.ready'});
  expect(rooms.spectatorView(watcher,host)).toBeUndefined();
  for (const player of players) {
    rooms.command(player,{type:'room.spectators',roomId:room.id,enabled:true});
    const board = rooms.view(room,player).board;
    if (board?.kind !== 'goygoy') throw new Error('Expected a Goygoy board');
    rooms.command(player,{type:'game.action',roomId:room.id,version:board.version,actionId:randomUUID(),
      action:{type:'goygoy.submit',card:board.hand[0]!.id}});
  }
  const publicView = rooms.spectatorView(watcher,host)!;
  expect(publicView).toMatchObject({game:'goygoy',turn:null,result:null,board:{phase:'voting'}});
  expect(Object.keys(publicView.board).sort()).toEqual(['phase','situation']);
  expect(publicView).not.toHaveProperty('lastMove');
  expect(JSON.stringify(publicView)).not.toContain('Let’s play another game at this table.');
  rooms.command(players[1]!,{type:'room.spectators',roomId:room.id,enabled:false});
  expect(rooms.spectatorView(watcher,host)).toBeUndefined();
});
