import {allKelimeQuestions} from './curated';
import {RuleError, type GameConfig, type GamePlugin, type Random} from '../../game-core/src/index';
import {defaultKelimeSettings, type GameAction, type GameResult, type KelimeSettings, type KelimeView} from '../../shared/src/index';
import {activeKelimeQuestions, kelimeQuestions, supportsKelimePlayers} from './catalog';

import {normalizeAnswer} from './normalize';
export {normalizeAnswer} from './normalize';
import {applyParty, forfeitParty, nextParty, partyBot, projectParty, startParty, type PartyState} from './party';
export type KelimeState = {
  party?:PartyState; players:string[]; settings:KelimeSettings; lives:Record<string,number>;
  questionId:string; questionHistory:string[]; recentQuestions:string[];
  used:KelimeView['used']; excluded:string[]; eliminated:string[];
  schedule:string[]; cursor:number; cycle:1|2; round:number; starter:number; turn:string;
  result:GameResult|null;
};
const questions = new Map(kelimeQuestions.map(q => [q.id,q]));
const answerIndexes = new Map(allKelimeQuestions.map(q => [q.id, new Map(q.answers.flatMap(a => [a.text,...a.aliases].map(text => [normalizeAnswer(text), a] as const)))]));
export function isKnownKelimeAnswer(questionId:string,text:string) {
  return answerIndexes.get(questionId)?.has(normalizeAnswer(text)) ?? false;
}
// Related pools are excluded together, even when their editorial titles differ.
const relatedQuestions = new Map(kelimeQuestions.map(q=>[q.id,new Set([q.id])]));
const canonicalPools = new Map(kelimeQuestions.map(q=>[q.id,new Set(q.answers.map(answer=>normalizeAnswer(answer.text)))]));
for (let i=0;i<kelimeQuestions.length;i++) {
  const a=kelimeQuestions[i]!;
  const keys=canonicalPools.get(a.id)!;
  for (const b of kelimeQuestions.slice(i+1)) {
    const shared=[...canonicalPools.get(b.id)!].filter(answer=>keys.has(answer)).length;
    if (shared/Math.min(a.answers.length,b.answers.length) >= .6) {
      relatedQuestions.get(a.id)!.add(b.id); relatedQuestions.get(b.id)!.add(a.id);
    }
  }
}
export function validateKelimeSettings(settings: KelimeSettings) {
  if (!Number.isInteger(settings.lives) || settings.lives<1 || settings.lives>5 ||
      ![5,10,15,20,30].includes(settings.turnSeconds) || !['easy','medium','hard','mixed'].includes(settings.difficulty)) throw new RuleError('game_mode');
}
function scores(state:KelimeState) { return Object.fromEntries(state.players.map(id => [id, state.lives[id]!])); }
function resolve(state:KelimeState) {
  const survivors=state.players.filter(id => state.lives[id]! > 0);
  if (survivors.length<=1) state.result={winners:survivors, scores:scores(state), reason:survivors.length?'finish':'draw'};
  return Boolean(state.result);
}
function newQuestion(state:KelimeState, random:Random):KelimeState {
  if (resolve(state)) return state;
  const playedTopics=new Set(state.questionHistory.map(id => questions.get(id)?.category));
  const relatedPlayed=new Set(state.questionHistory.flatMap(id=>[...(relatedQuestions.get(id) ?? [])]));
  const playable=activeKelimeQuestions.filter(q => supportsKelimePlayers(q,state.players.length) &&
    (state.settings.difficulty==='mixed' || q.difficulty===state.settings.difficulty) &&
    !relatedPlayed.has(q.id) && !playedTopics.has(q.category));
  const recentlyRelated=new Set(state.recentQuestions.flatMap(id=>[...(relatedQuestions.get(id) ?? [])]));
  const fresh=playable.filter(q => !recentlyRelated.has(q.id));
  const pool=fresh.length?fresh:playable;
  if (!pool.length) {
    // A finite curated catalog cannot silently repeat or invent a winner.
    state.result={winners:[],scores:scores(state),reason:'draw'};
    return state;
  }
  const question=pool[random(pool.length)]!;
  state.questionId=question.id;
  state.questionHistory.push(question.id);
  state.used=[]; state.excluded=[]; state.round++; state.cycle=1;
  let first=state.round===1?state.starter:(state.starter+1)%state.players.length;
  while(!state.lives[state.players[first]!]!) first=(first+1)%state.players.length;
  state.starter=first;
  const eligible=Array.from({length:state.players.length},(_,i)=>state.players[(first+i)%state.players.length]!).filter(id=>state.lives[id]!>0);
  state.schedule=[...eligible,...eligible]; state.cursor=0; state.turn=state.schedule[0]!;
  return state;
}
function advance(state:KelimeState, random:Random) {
  if (resolve(state)) return state;
  if (state.excluded.length>=2 || state.used.length>=questions.get(state.questionId)!.answers.length) return newQuestion(state,random);
  do state.cursor++; while(state.cursor<state.schedule.length && (state.excluded.includes(state.schedule[state.cursor]!) || !state.lives[state.schedule[state.cursor]!]));
  if (state.cursor>=state.schedule.length) return newQuestion(state,random);
  state.cycle=state.cursor<state.schedule.length/2?1:2;
  state.turn=state.schedule[state.cursor]!;
  return state;
}
export function forfeitKelime(previous:KelimeState, player:string, random:Random):KelimeState {
  if (previous.party) return forfeitParty(previous,player);
  const state=structuredClone(previous);
  if (state.result || !state.players.includes(player) || !state.lives[player]) return state;
  state.lives[player]=0; state.eliminated.push(player);
  if (resolve(state)) return state;
  if (state.turn===player) return advance(state,random);
  return state;
}
export const kelime:GamePlugin<KelimeState,KelimeView> = {
  ruleVersion:'kelime-1',
  start(config:GameConfig,random:Random) {
    const settings={...defaultKelimeSettings,...config.kelime}; validateKelimeSettings(settings);
    if(settings.mode==='party') return startParty(config,random);
    if(config.players.length<2 || config.players.length>10 || new Set(config.players).size!==config.players.length || config.teams) throw new RuleError('game_mode');
    return newQuestion({players:[...config.players],settings,lives:Object.fromEntries(config.players.map(id=>[id,settings.lives])),questionId:'',questionHistory:[],recentQuestions:[...(config.recentQuestions??[])],used:[],excluded:[],eliminated:[],schedule:[],cursor:0,cycle:1,round:0,starter:random(config.players.length),turn:'',result:null},random);
  },
  project(state,player,version) {
    if(state.party) return projectParty(state,player,version);
    const q=questions.get(state.questionId)!;
    const active=!state.result && state.turn===player && state.lives[player]!>0;
    return {kind:'kelime',hand:[],rule:'kelime-1',version,turn:state.turn,question:{id:q.id,text:q.text,category:q.category},cycle:state.cycle,
      lives:{...state.lives},excluded:[...state.excluded],eliminated:[...state.eliminated],used:state.used.map(a=>({...a})),
      ranking:[...state.players.filter(id=>state.lives[id]!>0).sort((a,b)=>state.lives[b]!-state.lives[a]!),...state.eliminated.toReversed()],
      counts:{...state.lives},stock:0,round:state.round,scores:scores(state),result:state.result,roundResult:null,legal:active?['kelime.answer','kelime.skip']:[]};
  },
  apply(previous,player,action,random) {
    if(previous.party) return applyParty(previous,player,action);
    if(previous.result) throw new RuleError('no_game');
    if(previous.turn!==player || !previous.lives[player] || previous.excluded.includes(player)) throw new RuleError('not_your_turn');
    if(action.type!=='kelime.answer' && action.type!=='kelime.skip') throw new RuleError('invalid_action');
    const state=structuredClone(previous);
    if(action.type==='kelime.answer') {
      const accepted=answerIndexes.get(state.questionId)!.get(normalizeAnswer(action.text));
      if(!accepted) throw new RuleError('kelime_wrong');
      if(state.used.some(a=>a.id===accepted.id)) throw new RuleError('kelime_duplicate');
      state.used.push({id:accepted.id,text:accepted.text,player});
    } else {
      state.lives[player]!--; state.excluded.push(player);
      if(!state.lives[player]) state.eliminated.push(player);
    }
    return advance(state,random);
  },
  next(state) { return state.party ? nextParty(state) : state; },
  bot(state):GameAction|null {
    if(state.party) return partyBot(state);
    const available=questions.get(state.questionId)!.answers.find(a=>!state.used.some(u=>u.id===a.id));
    return available?{type:'kelime.answer',text:available.text}:{type:'kelime.skip'};
  },
  timeout:state=>({type:state.party?.jury?'kelime.jury.timeout':'kelime.skip'}),
  joinRound(previous,players,humans) {
    if(!previous.party) throw new RuleError('game_mode');
    const state=structuredClone(previous);
    for(const id of players) if(!state.players.includes(id)) {state.players.push(id);state.party!.points[id]=0;}
    state.party!.humans.push(...humans.filter(id=>!state.party!.humans.includes(id)));
    return state;
  },
};
