import {randomUUID} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {SocialRooms} from '../apps/server/src/social';
import {gameDriver} from '../apps/server/src/game-room';
import {Store} from '../apps/server/src/store';
import {kelime,type KelimeState} from '../packages/game-kelime/src/index';
import {renk} from '../packages/game-renk/src';
import {commandSchema} from '../apps/server/src/protocol';
import type {GameAction,KelimeSettings} from '../packages/shared/src/index';

function fixture(count=4,settings:Partial<KelimeSettings>={}) {
 let now=100_000;
 const store=new Store();
 const rooms=new SocialRooms(store,()=>now,60_000,{kelime:gameDriver(kelime),renk:gameDriver(renk)});
 const players=Array.from({length:count},(_,i)=>{
  const id=randomUUID();store.data.profiles[id]={id,nickname:`Player ${i}`,avatar:'owl',language:'tr'};rooms.connect(id);return id;
 });
 const host=players[0]!;
 rooms.command(host,{type:'room.create',game:'kelime',mode:count===2?'duel':'classic',capacity:count,chat:true,language:'tr',kelime:{lives:3,turnSeconds:10,difficulty:'mixed',...settings}});
 const room=rooms.roomFor(host)!;
 for(const player of players.slice(1)) rooms.command(player,{type:'room.join',code:room.code!});
 rooms.command(host,{type:'room.start'});
 players.forEach(id=>rooms.command(id,{type:'room.ready'}));
 const move=(id:string,action:GameAction,version=room.match!.version,actionId=randomUUID())=>rooms.command(id,{type:'game.action',roomId:room.id,version,actionId,action});
 return {rooms,store,room,host,players,move,advance:(ms:number)=>{now+=ms;},get now(){return now;}};
}
describe('Kelime authoritative rooms',()=>{
 it.each([2,10])('creates %i-seat shared private game with hidden catalog',count=>{
  const f=fixture(count);expect(f.room.status).toBe('playing');
  expect(f.rooms.view(f.room,f.host).kelime).toEqual({lives:3,turnSeconds:10,difficulty:'mixed'});
  expect(f.rooms.view(f.room,f.host).board?.kind).toBe('kelime');
  expect(JSON.stringify(f.rooms.view(f.room,f.host))).not.toContain('aliases');
 });
 it('does not reset deadline on errors, reconnect, or restored snapshots',()=>{
  const f=fixture();const state=f.room.match!.state as KelimeState;const turn=state.turn;
  const deadline=f.room.deadline;
  expect(()=>f.move(turn,{type:'kelime.answer',text:'unrelated answer'})).toThrow('kelime_wrong');
  expect(f.room.deadline).toBe(deadline);expect(state.lives[turn]).toBe(3);
  expect(()=>f.move(turn,{type:'kelime.answer',text:'another unrelated answer'})).toThrow('rate_limit');
  f.rooms.disconnect(turn);f.advance(4000);f.rooms.connect(turn);
  expect(f.room.deadline).toBe(deadline);
  const restored=new SocialRooms(new Store(undefined,structuredClone({...f.store.data,rooms:[f.room]})),()=>f.now,60_000,{kelime:gameDriver(kelime)});
  restored.connect(turn);expect(restored.roomFor(turn)!.deadline).toBe(deadline);
  f.advance(6001);f.rooms.tick();
  expect((f.room.match!.state as KelimeState).lives[turn]).toBe(2);
  f.rooms.tick();expect((f.room.match!.state as KelimeState).lives[turn]).toBe(2);
 });
 it('times out disconnected players and rejects stale/repeated/foreign actions',()=>{
  const f=fixture();const state=f.room.match!.state as KelimeState;const turn=state.turn;
  const old=f.room.match!.version;const id=randomUUID();
  f.move(turn,{type:'kelime.skip'},old,id);
  expect(f.move(turn,{type:'kelime.skip'},old,id)).toBe(false);
  expect(()=>f.move(turn,{type:'kelime.skip'},old)).toThrow('stale_state');
  const current=(f.room.match!.state as KelimeState).turn;
  expect(()=>f.move(turn,{type:'kelime.skip'})).toThrow('not_your_turn');
  f.rooms.disconnect(current);f.advance(10_001);f.rooms.tick();
  expect((f.room.match!.state as KelimeState).lives[current]).toBe(2);
  expect(()=>f.move(randomUUID(),{type:'kelime.skip'})).toThrow('no_room');
 });
 it('records only completed all-human games and preserves chat on rematch and switch',()=>{
  const f=fixture(2,{lives:1});f.rooms.command(f.host,{type:'chat.send',text:'Merhaba masa'});
  const turn=(f.room.match!.state as KelimeState).turn;
  f.move(turn,{type:'kelime.skip'});
  expect(f.room.status).toBe('aftergame');
  const winner=f.players.find(id=>id!==turn)!;
  expect(f.store.data.statistics?.[winner]?.kelime).toMatchObject({played:1,wins:1});
  f.players.forEach(id=>f.rooms.command(id,{type:'room.rematch'}));
  expect(f.room.messages[0]!.text).toBe('Merhaba masa');
  f.move((f.room.match!.state as KelimeState).turn,{type:'kelime.skip'});
  f.rooms.command(f.host,{type:'room.switch',game:'renk'});
  const poll=f.room.switchPollUntil!;
  f.rooms.command(f.players[1]!,{type:'room.switch',game:'renk',poll});
  expect(f.room.game).toBe('renk');expect(f.room.messages[0]!.text).toBe('Merhaba masa');
 });
 it('forfeits departures without stopping survivors or awarding unverifiable stats',()=>{
  const f=fixture(3);const departed=(f.room.match!.state as KelimeState).turn;
  f.rooms.leave(departed);
  expect(f.room.status).toBe('playing');expect((f.room.match!.state as KelimeState).lives[departed]).toBe(0);
  const next=(f.room.match!.state as KelimeState).turn;f.rooms.leave(next);
  expect(f.room.status).toBe('aftergame');expect(f.store.data.statistics ?? {}).toEqual({});
 });
 it('keeps verified results for the original roster when an eliminated player leaves',()=>{
  const f=fixture(3,{lives:1});
  const eliminated=(f.room.match!.state as KelimeState).turn;
  f.move(eliminated,{type:'kelime.skip'});
  f.rooms.leave(eliminated);
  expect(f.room.kelimeForfeited).toBeUndefined();
  const loser=(f.room.match!.state as KelimeState).turn;
  f.move(loser,{type:'kelime.skip'});
  expect(f.room.status).toBe('aftergame');
  expect(f.room.completedResult!.players).toHaveLength(3);
  expect(f.store.data.statistics?.[eliminated]?.kelime).toMatchObject({played:1,losses:1});
  const winner=f.room.completedResult!.result.winners[0]!;
  expect(f.store.data.statistics?.[winner]?.kelime).toMatchObject({played:1,wins:1});
 });
 it('starts a fresh timer and version when the sole eligible player gets their second cycle',()=>{
  const f=fixture(2);f.move((f.room.match!.state as KelimeState).turn,{type:'kelime.skip'});
  const actor=(f.room.match!.state as KelimeState).turn;const version=f.room.match!.version;
  f.advance(2500);f.move(actor,kelime.bot(f.room.match!.state as KelimeState)!);
  expect((f.room.match!.state as KelimeState).turn).toBe(actor);
  expect((f.room.match!.state as KelimeState).cycle).toBe(2);
  expect(f.room.deadline).toBe(f.now+10_000);expect(f.room.match!.turnVersion).toBeGreaterThan(version);
  expect(()=>f.move(actor,{type:'kelime.skip'},version)).toThrow('stale_state');
 });
 it('cleans up simultaneous expired departures without a verified winner',()=>{
  const f=fixture(2);f.players.forEach(id=>f.rooms.disconnect(id));f.advance(60_001);f.rooms.tick();
  f.players.forEach(id=>expect(f.rooms.roomFor(id)).toBeUndefined());
  expect(f.rooms.rooms.size).toBe(0);expect(f.store.data.statistics ?? {}).toEqual({});
 });
 it('keeps spectators behind consent and exposes only public category answers',()=>{
  const f=fixture(2);const viewer=randomUUID();
  f.store.data.profiles[viewer]={id:viewer,nickname:'Viewer',avatar:'cat',language:'tr'};f.rooms.connect(viewer);
  f.store.data.friends[viewer]=[f.host];f.store.data.friends[f.host]=[viewer];
  expect(f.rooms.spectatorView(viewer,f.host)).toBeUndefined();
  f.players.forEach(id=>f.rooms.command(id,{type:'room.spectators',roomId:f.room.id,enabled:true}));
  const view=f.rooms.spectatorView(viewer,f.host)!;
  expect(view.board).toMatchObject({question:expect.any(String),cycle:1,used:[]});
  expect(JSON.stringify(view)).not.toMatch(/aliases|questionHistory|answers/);
  f.store.data.blocks[viewer]=[f.host];expect(f.rooms.spectatorView(viewer,f.host)).toBeUndefined();
 });
 it('matches public queues only when authoritative word settings agree',()=>{
  const f=fixture(2);f.players.forEach(id=>f.rooms.leave(id));
  const options={game:'kelime' as const,mode:'duel' as const,chat:true,language:'tr' as const};
  f.rooms.command(f.players[0]!,{type:'queue.join',...options,length:'standard',kelime:{lives:3,turnSeconds:10,difficulty:'mixed'}});
  f.rooms.command(f.players[1]!,{type:'queue.join',...options,kelime:{lives:2,turnSeconds:10,difficulty:'mixed'}});
  expect(f.rooms.roomFor(f.players[0]!)!.id).not.toBe(f.rooms.roomFor(f.players[1]!)!.id);
  f.rooms.command(f.players[1]!,{type:'queue.cancel'});
  f.rooms.command(f.players[1]!,{type:'queue.join',...options,kelime:{difficulty:'mixed',turnSeconds:10,lives:3}});
  expect(f.rooms.roomFor(f.players[0]!)!.id).toBe(f.rooms.roomFor(f.players[1]!)!.id);
 });
 it('excludes bot practice from verified statistics',()=>{
  let now=1000;const store=new Store();const rooms=new SocialRooms(store,()=>now,60_000,{kelime:gameDriver(kelime)});
  const host=randomUUID();store.data.profiles[host]={id:host,nickname:'Practice',avatar:'owl',language:'tr'};rooms.connect(host);
  rooms.command(host,{type:'room.practice',game:'kelime',mode:'duel',chat:false,language:'tr',kelime:{lives:1,turnSeconds:5,difficulty:'mixed'}});
  const room=rooms.roomFor(host)!;
  for(let i=0;i<20 && room.status==='playing';i++){now+=5001;rooms.tick();}
  expect(room.status).toBe('aftergame');expect(store.data.statistics ?? {}).toEqual({});
 });
 it('validates settings in both protocol and direct server callers',()=>{
  expect(commandSchema.safeParse({type:'room.create',game:'kelime',mode:'duel',chat:true,language:'tr',kelime:{lives:6,turnSeconds:7,difficulty:'mixed'}}).success).toBe(false);
  expect(()=>fixture(2,{lives:0})).toThrow('game_mode');
 });
});
