import {expect,it} from 'vitest';
import {kelimeQuestions,supportsKelimePlayers} from './catalog';
import {curatedKelimeQuestions,curatedReviews,dailyCuratedQuestions} from './curated';
import {normalizeAnswer} from './normalize';
import {freezeRarity} from './rarity';
import {kelime} from './index';
it('selects only reviewed questions in every difficulty and table size without mutating the legacy catalog',()=>{
 expect(kelimeQuestions).toHaveLength(563);expect(kelimeQuestions.reduce((n,q)=>n+q.answers.length,0)).toBe(19858);
 expect(curatedKelimeQuestions).toHaveLength(36);
 for(const difficulty of ['easy','medium','hard'] as const){expect(curatedKelimeQuestions.filter(q=>q.difficulty===difficulty)).toHaveLength(12);
  for(const count of [3,6,10]){const state=kelime.start({players:Array.from({length:count},(_,i)=>`p${i}`),capacity:count,length:'quick',teams:false,kelime:{mode:'party',lives:2,turnSeconds:20,difficulty}},()=>0);
   expect(state.party!.plan).toHaveLength(5);for(const id of state.party!.plan){const q=curatedKelimeQuestions.find(q=>q.id===id)!;expect(q.difficulty).toBe(difficulty);expect(supportsKelimePlayers(q,count)).toBe(true);}}
 }
});
it('has unique normalized answer ownership, no redundant aliases, and contextual tiers in every reviewed pool',()=>{
 for(const q of curatedKelimeQuestions){const seen=new Map<string,string>();for(const a of q.answers)for(const word of [a.text,...a.aliases]){const key=normalizeAnswer(word);expect(seen.has(key),`${q.id}: ${word}`).toBe(false);seen.set(key,a.id);}
  expect(new Set(Object.values(freezeRarity([q])))).toEqual(new Set(['common','uncommon','rare','legendary']));
 }
 expect(curatedReviews.every(q=>q.rationale.length>30)).toBe(true);
});
it('groups café coffee variants into one answer and rejects resubmission as another coffee type',()=>{
 const q=curatedKelimeQuestions.find(q=>q.id.endsWith('-kafe-siparisleri'))!,coffee=q.answers.find(a=>a.text==='Kahve')!;
 for(const text of ['Kahve','Türk kahvesi','Espresso','kapuçino'])expect([coffee.text,...coffee.aliases].some(a=>normalizeAnswer(a)===normalizeAnswer(text))).toBe(true);
 let state=kelime.start({players:['a','b','c'],length:'quick',teams:false,kelime:{mode:'party',lives:2,turnSeconds:20,difficulty:'easy'}},()=>0);state.questionId=q.id;
 state=kelime.apply(state,state.turn,{type:'kelime.answer',text:'Kahve'},()=>0);expect(state.used[0]!.id).toBe(coffee.id);
 expect(()=>kelime.apply(state,state.turn,{type:'kelime.answer',text:'Espresso'},()=>0)).toThrow('kelime_duplicate');
 expect(kelimeQuestions.find(q=>q.id==='kafe-siparisleri')!.answers.some(a=>a.text==='Türk kahvesi')).toBe(true);
});
it('excludes social phrase lists and subjective situations from new daily and party plans',()=>{
 expect(dailyCuratedQuestions.length).toBeGreaterThanOrEqual(7);
 expect(curatedKelimeQuestions.some(q=>q.id.includes('ilk-mesaj'))).toBe(false);
 expect(curatedKelimeQuestions.find(q=>q.id.endsWith('-party-bond-filmleri'))!.text).toContain('EON');
 expect(dailyCuratedQuestions.some(q=>q.id.endsWith('-party-bond-filmleri'))).toBe(false);
});
it('continues legacy Parti question IDs, frozen rarity and existing daily-compatible catalog lookups',()=>{
 let s=kelime.start({players:['a','b','c'],length:'quick',teams:false,kelime:{mode:'party',lives:2,turnSeconds:20,difficulty:'easy'}},()=>0);
 const old=kelimeQuestions.find(q=>q.id==='kamp-malzemeleri')!,answer=old.answers[0]!;
 s.questionId=old.id;s.party!.plan=Array(5).fill(old.id);s.party!.rarity=freezeRarity([old],{[answer.id]:'legendary'});
 s=kelime.apply(JSON.parse(JSON.stringify(s)),s.turn,{type:'kelime.answer',text:answer.text},()=>0);
 expect(s.used[0]).toMatchObject({points:100,tier:'legendary'});expect(kelime.project(s,'a',2).question.id).toBe(old.id);
});
