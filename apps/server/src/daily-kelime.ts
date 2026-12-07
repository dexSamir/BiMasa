import {createHash} from 'node:crypto';
import {RuleError} from '../../../packages/game-core/src/index';
import {dailyCuratedQuestions,allKelimeQuestions as kelimeQuestions} from '../../../packages/game-kelime/src/curated';
import {normalizeAnswer} from '../../../packages/game-kelime/src/normalize';
import {freezeRarity,rarityPoints,liveRarity,type RarityStatistics} from '../../../packages/game-kelime/src/rarity';
import type {DailyKelimeView,RarityTier} from '../../../packages/shared/src/index';
import {activityCalendar} from './retention';

type Definition={plan:string[];rarity:Record<string,RarityTier>};
type Attempt={date:string;deadline:number;results:DailyKelimeView['results']};
export type DailyKelimeData={definitions:Record<string,Definition>;attempts:Record<string,Attempt>};
const questions=new Map(kelimeQuestions.map(q=>[q.id,q]));
export function dailyDate(now:number) {return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
export function dailyDefinition(date:string,statistics:RarityStatistics={}):Definition {
  // Stable sorting by content-derived day seed. Catalog revisions affect future
  // definitions only; the first request freezes the day's plan in durable state.
  const ordered=[...dailyCuratedQuestions].sort((a,b)=>createHash('sha256').update(`bimasa-daily-1:${date}:${a.id}`).digest('hex').localeCompare(createHash('sha256').update(`bimasa-daily-1:${date}:${b.id}`).digest('hex')));
  const plan=ordered.slice(0,7);
  return {plan:plan.map(q=>q.id),rarity:freezeRarity(plan,liveRarity(statistics))};
}
export function dailyView(data:DailyKelimeData,player:string,now:number):DailyKelimeView {
  const date=dailyDate(now),attempt=data.attempts[player];
  const current=attempt?.date===date?attempt:undefined;
  const results=current?.results.map(r=>({...r}))??[];
  const index=results.length;
  const complete=index===7;
  return {date,serverNow:now,resetAt:activityCalendar(now).resetAt,started:Boolean(current),complete,index,total:results.reduce((sum,r)=>sum+r.points,0),deadline:current&&!complete?current.deadline:null,results,
    ...(current&&!complete&&{question:{text:questions.get(data.definitions[date]!.plan[index]!)!.text}})};
}
export function startDaily(data:DailyKelimeData,player:string,now:number,statistics:RarityStatistics={}) {
  const date=dailyDate(now);
  if(data.attempts[player]?.date===date) return false;
  data.definitions[date]??=dailyDefinition(date,statistics);
  data.attempts[player]={date,deadline:now+25_000,results:[]};
  const keep=Object.keys(data.definitions).sort().slice(-8);
  for(const key of Object.keys(data.definitions)) if(!keep.includes(key)) delete data.definitions[key];
  return true;
}
export function answerDaily(data:DailyKelimeData,player:string,now:number,index:number,text:string) {
  const attempt=data.attempts[player],date=dailyDate(now);
  if(!attempt || attempt.date!==date || attempt.results.length>=7) throw new RuleError('no_game');
  if(index<attempt.results.length) return false; // A retried receipt cannot consume the next question.
  if(index!==attempt.results.length) throw new RuleError('stale_state');
  const definition=data.definitions[date]!;
  const question=questions.get(definition.plan[index]!)!;
  const key=normalizeAnswer(text);
  const answer=now<attempt.deadline?question.answers.find(a=>[a.text,...a.aliases].some(s=>normalizeAnswer(s)===key)):undefined;
  const tier=answer?definition.rarity[answer.id]??'common':null;
  attempt.results.push({tier,points:tier?rarityPoints(tier):0});
  attempt.deadline=now+25_000;
  return true;
}
