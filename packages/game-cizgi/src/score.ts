import {RuleError, shuffled, type GameConfig, type GamePlugin, type Random} from '../../game-core/src/index';
import {
  defaultCizgiScoreTarget, type CizgiDraft, type CizgiScoreTarget, type CizgiScoreView,
  type CizgiView, type Drawing, type GameAction, type Language,
} from '../../shared/src/index';
import {normalizeAnswer} from '../../game-kelime/src/normalize';
import {drawingSchema} from './drawing';

const prompts: ReadonlyArray<Record<Language,string>> = [
  {tr:'şemsiye', az:'çətir', en:'umbrella'},
  {tr:'gözlük', az:'eynək', en:'glasses'},
  {tr:'uçurtma', az:'çərpələng', en:'kite'},
  {tr:'ağaç', az:'ağac', en:'tree'},
  {tr:'diş fırçası', az:'diş fırçası', en:'toothbrush'},
  {tr:'güneş', az:'günəş', en:'sun'},
  {tr:'çaydanlık', az:'çaydan', en:'teapot'},
  {tr:'ördek', az:'ördək', en:'duck'},
  {tr:'balık', az:'balıq', en:'fish'},
  {tr:'karpuz', az:'qarpız', en:'watermelon'},
  {tr:'merdiven', az:'nərdivan', en:'ladder'},
  {tr:'bisiklet', az:'velosiped', en:'bicycle'},
  {tr:'köprü', az:'körpü', en:'bridge'},
  {tr:'sandalye', az:'stul', en:'chair'},
  {tr:'dondurma', az:'dondurma', en:'ice cream'},
  {tr:'fener', az:'fənər', en:'lantern'},
  {tr:'saat', az:'saat', en:'clock'},
  {tr:'gemi', az:'gəmi', en:'ship'},
  {tr:'mantar', az:'göbələk', en:'mushroom'},
  {tr:'kitap', az:'kitab', en:'book'},
];
const deck = prompts.map((_, index) => index);
const guessRewards = [12, 10, 8, 7, 6, 5, 4, 3, 2];
const drawerReward = 3;

export type CizgiScoreState = {
  rule:'cizgi-2';
  players:string[];
  language:Language;
  pace:NonNullable<GameConfig['cizgiPace']>;
  target:CizgiScoreTarget;
  step:number;
  round:number;
  drawer:string;
  phase:CizgiScoreView['phase'];
  remaining:number[];
  choices:readonly [number,number];
  picked?:0|1;
  drawing?:Drawing;
  drawingStep?:number;
  drafts?:Record<string,CizgiDraft>;
  correct:string[];
  scores:Record<string,number>;
  winner?:string;
  last?:CizgiScoreView['last'];
};

function start(config:GameConfig, random:Random):CizgiScoreState {
  if (config.players.length < 3 || config.players.length > 10 || config.teams ||
      new Set(config.players).size !== config.players.length || (config.humans && config.humans.length !== config.players.length))
    throw new RuleError('game_mode');
  const order = shuffled(deck, random);
  return {
    rule:'cizgi-2', players:[...config.players], language:config.language ?? 'tr', pace:config.cizgiPace ?? 'normal',
    target:config.cizgiTarget ?? defaultCizgiScoreTarget, step:0, round:1, drawer:config.players[0], phase:'choose',
    choices:[order[0],order[1]], remaining:order.slice(2), correct:[], scores:Object.fromEntries(config.players.map(id=>[id,0])),
  };
}

function nextDrawer(state:CizgiScoreState, available:string[], random:Random, reason:NonNullable<CizgiScoreView['last']>['reason']):CizgiScoreState {
  const index = state.players.indexOf(state.drawer);
  const rotation = [...state.players.slice(index+1), ...state.players.slice(0,index+1)];
  const drawer = rotation.find(id=>available.includes(id)) ?? rotation[0];
  // Refill without dealing either of the immediately preceding choices.
  const order = state.remaining.length ? state.remaining : shuffled(deck.filter(id=>!state.choices.includes(id)), random);
  return {
    ...state, step:state.step+1, round:state.round+1, drawer, phase:'choose', choices:[order[0],order[1]],
    remaining:order.slice(2), picked:undefined, drawing:undefined, drawingStep:undefined, drafts:undefined, correct:[],
    last:{drawer:state.drawer, reason, correct:state.correct.length},
  };
}

function submitDrawing(state:CizgiScoreState, drawing:Drawing):CizgiScoreState {
  const parsed = drawingSchema.safeParse(drawing);
  if (!parsed.success || !parsed.data.strokes.length) throw new RuleError('invalid_drawing');
  return {...state, phase:'guess', step:state.step+1, drawing:parsed.data, drawingStep:state.step, drafts:undefined};
}

function recap(state:CizgiScoreState):CizgiScoreState {
  return {...state, phase:'recap', step:state.step+1, last:{drawer:state.drawer, reason:'guessesClosed', correct:state.correct.length}};
}

