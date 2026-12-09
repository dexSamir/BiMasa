import {randomUUID} from 'node:crypto';
import {expect,it} from 'vitest';
import {isolatedNetwork} from './helpers/isolated-network';
import type {GameAction} from '../packages/shared/src/index';
import type {KelimeState} from '../packages/game-kelime/src/index';
import type {GoygoyState} from '../packages/game-goygoy/src/index';
import {allKelimeQuestions} from '../packages/game-kelime/src/curated';
it('runs independent fixture clients through a complete Parti match, retry, jury, reconnect and late admission',async()=>{
 const f=await isolatedNetwork(4,2);try{
  expect(await f.command(0,{type:'room.create',game:'kelime',mode:'classic',capacity:4,chat:true,language:'en',kelime:{mode:'party',lives:1,turnSeconds:20,difficulty:'mixed'}})).toEqual({ok:true});
  const room=f.rooms.roomFor(f.ids[0]!)!;
  for(const i of [1,2])expect((await f.command(i,{type:'room.join',code:room.code!})).ok).toBe(true);
  await f.command(0,{type:'room.start'});for(const i of [0,1,2])await f.command(i,{type:'room.ready'});
  const action=(seat:number,action:GameAction,id=randomUUID())=>({type:'game.action' as const,roomId:room.id,version:room.match!.version,actionId:id,action});
  let s=room.match!.state as KelimeState;const actor=f.ids.indexOf(s.turn),known=allKelimeQuestions.find(q=>q.id===s.questionId)!.answers[0]!;
  const move=action(actor,{type:'kelime.answer',text:known.text});expect((await f.command(actor,move)).ok).toBe(true);
  const before=room.match!.version;expect((await f.command(actor,move)).ok).toBe(true);expect(room.match!.version).toBe(before);
  s=room.match!.state as KelimeState;const submitter=f.ids.indexOf(s.turn);
  expect((await f.command(submitter,action(submitter,{type:'kelime.answer',text:'Friendly original fixture answer'}))).ok).toBe(true);
  const deadline=room.deadline;s=room.match!.state as KelimeState;const voters=s.party!.jury!.eligible;
  await f.command(f.ids.indexOf(voters[0]!),action(0,{type:'kelime.jury',approve:true}));expect(room.deadline).toBe(deadline);
  f.advance(5000);expect((room.match!.state as KelimeState).party!.jury).toBeUndefined();
  const originalDeadline=room.deadline;f.clients[2]!.disconnect();await f.connect(2);expect(room.deadline).toBe(originalDeadline);
  expect((await f.command(3,{type:'room.join',code:room.code!})).ok).toBe(true);expect(room.players.find(p=>p.id===f.ids[3])!.pending).toBe(true);
  let moves=0;
  while(room.status==='playing'&&moves++<80){s=room.match!.state as KelimeState;if(s.party!.roundResult){for(const seat of room.players.filter(p=>!p.pending&&!p.bot))await f.command(f.ids.indexOf(seat.id),{type:'room.next'});continue;}const seat=f.ids.indexOf(s.turn);expect((await f.command(seat,action(seat,{type:'kelime.skip'}))).ok).toBe(true);}
  expect(room.status).toBe('aftergame');expect((room.match!.state as KelimeState).result).toBeTruthy();
  expect(room.players.find(p=>p.id===f.ids[3])!.pending).toBeUndefined();expect(f.snapshot()!.rooms[0]!.status).toBe('aftergame');
  expect((await f.command(0,{type:'chat.send',text:'Good game, friends!'})).ok).toBe(true);expect(room.messages.at(-1)!.text).toBe('Good game, friends!');
  expect(f.views.get(1)!.room!.board!.result).toBeTruthy();
 }finally{await f.close()}
});
it('completes three caption rounds with moderation and readiness in the isolated transport',async()=>{
 const f=await isolatedNetwork(3);try{
  await f.command(0,{type:'room.create',game:'goygoy',goygoyMode:'writing',mode:'trio',capacity:3,chat:true,language:'en',length:'quick'});const room=f.rooms.roomFor(f.ids[0]!)!;
  for(const i of [1,2])await f.command(i,{type:'room.join',code:room.code!});await f.command(0,{type:'room.start'});for(const i of [0,1,2])await f.command(i,{type:'room.ready'});
  const action=(seat:number,action:GameAction)=>f.command(seat,{type:'game.action',roomId:room.id,version:room.match!.version,actionId:randomUUID(),action});
  expect((await action(0,{type:'goygoy.caption',text:'https://example.com'})).ok).toBe(false);
  for(let round=0;round<3;round++){
   for(let i=0;i<3;i++)expect((await action(i,{type:'goygoy.caption',text:`Friendly table caption ${i}`})).ok).toBe(true);
   for(let i=0;i<3;i++){const s=room.match!.state as GoygoyState;await action(i,{type:'goygoy.favorite',entry:s.entries.find(e=>e.owner!==f.ids[i])!.id});}
   if(round<2){expect((await action(0,{type:'goygoy.ready'})).ok).toBe(false);f.advance(5000);for(let i=0;i<3;i++)expect((await action(i,{type:'goygoy.ready'})).ok).toBe(true);}
  }
  expect((room.match!.state as GoygoyState).history).toHaveLength(3);expect(room.status).toBe('playing');f.advance(45000);expect(room.status).toBe('aftergame');
 }finally{await f.close()}
});
