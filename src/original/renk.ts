import { RuleError, shuffled, type GameConfig, type GamePlugin, type Random } from './plugin';
import type { Card, CardAction, Color, GameAction, GameResult, RenkView } from './shared';

const colors = ['red', 'yellow', 'green', 'blue'] as const;
const classicRule = 'renk-classic-v1';
const partnershipRule = 'renk-partnership-v1';

type Penalty = ({ kind: 'draw2'; actor: number }
  | { kind: 'wild4'; actor: number; hadMatchingColor: boolean }) & { amount?: number; previous?: Penalty; challengeable?: boolean };

function penaltyCount(penalty: Penalty): number {
  return penalty.amount ?? (penalty.kind === 'draw2' ? 2 : 4);
}
function stacks(state: RenkState, card: Card): boolean {
  return state.stacking === true && state.pending !== null &&
    (card.kind === 'wild4' || card.kind === 'draw2' && state.pending.kind === 'draw2');
}

export type RenkState = {
  players: string[];
  stacking?: boolean;
  sevenZero?: boolean;
  swapPending?: number | null;
  teams: boolean;
  length: GameConfig['length'];
  round: number;
  dealer: number;
  turn: number;
  direction: 1 | -1;
  hands: Card[][];
  stock: Card[];
  discards: Card[];
  color: Color | null;
  drawn: string | null;
  pending: Penalty | null;
  vulnerable: number | null;
  stalledTurns: number;
  proof?:Card[];
  lastChallenge: NonNullable<RenkView['lastChallenge']> | null;
  scores: number[];
  result: GameResult | null;
  roundResult: GameResult | null;
};

function deck(): Card[] {
  const cards: Card[] = [];
  for (const color of colors) {
    for (let number = 0; number <= 9; number++) {
      const first = { id: `${color}-${number}-1`, color, kind: 'number' as const, number };
      cards.push(first);
      if (number > 0) cards.push({ ...first, id: `${color}-${number}-2` });
    }
    for (const kind of ['skip', 'reverse', 'draw2'] as const) {
      cards.push({ id: `${color}-${kind}-1`, color, kind }, { id: `${color}-${kind}-2`, color, kind });
    }
  }
  for (const kind of ['wild', 'wild4'] as const) {
    for (let copy = 1; copy <= 4; copy++) cards.push({ id: `${kind}-${copy}`, color: null, kind });
  }
  return cards;
}

function offset(state: RenkState, from = state.turn, steps = 1): number {
  const seats = state.players.length;
  return (from + state.direction * steps + seats) % seats;
}

function top(state: RenkState): Card {
  return state.discards[state.discards.length - 1];
}

function isColor(value: unknown): value is Color {
  return colors.some((color) => color === value);
}

export function restrictedFour(state:RenkState,card:Card) {
 return card.kind==='wild4' && state.hands[state.turn].some(c=>c.color!==null && c.color===state.color)
}
function matches(state: RenkState, card: Card): boolean {
  if(restrictedFour(state,card))return false;
  const current = top(state);
  if (card.color === null || card.color === state.color) return true;
  if (card.kind === 'number') return current.kind === 'number' && card.number === current.number;
  return card.kind === current.kind;
}

function eligibleCards(state: RenkState): Card[] {
  return state.hands[state.turn].filter((card) =>
    (!state.drawn || card.id === state.drawn) && (state.pending ? stacks(state, card) : matches(state, card)));
}

function canDraw(state: RenkState): boolean {
  return state.stock.length > 0 || state.discards.length > 1;
}

function drawCards(state: RenkState, seat: number, count: number, random: Random): RenkState {
  let stock = [...state.stock];
  let discards = state.discards;
  const cards: Card[] = [];
  while (cards.length < count) {
    if (!stock.length) {
      if (discards.length === 1) break;
      stock = shuffled(discards.slice(0, -1), random);
      discards = [discards[discards.length - 1]];
    }
    cards.push(stock.pop()!);
  }
  return {
    ...state,
    stock,
    discards,
    hands: state.hands.map((hand, index) => index === seat ? [...hand, ...cards] : hand),
  };
}

