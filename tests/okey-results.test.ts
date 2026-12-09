import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { GameRooms, gameDriver } from '../apps/server/src/game-room';
import { Store } from '../apps/server/src/store';
import type { NumberedTile } from '../packages/game-okey/src/tiles';
import { createOkeyTiles, okey, type OkeyState } from '../packages/game-okey/src';
import type { OkeyView, TileColor } from '../packages/shared/src';

function fixture(length: 'quick' | 'standard' = 'quick') {
  let now = 10_000;
  const store = new Store();
  const ids = ['a', 'b', 'c', 'd'];
  const rooms = new GameRooms(store, () => now, undefined, { okey: gameDriver(okey) });
  for (const id of ids) {
    store.data.profiles[id] = { id, nickname: id, avatar: 'cat', language: 'tr' };
    rooms.connect(id);
  }
  rooms.command('a', { type: 'room.create', game: 'okey', mode: 'classic', length, language: 'tr', chat: true });
  const room = rooms.roomFor('a')!;
  for (const id of ids.slice(1)) rooms.command(id, { type: 'room.join', code: room.code! });
  rooms.command('a', { type: 'room.start' });
  for (const id of ids) rooms.command(id, { type: 'room.ready' });
  const tiles = createOkeyTiles();
  const tile = (color: TileColor, number: number, copy = 0) => tiles.filter((t): t is NumberedTile => t.color === color && t.number === number)[copy]!;
  const pairs = (['red', 'yellow'] as const).flatMap((color, index) =>
    (index ? [8, 10, 12] : [1, 2, 3, 6]).flatMap(n => [tile(color, n), tile(color, n, 1)]));
  const state = room.match!.state as OkeyState;
  room.match!.state = { ...state, indicator: tile('red', 4), turn: 0, stage: 'discard',
    hands: { ...state.hands, a: [...pairs, tile('red', 5)] }, indicatorEligible: [] } satisfies OkeyState;
  const view = (id = 'b') => rooms.view(room, id).board as OkeyView;
  const finish = { type: 'game.action', roomId: room.id, version: room.match!.version,
    actionId: randomUUID(), action: { type: 'finish', id: tile('red', 5).id } } as const;
  return { rooms, room, store, view, finish, tick: (elapsed: number) => { now += elapsed; return rooms.tick(); } };
}

describe('authoritative Okey result phase', () => {
  it('keeps the final hand visible, survives reconnect and records scores exactly once', () => {
    const f = fixture();
    expect(f.view().winningHand).toBeUndefined();
    expect(Object.keys(f.view().revealed!)).toEqual([]);
    f.rooms.command('a', f.finish);
    expect(f.room.status).toBe('playing');
    expect(f.view()).toMatchObject({ result: { winners: ['a'] }, winningHand: { kind: 'pairs', debit: 8 } });
    expect(f.view().winningHand?.groups).toHaveLength(7);
    expect(f.view().legal).toEqual([]);
    const result = structuredClone(f.view().winningHand);
    f.rooms.command('a', f.finish);
    expect(f.view().winningHand).toEqual(result);
    f.rooms.disconnect('b');
    f.rooms.connect('b');
    expect(f.view().winningHand).toEqual(result);
    expect(f.store.data.matchProgress?.a?.currentWeek.games.okey?.played).toBe(1);
    for (const id of ['a','b','c','d']) f.rooms.command(id, { type: 'room.next' });
    expect(f.room.status).toBe('aftergame');
    expect(f.view().winningHand).toEqual(result);
    expect(f.store.data.matchProgress?.a?.currentWeek.games.okey?.played).toBe(1);
    for (const id of ['a', 'b', 'c', 'd']) f.rooms.command(id, { type: 'room.rematch' });
    expect(f.room.status).toBe('playing');
    expect(f.view().winningHand).toBeUndefined();
  });

  it('leaves a minute to inspect final results and then enters Aftergame', () => {
    const f = fixture();
    f.rooms.command('a', f.finish);
    f.tick(59_999);
    expect(f.room.status).toBe('playing');
    f.tick(1);
    expect(f.room.status).toBe('aftergame');
    expect(f.view().result?.reason).toBe('finish');
  });

  it('preserves the completed result when a player leaves during inspection', () => {
    const f = fixture();
    f.rooms.command('a', f.finish);
    f.rooms.command('d', { type: 'room.leave' });
    expect(f.room.status).toBe('aftergame');
    expect(f.view().result?.reason).toBe('finish');
    expect(f.room.interrupted).not.toBe(true);
    expect(f.room.completedResult?.players).toHaveLength(4);
  });

  it('shows exhausted-stock results without revealing private hands', () => {
    const f = fixture();
    const state = f.room.match!.state as OkeyState;
    f.room.match!.state = { ...state, stock: [], stage: 'draw' } satisfies OkeyState;
    f.rooms.command('a', { ...f.finish, action: { type: 'draw' } });
    expect(f.room.status).toBe('playing');
    expect(f.view()).toMatchObject({ result: { reason: 'draw', winners: [] }, drawCause: 'empty_stock' });
    expect(f.view().winningHand).toBeUndefined();
    expect(Object.keys(f.view().revealed!)).toEqual([]);
    for (const id of ['a','b','c','d']) f.rooms.command(id, { type: 'room.next' });
    expect(f.room.status).toBe('aftergame');
  });

  it('shows every intermediate hand and deals the next round with cumulative scores', () => {
    const f = fixture('standard');
    f.rooms.command('a', f.finish);
    expect(f.view().result).toBeNull();
    const scores = f.view().scores;
    f.tick(59_999);
    expect(f.view().winningHand).toBeDefined();
    f.rooms.command('c', { type:'room.next', ready:true });
    f.rooms.command('c', { type:'room.next', ready:false });
    expect(f.room.rematch).toEqual([]);
    for (const id of ['a','b','c','d']) f.rooms.command(id, {type:'room.next',ready:true});
    expect(f.view()).toMatchObject({ round: 2, roundResult: null, scores });
    expect(f.view().winningHand).toBeUndefined();
  });
});
