import {describe,it,expect} from 'vitest';
import {kelime,normalizeAnswer,type KelimeState} from './index';
import {allKelimeQuestions as kelimeQuestions} from './curated';
import {freezeRarity,measuredRarity,rarityOverrides,validateRarityEditorial} from './rarity';
import {kelimePartyRules,type GameAction} from '../../shared/src/index';
const players=['a','b','c'];
function start(count=3,lives=2,humans=players) {return kelime.start({players:Array.from({length:count},(_,i)=>players[i]??`p${i}`),humans,length:'quick',teams:false,kelime:{mode:'party',lives,turnSeconds:20,difficulty:'mixed'}},()=>0);}
function apply(state:KelimeState,action:GameAction,player=state.turn) {return kelime.apply(state,player,action,()=>0);}
function answer(state:KelimeState) {return kelimeQuestions.find(q=>q.id===state.questionId)!.answers.find(a=>!state.used.some(u=>u.id===a.id))!;}
describe('Kelime Parti',()=>{
 it('validates every explicit editorial rarity override against canonical catalog answers',()=>{expect(()=>validateRarityEditorial()).not.toThrow();});
 it('requires 3–10 players and keeps legacy starts classic',()=>{
  expect(()=>start(2)).toThrow('game_mode');expect(()=>start(11)).toThrow('game_mode');
  const classic=kelime.start({players:['a','b'],length:'quick',teams:false},()=>0);
  expect(kelime.project(classic,'a',1).rule).toBe('kelime-1');expect(classic.party).toBeUndefined();
 });
 it('freezes explicit rarity and scores normalized aliases without leaking pools',()=>{
  let state=start();const a=answer(state);state.party!.rarity[a.id]='legendary';
  rarityOverrides[a.id]='common';const player=state.turn;
  state=apply(state,{type:'kelime.answer',text:a.aliases[0]??a.text.toUpperCase()});
  expect(state.party!.points[player]).toBe(100);expect(state.used[0]).toMatchObject({tier:'legendary',points:100,total:100});
  const payload=JSON.stringify(kelime.project(state,'b',2));
  for(const secret of ['aliases','plan','rarity','humans','predictions','votes']) expect(payload).not.toContain(`"${secret}"`);
  expect(()=>apply(state,{type:'kelime.answer',text:a.text})).toThrow('kelime_duplicate');
  delete rarityOverrides[a.id];
 });
 it('supports all score tiers and independent override copies',()=>{
  const q=kelimeQuestions[0]!,config=freezeRarity([q],{[q.answers[0]!.id]:'rare'});
  expect(config[q.answers[0]!.id]).toBe('rare');expect(config[q.answers[1]!.id]).toBe('common');
  expect(kelimePartyRules.points).toEqual({common:10,uncommon:25,rare:50,legendary:100});
  expect(normalizeAnswer(' İSTANBUL ')).toBe('istanbul');
 });
 it('resets lives after two cycles, preserves points, and draws on equal totals',()=>{
  let state=start();const total:Record<string,number>={a:0,b:0,c:0};
  for(let round=1;round<=5;round++) {
   expect(state.round).toBe(round);expect(Object.values(state.lives)).toEqual([2,2,2]);
   for(let turn=0;turn<6;turn++) {
    expect(state.cycle).toBe(turn<3?1:2);
    const player=state.turn;const common=kelimeQuestions.find(q=>q.id===state.questionId)!.answers.find(a=>!state.used.some(u=>u.id===a.id)&&state.party!.rarity[a.id]==='common')!;state=apply(state,{type:'kelime.answer',text:common.text});total[player]!+=10;
   }
   expect(state.party!.points).toEqual(total);expect(state.party!.bonus).toBeUndefined();
   if(round<5) {expect(state.party!.roundResult).toBeTruthy();state=kelime.next(state,()=>0);}
  }
  expect(state.result).toMatchObject({reason:'draw',winners:players,scores:{a:100,b:100,c:100}});
 });
 it('awards a survivor only when unique and restores round-local lives',()=>{
  let state=start(3,1);state=apply(state,{type:'kelime.skip'});state=apply(state,{type:'kelime.skip'});
  expect(state.party!.bonus).toMatchObject({player:'c',points:50,round:1});
  state=kelime.next(state,()=>0);expect(state.lives).toEqual({a:1,b:1,c:1});expect(state.party!.points.c).toBe(50);
 });
 it('requires two independent human votes, hides their values, and caps jury at rare',()=>{
  let state=start();state=apply(state,{type:'kelime.answer',text:'Original table answer'});
  expect(()=>apply(state,{type:'kelime.jury',approve:true},'a')).toThrow('invalid_vote');
  state=apply(state,{type:'kelime.jury',approve:true},'b');
  expect(kelime.project(state,'c',2).party!.jury).not.toHaveProperty('ownVote',true);
  expect(()=>apply(state,{type:'kelime.jury',approve:true},'b')).toThrow('invalid_vote');
  state=apply(state,{type:'kelime.jury',approve:true},'c');
  expect(state.used[0]).toMatchObject({tier:'rare',points:50,jury:true,player:'a'});expect(state.turn).toBe('b');
 });
 it('rejects split juries, times out safely and limits reviews per player per round',()=>{
  let state=start();state=apply(state,{type:'kelime.answer',text:'Original table answer'});
  state=apply(state,{type:'kelime.jury',approve:true},'b');state=apply(state,{type:'kelime.jury',approve:false},'c');
  expect(state.party!.jury).toBeUndefined();expect(state.turn).toBe('a');expect(state.used).toEqual([]);
  expect(()=>apply(state,{type:'kelime.answer',text:'another unknown'})).toThrow('kelime_wrong');
  state=start();state=apply(state,{type:'kelime.answer',text:'Original table answer'});
  state=apply(state,kelime.timeout(state)!);expect(state.party!.jury).toBeUndefined();expect(state.turn).toBe('a');
 });
 it('does not invent jury consensus with bots or insufficient humans',()=>{
  for(const humans of [[],['a'],['a','b']]) expect(()=>apply(start(3,2,humans),{type:'kelime.answer',text:'unknown'})).toThrow('kelime_wrong');
 });
 it('allows one hidden prediction before the next reveal and gives a bounded bonus',()=>{
  let state=start(4,1,['a','b','c','p3']);state=apply(state,{type:'kelime.skip'});
  state=apply(state,{type:'kelime.predict',tier:'common'},'a');
  expect(kelime.project(state,'b',2).party!.prediction).toBeUndefined();
  expect(()=>apply(state,{type:'kelime.predict',tier:'rare'},'a')).toThrow('invalid_action');
  state=apply(state,{type:'kelime.answer',text:answer(state).text});expect(state.party!.points.a).toBe(5);
 });
 it('recovers the complete frozen match from JSON snapshots',()=>{
  const state=start(10);expect(kelime.project(JSON.parse(JSON.stringify(state)),'a',3)).toEqual(kelime.project(state,'a',3));
 });
 it('uses opportunity counts, smoothing and a minimum sample for measured rarity',()=>{
  expect(measuredRarity(0,50)).toBeUndefined();expect(measuredRarity(0,100)).toBe('legendary');
  expect(measuredRarity(99,100)).toBe('common');expect(measuredRarity(101,100)).toBeUndefined();
 });
});
