import {randomUUID} from 'node:crypto';
import {expect,it} from 'vitest';
import {Store} from '../apps/server/src/store';
import {SocialRooms} from '../apps/server/src/social';
import {gameDriver} from '../apps/server/src/game-room';
import {goygoy,type GoygoyState} from '../packages/game-goygoy/src/index';
import {kelime,type KelimeState} from '../packages/game-kelime/src/index';
import {allKelimeQuestions as kelimeQuestions} from '../packages/game-kelime/src/curated';
import type {GameAction} from '../packages/shared/src/index';

function fixture(game:'goygoy'|'kelime') {
 let now=100_000;const store=new Store(),rooms=new SocialRooms(store,()=>now,60000,{goygoy:gameDriver(goygoy),kelime:gameDriver(kelime)});
 const ids=Array.from({length:3},()=>randomUUID());
 for(const id of ids){store.data.profiles[id]={id,nickname:'Fixture player',avatar:'owl',language:'en'};rooms.connect(id);}
 rooms.command(ids[0]!,{type:'room.create',game,mode:'trio',capacity:3,chat:true,language:'en',length:'quick',...(game==='goygoy'?{goygoyMode:'writing' as const}:{kelime:{mode:'party' as const,lives:2,turnSeconds:20 as const,difficulty:'mixed' as const}})});
 const room=rooms.roomFor(ids[0]!)!;
 for(const id of ids.slice(1))rooms.command(id,{type:'room.join',code:room.code!});
 rooms.command(ids[0]!,{type:'room.start'});for(const id of ids)rooms.command(id,{type:'room.ready'});
 const action=(id:string,action:GameAction)=>rooms.command(id,{type:'game.action',roomId:room.id,version:room.match!.version,actionId:randomUUID(),action});
 function restrict(id:string){rooms.riskVerification=true;store.data.moderationActions.push(...[0,1].map(()=>({report:randomUUID(),player:id,action:'suspend',time:now-1})));}
 return {store,rooms,room,ids,action,restrict,advance(ms:number){now+=ms;},get now(){return now;}};
}

it('applies repeat-offender verification to captions and unrecognized jury text, preserving catalog answers',()=>{
 const caption=fixture('goygoy'),writer=caption.ids[0]!;caption.restrict(writer);
 expect(()=>caption.action(writer,{type:'goygoy.caption',text:'A friendly table caption'})).toThrow('social_verification_required');
 expect((caption.room.match!.state as GoygoyState).selections[writer]).toBeUndefined();
 caption.store.data.verifiedSocialProfiles={[writer]:true};expect(()=>caption.action(writer,{type:'goygoy.caption',text:'A friendly table caption'})).not.toThrow();
 const party=fixture('kelime'),state=party.room.match!.state as KelimeState;party.restrict(state.turn);
 expect(()=>party.action(state.turn,{type:'kelime.answer',text:'Unrecognized fixture answer'})).toThrow('social_verification_required');
 expect(state.party!.jury).toBeUndefined();
 const answer=kelimeQuestions.find(q=>q.id===state.questionId)!.answers[0]!;
 expect(()=>party.action(state.turn,{type:'kelime.answer',text:answer.aliases[0]??answer.text})).not.toThrow();
});

it('deduplicates caption reports within a match without suppressing new-match reports',()=>{
 const f=fixture('goygoy'),state=()=>f.room.match!.state as GoygoyState;
 const submit=(prefix:string)=>{for(const [i,id] of f.ids.entries())f.action(id,{type:'goygoy.caption',text:`${prefix} friendly caption ${i}`});};
 submit('First');const reporter=f.ids[0]!,card='r1-1',firstMatch=f.room.matchId;
 expect(f.rooms.command(reporter,{type:'goygoy.report',card})).toBe(true);
 expect(f.rooms.command(reporter,{type:'goygoy.report',card})).toBe(false);
 expect(f.store.data.reports[0]!.contentId).toBe(`${firstMatch}:${card}`);
 for(let round=1;round<=3;round++) {
  for(const id of f.ids)f.action(id,{type:'goygoy.favorite',entry:state().entries.find(e=>e.owner!==id)!.id});
  if(round<3){f.advance(5000);for(const id of f.ids)f.action(id,{type:'goygoy.ready'});submit('Later');}
 }
 expect(f.room.status).toBe('playing');expect(state().result).not.toBeNull();
 expect(()=>f.rooms.command(reporter,{type:'room.rematch'})).toThrow('rematch_unavailable');
 f.advance(f.rooms.view(f.room,reporter).resultReadyAt!-f.now);
 for(const id of f.ids)f.action(id,{type:'goygoy.ready'});
 f.rooms.tick();expect(f.room.status).toBe('aftergame');
 for(const id of f.ids)f.rooms.command(id,{type:'room.rematch'});
 expect(f.room.matchId).not.toBe(firstMatch);submit('New match');
 expect(f.rooms.command(reporter,{type:'goygoy.report',card})).toBe(true);
 expect(f.store.data.reports).toHaveLength(2);expect(f.store.data.reports[1]!.contentId).not.toBe(f.store.data.reports[0]!.contentId);
});
