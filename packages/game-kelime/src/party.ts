import {allKelimeQuestions,curatedKelimeQuestions} from './curated';
import {RuleError, shuffled, type GameConfig, type Random} from '../../game-core/src/index';
import {kelimePartyRules as rules, type GameAction, type KelimeAnswer, type KelimeView, type RarityTier} from '../../shared/src/index';
import {supportsKelimePlayers} from './catalog';
import {normalizeAnswer} from './normalize';
import {partyMatcher} from './party-matcher';
import {freezeRarity, rarityPoints, rarityOverrides} from './rarity';
import type {KelimeState} from './index';

export type PartyState = {
  points:Record<string,number>; plan:string[]; rarity:Record<string,RarityTier>; humans:string[];
  forfeited:string[]; roundResult:KelimeView['roundResult']; lastAnswer?:KelimeAnswer;
  jury?:{text:string; submitter:string; eligible:string[]; votes:Record<string,boolean>};
  reviewed:string[]; predictions:Record<string,RarityTier>; bonus?:{player:string;points:number;round:number};
};
const byId=new Map(allKelimeQuestions.map(q=>[q.id,q]));
const indexes=new Map(allKelimeQuestions.map(q=>[q.id,partyMatcher(q)]));
const isParty=(state:KelimeState)=>state.party!;
function result(state:KelimeState) {
  const scores={...isParty(state).points};
  const best=Math.max(...Object.values(scores));
  const winners=state.players.filter(id=>scores[id]===best);
  return {winners,scores,reason:winners.length===1?'finish' as const:'draw' as const};
}
function round(state:KelimeState) {
  const party=isParty(state);
  state.round++;
  state.questionId=party.plan[state.round-1]!;
  state.questionHistory.push(state.questionId);
  state.used=[]; state.excluded=[]; state.eliminated=[...party.forfeited];
  state.lives=Object.fromEntries(state.players.map(id=>[id,party.forfeited.includes(id)?0:state.settings.lives]));
  party.roundResult=null; party.reviewed=[]; party.predictions={}; delete party.jury; delete party.lastAnswer;
  state.cycle=1;
  state.starter=(state.starter+1)%state.players.length;
  const eligible=Array.from({length:state.players.length},(_,i)=>state.players[(state.starter+i)%state.players.length]!).filter(id=>state.lives[id]!>0);
  state.schedule=[...eligible,...eligible]; state.cursor=0; state.turn=state.schedule[0]!;
  return state;
}
export function startParty(config:GameConfig, random:Random):KelimeState {
  if(config.teams || config.players.length<3 || config.players.length>10 || new Set(config.players).size!==config.players.length) throw new RuleError('game_mode');
  const settings={lives:2,turnSeconds:20 as const,difficulty:'mixed' as const,...config.kelime,mode:'party' as const};
  const candidates=curatedKelimeQuestions.filter(q=>supportsKelimePlayers(q,config.capacity??config.players.length) && (settings.difficulty==='mixed' || settings.difficulty===q.difficulty));
  const fresh=candidates.filter(q=>!config.recentQuestions?.includes(q.id));
  const pool=fresh.length>=rules.rounds?fresh:candidates;
  const reviewed=pool.filter(q=>q.answers.some(a=>rarityOverrides[a.id] || config.kelimeRarity?.[a.id]&&config.kelimeRarity[a.id]!=='common'));
  // Prefer bounded, editorially reviewed pools with answer-level variation.
  const plan=shuffled(reviewed.length>=rules.rounds?reviewed:pool,random).slice(0,rules.rounds);
  if(plan.length<rules.rounds) throw new RuleError('unavailable');
  return round({players:[...config.players],settings,lives:{},questionId:'',questionHistory:[],recentQuestions:[...(config.recentQuestions??[])],used:[],excluded:[],eliminated:[],schedule:[],cursor:0,cycle:1,round:0,starter:random(config.players.length)-1,turn:'',result:null,
    party:{points:Object.fromEntries(config.players.map(id=>[id,0])),plan:plan.map(q=>q.id),rarity:freezeRarity(plan,config.kelimeRarity),humans:(config.humans??config.players).filter(id=>config.players.includes(id)),forfeited:[],roundResult:null,reviewed:[],predictions:{}}});
}
function endRound(state:KelimeState) {
  const party=isParty(state);
  const survivors=state.players.filter(id=>state.lives[id]!>0);
  if(survivors.length===1) {
    const player=survivors[0]!;
    party.points[player]!+=rules.survivorBonus;
    party.bonus={player,points:rules.survivorBonus,round:state.round};
  }
  if(state.round>=party.plan.length) state.result=result(state);
  else party.roundResult={winners:survivors,scores:{...party.points},reason:survivors.length===1?'finish':'draw'};
  return state;
}
function advance(state:KelimeState) {
  const eligible=state.players.filter(id=>!isParty(state).forfeited.includes(id));
  if(eligible.length<2) {state.result=result(state);return state;}
  if(state.excluded.length>=2 || state.players.filter(id=>state.lives[id]!>0).length<=1 || state.used.length>=byId.get(state.questionId)!.answers.length) return endRound(state);
  do state.cursor++; while(state.cursor<state.schedule.length && state.lives[state.schedule[state.cursor]!]!<=0);
  if(state.cursor>=state.schedule.length) return endRound(state);
  state.cycle=state.cursor<state.schedule.length/2?1:2;
  state.turn=state.schedule[state.cursor]!;
  return state;
}
function accept(state:KelimeState, answer:KelimeAnswer, tier:RarityTier) {
  const party=isParty(state);
  const points=rarityPoints(tier);
  party.points[answer.player]!+=points;
  const reveal={...answer,tier,points,total:party.points[answer.player]!};
  state.used.push(reveal); party.lastAnswer=reveal;
  for(const [player,prediction] of Object.entries(party.predictions)) if(prediction===tier) party.points[player]!+=rules.predictionBonus;
  party.predictions={};
  return advance(state);
}
export function applyParty(previous:KelimeState, player:string, action:GameAction):KelimeState {
  if(previous.result || isParty(previous).roundResult) throw new RuleError('no_game');
  if(!previous.players.includes(player) || isParty(previous).forfeited.includes(player)) throw new RuleError('not_your_turn');
  const state=structuredClone(previous),party=isParty(state);
  if(action.type==='kelime.predict') {
    if(state.lives[player]!>0 || party.jury || party.predictions[player]) throw new RuleError('invalid_action');
    party.predictions[player]=action.tier;return state;
  }
  if(party.jury) {
    if(action.type==='kelime.jury.timeout') {delete party.jury;return state;}
    if(action.type!=='kelime.jury' || !party.jury.eligible.includes(player) || Object.hasOwn(party.jury.votes,player)) throw new RuleError('invalid_vote');
    party.jury.votes[player]=action.approve;
    const votes=Object.values(party.jury.votes),yes=votes.filter(Boolean).length;
    // Strict majority of the fixed electorate and at least two independent humans.
    if(yes>=rules.juryQuorum && yes>party.jury.eligible.length/2) {
      const pending=party.jury;delete party.jury;
      return accept(state,{id:`jury:${normalizeAnswer(pending.text)}`,text:pending.text,player:pending.submitter,jury:true},'rare');
    }
    if(votes.length===party.jury.eligible.length) delete party.jury;
    return state;
  }
  if(state.turn!==player || !state.lives[player]) throw new RuleError('not_your_turn');
  if(action.type==='kelime.answer') {
    const normalized=normalizeAnswer(action.text);
    if(state.used.some(a=>normalizeAnswer(a.text)===normalized)) throw new RuleError('kelime_duplicate');
    const answer=indexes.get(state.questionId)!(action.text);
    if(answer) {
      if(state.used.some(a=>a.id===answer.id)) throw new RuleError('kelime_duplicate');
      return accept(state,{id:answer.id,text:answer.text,player},party.rarity[answer.id]??'common');
    }
    const humans=party.humans.filter(id=>id!==player && !party.forfeited.includes(id));
    const eliminated=humans.filter(id=>state.lives[id]===0);
    const eligible=eliminated.length>=rules.juryQuorum?eliminated:humans;
    if(!party.humans.includes(player) || eligible.length<rules.juryQuorum || party.reviewed.includes(player)) throw new RuleError('kelime_wrong');
    party.reviewed.push(player);
    party.jury={text:action.text,submitter:player,eligible,votes:{}};
    return state;
  }
  if(action.type!=='kelime.skip') throw new RuleError('invalid_action');
  state.lives[player]!--;
  if(!state.lives[player]) {state.excluded.push(player);state.eliminated.push(player);}
  party.predictions={};
  return advance(state);
}
export function projectParty(state:KelimeState, player:string, version:number):KelimeView {
  const party=isParty(state),q=byId.get(state.questionId)!;
  const active=!state.result&&!party.roundResult;
  const jury=party.jury;
  const legal:GameAction['type'][]=[];
  if(active) {
    if(jury?.eligible.includes(player) && !Object.hasOwn(jury.votes,player)) legal.push('kelime.jury');
    if(!jury && state.turn===player && state.lives[player]!>0) legal.push('kelime.answer','kelime.skip');
    if(!jury && state.players.includes(player) && !party.forfeited.includes(player) && state.lives[player]===0 && !party.predictions[player]) legal.push('kelime.predict');
  }
  return {kind:'kelime',hand:[],rule:'kelime-2',version,turn:state.turn,question:{id:q.id,text:q.text,category:q.category},cycle:state.cycle,lives:{...state.lives},counts:{...state.lives},stock:0,round:state.round,scores:{...party.points},result:state.result,roundResult:party.roundResult,legal,
    excluded:[...state.excluded],eliminated:[...state.eliminated],used:state.used.map(a=>({...a})),ranking:[...state.players].sort((a,b)=>party.points[b]!-party.points[a]!),
    party:{upcoming:state.schedule.slice(state.cursor).filter(id=>state.lives[id]!>0),rounds:party.plan.length,lastAnswer:party.lastAnswer&&{...party.lastAnswer},bonus:party.bonus&&{...party.bonus},prediction:party.predictions[player],...(jury&&{jury:{text:jury.text,submitter:jury.submitter,eligible:[...jury.eligible],voted:Object.keys(jury.votes),ownVote:jury.votes[player]}})}};
}
export function nextParty(previous:KelimeState) {
  if(!isParty(previous).roundResult || previous.result) throw new RuleError('round_in_progress');
  return round(structuredClone(previous));
}
export function forfeitParty(previous:KelimeState,player:string) {
  const state=structuredClone(previous),party=isParty(state);
  if(state.result || party.forfeited.includes(player)) return state;
  party.forfeited.push(player); state.lives[player]=0;
  if(!state.eliminated.includes(player)) state.eliminated.push(player);
  if(party.jury?.submitter===player) delete party.jury;
  if(state.turn===player && !party.roundResult) return advance(state);
  return state;
}
export function partyBot(state:KelimeState):GameAction|null {
  if(isParty(state).jury) return null;
  const available=byId.get(state.questionId)!.answers.find(a=>!state.used.some(u=>u.id===a.id));
  return available?{type:'kelime.answer',text:available.text}:{type:'kelime.skip'};
}
