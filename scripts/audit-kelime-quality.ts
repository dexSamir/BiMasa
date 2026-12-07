import {writeFile} from 'node:fs/promises';
import {kelimeQuestions,activeKelimeQuestions,supportsKelimePlayers} from '../packages/game-kelime/src/catalog';
import {curatedKelimeQuestions,curatedReviews,dailyCuratedQuestions} from '../packages/game-kelime/src/curated';
import {normalizeAnswer,kelime,type KelimeState} from '../packages/game-kelime/src/index';
import {freezeRarity,rarityOverrides} from '../packages/game-kelime/src/rarity';
function audit(questions:typeof kelimeQuestions){
 const conflicts:string[]=[],redundant:string[]=[];
 for(const q of questions){const owner=new Map<string,string>();for(const a of q.answers)for(const text of [a.text,...a.aliases]){const key=normalizeAnswer(text),old=owner.get(key);if(old){if(old!==a.id)conflicts.push(`${q.id}:${key}`);else redundant.push(`${q.id}:${key}`);}owner.set(key,a.id);}}
 const tiers=Object.values(freezeRarity(questions));return {questions:questions.length,canonicalAnswers:questions.reduce((n,q)=>n+q.answers.length,0),aliases:questions.reduce((n,q)=>n+q.answers.reduce((m,a)=>m+a.aliases.length,0),0),conflictingAliases:conflicts,redundantNormalizedAliases:redundant.length,rarity:Object.fromEntries(['common','uncommon','rare','legendary'].map(tier=>[tier,tiers.filter(t=>t===tier).length])),reviewedQuestions:questions.filter(q=>q.answers.some(a=>rarityOverrides[a.id])).length,difficulty:Object.fromEntries(['easy','medium','hard'].map(d=>[d,questions.filter(q=>q.difficulty===d).length])),eligible:Object.fromEntries([3,6,10].map(n=>[n,questions.filter(q=>supportsKelimePlayers(q,n)).length]))};
}
function random(seed:number){let value=seed;return (max:number)=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return Math.floor(value/4294967296*max)}}
const simulations=[];
for(const difficulty of ['easy','medium','hard'] as const)for(const count of [3,6,10])for(const strategy of ['uniform','tier-seeking'] as const){
 const totals:number[]=[],wins=Array(count).fill(0) as number[];let actions=0;
 for(let seed=1;seed<=20;seed++){
  const rng=random(seed),players=Array.from({length:count},(_,i)=>`p${i}`);
  let state:KelimeState=kelime.start({players,capacity:count,length:'quick',teams:false,kelime:{mode:'party',lives:2,turnSeconds:20,difficulty}},rng);
  while(!state.result){if(state.party!.roundResult){state=kelime.next(state,rng);continue;}
   const q=curatedKelimeQuestions.find(q=>q.id===state.questionId)!,available=q.answers.filter(a=>!state.used.some(u=>u.id===a.id));
   const order={common:10,uncommon:25,rare:50,legendary:100};if(strategy==='tier-seeking')available.sort((a,b)=>order[state.party!.rarity[b.id]!] - order[state.party!.rarity[a.id]!]);
   const a=available[strategy==='uniform'?rng(available.length):0]!;state=kelime.apply(state,state.turn,{type:'kelime.answer',text:a.text},rng);actions++;
  }
  totals.push(...Object.values(state.result.scores));for(const winner of state.result.winners)wins[players.indexOf(winner)]!++;
 }
 const sorted=totals.sort((a,b)=>a-b);simulations.push({difficulty,players:count,strategy,matches:20,actions,min:sorted[0],median:sorted[Math.floor(sorted.length/2)],max:sorted.at(-1),mean:Number((totals.reduce((a,b)=>a+b,0)/totals.length).toFixed(1)),seatWinCountsIncludingTies:wins});
}
const report={scope:'Deterministic synthetic answer-policy simulations, not human popularity or pacing evidence.',legacy:audit(kelimeQuestions),legacyActive:audit(activeKelimeQuestions),curated:audit(curatedKelimeQuestions),dailyEligible:dailyCuratedQuestions.length,reviews:curatedReviews.map(q=>({base:q.base,difficulty:q.difficulty,daily:q.daily,rationale:q.rationale,sources:q.sources??['editorial:bimasa-curated-1:2026-12-06']})),simulations};
if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(report,null,2));console.log(JSON.stringify({...report,reviews:undefined,simulations:simulations.map(s=>({...s,seatWinCountsIncludingTies:undefined}))},null,2));
