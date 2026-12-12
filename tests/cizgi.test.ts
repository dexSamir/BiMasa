import {randomUUID} from 'node:crypto';
import {describe,it,expect} from 'vitest';
import {cizgi,entryView,advanceCizgi,assignedChain,cizgiDuration,cizgiPhase,type CizgiState} from '../packages/game-cizgi/src';
import {drawingSchema,drawingLimits,simplifyPoints} from '../packages/game-cizgi/src/drawing';
import {gameDriver} from '../apps/server/src/game-room';
import {Store} from '../apps/server/src/store';
import {SocialRooms} from '../apps/server/src/social';
import {releaseFeaturesFromEnv} from '../apps/server/src/release-features';
import {availableGames,type GameAction,type Drawing} from '../packages/shared/src';
import {commandSchema} from '../apps/server/src/protocol';
import {goygoyFixture} from './goygoy-fixture';
import type {GoygoyState} from '../packages/game-goygoy/src';
const drawing:Drawing={strokes:[{tool:'pencil',color:'#243c32',size:5,points:[[.2,.3],[.4,.6]]}]};
function action(state:CizgiState):GameAction{return state.step%2?{type:'cizgi.drawing',drawing,step:state.step}:{type:'cizgi.text',text:`Synthetic step ${state.step}`,step:state.step};}
function fixture(count=3,game:'cizgi'|'goygoy'='cizgi'){
 let now=100_000;const store=new Store(),rooms=new SocialRooms(store,()=>now,60_000,{cizgi:gameDriver(cizgi),goygoy:gameDriver(goygoyFixture)});
 const ids=Array.from({length:count},()=>randomUUID());for(const id of ids){store.data.profiles[id]={id,nickname:'Synthetic',avatar:'owl',language:'tr'};rooms.connect(id)}
 rooms.command(ids[0],{type:'room.create',game,mode:'classic',capacity:count,chat:true,language:'tr'});const room=rooms.roomFor(ids[0])!;
 for(const id of ids.slice(1))rooms.command(id,{type:'room.join',code:room.code!});rooms.command(ids[0],{type:'room.start'});for(const id of ids)rooms.command(id,{type:'room.ready'});
 const act=(id:string,action:GameAction,version=room.match!.version,actionId=randomUUID())=>rooms.command(id,{type:'game.action',roomId:room.id,version,actionId,action});
 return {ids,store,rooms,room,act,get now(){return now},tick:(ms:number)=>{now+=ms;rooms.tick()}};
}
describe('Çizgi Zinciri deterministic engine',()=>{
 it.each([3,10])('rotates %i chains once per player and reveals only the preceding entry',count=>{
  const players=Array.from({length:count},(_,i)=>`player-${i}`);let state=cizgi.start({players,length:'quick',teams:false},()=>0);players.reverse();expect(state.players[0]).toBe('player-0');
  while(cizgiPhase(state)!=='reveal'){
   const step=state.step;expect(cizgiPhase(state)).toBe(step===0?'write':step%2?'draw':'guess');
   expect(new Set(state.players.map(p=>assignedChain(state,p))).size).toBe(count);
   for(const p of state.players){const view=cizgi.project(state,p,1);expect(view.chains).toBeUndefined();expect(view.previous?.step).toBe(step>0?step-1:undefined);state=cizgi.apply(state,p,action(state),()=>0)}
   expect(state.step).toBe(step+1);
  }
  for(const chain of state.chains){expect(chain.entries).toHaveLength(count);expect(new Set(chain.entries.map(e=>e.player)).size).toBe(count);expect(chain.entries.map(e=>e.kind)).toEqual(Array.from({length:count},(_,i)=>i%2?'drawing':'text'));expect(chain.entries[0].player).toBe(chain.author)}
  expect(cizgi.project(state,state.players[0],100).chains).toEqual(state.chains.map((c,i)=>({author:c.author,entries:c.entries.map(e=>entryView(e,i))})));expect(cizgi.project(state,state.players[0],100).result?.winners).toEqual([]);
 });
 it('bounds drawings, rejects coordinates, colors, sizes, counts, excess points and malformed payloads',()=>{
  expect(drawingSchema.safeParse(drawing).success).toBe(true);
  for(const patch of [{color:'url(https://example.com)'},{size:0},{size:33},{points:[[NaN,.2]]},{points:[[2,0]]},{points:Array.from({length:181},()=>[.1,.2])}])expect(drawingSchema.safeParse({strokes:[{...drawing.strokes[0],...patch}]}).success).toBe(false);
  expect(drawingSchema.safeParse({strokes:Array.from({length:121},()=>drawing.strokes[0])}).success).toBe(false);
  expect(drawingSchema.safeParse({strokes:Array.from({length:20},()=>({...drawing.strokes[0],points:Array.from({length:180},()=>[.1,.2])}))}).success).toBe(false);
  expect(simplifyPoints(Array.from({length:4000},(_,i)=>[i/4000,.5]))).toHaveLength(drawingLimits.pointsPerStroke);
  expect(commandSchema.safeParse({type:'game.action',roomId:randomUUID(),version:1,actionId:randomUUID(),action:{type:'cizgi.drawing',step:0,drawing:{strokes:[],url:'private'}}}).success).toBe(false);
 });
 it('rejects outsider, duplicate submission, wrong phase and stale step',()=>{
  let state=cizgi.start({players:['a','b','c'],length:'quick',teams:false},()=>0);
  expect(()=>cizgi.project(state,'outsider',1)).toThrow('no_game');expect(()=>cizgi.apply(state,'outsider',action(state),()=>0)).toThrow('no_game');
  expect(()=>cizgi.apply(state,'a',{type:'cizgi.drawing',drawing,step:0},()=>0)).toThrow('invalid_action');
  state=cizgi.apply(state,'a',action(state),()=>0);expect(()=>cizgi.apply(state,'a',action(state),()=>0)).toThrow('already_submitted');
  state=advanceCizgi(state);expect(()=>cizgi.apply(state,'a',{type:'cizgi.text',text:'late',step:0},()=>0)).toThrow('stale_state');
 });
 it('has neutral deterministic timeout entries and three bounded pace presets',()=>{
  const state=cizgi.start({players:['a','b','c'],length:'standard',teams:false},()=>0);
  expect(advanceCizgi(state)).toEqual(advanceCizgi(state));expect(advanceCizgi(state).chains.every(c=>c.entries[0].fallback)).toBe(true);expect(cizgiDuration(state)).toBe(40_000);expect(cizgiDuration({...state,step:1})).toBe(75_000);expect(cizgiDuration({...state,step:2})).toBe(35_000);
 });
});
describe('Çizgi room lifecycle and privacy',()=>{
 it('uses phase versions for concurrent submissions, deduplicates commands, preserves deadlines and reconnects beyond ordinary grace',()=>{
  const f=fixture(),version=f.room.match!.version,deadline=f.room.deadline;const commandId=randomUUID();
  f.act(f.ids[0],action(f.room.match!.state as CizgiState),version,commandId);expect(f.act(f.ids[0],{type:'cizgi.text',text:'retry',step:0},version,commandId)).toBe(false);expect(f.room.deadline).toBe(deadline);
  f.act(f.ids[1],{type:'cizgi.text',text:'Synthetic B',step:0},version);f.act(f.ids[2],{type:'cizgi.text',text:'Synthetic C',step:0},version);expect((f.room.match!.state as CizgiState).step).toBe(1);
  expect(()=>f.act(f.ids[0],{type:'cizgi.text',text:'stale',step:0},version)).toThrow('stale_state');
  f.rooms.disconnect(f.ids[1]);f.tick(60_001);expect(f.room.status).toBe('playing');f.rooms.connect(f.ids[1]);expect(f.rooms.view(f.room,f.ids[1]).board).toMatchObject({kind:'cizgi',step:1});
  f.tick(15_000);expect((f.room.match!.state as CizgiState).step).toBe(2);
  const saved=structuredClone({...f.store.data,rooms:[f.room]});const recovered=new SocialRooms(new Store(undefined,saved),()=>f.now,60000,{cizgi:gameDriver(cizgi)});recovered.connect(f.ids[0]);expect(recovered.view(recovered.roomFor(f.ids[0])!,f.ids[0]).board).toMatchObject({kind:'cizgi',step:2});expect(recovered.roomFor(f.ids[0])!.deadline).toBe(f.room.deadline);
 });
 it('records completion without competitive outcomes, collects consent, reports scoped entries, respects blocks, and rematches',()=>{
  const f=fixture();while((f.room.match!.state as CizgiState).step<3){for(const id of f.ids)f.act(id,action(f.room.match!.state as CizgiState))}
  expect(f.room.status).toBe('playing');for(const id of f.ids){expect(f.store.data.statistics?.[id]?.cizgi).toEqual({played:1,wins:0});expect(f.store.data.matchProgress?.[id]?.currentWeek.games.cizgi).toBeUndefined();expect(f.store.data.matchProgress?.[id]?.summary.lastMatch.result).toBe('completed')}
  for(const id of f.ids)f.act(id,{type:'cizgi.consent',allowed:true});expect((f.rooms.view(f.room,f.ids[0]).board as import('../packages/shared/src').CizgiView).consent).toHaveLength(3);
  f.rooms.command(f.ids[0],{type:'cizgi.report',chain:0,step:1});f.rooms.command(f.ids[0],{type:'cizgi.report',chain:0,step:1});expect(f.store.data.reports).toHaveLength(1);expect(f.store.data.reports[0].evidence?.text).toContain('drawing');
  expect(()=>f.rooms.command(f.ids[0],{type:'cizgi.report',chain:9,step:9})).toThrow('invalid_action');
  f.store.data.blocks[f.ids[0]]=[f.ids[1]];const view=f.rooms.view(f.room,f.ids[0]).board as import('../packages/shared/src').CizgiView;expect(view.consent).not.toContain(f.ids[1]);expect(view.chains!.flatMap(c=>c.entries).filter(e=>e.player===f.ids[1]).every(e=>e.fallback)).toBe(true);delete f.store.data.blocks[f.ids[0]];
  f.act(f.ids[0],{type:'cizgi.revealReady',ready:true});f.act(f.ids[0],{type:'cizgi.revealReady',ready:false});expect(f.room.status).toBe('playing');for(const id of f.ids)f.act(id,{type:'cizgi.revealReady',ready:true});expect(f.room.status).toBe('aftergame');
  f.act(f.ids[0],{type:'cizgi.consent',allowed:false});expect((f.rooms.view(f.room,f.ids[0]).board as import('../packages/shared/src').CizgiView).consent).not.toContain(f.ids[0]);expect(()=>f.act(f.ids[0],{type:'cizgi.react',chain:0,reaction:'👏'})).toThrow('no_game');
  f.tick(1000);expect(f.store.data.statistics?.[f.ids[0]]?.cizgi?.played).toBe(1);const old=f.rooms.view(f.room,f.ids[0]).rackKey;for(const id of f.ids)f.rooms.command(id,{type:'room.rematch'});expect(f.room.status).toBe('playing');expect(f.rooms.view(f.room,f.ids[0]).rackKey).not.toBe(old);expect((f.room.match!.state as CizgiState).step).toBe(0);
 });
 it('never reports unseen chain content or exposes stories to spectators',()=>{
  const f=fixture();for(const id of f.ids)f.act(id,action(f.room.match!.state as CizgiState));
  expect(()=>f.rooms.command(f.ids[0],{type:'cizgi.report',chain:0,step:0})).toThrow('invalid_action');
  expect(f.rooms.spectatorView(f.ids[1],f.ids[0])).toBeUndefined();
 });
});
it('disables the entire Kelime product and keeps Çizgi off until acceptance',()=>{
 const defaults=releaseFeaturesFromEnv({NODE_ENV:'development'});expect(defaults.kelime).toBe(false);expect(defaults.cizgi).toBe(false);expect(availableGames(defaults)).toEqual(['goygoy','renk','okey']);
 const f=fixture();f.rooms.releaseFeatures=defaults;for(const game of ['kelime','cizgi'] as const)expect(()=>f.rooms.command(f.ids[0],{type:'queue.join',game,mode:'classic',chat:false,language:'tr'})).toThrow('feature_disabled');
 expect(f.rooms.view(f.room,f.ids[0]).board?.kind).toBe('cizgi');
});
it('Goygoy enables intermediate readiness at the exact final vote with no clock advancement and keeps final reveal gated',()=>{
 const f=fixture(3,'goygoy');let state=f.room.match!.state as GoygoyState;
 for(const id of f.ids)f.act(id,{type:'goygoy.submit',card:state.hands[id][0]});state=f.room.match!.state as GoygoyState;
 for(const id of f.ids)f.act(id,{type:'goygoy.favorite',entry:state.entries.find(e=>e.owner!==id)!.id});
 expect(f.rooms.view(f.room,f.ids[0]).resultReadyAt).toBeLessThanOrEqual(f.now);const scores=structuredClone((f.room.match!.state as GoygoyState).points);
 f.act(f.ids[0],{type:'goygoy.ready',ready:true});f.act(f.ids[0],{type:'goygoy.ready',ready:false});expect((f.room.match!.state as GoygoyState).points).toEqual(scores);
 for(const id of f.ids)f.act(id,{type:'goygoy.ready'});expect((f.room.match!.state as GoygoyState).phase).toBe('selection');expect((f.room.match!.state as GoygoyState).points).toEqual(scores);
});

