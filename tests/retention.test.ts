import {randomUUID} from 'node:crypto';
import {describe, expect, it} from 'vitest';
import {Store} from '../apps/server/src/store';
import {SocialRooms} from '../apps/server/src/social';
import {gameDriver} from '../apps/server/src/game-room';
import {activityCalendar, activityView, recordMatchProgress} from '../apps/server/src/retention';
import {renk, type RenkState} from '../packages/game-renk/src';
import {okey, type OkeyState} from '../packages/game-okey/src';
import type {GameId, ProfileDetails} from '../packages/shared/src';

const profiles = ['Işık', 'Neşe', 'Gök', 'Deniz'].map(nickname => ({
  id:randomUUID(), nickname, avatar:'cat' as const, language:'tr' as const,
}));

function fixture(time: number, game: GameId = 'renk', bot = false) {
  const store = new Store();
  let now = time;
  const rooms = new SocialRooms(store, () => now, undefined, {renk:gameDriver(renk), okey:gameDriver(okey)});
  const ids = profiles.map(({id}) => id);
  for (const profile of profiles) {
    store.data.profiles[profile.id] = profile;
    rooms.connect(profile.id);
  }
  const [host] = ids;
  const capacity = game === 'okey' ? 4 : 2;
  const seats = ids.slice(0, capacity - Number(bot));
  rooms.command(host, {type:'room.create', game, mode:game === 'okey' ? 'classic' : 'duel', chat:true, language:'tr'});
  const room = rooms.roomFor(host)!;
  for (const id of seats.slice(1)) rooms.command(id, {type:'room.join', code:room.code!});
  if (bot) rooms.command(host, {type:'room.bot.add'});
  rooms.command(host, {type:'room.start'});
  for (const id of seats) rooms.command(id, {type:'room.ready'});
  function finish() {
    const state = room.match!.state as RenkState;
    const turn = state.players.indexOf(host);
    const card = {id:'winner-card', kind:'number', color:'red', number:5} as const;
    room.match!.state = {...state, turn, color:'red', drawn:null, pending:null,
      hands:state.hands.map((hand, index) => index === turn ? [card] : hand)} satisfies RenkState;
    const command = {type:'game.action', action:{type:'play', id:card.id}, roomId:room.id,
      actionId:randomUUID(), version:room.match!.version} as const;
    rooms.command(host, command);
    rooms.command(host, command);
  }
  function friends(a: string, b: string) {
    (store.data.friends[a] ??= []).push(b);
    (store.data.friends[b] ??= []).push(a);
  }
  return {rooms, room, ids, store, finish, friends, setNow:(value: number) => { now = value; }, get time() { return now; }};
}

