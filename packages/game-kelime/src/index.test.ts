import {describe, expect, it} from 'vitest';
import {kelime, normalizeAnswer, forfeitKelime} from './index';
import {activeKelimeQuestions,supportsKelimePlayers,kelimeQuestions} from './catalog';
const config = (count = 4) => ({players:Array.from({length:count}, (_, i) => `p${i}`), teams:false, length:'quick' as const, kelime:{lives:3, turnSeconds:10 as const, difficulty:'mixed' as const}});
const random = () => 0;
const answer = (state: ReturnType<typeof kelime.start>, index = 0) => kelimeQuestions.find(q => q.id === state.questionId)!.answers.filter(a => !state.used.some(u => u.id === a.id))[index]!.text;
describe('Kelime survival', () => {
 it('uses a relaxed default and can resume a retired category', () => {
  const state = kelime.start({players:['a','b'],teams:false,length:'quick'}, random);
  expect(state.settings.turnSeconds).toBe(20);
  const legacy = {...state, questionId:'kimyasal-elementler', questionHistory:['kimyasal-elementler']};
  expect(kelime.project(legacy, legacy.turn, 1).question.id).toBe('kimyasal-elementler');
  const next = kelime.apply(legacy, legacy.turn, {type:'kelime.answer',text:'Hidrojen'}, random);
  expect(next.used.at(-1)?.text).toBe('Hidrojen');
 });
 it('normalizes Turkish independently of keyboard and Unicode', () => {
  expect(normalizeAnswer('  İĞDE  çİçeĞİ  ')).toBe('igde cicegi');
  expect(normalizeAnswer('GÖZLÜK')).toBe('gozluk');
 });
 it.each([2,10])('keeps one category through two complete cycles for %i players', count => {
  let state = kelime.start(config(count), random);
  const id = state.questionId;
  for (let i=0; i<count*2; i++) {
   expect(state.questionId).toBe(id);
   expect(state.cycle).toBe(i < count ? 1 : 2);
   state = kelime.apply(state, state.turn, {type:'kelime.answer', text:answer(state)}, random);
  }
  expect(state.questionId).not.toBe(id);
  expect(state.used).toEqual([]);
  expect(state.turn).toBe('p1');
 });
 it('rejects wrong/duplicate/unauthorized answers without life loss', () => {
  const state = kelime.start(config(), random);
  expect(() => kelime.apply(state, 'p1', {type:'kelime.answer', text:answer(state)}, random)).toThrow('not_your_turn');
  expect(() => kelime.apply(state, state.turn, {type:'kelime.answer', text:'definitely unrelated'}, random)).toThrow('kelime_wrong');
  const text = answer(state);
  const after = kelime.apply(state, state.turn, {type:'kelime.answer', text}, random);
  expect(() => kelime.apply(after, after.turn, {type:'kelime.answer', text:normalizeAnswer(text)}, random)).toThrow('kelime_duplicate');
  expect(after.lives).toEqual(state.lives);
 });
 it('excludes a failed player for the question and restores them next question', () => {
  let state = kelime.start(config(), random);
  const id = state.questionId;
  state = kelime.apply(state, state.turn, {type:'kelime.skip'}, random);
  expect(state.lives.p0).toBe(2);
  expect(state.excluded).toContain('p0');
  while(state.questionId === id) {
   expect(state.turn).not.toBe('p0');
   state = kelime.apply(state, state.turn, {type:'kelime.answer', text:answer(state)}, random);
  }
  expect(state.excluded).toEqual([]);
  expect(state.lives.p0).toBe(2);
 });
 it('ends after two distinct failures and ends at last survivor', () => {
  let state = kelime.start(config(), random);
  const id = state.questionId;
  state = kelime.apply(state, state.turn, {type:'kelime.skip'}, random);
  state = kelime.apply(state, state.turn, {type:'kelime.skip'}, random);
  expect(state.questionId).not.toBe(id);
  expect(Object.values(state.lives).filter(l => l===2)).toHaveLength(2);
  state = kelime.start({...config(2), kelime:{...config().kelime, lives:1}}, random);
  state = kelime.apply(state, state.turn, {type:'kelime.skip'}, random);
  expect(state.result?.winners).toEqual(['p1']);
  expect(state.lives.p0).toBe(0);
  expect(kelime.project(state,'p0',3).legal).toEqual([]);
 });
 it('maps explicit aliases to canonical duplicates including the requested bridge spelling',()=>{
  const q=kelimeQuestions.find(q=>q.answers.some(a=>a.text==='Köprü'))!;
  let state=kelime.start(config(),random);
  state={...state,questionId:q.id,questionHistory:[q.id]};
  state=kelime.apply(state,state.turn,{type:'kelime.answer',text:'korpu'},random);
  expect(state.used.at(-1)?.text).toBe('Köprü');
  expect(()=>kelime.apply(state,state.turn,{type:'kelime.answer',text:'kopru'},random)).toThrow('kelime_duplicate');
 });
 it('ends 1v1 categories after both fail, without a second life loss in the same question',()=>{
  let state=kelime.start(config(2),random);const question=state.questionId;
  state=kelime.apply(state,state.turn,{type:'kelime.skip'},random);
  expect(state.questionId).toBe(question);expect(state.cycle).toBe(1);
  state=kelime.apply(state,state.turn,{type:'kelime.skip'},random);
  expect(state.questionId).not.toBe(question);expect(Object.values(state.lives)).toEqual([2,2]);
 });
 it('ends immediately when the accepted pool is exhausted',()=>{
  let state=kelime.start(config(),random);
  const q=kelimeQuestions.find(q=>q.id===state.questionId)!;
  state.used=q.answers.slice(0,-1).map(a=>({id:a.id,text:a.text,player:'p0'}));
  state=kelime.apply(state,state.turn,{type:'kelime.answer',text:q.answers.at(-1)!.text},random);
  expect(state.questionId).not.toBe(q.id);
 });
 it('never repeats a question and rotates starts across consecutive categories',()=>{
  let state=kelime.start(config(),random);const seen=new Set<string>();
  for(let i=0;i<8;i++){
   expect(seen.has(state.questionId)).toBe(false);seen.add(state.questionId);
   expect(state.turn).toBe(`p${i%4}`);
   const id=state.questionId;
   while(state.questionId===id && !state.result) state=kelime.apply(state,state.turn,{type:'kelime.answer',text:answer(state)},random);
  }
 });
 it('excludes nearly identical answer pools within a match',()=>{
  let state=kelime.start(config(),random);
  const q=kelimeQuestions.find(q=>q.id===state.questionId)!;
  state.questionHistory=kelimeQuestions.filter(q=>q.id!=='kayip-esyalar').map(q=>q.id);
  state.used=q.answers.slice(0,-1).map(a=>({id:a.id,text:a.text,player:'p0'}));
  state=kelime.apply(state,state.turn,{type:'kelime.answer',text:q.answers.at(-1)!.text},random);
  expect(state.result).toMatchObject({winners:[],reason:'draw'});
 });
 it('forfeits only live players and ignores later eliminated departures',()=>{
  const state=kelime.start(config(),random);
  const after=forfeitKelime(state,'p0',random);
  expect(after.lives.p0).toBe(0);expect(after.eliminated).toEqual(['p0']);expect(after.turn).not.toBe('p0');
  expect(forfeitKelime(after,'p0',random)).toEqual(after);
 });
 it('selects finite pools only for supported seats and keeps two-cycle play',()=>{
  const finite=activeKelimeQuestions.find(q=>q.id==='party-hayao-filmleri')!;
  expect(supportsKelimePlayers(finite,2)).toBe(true);
  expect(supportsKelimePlayers(finite,10)).toBe(false);
  for(const count of [2,4,6,10]) {
   const eligible=activeKelimeQuestions.filter(q=>supportsKelimePlayers(q,count));
   for(let choice=0;choice<eligible.length;choice++) {
    let draws=0;
    const state=kelime.start(config(count),limit=>draws++===0?0:Math.min(choice,limit-1));
    expect(supportsKelimePlayers(kelimeQuestions.find(q=>q.id===state.questionId)!,count)).toBe(true);
   }
  }
  const eligible=activeKelimeQuestions.filter(q=>supportsKelimePlayers(q,2));
  let draws=0;
  let state=kelime.start(config(2),limit=>draws++===0?0:Math.min(eligible.indexOf(finite),limit-1));
  expect(state.questionId).toBe(finite.id);
  for(let i=0;i<4;i++) state=kelime.apply(state,state.turn,{type:'kelime.answer',text:answer(state)},random);
  expect(state.questionId).not.toBe(finite.id);
 });
 it('accepts franchise alternate names once per canonical answer',()=>{
  let state=kelime.start(config(2),random);
  state={...state,questionId:'party-titan-kadrosu',questionHistory:['party-titan-kadrosu']};
  state=kelime.apply(state,state.turn,{type:'kelime.answer',text:'Eren Jaeger'},random);
  expect(state.used.at(-1)?.text).toBe('Eren Yeager');
  expect(()=>kelime.apply(state,state.turn,{type:'kelime.answer',text:'eren'},random)).toThrow('kelime_duplicate');
  expect(normalizeAnswer('aşkım')).toBe('askim');
  expect(normalizeAnswer('çiçeğim')).toBe('cicegim');
 });
 it('does not reveal the catalog through player projection', () => {
  const state=kelime.start(config(),random);
  const view=kelime.project(state,'p0',1);
  expect(view).not.toHaveProperty('answers');
  expect(view).not.toHaveProperty('questionHistory');
  expect(view.used).toEqual([]);
 });
});