function startRound(
  config: GameConfig,
  dealer: number,
  round: number,
  scores: number[],
  random: Random,
): RenkState {
  let stock = shuffled(deck(), random);
  const hands: Card[][] = config.players.map(() => []);
  const seats = config.players.length;
  for (let card = 0; card < 7; card++) {
    for (let place = 1; place <= seats; place++) hands[(dealer + place) % seats].push(stock.pop()!);
  }

  const rejected: Card[] = [];
  let opening = stock.pop()!;
  while (opening.kind === 'wild4') {
    rejected.push(opening);
    opening = stock.pop()!;
  }
  if (rejected.length) stock = shuffled([...stock, ...rejected], random);

  const state: RenkState = {
    players: [...config.players],
    stacking: config.stacking === true,
    sevenZero: config.sevenZero === true,
    swapPending: null,
    length: config.length,
    teams: config.teams,
    dealer,
    round,
    scores,
    turn: (dealer + 1) % seats,
    direction: 1,
    hands,
    stock,
    discards: [opening],
    color: opening.color,
    drawn: null,
    pending: null,
    vulnerable: null,
    stalledTurns: 0,
    lastChallenge: null,
    result: null,
    roundResult: null,
  };
  switch (opening.kind) {
    case 'reverse':
      return { ...state, turn: dealer, direction: -1 };
    case 'skip':
      return { ...state, turn: offset(state) };
    case 'draw2':
      if(state.stacking) return {...state,pending:{kind:'draw2',actor:dealer,amount:2}};
      return { ...drawCards(state, state.turn, 2, random), turn: offset(state) };
    default:
      return state;
  }
}

function start(config: GameConfig, random: Random): RenkState {
  const seats = config.players.length;
  if (seats < 2 || seats > 10 || (config.teams && seats !== 4) ||
      config.players.some((player) => !player) || new Set(config.players).size !== seats) {
    throw new RuleError('invalid_seats');
  }
  return startRound(config, random(seats), 1, config.players.map(() => 0), random);
}

function points(card: Card): number {
  if (card.kind === 'number') return card.number!;
  return card.color === null ? 50 : 20;
}

function scoreByPlayer(state: RenkState, scores = state.scores): Record<string, number> {
  return Object.fromEntries(state.players.map((player, index) => [player, scores[index]]));
}

function finish(state: RenkState, winner: number | null): RenkState {
  const winningSeats = winner === null ? [] : state.teams
    ? [winner, (winner + 2) % 4]
    : [winner];
  const score = state.hands.reduce((sum, hand, index) => winningSeats.includes(index)
    ? sum
    : sum + hand.reduce((value, card) => value + points(card), 0), 0);
  const scores = state.scores.map((total, index) => winningSeats.includes(index) ? total + score : total);
  const roundResult: GameResult = {
    winners: winningSeats.map((index) => state.players[index]),
    scores: scoreByPlayer(state, scores),
    reason: winner === null ? 'draw' : 'finish',
    ...(winner === null ? {} : { roundWinner: state.players[winner] }),
  };
  const matchOver = state.length === 'quick' || scores.some((total) => total >= 500);
  return { ...state, scores, roundResult, result: matchOver ? roundResult : null, vulnerable: null, drawn: null, swapPending: null, pending: null };
}

function next(state: RenkState, random: Random): RenkState {
  if (!state.roundResult || state.result) throw new RuleError('no_next_round');
  const dealer = (state.dealer + 1) % state.players.length;
  return startRound(state, dealer, state.round + 1, [...state.scores], random);
}

// A newly reduced hand opens its window for its recipient on an immediate
// transfer. Existing one-card hands transfer with their UNO status resolved.
function transferHands(state: RenkState, target?: number, declareForRecipient = false): RenkState {
  const actor = state.turn;
  const hands = target === undefined
    ? state.hands.map((_, seat) => state.hands[offset(state, seat, state.players.length - 1)])
    : state.hands.map((hand, seat) => seat === actor ? state.hands[target] : seat === target ? state.hands[actor] : hand);
  const transferred = {...state, hands, swapPending:null,
    vulnerable:declareForRecipient ? target ?? offset(state) : null, turn:offset(state)};
  const winner = hands.findIndex(hand => hand.length === 0);
  return winner === -1 ? transferred : finish(transferred, winner);
}