describe('Daily Table and weekly results', () => {
  const sunday = Date.parse('2026-11-29T20:59:59.999Z');
  const monday = sunday + 1;

  it('rolls over both periods at Istanbul midnight on Monday', () => {
    const before = activityCalendar(sunday);
    const after = activityCalendar(monday);
    expect(before.resetAt).toBe(monday);
    expect(after.day).toBe(before.day + 1);
    expect(after.week).toBe(before.week + 7);
    expect(activityView(new Store().data, monday).weekly.start).toBe(monday);
    expect(after.task).not.toBe(before.task);
  });

  it('counts the actual completed human result and rematch only once, and projects opt-in rankings', () => {
    const f = fixture(monday);
    const [host, guest, other] = f.ids;
    f.friends(host, guest);
    f.friends(host, other);
    const details: ProfileDetails = {bio:'', interests:[], favorites:[], preferredLanguages:[], tone:'forest', share:true, weeklyRanking:true};
    f.store.data.profileDetails = {[host]:details, [guest]:details, [other]:{...details, weeklyRanking:false}};
    f.store.data.statistics = {[host]:{renk:{played:10,wins:4}}};
    expect(activityView(f.store.data, f.time, host).weekly.rows).toEqual([]);
    expect(f.rooms.profileView(guest, host).recentStats).toBeUndefined();
    f.finish();
    expect(f.store.data.statistics[host]?.renk).toEqual({played:11,wins:5});
    expect(f.rooms.profileView(guest, host).recentStats).toMatchObject({friendMatches:1, rematches:0, lastMatch:{game:'renk', result:'win'}});
    expect(f.rooms.profileView(guest, host).details?.weeklyRanking).toBeUndefined();
    expect(activityView(f.store.data, f.time, host).weekly.rows.map(({player}) => player.id)).toEqual([host, guest]);
    expect(activityView(f.store.data, f.time, other).weekly.enabled).toBe(false);
    f.rooms.command(host, {type:'room.rematch'});
    f.rooms.command(guest, {type:'room.rematch'});
    f.finish();
    expect(f.rooms.profileView(host, host).recentStats).toMatchObject({friendMatches:2, rematches:1});
    const after = activityView(f.store.data, f.time, host);
    const restored = new Store(undefined, structuredClone(f.store.data));
    expect(activityView(restored.data, f.time, host)).toEqual(after);
    const expected = after.daily.task !== 'okey';
    expect(after.daily.completed).toBe(expected);
    f.store.data.profileDetails[guest] = {...details, weeklyRanking:false};
    expect(activityView(f.store.data, f.time, host).weekly.rows.map(({player}) => player.id)).toEqual([host]);
    f.setNow(monday + 7 * 86_400_000);
    expect(activityView(f.store.data, f.time, host)).toMatchObject({daily:{completed:false}, weekly:{rows:[]}});
  });

  it('keeps older outcomes unknown and records draws, losses and the current streak', () => {
    const f = fixture(monday);
    const [host, guest] = f.ids;
    f.store.data.statistics = {[host]:{renk:{played:6,wins:2}}};
    f.finish();
    expect(f.rooms.profileView(host, host).recentStats?.winningStreak).toEqual({count:1,exact:false});
    recordMatchProgress(f.store.data, f.room, {winners:[], scores:{}, reason:'draw'}, monday + 1);
    expect(f.rooms.profileView(host, host).recentStats?.winningStreak).toEqual({count:0,exact:true});
    recordMatchProgress(f.store.data, f.room, {winners:[host], scores:{}, reason:'finish'}, monday + 2);
    expect(f.store.data.statistics[host]?.renk).toEqual({played:9,wins:4,draws:1});
    expect(f.store.data.statistics[guest]?.renk).toEqual({played:3,wins:0,draws:1,losses:2});
    expect(f.rooms.profileView(host, host).recentStats?.winningStreak).toEqual({count:1,exact:true});
  });

  it('excludes mixed tables and gives abandoned games no progress', () => {
    const mixed = fixture(monday, 'renk', true);
    mixed.finish();
    expect(mixed.store.data.matchProgress).toBeUndefined();
    const abandoned = fixture(monday);
    abandoned.rooms.command(abandoned.ids[1], {type:'room.leave'});
    expect(abandoned.store.data.matchProgress).toBeUndefined();
  });
});

