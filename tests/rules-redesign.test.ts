import {randomUUID} from 'node:crypto';
import {it,expect} from 'vitest';
import {Store} from '../apps/server/src/store';
import {GameRooms,gameDriver} from '../apps/server/src/game-room';
import {renk,type RenkState} from '../packages/game-renk/src';
import {okey,type OkeyState} from '../packages/game-okey/src';
import type {GameId,QueueOptions,Card} from '../packages/shared/src';

function fixture(game:GameId,teams=false,options:Partial<QueueOptions>={}){
 let now=100_000;
 const store=new Store(),rooms=new GameRooms(store,()=>now,60_000,{renk:gameDriver(renk),okey:gameDriver(okey)});
 const players=Array.from({length:game==='okey'||teams?4:2},()=>randomUUID());
 for(const id of players){store.data.profiles[id]={id,nickname:'Synthetic',avatar:'owl',language:'en'};rooms.connect(id)}
 rooms.command(players[0],{type:'room.create',game,mode:teams?'teams':game==='okey'?'classic':'duel',chat:true,language:'en',...options});
 const room=rooms.roomFor(players[0])!;
 for(const id of players.slice(1))rooms.command(id,{type:'room.join',code:room.code!});
 rooms.command(players[0],{type:'room.start'});for(const id of players)rooms.command(id,{type:'room.ready'});
 return {store,rooms,room,players,tick:(ms:number)=>{now+=ms;rooms.tick()}};
}
it.each([0,7])('records final %s once, restores results on reconnect and publishes no hand transfer',rank=>{
 for(const teams of [false,true]){
  const f=fixture('renk',teams,{sevenZero:true}),actor=f.players[0],state=f.room.match!.state as RenkState;
  const card:Card={id:'final-card',color:'red',kind:'number',number:rank};
  state.turn=0;state.pending=null;state.color='red';state.hands[0]=[card];state.discards=[{...card,id:'top',number:5}];
  const action={type:'game.action' as const,roomId:f.room.id,version:f.room.match!.version,actionId:randomUUID(),action:{type:'play' as const,id:card.id}};
  f.rooms.command(actor,action);f.rooms.command(actor,action);
  expect(f.room.status).toBe('aftergame');
  expect(f.store.data.matchProgress?.[actor]?.currentWeek.games.renk?.played).toBe(1);
  const view=f.rooms.view(f.room,actor).board!;
  expect(view.result?.winners).toContain(actor);expect(view.move?.handTransfer).toBeUndefined();
  f.rooms.disconnect(actor);f.rooms.connect(actor);f.tick(2000);
  expect(f.store.data.matchProgress?.[actor]?.currentWeek.games.renk?.played).toBe(1);
  expect(f.rooms.view(f.room,actor).board?.result).toEqual(view.result);
 }
});
it('defaults new rooms to house rules, freezes rules at start and preserves explicit traditional options and legacy snapshots',()=>{
 for(const game of ['renk','okey'] as const){
  const custom=fixture(game),legacy=fixture(game,false,{...(game==='renk'?{stacking:false}:{circularSequences:false})});
  expect(custom.room[game==='renk'?'stacking':'circularSequences']).toBe(true);
  expect(legacy.room[game==='renk'?'stacking':'circularSequences']).toBe(false);
  const state=custom.room.match!.state as RenkState|OkeyState;
  custom.room.stacking=false;custom.room.circularSequences=false;
  expect('config' in state ? state.config.circularSequences : state.stacking).toBe(true);
  expect(()=>custom.rooms.command(custom.players[0],{type:'room.settings',roomId:custom.room.id,revision:custom.room.settingsRevision??0,options:{game,mode:'classic',chat:true,language:'en'}})).toThrow('unavailable');
  if(game==='renk')delete (legacy.room.match!.state as RenkState).stacking;else delete (legacy.room.match!.state as OkeyState).config.circularSequences;
  const recovered=new GameRooms(new Store(undefined,structuredClone({...legacy.store.data,rooms:[legacy.room]})),()=>100_000,60_000,{renk:gameDriver(renk),okey:gameDriver(okey)});
  const board=recovered.view(recovered.roomFor(legacy.players[0])!,legacy.players[0]).board!;
  expect(board.kind==='renk'?board.stacking:board.kind==='okey'?board.circularSequences:undefined).toBe(false);
 }
});

it('restores an accumulated two-player stack, rejects duplicate stacking commands and resolves the deadline once',()=>{
 const f=fixture('renk'),[a,b]=f.players,state=f.room.match!.state as RenkState;
 state.turn=0;state.pending=null;state.color='red';
 state.discards=[{id:'top',color:'red',kind:'number',number:5}];
 state.hands=[[{id:'two',color:'red',kind:'draw2'},{id:'a1',color:'blue',kind:'number',number:1},{id:'a2',color:'green',kind:'number',number:2}],
 [{id:'four',color:null,kind:'wild4'},{id:'b1',color:'blue',kind:'number',number:3},{id:'b2',color:'green',kind:'number',number:4}]];
 for(const [actor,id] of [[a,'two'],[b,'four']]){
  const action={type:'game.action' as const,roomId:f.room.id,version:f.room.match!.version,actionId:randomUUID(),action:{type:'play' as const,id,color:'red' as const}};
  f.rooms.command(actor,action);f.rooms.command(actor,action);
 }
 const view=f.rooms.view(f.room,a).board!;expect(view.kind==='renk' && view.penaltyCount).toBe(6);
 const saved=structuredClone({...f.store.data,rooms:[f.room]});
 const recovered=new GameRooms(new Store(undefined,saved),()=>100_000,60_000,{renk:gameDriver(renk)});
 recovered.connect(a);recovered.connect(b);
 const restored=recovered.view(recovered.roomFor(a)!,a).board!;
 expect(restored.kind==='renk' && restored.penaltyCount).toBe(6);
 const before=(f.room.match!.state as RenkState).hands[0].length;f.tick(60_000);
 const after=f.room.match!.state as RenkState;
 expect(after.pending).toBeNull();expect(after.hands[0]).toHaveLength(before+6);
 const version=f.room.match!.version;f.tick(1);expect(f.room.match!.version).toBe(version);
});