function applyCard(
  state: RenkState,
  action: Extract<CardAction, { type: 'play' }>,
  random: Random,
): RenkState {
  const actor = state.turn;
  const card = state.hands[actor].find(({ id }) => id === action.id);
  if (!card) throw new RuleError('card_not_owned');
  if ((state.drawn && card.id !== state.drawn) || !(state.pending ? stacks(state, card) : matches(state, card) || (action.bluff===true && restrictedFour(state,card)))) throw new RuleError('invalid_card');
  if (card.color === null && !isColor(action.color)) throw new RuleError('color_required');

  const hand = state.hands[actor].filter(({ id }) => id !== card.id);
  const vulnerable = hand.length === 1 && !action.declare ? actor : null;
  const nextState: RenkState = {
    ...state,
    hands: state.hands.map((cards, index) => index === actor ? hand : cards),
    discards: [...state.discards, card],
    color: card.color ?? action.color!,
    drawn: null,
    stalledTurns: 0,
    vulnerable,
    lastChallenge: null,
    turn: offset(state),
  };

  if (!hand.length && card.kind === 'number' && (card.number === 0 || card.number === 7)) return finish(nextState, actor);

  if (state.sevenZero && card.kind === 'number' && (card.number === 7 || card.number === 0)) {
    const transferring = {...nextState, turn:actor};
    if (card.number === 0) return transferHands(transferring, undefined, hand.length === 1);
    if (state.players.length === 2) return transferHands(transferring, offset(state), hand.length === 1);
    return {...transferring, swapPending:actor};
  }

  if (card.kind === 'wild4') {
    const hadMatchingColor = hand.some((other) => other.color !== null && other.color === state.color);
    return { ...nextState, proof: hand, pending: { kind: 'wild4', actor, hadMatchingColor, ...(state.stacking && {amount: (state.pending ? penaltyCount(state.pending) : 0) + 4, previous: state.pending ? {...state.pending,challengeable:false} : undefined}) } };
  }

  if (card.kind === 'draw2') {
    if (state.stacking) return {...nextState, pending:{kind:'draw2', actor, amount:(state.pending ? penaltyCount(state.pending) : 0) + 2}};

    const penalized = drawCards(nextState, nextState.turn, 2, random);
    return hand.length ? { ...penalized, turn: offset(penalized) } : finish(penalized, actor);
  }

  if (!hand.length) return finish(nextState, actor);
  if (card.kind === 'skip') return { ...nextState, turn: offset(state, actor, 2) };
  if (card.kind === 'reverse') {
    const direction: RenkState['direction'] = state.direction === 1 ? -1 : 1;
    const reversed = { ...nextState, direction };
    return { ...reversed, turn: state.players.length === 2 ? actor : offset(reversed, actor) };
  }
  return nextState;
}

function settlePenalty(state: RenkState, penalty: Penalty, challenge: boolean, random: Random): RenkState {
  const target = state.turn;
  const success = challenge && penalty.kind === 'wild4' && penalty.hadMatchingColor;
  const recipient = success ? penalty.actor : target;
  // A successful challenge removes only the latest +4; the earlier stack still needs a response.
  const count = success ? 4 : penaltyCount(penalty) + (challenge ? 2 : 0);
  const settled: RenkState = {
    ...drawCards(state, recipient, count, random),
    pending: success ? penalty.previous ?? null : null,
    vulnerable: null,
    turn: success ? target : offset(state),
    proof: challenge ? state.proof : undefined,
    lastChallenge: challenge ? {
      by: state.players[target],
      against: state.players[penalty.actor],
      succeeded: success,
    } : null,
  };
  const winner = settled.hands.findIndex(hand => hand.length === 0);
  return settled.pending || winner < 0 ? settled : finish(settled, winner);
}