describe('friend spectator projection', () => {
  it.each(['renk', 'okey'] as const)('requires all humans to consent and publishes only public %s data', game => {
    const f = fixture(Date.parse('2026-11-30T12:00:00Z'), game, game === 'okey');
    const [host, guest, third, watcher] = f.ids;
    f.friends(watcher, host);
    expect(f.rooms.spectatorView(watcher, host)).toBeUndefined();
    f.rooms.command(host, {type:'room.spectators', roomId:f.room.id, enabled:true});
    f.rooms.command(guest, {type:'room.spectators', roomId:f.room.id, enabled:true});
    if (game === 'okey') f.rooms.command(third, {type:'room.spectators', roomId:f.room.id, enabled:true});
    const view = f.rooms.spectatorView(watcher, host);
    expect(view).toMatchObject({game, turn:expect.any(String), players:expect.any(Array), board:expect.any(Object)});
    expect(f.rooms.profileView(watcher,host).watchable).toBe(true);
    expect(Object.keys(view!).sort()).toEqual(['board','game','players','result','turn'].sort());
    expect(Object.keys(view!.board).sort()).toEqual(game === 'renk' ? ['top'] : ['discards','indicator']);
    const privatePiece = f.rooms.view(f.room, host).board!.hand[0]!.id;
    expect(JSON.stringify(view)).not.toContain(privatePiece);
    for (const key of ['hand','stock','code','messages','legal','winningHand']) {
      expect(JSON.stringify(view)).not.toContain('"' + key + '"');
    }
    expect(() => f.rooms.command(watcher, {type:'room.spectators', roomId:f.room.id, enabled:true})).toThrow('no_room');
    expect(() => f.rooms.command(watcher, {type:'game.action', roomId:f.room.id, version:f.room.match!.version,
      action:{type:'draw'}, actionId:randomUUID()})).toThrow('no_room');
    if (game === 'okey') {
      const state = f.room.match!.state as OkeyState;
      const active = state.config.players[state.turn]!;
      if (f.room.players.find(seat => seat.id === active)?.bot) {
        f.room.match!.state = {...state, turn:0, stage:'draw'} satisfies OkeyState;
      }
      const turn = f.rooms.view(f.room, host).board!.turn;
      const board = f.rooms.view(f.room, turn).board!;
      const action = (move: {type:'draw'} | {type:'discard'; id:string}) => f.rooms.command(turn, {
        type:'game.action', roomId:f.room.id, version:f.room.match!.version, actionId:randomUUID(), action:move,
      });
      if (board.legal.includes('draw')) action({type:'draw'});
      const current = f.rooms.view(f.room, turn).board;
      if (current?.kind !== 'okey') throw new Error('Expected an Okey board');
      const tile = current.hand[0]!;
      action({type:'discard', id:tile.id});
      const result = f.rooms.spectatorView(watcher, host)!;
      expect(result.lastMove).toEqual({actor:turn, action:'discard'});
      expect(result.board).toMatchObject({discards:{[turn]:{color:tile.color, number:tile.number}}});
      expect(JSON.stringify(result)).not.toContain(tile.id);
    } else {
      f.finish();
      expect(f.rooms.spectatorView(watcher, host)).toMatchObject({result:{winners:[host], reason:'finish'}, turn:null});
    }
    f.rooms.command(guest, {type:'room.spectators', roomId:f.room.id, enabled:false});
    expect(f.rooms.spectatorView(watcher, host)).toBeUndefined();
    f.rooms.command(guest, {type:'room.spectators', roomId:f.room.id, enabled:true});
    f.store.data.blocks[guest] = [watcher];
    expect(f.rooms.spectatorView(watcher, host)).toBeUndefined();
  });
});

it('lists only public matchmaking summaries and grants spectate references only after unanimous consent', () => {
  const f = fixture(Date.parse('2026-11-30T12:00:00Z'));
  const [host, guest, stranger, watcher] = f.ids;
  f.friends(watcher, host);
  f.rooms.command(host, {type:'room.leave'});
  f.rooms.command(guest, {type:'room.leave'});
  const options = {game:'renk', mode:'duel', chat:true, language:'tr'} as const;
  f.rooms.command(host, {type:'queue.join', ...options});
  const table = f.rooms.roomFor(host)!;
  expect(f.rooms.publicTables()).toEqual([{id:table.id, game:'renk', capacity:2, hostName:f.store.data.profiles[host]!.nickname, humans:1, openSeats:1, status:'waiting'}]);
  f.rooms.command(guest, {type:'room.public.join', roomId:table.id});
  f.rooms.command(host, {type:'room.ready'});
  f.rooms.command(guest, {type:'room.ready'});
  f.rooms.command(host, {type:'room.spectators', roomId:table.id, enabled:true});
  expect(f.rooms.session(watcher).publicWatches).toBeUndefined();
  f.rooms.command(guest, {type:'room.spectators', roomId:table.id, enabled:true});
  expect(f.rooms.session(watcher).publicWatches).toEqual({[table.id]:host});
  expect(f.rooms.session(stranger).publicWatches).toBeUndefined();
  f.rooms.command(guest, {type:'room.spectators', roomId:table.id, enabled:false});
  expect(f.rooms.session(watcher).publicWatches).toBeUndefined();
});
