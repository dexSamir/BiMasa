import {randomUUID} from 'node:crypto';
import {expect,it} from 'vitest';
import {SocialRooms} from '../apps/server/src/social';
import {Store} from '../apps/server/src/store';
import {gameDriver} from '../apps/server/src/game-room';
import {kelime,type KelimeState} from '../packages/game-kelime/src/index';
import {goygoy,type GoygoyState} from '../packages/game-goygoy/src/index';
import {allKelimeQuestions as kelimeQuestions} from '../packages/game-kelime/src/curated';
import type {GameAction} from '../packages/shared/src/index';

function fixture(game:'kelime'|'goygoy'='kelime') {
 const deterministicKelime={...gameDriver(kelime),start:(config:Parameters<typeof kelime.start>[0])=>kelime.start(config,max=>max-1)};
 let now=100_000;const store=new Store(),rooms=new SocialRooms(store,()=>now,60_000,{kelime:deterministicKelime,goygoy:gameDriver(goygoy)});
 const players=Array.from({length:5},(_,i)=>{const id=randomUUID();store.data.profiles[id]={id,nickname:`Player ${i}`,avatar:'owl',language:'tr'};rooms.connect(id);return id;});
 const host=players[0]!;
 rooms.command(host,{type:'room.create',game,mode:'classic',capacity:4,chat:true,language:'tr',kelime:{mode:'party',lives:1,turnSeconds:20,difficulty:'mixed'}});
 const room=rooms.roomFor(host)!;
 for(const player of players.slice(1,3)) rooms.command(player,{type:'room.join',code:room.code!});
 rooms.command(host,{type:'room.start'});players.slice(0,3).forEach(player=>rooms.command(player,{type:'room.ready'}));
 const action=(player:string,action:GameAction,version=room.match!.version)=>rooms.command(player,{type:'game.action',roomId:room.id,version,actionId:randomUUID(),action});
 return {store,rooms,room,host,players,action,advance(ms:number){now+=ms;},get now(){return now;}};
}
// Each round is a finite two-pass schedule; readiness is a separate roster-wide step.
function readyPartyRound(f:ReturnType<typeof fixture>) {
 const before=f.room.match!.state as KelimeState;
 expect(before.party!.roundResult).not.toBeNull();
 const humans=f.room.players.filter(seat=>!seat.bot && !seat.pending && seat.connected);
 expect(humans.length).toBeGreaterThan(0);
 for(const [index,seat] of humans.entries()) {
  f.rooms.command(seat.id,{type:'room.next',ready:true});
  if(index<humans.length-1) expect((f.room.match!.state as KelimeState).round).toBe(before.round);
 }
 expect((f.room.match!.state as KelimeState).round).toBe(before.round+1);
}
function finishParty(f:ReturnType<typeof fixture>,play:(state:KelimeState)=>void) {
 const state=f.room.match!.state as KelimeState;
 const maxSteps=state.party!.plan.length*(2*f.room.capacity+1);
 let actions=0;
 for(let step=0;step<maxSteps && f.room.status==='playing';step++) {
  const version=f.room.match!.version;
  const current=f.room.match!.state as KelimeState;
  if(current.party!.roundResult) readyPartyRound(f);
  else {play(current);actions++;}
  expect(f.room.match!.version).toBeGreaterThan(version);
 }
 expect(f.room.status).toBe('aftergame');
 expect((f.room.match!.state as KelimeState).result).not.toBeNull();
 return actions;
}
it('preserves authoritative progressive timers while predictions and jury votes do not extend them',()=>{
 const f=fixture(),state=()=>f.room.match!.state as KelimeState;
 expect(f.room.deadline).toBe(f.now+12000);
 const first=state().turn;f.action(first,{type:'kelime.skip'});const deadline=f.room.deadline;
 f.action(first,{type:'kelime.predict',tier:'common'});expect(f.room.deadline).toBe(deadline);
 const submitter=state().turn;f.advance(500);f.action(submitter,{type:'kelime.answer',text:'a plausible original answer'});
 const juryDeadline=f.room.deadline;expect(juryDeadline).toBe(f.now+5000);
 const voters=state().party!.jury!.eligible,version=f.room.match!.version;
 f.advance(1000);f.action(voters[0]!,{type:'kelime.jury',approve:true},version);expect(f.room.deadline).toBe(juryDeadline);
 f.action(voters[1]!,{type:'kelime.jury',approve:true},version);expect(state().used[0]).toMatchObject({points:50,jury:true});
 expect(f.room.deadline).toBe(f.now+12000);
});
it('rejects jury timeouts without resetting the original answer deadline and restores snapshots',()=>{
 const f=fixture(),state=()=>f.room.match!.state as KelimeState;
 const deadline=f.room.deadline;f.action(state().turn,{type:'kelime.answer',text:'an unrecognized answer'});
 const saved=structuredClone({...f.store.data,rooms:[f.room]});
 const recovered=new SocialRooms(new Store(undefined,saved),()=>f.now,60000,{kelime:gameDriver(kelime)});
 expect(recovered.roomFor(f.host)!.deadline).toBe(f.room.deadline);
 f.advance(5000);f.rooms.tick();expect(state().party!.jury).toBeUndefined();expect(f.room.deadline).toBe(deadline);
});
it('reserves an authorized late join, conceals hidden data, and admits at the next round with zero points',()=>{
 const f=fixture(),newcomer=f.players[3]!;
 f.rooms.command(newcomer,{type:'room.join',code:f.room.code!,inviteRoom:f.room.id});
 expect(f.room.players.find(p=>p.id===newcomer)?.pending).toBe(true);
 const view=f.rooms.view(f.room,newcomer);expect(view.board!.legal).toEqual([]);expect(JSON.stringify(view)).not.toContain('rarity');
 expect(()=>f.action(newcomer,{type:'kelime.skip'})).toThrow('round_in_progress');
 expect(()=>f.rooms.command(f.players[4]!,{type:'room.join',code:f.room.code!})).toThrow('room_full');
 let state=f.room.match!.state as KelimeState;
 f.action(state.turn,{type:'kelime.skip'});state=f.room.match!.state as KelimeState;f.action(state.turn,{type:'kelime.skip'});
 readyPartyRound(f);state=f.room.match!.state as KelimeState;
 expect(f.room.players.find(p=>p.id===newcomer)?.pending).toBeUndefined();expect(state.players).toContain(newcomer);expect(state.party!.points[newcomer]).toBe(0);expect(state.lives[newcomer]).toBe(1);expect(f.room.partialParticipation).toBe(true);
 finishParty(f,current=>f.action(current.turn,{type:'kelime.skip'}));
 expect(f.store.data.statistics??{}).toEqual({});
 for(const seat of f.room.players)f.rooms.command(seat.id,{type:'room.rematch'});
 expect(f.room.status).toBe('playing');expect(f.room.partialParticipation).toBeUndefined();
});
it('does not interrupt a match when a pending guest leaves, and enforces blocks',()=>{
 const f=fixture(),newcomer=f.players[3]!;
 f.store.data.blocks[newcomer]=[f.host];expect(()=>f.rooms.command(newcomer,{type:'room.join',code:f.room.code!})).toThrow('room_not_found');
 f.store.data.blocks[newcomer]=[];f.rooms.command(newcomer,{type:'room.join',code:f.room.code!});f.rooms.leave(newcomer);expect(f.room.status).toBe('playing');
});
it('moderates party jury text before disclosure and keeps hidden future questions server-only',()=>{
 const f=fixture();const state=f.room.match!.state as KelimeState;
 expect(()=>f.action(state.turn,{type:'kelime.answer',text:'https://example.com'})).toThrow('message_links');
 f.advance(500);expect(()=>f.action(state.turn,{type:'kelime.answer',text:'fuck'})).toThrow('invalid_payload');
 const q=kelimeQuestions.find(q=>q.id===state.questionId)!;
 f.advance(500);f.action(state.turn,{type:'kelime.answer',text:q.answers[0]!.text});
 const payload=JSON.stringify(f.rooms.view(f.room,f.host));expect(payload).not.toContain('aliases');expect(payload).not.toContain('plan');
});
it('records a completed tied Parti match as draws, without granting win achievements',()=>{
 const f=fixture();
 const turn=finishParty(f,state=>{
  // Balanced answer-only rounds give every player the same total score.
  const question=kelimeQuestions.find(q=>q.id===state.questionId)!;
  const answer=question.answers.find(a=>!state.used.some(u=>u.id===a.id) && (state.party!.rarity[a.id]??'common')==='common')!;
  expect(answer).toBeDefined();
  f.action(state.turn,{type:'kelime.answer',text:answer.text});
 });
 expect(turn).toBe(30);
 expect((f.room.match!.state as KelimeState).result?.reason).toBe('draw');
 for(const id of f.players.slice(0,3))expect(f.store.data.statistics?.[id]?.kelime).toMatchObject({played:1,wins:0,draws:1});
});
it('uses connected humans for Goygoy readiness, enforces the minimum, and handles late joins',()=>{
 const f=fixture('goygoy'),state=()=>f.room.match!.state as GoygoyState,newcomer=f.players[3]!;
 f.rooms.command(newcomer,{type:'room.join',code:f.room.code!});
 for(const player of f.players.slice(0,3))f.action(player,{type:'goygoy.submit',card:state().hands[player]![0]!});
 for(const player of f.players.slice(0,3))f.action(player,{type:'goygoy.favorite',entry:state().entries.find(e=>e.owner!==player)!.id});
 expect(state().phase).toBe('results');const deadline=f.room.deadline;
 expect(()=>f.action(f.host,{type:'goygoy.ready'})).toThrow('goygoy_phase');
 f.advance(5000);f.action(f.host,{type:'goygoy.ready'});f.action(f.players[1]!,{type:'goygoy.ready'});f.rooms.disconnect(f.players[2]!);f.rooms.tick();
 expect(state().phase).toBe('selection');expect(state().players).toContain(newcomer);expect(state().hands[newcomer]).toHaveLength(7);expect(state().points[newcomer]).toBe(0);expect(f.room.deadline).not.toBe(deadline);
});