function takeTurnDraw(state: RenkState, random: Random): RenkState {
  if (state.drawn) throw new RuleError('cannot_draw');
  if (!canDraw(state)) {
    if (eligibleCards(state).length) throw new RuleError('cannot_draw');
    const stalled = { ...state, vulnerable: null, stalledTurns: state.stalledTurns + 1, turn: offset(state) };
    return stalled.stalledTurns === state.players.length ? finish(stalled, null) : stalled;
  }
  const next = drawCards({ ...state, vulnerable: null, stalledTurns: 0 }, state.turn, 1, random);
  const card = next.hands[state.turn].at(-1)!;
  return matches(next, card)
    ? { ...next, drawn: card.id }
    : { ...next, turn: offset(state) };
}

function apply(state: RenkState, player: string, action: GameAction, random: Random): RenkState {
  const seat = state.players.indexOf(player);
  if (seat === -1) throw new RuleError('not_seated');
  if (state.roundResult) throw new RuleError('round_over');
  if (action.type === 'catch') {
    if(state.vulnerable===null || state.vulnerable===seat || (state.teams && (seat+2)%4===state.vulnerable))throw new RuleError('nothing_to_catch');
    return drawCards({...state,vulnerable:null},state.vulnerable,2,random);
  }
  if (action.type === 'declare') {
    if (state.vulnerable !== seat || state.hands[seat].length !== 1) throw new RuleError('nothing_to_declare');
    return { ...state, vulnerable: null };
  }
  // Close the UNO window with an automatic catch before the next turn.
  if (state.vulnerable !== null && action.type !== 'chooseSwap') {
    state = drawCards({...state, vulnerable:null}, state.vulnerable, 2, random);
  }

  if (state.swapPending !== undefined && state.swapPending !== null) {
    if (seat !== state.swapPending || action.type !== 'chooseSwap') throw new RuleError('swap_pending');
    const target = state.players.indexOf(action.player);
    if (target === -1 || target === seat) throw new RuleError('invalid_swap_target');
    return transferHands(state, target);
  }

  if (seat !== state.turn) throw new RuleError('not_your_turn');

  if (state.pending) {
    if (action.type === 'play' && state.stacking) return applyCard(state, action, random);
    if (action.type === 'accept') return settlePenalty(state, state.pending, false, random);
    if (action.type === 'challenge' && state.pending.kind === 'wild4' && state.pending.challengeable !== false) {
      return settlePenalty(state, state.pending, true, random);
    }
    throw new RuleError('penalty_pending');
  }
  if (state.color === null) {
    if (action.type !== 'chooseColor' || !isColor(action.color)) throw new RuleError('color_required');
    return { ...state, color: action.color };
  }

  switch (action.type) {
    case 'play':
      return applyCard(state, action, random);
    case 'draw':
      return takeTurnDraw(state, random);
    case 'pass':
      if (!state.drawn) throw new RuleError('cannot_pass');
      return { ...state, drawn: null, vulnerable: null, turn: offset(state) };
    default:
      throw new RuleError('invalid_action');
  }
}

function projectResult(result: GameResult | null): GameResult | null {
  return result && { ...result, scores: { ...result.scores }, winners: [...result.winners] };
}

