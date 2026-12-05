import {randomUUID} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {Rooms} from '../apps/server/src/rooms';
import {Store} from '../apps/server/src/store';
import {commandSchema} from '../apps/server/src/protocol';
import type {GameId,QueueOptions} from '../packages/shared/src';

function fixture() {
 let now=100_000;
 const store=new Store();const rooms=new Rooms(store,()=>now);
 const people=Array.from({length:4},()=>{const id=randomUUID();store.data.profiles[id]={id,nickname:'Player',avatar:'owl',language:'tr'};rooms.connect(id);return id;});
 const [a,b,c,d]=people as [string,string,string,string];
 const options=(game:GameId='renk',capacity=4):QueueOptions=>({game,capacity,mode:game==='goygoy'?'trio':'classic',chat:true,language:'tr'});
 return {rooms,store,a,b,c,d,options,advance:(ms:number)=>{now+=ms;}};
}
describe('practice live table discovery',()=>{
 it.each(['renk','okey','goygoy','kelime'] as const)('offers only joinable human public %s tables and safely transfers practice',game=>{
  const f=fixture();f.rooms.command(f.a,{type:'room.practice',...f.options()});
  const practice=f.rooms.roomFor(f.a)!;
  f.rooms.command(f.b,{type:'queue.join',...f.options(game)});
  const destination=f.rooms.roomFor(f.b)!;
  expect(f.rooms.session(f.a).liveTables?.map(t=>t.id)).toEqual([destination.id]);
  f.rooms.command(f.a,{type:'room.public.join',roomId:destination.id});
  expect(f.rooms.roomFor(f.a)?.id).toBe(destination.id);expect(f.rooms.rooms.has(practice.id)).toBe(false);
  expect(f.store.data.statistics ?? {}).toEqual({});
  // Duplicate join requests do not duplicate seats or abandon the destination.
  f.rooms.command(f.a,{type:'room.public.join',roomId:destination.id});
  expect(destination.players.filter(p=>p.id===f.a)).toHaveLength(1);
 });
 it('never leaks private, full, blocked, suspended, bot-only or expired rooms',()=>{
  const f=fixture();f.rooms.command(f.a,{type:'room.practice',...f.options()});
  f.rooms.command(f.b,{type:'room.create',...f.options()});expect(f.rooms.session(f.a).liveTables).toEqual([]);
  f.rooms.command(f.b,{type:'room.leave'});f.rooms.command(f.b,{type:'queue.join',...f.options()});
  const room=f.rooms.roomFor(f.b)!;
  f.store.data.blocks[f.a]=[f.b];expect(f.rooms.session(f.a).liveTables).toEqual([]);
  delete f.store.data.blocks[f.a];
  room.players[0]!.bot=true;expect(f.rooms.session(f.a).liveTables).toEqual([]);room.players[0]!.bot=false;
  room.capacity=1;expect(f.rooms.session(f.a).liveTables).toEqual([]);room.capacity=4;
  f.store.data.suspensions[f.a]={until:null,reason:'test',created:100_000};expect(f.rooms.session(f.a).liveTables).toEqual([]);delete f.store.data.suspensions[f.a];
  f.advance(30*60_000);expect(f.rooms.session(f.a).liveTables).toEqual([]);
 });
 it('retains practice and its state when joining fails; never interrupts a human match',()=>{
  const f=fixture();f.rooms.command(f.a,{type:'room.practice',...f.options()});const original=f.rooms.roomFor(f.a)!;
  expect(()=>f.rooms.command(f.a,{type:'room.public.join',roomId:randomUUID()})).toThrow('match_unavailable');
  expect(f.rooms.roomFor(f.a)).toBe(original);
  f.rooms.command(f.b,{type:'queue.join',...f.options()});const target=f.rooms.roomFor(f.b)!;
  f.store.data.blocks[f.b]=[f.a];expect(()=>f.rooms.command(f.a,{type:'room.public.join',roomId:target.id})).toThrow('match_unavailable');
  expect(f.rooms.roomFor(f.a)).toBe(original);delete f.store.data.blocks[f.b];
  f.rooms.command(f.a,{type:'room.leave'});f.rooms.command(f.a,{type:'room.create',...f.options()});
  expect(f.rooms.session(f.a).liveTables).toBeUndefined();
  expect(()=>f.rooms.command(f.a,{type:'room.public.join',roomId:target.id})).toThrow('already_in_room');
  f.rooms.roomFor(f.a)!.status='playing';
  expect(f.rooms.session(f.a).liveTables).toBeUndefined();
  expect(()=>f.rooms.command(f.a,{type:'room.public.join',roomId:target.id})).toThrow('already_in_room');
 });
 it('prioritizes the practiced game even outside the capped homepage lobby',()=>{
  const f=fixture();f.rooms.command(f.a,{type:'room.practice',...f.options('kelime')});
  f.rooms.command(f.b,{type:'queue.join',...f.options()});const template=f.rooms.roomFor(f.b)!;
  for(let i=0;i<12;i++) {const id=randomUUID();f.rooms.rooms.set(id,{...template,id});}
  f.rooms.command(f.c,{type:'queue.join',...f.options('kelime')});const desired=f.rooms.roomFor(f.c)!;
  expect(f.rooms.publicTables().map(t=>t.id)).not.toContain(desired.id);
  expect(f.rooms.session(f.a).liveTables?.[0]?.id).toBe(desired.id);
 });
});
describe('versioned waiting room settings',()=>{
 it.each(['renk','okey','goygoy','kelime'] as const)('applies existing %s options without changing the game or table',game=>{
  const f=fixture();f.rooms.command(f.a,{type:'room.create',...f.options(game)});const room=f.rooms.roomFor(f.a)!;
  const options={...f.options(game),...(game==='kelime'?{kelime:{lives:5,turnSeconds:30 as const,difficulty:'hard' as const}}:{length:'standard' as const}),...(game==='renk' && {sevenZero:true})};
  f.rooms.command(f.a,{type:'room.settings',roomId:room.id,revision:0,options});
  expect(f.rooms.view(room,f.a)).toMatchObject({id:room.id,game,...(game==='kelime'?{kelime:options.kelime}:{length:'standard'})});
  if(game==='renk')expect(room.sevenZero).toBe(true);
 });
 it('keeps classic and Seven-O matchmaking separate, including edits made while searching',()=>{
  const f=fixture();f.rooms.command(f.a,{type:'queue.join',...f.options('renk',2)});
  f.rooms.command(f.b,{type:'queue.join',...f.options('renk',2),sevenZero:true});
  expect(f.rooms.roomFor(f.a)?.id).not.toBe(f.rooms.roomFor(f.b)?.id);
  const room=f.rooms.roomFor(f.a)!;
  f.rooms.command(f.a,{type:'room.settings',roomId:room.id,revision:0,options:{...f.options('renk',2),sevenZero:true}});
  f.rooms.command(f.c,{type:'queue.join',...f.options('renk',2)});
  expect(f.rooms.roomFor(f.c)?.id).not.toBe(room.id);
 });
 it('preserves identity, humans, share code and chat while applying supported settings',()=>{
  const f=fixture();f.rooms.command(f.a,{type:'room.create',...f.options()});const room=f.rooms.roomFor(f.a)!;
  f.rooms.command(f.b,{type:'room.join',code:room.code!});
  const original={id:room.id,code:room.code,players:room.players.map(p=>p.id),messages:room.messages};
  const command={type:'room.settings' as const,roomId:room.id,revision:room.settingsRevision??0,options:{...f.options(),capacity:3,length:'standard' as const}};
  expect(commandSchema.safeParse(command).success).toBe(true);f.rooms.command(f.a,command);
  expect(room).toMatchObject({id:original.id,code:original.code,capacity:3,length:'standard'});
  expect(room.players.map(p=>p.id)).toEqual(original.players);expect(room.messages).toBe(original.messages);
  expect(f.rooms.view(room,f.b).settingsRevision).toBe(2);
  expect(()=>f.rooms.command(f.a,command)).toThrow('stale_state');
 });
 it('rejects unauthorized, obsolete, below-human capacity, wrong-game and midmatch changes',()=>{
  const f=fixture();f.rooms.command(f.a,{type:'room.create',...f.options()});const room=f.rooms.roomFor(f.a)!;
  const change=()=>({type:'room.settings' as const,roomId:room.id,revision:room.settingsRevision??0,options:f.options()});
  expect(()=>f.rooms.command(f.b,change())).toThrow('host_only');
  const stale=change();f.rooms.command(f.b,{type:'room.join',code:room.code!});expect(()=>f.rooms.command(f.a,stale)).toThrow('stale_state');
  f.rooms.command(f.c,{type:'room.join',code:room.code!});
  expect(()=>f.rooms.command(f.a,{...change(),options:f.options('renk',2)})).toThrow('room_full');
  expect(()=>f.rooms.command(f.a,{...change(),options:f.options('kelime')})).toThrow('game_mode');
  f.rooms.command(f.a,{type:'room.start'});expect(()=>f.rooms.command(f.a,change())).toThrow('unavailable');
 });
 it('trims only planned bots when reducing capacity and publishes increased public capacity',()=>{
  const f=fixture();f.rooms.command(f.a,{type:'queue.join',...f.options()});const room=f.rooms.roomFor(f.a)!;
  f.rooms.command(f.a,{type:'room.bot.fill'});
  f.rooms.command(f.a,{type:'room.settings',roomId:room.id,revision:room.settingsRevision??0,options:f.options('renk',2)});
  expect(room.players).toHaveLength(2);expect(room.players[0]!.id).toBe(f.a);
  f.rooms.command(f.a,{type:'room.bot.remove',bot:room.players[1]!.id});
  f.rooms.command(f.a,{type:'room.settings',roomId:room.id,revision:room.settingsRevision??0,options:f.options('renk',6)});
  expect(f.rooms.publicTables()[0]).toMatchObject({capacity:6,humans:1,openSeats:5});
 });
 it('keeps an explicitly edited public lobby identity through subsequent matchmaking ticks',()=>{
  const f=fixture();
  f.rooms.command(f.b,{type:'queue.join',...f.options(),chat:false});
  f.rooms.command(f.a,{type:'queue.join',...f.options()});
  const original=f.rooms.roomFor(f.a)!;
  f.advance(26_000);
  f.rooms.command(f.a,{type:'room.settings',roomId:original.id,revision:0,options:{...f.options(),chat:false}});
  f.rooms.tick();
  expect(f.rooms.rooms.has(original.id)).toBe(true);
  expect(f.rooms.roomFor(f.a)?.id).toBe(original.id);
  // New compatible arrivals can still fill that table without recreating it.
  f.rooms.command(f.c,{type:'room.public.join',roomId:original.id});
  expect(f.rooms.roomFor(f.c)?.id).toBe(original.id);
 });
});
