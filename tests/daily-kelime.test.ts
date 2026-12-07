import {expect,it} from 'vitest';
import {answerDaily,dailyDate,dailyDefinition,dailyView,startDaily,type DailyKelimeData} from '../apps/server/src/daily-kelime';
import {allKelimeQuestions as kelimeQuestions} from '../packages/game-kelime/src/curated';
const now=Date.parse('2026-12-06T12:00:00Z');
const empty=():DailyKelimeData=>({definitions:{},attempts:{}});
it('uses Istanbul date boundaries and freezes the same seven questions for all players',()=>{
 expect(dailyDate(Date.parse('2026-12-06T20:59:59Z'))).toBe('2026-12-06');
 expect(dailyDate(Date.parse('2026-12-06T21:00:00Z'))).toBe('2026-12-07');
 expect(dailyDefinition('2026-12-06')).toEqual(dailyDefinition('2026-12-06'));
 const data=empty();startDaily(data,'a',now);startDaily(data,'b',now);
 expect(dailyView(data,'a',now).question).toEqual(dailyView(data,'b',now).question);
 expect(dailyView(data,'a',now).resetAt).toBe(Date.parse('2026-12-06T21:00:00Z'));
});
it('keeps authoritative deadlines and attempts through refresh and recovery',()=>{
 const data=empty();startDaily(data,'a',now);expect(startDaily(data,'a',now+5000)).toBe(false);
 expect(dailyView(data,'a',now+5000).deadline).toBe(now+25000);
 const recovered=JSON.parse(JSON.stringify(data)) as DailyKelimeData;
 const q=kelimeQuestions.find(q=>q.id===data.definitions[dailyDate(now)]!.plan[0])!;
 answerDaily(recovered,'a',now+25000,0,q.answers[0]!.text);
 expect(dailyView(recovered,'a',now+25000).results).toEqual([{tier:null,points:0}]);
 expect(answerDaily(recovered,'a',now+25001,0,q.answers[0]!.text)).toBe(false);
 expect(()=>answerDaily(recovered,'a',now,3,'')).toThrow('stale_state');
});
it('computes seven actual scores, conceals answers and future questions, and prevents replay',()=>{
 const data=empty();startDaily(data,'a',now);const definition=data.definitions[dailyDate(now)]!;
 let total=0;
 for(let index=0;index<7;index++) {
  const q=kelimeQuestions.find(q=>q.id===definition.plan[index])!,answer=q.answers[0]!;
  const view=dailyView(data,'a',now);
  expect(view.question).toEqual({text:q.text});
  expect(JSON.stringify(view)).not.toContain(answer.text);
  definition.rarity[answer.id]='rare';answerDaily(data,'a',now+index*1000,index,answer.aliases[0]??answer.text);total+=50;
 }
 const view=dailyView(data,'a',now+8000);expect(view).toMatchObject({complete:true,total,index:7,deadline:null});expect(view.question).toBeUndefined();
 expect(startDaily(data,'a',now+9000)).toBe(false);
 expect(()=>answerDaily(data,'a',now+9000,6,'another')).toThrow('no_game');
 expect(startDaily(data,'a',now+86400000)).toBe(true);
});
it('preserves already-frozen legacy daily plans after curated catalog rollout',()=>{
 const data=empty(),date=dailyDate(now),plan=['kamp-malzemeleri','plaj-esyalari','ev-elektronigi','kafe-siparisleri','okul-mekanlari','araba-parcalari','market-atistirmaliklari'];
 data.definitions[date]={plan,rarity:{}};startDaily(data,'legacy-player',now);
 expect(data.definitions[date]!.plan).toEqual(plan);const q=kelimeQuestions.find(q=>q.id===plan[0])!;
 answerDaily(data,'legacy-player',now,0,q.answers[0]!.text);expect(dailyView(data,'legacy-player',now).total).toBe(10);
 expect(data.definitions[date]!.plan[1]).toBe('plaj-esyalari');
});