export function advanceCizgiScore(state:CizgiScoreState, available:string[], random:Random):CizgiScoreState {
  switch (state.phase) {
    case 'choose': return nextDrawer(state, available, random, 'choiceExpired');
    case 'draw': {
      const draft = state.drafts?.[state.drawer]?.action;
      return draft?.type==='cizgi.drawing' && draft.drawing.strokes.length
        ? submitDrawing(state,draft.drawing) : nextDrawer(state,available,random,'drawingExpired');
    }
    case 'guess': return recap(state);
    case 'recap': return nextDrawer(state, available, random, 'guessesClosed');
    case 'finished': return state;
  }
}

export function cizgiScoreDuration(state:CizgiScoreState) {
  if (state.phase==='recap') return 5_000;
  const base = state.phase==='choose' ? 18_000 : state.phase==='draw' ? 75_000 : 50_000;
  return Math.round(base*(state.pace==='relaxed'?1.4:state.pace==='quick'?.7:1));
}

function legal(state:CizgiScoreState, player:string) {
  if (player===state.drawer) {
    if (state.phase==='choose') return ['cizgi.choose'];
    if (state.phase==='draw') return ['cizgi.drawing'];
  } else if (state.phase==='guess' && !state.correct.includes(player)) return ['cizgi.guess'];
  return [];
}

function apply(state:CizgiScoreState, player:string, action:GameAction):CizgiScoreState {
  if (!state.players.includes(player) || !legal(state,player).includes(action.type)) throw new RuleError('invalid_action');
  if (!('step' in action) || action.step!==state.step) throw new RuleError('stale_state');
  if (action.type==='cizgi.choose') {
    if (action.choice!==0 && action.choice!==1) throw new RuleError('invalid_action');
    return {...state, phase:'draw', step:state.step+1, picked:action.choice};
  }
  if (action.type==='cizgi.drawing') return submitDrawing(state, action.drawing);
  if (action.type!=='cizgi.guess' || state.picked===undefined) throw new RuleError('invalid_action');
  const answer = prompts[state.choices[state.picked]];
  const guess = normalizeAnswer(action.text);
  if (!Object.values(answer).some(word=>normalizeAnswer(word)===guess)) throw new RuleError('cizgiWrongGuess');
  const scores = {...state.scores, [player]:state.scores[player]+guessRewards[state.correct.length],
    [state.drawer]:state.scores[state.drawer]+drawerReward};
  const correct = [...state.correct, player];
  // The guesser's reward is applied first if both players cross the line on the same guess.
  const winner = scores[player]>=state.target ? player : scores[state.drawer]>=state.target ? state.drawer : undefined;
  const next = {...state, scores, correct};
  if (winner) return {...next, step:state.step+1, phase:'finished', winner};
  return correct.length===state.players.length-1 ? recap(next) : next;
}

function project(state:CizgiScoreState, player:string, version:number):CizgiView {
  if (!state.players.includes(player)) throw new RuleError('no_game');
  const isDrawer = player===state.drawer;
  const word = state.picked===undefined ? undefined : prompts[state.choices[state.picked]][state.language];
  const phase = state.phase==='finished'?'reveal':state.phase==='choose'?'write':state.phase==='recap'?'guess':state.phase;
  const showingDrawing = state.phase==='guess' || state.phase==='recap';
  return {
    kind:'cizgi', rule:state.rule, version, phase, step:state.step, phases:state.players.length,
    roster:[...state.players], submitted:[...state.correct], submittedByYou:state.correct.includes(player),
    hand:[], turn:state.drawer, counts:{}, stock:0, round:state.round, scores:{...state.scores}, roundResult:null,
    result:state.winner ? {winners:[state.winner], scores:{...state.scores}, reason:'finish'} : null,
    legal:legal(state,player), consent:[], readiness:[], reactions:{},
    ...(isDrawer && state.drafts?.[player] && {draft:structuredClone(state.drafts[player])}),
    ...(showingDrawing && state.drawingStep!==undefined && {
      previous:{kind:'drawing', player:state.drawer, step:state.drawingStep, ref:{chain:0,step:state.drawingStep}},
    }),
    scoreGame:{
      phase:state.phase, target:state.target, drawer:state.drawer, correct:[...state.correct],
      ...(isDrawer && state.phase==='choose' && {choices:[prompts[state.choices[0]][state.language],prompts[state.choices[1]][state.language]]}),
      ...((isDrawer && state.phase==='draw' || state.phase==='recap' || state.phase==='finished') && {answer:word}),
      ...(state.last && {last:{...state.last}}),
    },
  };
}

export const cizgiScore:GamePlugin<CizgiScoreState,CizgiView> = {
  ruleVersion:'cizgi-2', start, project, apply, next:state=>state, bot:()=>null, timeout:()=>null,
};