it('keeps neutral fallback completion bounded with ten disconnected participants',()=>{
 const f=fixture(10);for(const id of f.ids)f.rooms.disconnect(id);
 for(let i=0;i<10;i++)f.tick(i===0?40_000:i%2?75_000:35_000);
 expect(f.room.status).toBe('aftergame');const state=f.room.match!.state as CizgiState;
 expect(state.chains).toHaveLength(10);expect(state.chains.every(c=>c.entries.length===10&&c.entries.every(e=>e.fallback))).toBe(true);
});

it('moves an idle reveal into existing room retention without requiring readiness forever',()=>{
 const f=fixture();while((f.room.match!.state as CizgiState).step<3)for(const id of f.ids)f.act(id,action(f.room.match!.state as CizgiState));
 f.tick(30*60_000);expect(f.room.status).toBe('aftergame');f.tick(30*60_000);expect(f.rooms.rooms.has(f.room.id)).toBe(false);
});

describe('private, server-authoritative draft checkpoints',()=>{
 const save=(f:ReturnType<typeof fixture>,seat:number,action:Extract<GameAction,{type:'cizgi.text'|'cizgi.drawing'}>,revision=1)=>f.rooms.command(f.ids[seat],{type:'cizgi.draft',roomId:f.room.id,matchId:f.room.matchId!,revision,action});
 const state=(f:ReturnType<typeof fixture>)=>f.room.match!.state as CizgiState;
 it('finalizes the latest sentence at the exact deadline without browser timers, and exposes only the author checkpoint',()=>{
  const f=fixture(),deadline=f.room.deadline;
  save(f,0,{type:'cizgi.text',text:'First',step:0});save(f,0,{type:'cizgi.text',text:'Latest',step:0},3);
  expect(save(f,0,{type:'cizgi.text',text:'Stale',step:0},2)).toBe(false);
  expect(save(f,0,{type:'cizgi.text',text:'Duplicate',step:0},3)).toBe(false);
  expect(f.room.deadline).toBe(deadline);expect(f.rooms.view(f.room,f.ids[0]).board).toMatchObject({draft:{revision:3,action:{text:'Latest'}}});
  expect(JSON.stringify(f.rooms.view(f.room,f.ids[1]))).not.toContain('Latest');
  f.tick(39_999);expect(state(f).step).toBe(0);f.tick(1);
  expect(state(f).chains[0].entries[0]).toMatchObject({kind:'text',text:'Latest',automatic:true});
  expect(state(f).chains[1].entries[0].fallback).toBe(true);expect(state(f).drafts).toBeUndefined();
  expect(f.rooms.view(f.room,f.ids[0]).board).toMatchObject({autoSubmitted:{step:0,kind:'text'}});
 });
 it('retains manual early submission and ignores later draft packets',()=>{
  const f=fixture();save(f,0,{type:'cizgi.text',text:'Draft',step:0});
  f.act(f.ids[0],{type:'cizgi.text',text:'Manual',step:0});
  expect(save(f,0,{type:'cizgi.text',text:'Late draft',step:0},2)).toBe(false);f.tick(40_000);
  expect(state(f).chains[0].entries[0]).toEqual({kind:'text',text:'Manual',player:f.ids[0],step:0});
 });
 it('makes simultaneous expiry and retrying manual commands idempotent',()=>{
  const f=fixture(),version=f.room.match!.version;save(f,0,{type:'cizgi.text',text:'Saved',step:0});f.tick(40_000);
  const submitted=structuredClone(state(f));
  expect(f.act(f.ids[0],{type:'cizgi.text',text:'Manual racing deadline',step:0},version)).toBe(false);
  expect(f.act(f.ids[0],{type:'cizgi.text',text:'Retry',step:0},version)).toBe(false);expect(state(f)).toEqual(submitted);
 });
 it('recovers a partial drawing across refresh, restart and disconnect, without extending its deadline',()=>{
  const f=fixture();f.tick(40_000);save(f,0,{type:'cizgi.drawing',drawing,step:1},4);
  const deadline=f.room.deadline;f.rooms.disconnect(f.ids[0]);
  const recovered=new SocialRooms(new Store(undefined,structuredClone({...f.store.data,rooms:[f.room]})),()=>f.now,60_000,{cizgi:gameDriver(cizgi)});
  recovered.connect(f.ids[0]);const room=recovered.roomFor(f.ids[0])!;
  expect(recovered.view(room,f.ids[0]).board).toMatchObject({draft:{revision:4,action:{drawing}}});expect(room.deadline).toBe(deadline);
  recovered.disconnect(f.ids[0]);f.tick(75_000);recovered.tick();
  const entry=(room.match!.state as CizgiState).chains[assignedChain({...state(f),step:1},f.ids[0])].entries[1];
  expect(entry).toMatchObject({kind:'drawing',drawing,automatic:true});
 });
 it('submits nonempty guess drafts and rejects old phase or match packets',()=>{
  const f=fixture();f.tick(40_000);f.tick(75_000);save(f,0,{type:'cizgi.text',text:'A guess',step:2});
  expect(save(f,0,{type:'cizgi.text',text:'Old sentence',step:0},9)).toBe(false);
  expect(()=>f.rooms.command(f.ids[0],{type:'cizgi.draft',roomId:f.room.id,matchId:randomUUID(),revision:10,action:{type:'cizgi.text',text:'Wrong match',step:2}})).toThrow('no_game');
  f.tick(35_000);expect(state(f).chains.flatMap(c=>c.entries).find(e=>e.player===f.ids[0]&&e.step===2)).toMatchObject({text:'A guess',automatic:true});
 });
 it.each(['text','drawing'] as const)('keeps cleared %s drafts neutral and prevents stale resurrection',kind=>{
  const f=fixture();if(kind==='drawing')f.tick(40_000);
  const step=state(f).step,full=kind==='text'?{type:'cizgi.text' as const,text:'Discarded',step}:{type:'cizgi.drawing' as const,drawing,step};
  save(f,0,full);save(f,0,kind==='text'?{type:'cizgi.text',text:'',step}:{type:'cizgi.drawing',drawing:{strokes:[]},step},3);
  expect(save(f,0,full,2)).toBe(false);f.tick(kind==='text'?40_000:75_000);
  expect(state(f).chains.flatMap(c=>c.entries).find(e=>e.player===f.ids[0]&&e.step===step)).toMatchObject({fallback:true});
 });
 it('keeps drawing authorization and the existing schema limits for checkpoints',()=>{
  const f=fixture();expect(()=>save(f,0,{type:'cizgi.drawing',drawing,step:0})).toThrow('invalid_action');
  const input={type:'cizgi.draft',roomId:f.room.id,matchId:f.room.matchId,revision:1,action:{type:'cizgi.drawing',step:1,drawing:{strokes:[{...drawing.strokes[0],color:'url(https://invalid)'}]}}};
  expect(commandSchema.safeParse(input).success).toBe(false);
  expect(()=>f.rooms.command(randomUUID(),{...input,action:{type:'cizgi.drawing',drawing,step:1}} as import('../packages/shared/src').Command)).toThrow();
 });
});
