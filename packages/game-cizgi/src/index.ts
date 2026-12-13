import {cizgiScore, type CizgiScoreState} from './score';

import {RuleError,type GameConfig,type GamePlugin} from '../../game-core/src/index';
import type {CizgiChain,CizgiEntry,CizgiEntryView,CizgiView,CizgiDraft,GameAction} from '../../shared/src/index';
import {drawingSchema} from './drawing';
export type CizgiState={drafts?:Record<string,CizgiDraft>;rule:'cizgi-1';players:string[];step:number;chains:CizgiChain[];consent:string[];readiness:string[];reactions:CizgiView['reactions'];pace:NonNullable<GameConfig['cizgiPace']>};
export function cizgiPhase(state:Pick<CizgiState,'step'|'players'>):CizgiView['phase'] {
 return state.step>=state.players.length?'reveal':state.step===0?'write':state.step%2?'draw':'guess';
}
export function cizgiDuration(state:CizgiState):number {
 const phase=cizgiPhase(state),base=phase==='write'?40_000:phase==='draw'?75_000:35_000;
 return Math.round(base*(state.pace==='relaxed'?1.4:state.pace==='quick'?.7:1));
}
export function assignedChain(state:CizgiState,player:string):number {
 const seat=state.players.indexOf(player);if(seat<0)throw new RuleError('no_game');
 return (seat-state.step+state.players.length)%state.players.length;
}
export function cizgiSubmitted(state:CizgiState):string[]{return state.chains.flatMap(c=>c.entries[state.step]?[c.entries[state.step].player]:[]);}
export function advanceCizgi(state:CizgiState):CizgiState {
 if(cizgiPhase(state)==='reveal')return state;
 const next={...state,drafts:undefined,chains:state.chains.map(c=>({...c,entries:[...c.entries]}))};
 for(const player of state.players){
  const chain=next.chains[assignedChain(next,player)];
  if(chain.entries.length>next.step)continue;
  const entry:CizgiEntry=next.step%2?{kind:'drawing',drawing:{strokes:[]},player,step:next.step,fallback:true}:{kind:'text',text:'…',player,step:next.step,fallback:true};
  const draft=state.drafts?.[player]?.action;
  const valid=draft&&(draft.type==='cizgi.text'?Boolean(draft.text.trim()):draft.drawing.strokes.length>0);
  chain.entries.push(valid&&draft ? draft.type==='cizgi.text'?{kind:'text',text:draft.text,player,step:state.step,automatic:true}:{kind:'drawing',drawing:draft.drawing,player,step:state.step,automatic:true} : entry);
 }
 next.step++;
 return next;
}
function start(config:GameConfig):CizgiState {
 if(config.players.length<3||config.players.length>10||new Set(config.players).size!==config.players.length||config.teams)throw new RuleError('game_mode');
 return {rule:'cizgi-1',players:[...config.players],step:0,chains:config.players.map(author=>({author,entries:[]})),consent:[],readiness:[],reactions:{},pace:config.cizgiPace??'normal'};
}
export function entryView(entry:CizgiEntry,chain:number):CizgiEntryView{return entry.kind==='text'?{...entry}:{kind:'drawing',player:entry.player,step:entry.step,...(entry.fallback&&{fallback:true}),ref:{chain,step:entry.step}};}
function project(state:CizgiState,player:string,version:number):CizgiView {
 const chain=state.chains[assignedChain(state,player)],phase=cizgiPhase(state),submitted=cizgiSubmitted(state);
 const ownPrevious=state.chains.flatMap(c=>c.entries).find(e=>e.player===player&&e.step===state.step-1&&e.automatic);
 return {...(state.drafts?.[player]&&{draft:structuredClone(state.drafts[player])}),...(ownPrevious&&{autoSubmitted:{step:ownPrevious.step,kind:ownPrevious.kind}}),kind:'cizgi',rule:state.rule,version,phase,step:state.step,phases:state.players.length,roster:[...state.players],
  submitted,submittedByYou:submitted.includes(player),hand:[],turn:'',counts:{},stock:0,round:1,
  scores:{},roundResult:null,result:phase==='reveal'?{winners:[],scores:{},reason:'finish'}:null,
  legal:phase==='reveal'?['cizgi.revealReady','cizgi.consent','cizgi.react']:submitted.includes(player)?[]:[phase==='draw'?'cizgi.drawing':'cizgi.text'],
  ...(phase==='reveal'?{chains:state.chains.map((c,i)=>({author:c.author,entries:c.entries.map(e=>entryView(e,i))}))}:state.step>0?{previous:entryView(chain.entries[state.step-1],assignedChain(state,player))}:{}),
  consent:[...state.consent],readiness:[...state.readiness],reactions:structuredClone(state.reactions)};
}
function apply(state:CizgiState,player:string,action:GameAction):CizgiState {
 const index=assignedChain(state,player),phase=cizgiPhase(state);
 if(phase==='reveal'){
  const next={...state,consent:[...state.consent],readiness:[...state.readiness],reactions:{...state.reactions}};
  if(action.type==='cizgi.consent')next.consent=[...state.consent.filter(id=>id!==player),...(action.allowed?[player]:[])];
  else if(action.type==='cizgi.revealReady')next.readiness=[...state.readiness.filter(id=>id!==player),...(action.ready?[player]:[])];
  else if(action.type==='cizgi.react'){
   if(!Number.isInteger(action.chain)||action.chain<0||action.chain>=state.chains.length||!['😂','❤️','👏'].includes(action.reaction))throw new RuleError('invalid_action');
   next.reactions[action.chain]={...state.reactions[action.chain],[player]:action.reaction};
  }else throw new RuleError('invalid_action');
  return next;
 }
 if(action.type!=='cizgi.text'&&action.type!=='cizgi.drawing'||action.step!==state.step)throw new RuleError('stale_state');
 if(state.chains[index].entries.length>state.step)throw new RuleError('already_submitted');
 let entry:CizgiEntry;
 if(phase==='draw'&&action.type==='cizgi.drawing'){
  const parsed=drawingSchema.safeParse(action.drawing);if(!parsed.success)throw new RuleError('invalid_drawing');
  entry={kind:'drawing',drawing:parsed.data,player,step:state.step};
 }else if(phase!=='draw'&&action.type==='cizgi.text'){
  const text=action.text.trim();if(!text||text.length>160)throw new RuleError('invalid_action');
  entry={kind:'text',text,player,step:state.step};
 }else throw new RuleError('invalid_action');
 const drafts={...state.drafts};delete drafts[player];
 const next={...state,drafts,chains:state.chains.map((c,i)=>i===index?{...c,entries:[...c.entries,entry]}:c)};
 return cizgiSubmitted(next).length===state.players.length?advanceCizgi(next):next;
}
export const cizgi:GamePlugin<CizgiState,CizgiView>={ruleVersion:'cizgi-1',start,project,apply,next:state=>state,bot:()=>null,timeout:()=>null};

export type ActiveCizgiState = CizgiState | CizgiScoreState;

export const cizgiGame:GamePlugin<ActiveCizgiState,CizgiView> = {
 ruleVersion:'cizgi-1',
 start:(config,random)=>config.cizgiMode==='score'?cizgiScore.start(config,random):cizgi.start(config,random),
 project:(state,player,version)=>state.rule==='cizgi-2'?cizgiScore.project(state,player,version):cizgi.project(state,player,version),
 apply:(state,player,action,random)=>state.rule==='cizgi-2'?cizgiScore.apply(state,player,action,random):cizgi.apply(state,player,action,random),
 next:state=>state, bot:()=>null, timeout:()=>null,
};
