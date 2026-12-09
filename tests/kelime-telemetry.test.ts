import {expect,it} from 'vitest';
import {KelimeTelemetry} from '../apps/server/src/kelime-telemetry';
import {kelime} from '../packages/game-kelime/src/index';
import {allKelimeQuestions as kelimeQuestions} from '../packages/game-kelime/src/curated';
import {liveRarity,type RarityStatistics} from '../packages/game-kelime/src/rarity';
it('counts only still-available answer opportunities and buffers recoverable telemetry until flush',()=>{
 let state=kelime.start({players:['a','b','c'],length:'quick',teams:false,kelime:{mode:'party',lives:2,turnSeconds:20,difficulty:'mixed'}},()=>0);
 const telemetry=new KelimeTelemetry(),counts:RarityStatistics={};
 const first=kelimeQuestions.find(q=>q.id===state.questionId)!.answers[0]!;
 let before=kelime.project(state,'a',1);state=kelime.apply(state,state.turn,{type:'kelime.answer',text:first.text},()=>0);
 let after=kelime.project(state,'a',2);telemetry.record(before,after);expect(counts).toEqual({});expect(telemetry.flush(counts)).toBe(true);
 expect(counts[first.id]).toEqual({selected:1,opportunities:1});
 before=after;state=kelime.apply(state,state.turn,{type:'kelime.skip'},()=>0);after={...kelime.project(state,'a',3),move:{version:3,action:'kelime.skip'}};telemetry.record(before,after);telemetry.flush(counts);
 expect(counts[first.id]).toEqual({selected:1,opportunities:1});
 const second=kelimeQuestions.find(q=>q.id===state.questionId)!.answers[1]!;expect(counts[second.id]!.opportunities).toBe(2);
 expect(telemetry.flush(counts)).toBe(false);expect(liveRarity({unreviewed:{selected:0,opportunities:100}}).unreviewed).toBe('legendary');
});
it('buffers bounded question-level rejection evidence without retaining guesses or player IDs',()=>{
 const telemetry=new KelimeTelemetry(),counts:RarityStatistics={},feedback:import('../apps/server/src/kelime-telemetry').KelimeAnswerFeedback={};
 const question=kelimeQuestions[0].id;
 telemetry.reject(question,'unlisted');telemetry.reject(question,'duplicate');telemetry.reject(question,'jury');telemetry.reject('private arbitrary guess','unlisted');
 expect(feedback).toEqual({});expect(telemetry.flush(counts,feedback)).toBe(true);
 expect(feedback).toEqual({[question]:{unlisted:1,duplicate:1,jury:1}});
 expect(JSON.stringify(feedback)).not.toContain('private arbitrary guess');expect(telemetry.flush(counts,feedback)).toBe(false);
});