function project(state: RenkState, player: string, version: number): RenkView {
  const seat = state.players.indexOf(player);
  if (seat === -1) throw new RuleError('not_seated');
  const legal: string[] = [];
  let playable: string[] = [];
  const active = seat === state.turn && !state.roundResult;
  if (!state.roundResult && state.vulnerable !== null) {
    if (state.vulnerable === seat && state.hands[seat].length === 1) legal.push('declare');
    else if(!state.teams || (seat+2)%4!==state.vulnerable)legal.push('catch');
  }
  if(active){
    if (state.swapPending !== undefined && state.swapPending !== null) {
      legal.push('chooseSwap');
    } else if (state.pending) {
      playable = eligibleCards(state).map(card => card.id);
      if (playable.length) legal.push('play');
      legal.push('accept');
      if (state.pending.kind === 'wild4' && state.pending.challengeable !== false) legal.push('challenge');
    } else if (state.color === null) {
      legal.push('chooseColor');
    } else {
      playable = eligibleCards(state).map(({ id }) => id);
      if (playable.length) legal.push('play');
      if (state.drawn) legal.push('pass');
      else if (canDraw(state) || !playable.length) legal.push('draw');
    }
  }

  return {
    kind: 'renk',
    stacking: state.stacking === true,
    penaltyCount: state.pending ? penaltyCount(state.pending) : 0,
    sevenZero: state.sevenZero === true,
    swapPending: state.swapPending !== undefined && state.swapPending !== null
      ? {actor:state.players[state.swapPending], targets:state.players.filter((_,i) => i !== state.swapPending)} : null,
    version,
    rule: state.teams ? partnershipRule : classicRule,
    turn: state.players[state.turn],
    stock: state.stock.length,
    round: state.round,
    result: projectResult(state.result),
    scores: scoreByPlayer(state),
    roundResult: projectResult(state.roundResult),
    counts: Object.fromEntries(state.players.map((id, index) => [id, state.hands[index].length])),
    legal,
    ...(state.teams && seat >= 0 && { teammate: {
      player: state.players[(seat + 2) % 4],
      hand: state.hands[(seat + 2) % 4].map(card => ({...card})),
    }}),
    hand: state.hands[seat].map((card) => ({ ...card })),
    top: { ...top(state) },
    color: state.color,
    direction: state.direction,
    drawn: active ? state.drawn : null,
    penalty: state.pending !== null,
    vulnerable: state.vulnerable === null ? null : state.players[state.vulnerable],
    playable,
    ...(state.lastChallenge?.by===player&&state.proof&&{challengeProof:state.proof.map(c=>({...c}))}),
    lastChallenge: state.lastChallenge && { ...state.lastChallenge },
  };
}

function preferredColor(hand: readonly Card[]): Color {
  let preferred: Color = colors[0];
  let maximum = -1;
  for (const color of colors) {
    const count = hand.filter((card) => card.color === color).length;
    if (count > maximum) {
      preferred = color;
      maximum = count;
    }
  }
  return preferred;
}

function botPlay(state: RenkState): CardAction | null {
  const hand = state.hands[state.turn];
  const card = eligibleCards(state).find((candidate) => candidate.kind !== 'wild4' ||
    !hand.some(({ color }) => color !== null && color === state.color));
  if (!card) return null;
  return {
    type: 'play',
    id: card.id,
    ...(card.color === null ? { color: preferredColor(hand) } : {}),
    ...(hand.length === 2 ? { declare: true } : {}),
  };
}

function timeout(state: RenkState): CardAction | null {
  if (state.roundResult) return null;
  if (state.swapPending !== undefined && state.swapPending !== null) {
    const targets = state.players.map((player,seat) => ({player,seat})).filter(({seat}) => seat !== state.swapPending);
    targets.sort((a,b) => state.hands[a.seat].length - state.hands[b.seat].length || a.seat - b.seat);
    return {type:'chooseSwap', player:targets[0].player};
  }
  if (state.pending) return { type: 'accept' };
  if (state.color === null) return { type: 'chooseColor', color: preferredColor(state.hands[state.turn]) };
  if (state.drawn) return { type: 'pass' };
  if (!canDraw(state)) return botPlay(state) ?? { type: 'draw' };
  return { type: 'draw' };
}

function bot(state: RenkState): CardAction | null {
  if (state.pending && state.stacking) return botPlay(state) ?? timeout(state);
  if (state.roundResult || state.pending || state.swapPending != null || state.color === null) return timeout(state);
  return botPlay(state) ?? timeout(state);
}

export const renk: GamePlugin<RenkState, RenkView> = {
  ruleVersion: classicRule,
  start,
  project,
  apply,
  next,
  bot,
  timeout,

};
