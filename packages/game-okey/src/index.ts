import { RuleError, shuffled, type GameConfig, type GamePlugin, type Random } from '../../game-core/src/index';
import type { GameAction, GameResult, OkeyView, OkeyWinningHand, Tile } from '../../shared/src/index';
import { createOkeyTiles, effectiveFace, isOkey, jokerFace, publicTile, type NumberedTile, type PhysicalTile } from './tiles';
import { groupOkeyHand, validateOkeyHand, type WinningKind } from './validator';

export { createOkeyTiles } from './tiles';
export { validateOkeyHand } from './validator';

const classicRule = 'okey-classic-v2';
const partnershipRule = 'okey-partnership-v2';
const capacity = 4;
const maxDiscardTurnsWithoutStock = 8 * capacity;

export type OkeyState = {
  config: GameConfig;
  round: number;
  dealer: number;
  turn: number;
  stage: 'draw' | 'discard';
  stock: PhysicalTile[];
  hands: Record<string, PhysicalTile[]>;
  discards: Record<string, PhysicalTile[]>;
  indicator: NumberedTile;
  indicatorEligible: string[];
  indicatorClaim: { player: string; tile: NumberedTile } | null;
  scores: Record<string, number>;
  roundResult: GameResult | null;
  result: GameResult | null;
  discardTurnsWithoutStock?: number;
  drewFromDiscard?: boolean;
  winningHand?: OkeyWinningHand;
  drawCause?: OkeyView['drawCause'];
};

function rightOf(index: number): number {
  return (index + capacity - 1) % capacity;
}

function leftOf(index: number): number {
  return (index + 1) % capacity;
}

function seat(state: OkeyState, index: number): string {
  return state.config.players[index]!;
}

function deal(config: GameConfig, random: Random, dealer: number, round: number, scores: Record<string, number>): OkeyState {
  const stock = shuffled(createOkeyTiles(), random);
  const indicatorIndex = stock.findIndex(tile => tile.color !== null);
  const indicator = stock.splice(indicatorIndex, 1)[0] as NumberedTile;
  const turn = rightOf(dealer);
  const hands = Object.fromEntries(config.players.map((player, index) => [
    player, stock.splice(0, index === turn ? 15 : 14),
  ]));
  const indicatorEligible = config.players.filter(player => hands[player]!.some(tile =>
    tile.color === indicator.color && tile.number === indicator.number,
  ));

  return {
    config, round, dealer, turn, stage: 'discard', stock, hands, indicator, indicatorEligible,
    indicatorClaim: null,
    discards: Object.fromEntries(config.players.map(player => [player, []])),
    scores,
    roundResult: null,
    result: null,
  };
}

function start(config: GameConfig, random: Random): OkeyState {
  if (config.players.length !== capacity || new Set(config.players).size !== capacity || config.players.some(player => !player)) {
    throw new RuleError('invalid_players');
  }
  return deal(
    { ...config, players: [...config.players] },
    random,
    random(capacity),
    1,
    Object.fromEntries(config.players.map(player => [player, 20])),
  );
}

function winningSeats(state: OkeyState, player: string): string[] {
  if (!state.config.teams) return [player];
  const index = state.config.players.indexOf(player);
  return state.config.players.filter((_, seatIndex) => seatIndex % 2 === index % 2);
}

function debitOpponents(state: OkeyState, winners: string[], debit: number): Record<string, number> {
  return Object.fromEntries(state.config.players.map(player => [
    player, state.scores[player]! - (winners.includes(player) ? 0 : debit),
  ]));
}

function closeRound(state: OkeyState, player?: string, debit = 0): OkeyState {
  const winners = player ? winningSeats(state, player) : [];
  const scores = debitOpponents(state, winners, debit);
  const roundResult: GameResult = {
    winners,
    scores,
    reason: player ? 'finish' : 'draw',
    ...(player ? { roundWinner: player } : {}),
  };

  if (state.config.length === 'quick') return { ...state, scores, roundResult, result: roundResult };
  if (state.config.players.every(id => scores[id]! > 0)) return { ...state, scores, roundResult };

  const bestScore = Math.max(...Object.values(scores));
  const placement = state.config.players.filter(id => scores[id] === bestScore);
  const tiedTeams = state.config.teams && placement.length === capacity;
  return {
    ...state, scores, roundResult,
    result: {
      ...roundResult,
      winners: tiedTeams ? [] : placement,
      reason: tiedTeams ? 'draw' : 'finish',
    },
  };
}

function mayClaimIndicator(state: OkeyState, player: string): boolean {
  return state.indicatorClaim === null && state.indicatorEligible.includes(player);
}

function claimIndicator(state: OkeyState, player: string): OkeyState {
  if (!mayClaimIndicator(state, player)) throw new RuleError('indicator_unavailable');
  const tile = state.hands[player]!.find(piece =>
    piece.color === state.indicator.color && piece.number === state.indicator.number,
  ) as NumberedTile | undefined;
  if (!tile) throw new RuleError('indicator_unavailable');
  return {
    ...state,
    indicatorClaim: { player, tile },
    scores: debitOpponents(state, winningSeats(state, player), 1),
  };
}

function draw(state: OkeyState, player: string, action: 'draw' | 'take'): OkeyState {
  if (state.stage !== 'draw') throw new RuleError('must_discard');
  const preceding = seat(state, leftOf(state.turn));
  const pile = action === 'draw' ? state.stock : state.discards[preceding]!;
  const taken = pile.at(-1);
  if (!taken) {
    if (action === 'draw') return closeRound({ ...state, drawCause: 'empty_stock' });
    throw new RuleError('empty_discard');
  }

  return {
    ...state,
    stage: 'discard',
    drewFromDiscard: action === 'take',
    discardTurnsWithoutStock: action === 'draw' ? 0 : state.discardTurnsWithoutStock,
    stock: action === 'draw' ? pile.slice(0, -1) : state.stock,
    discards: action === 'take' ? { ...state.discards, [preceding]: pile.slice(0, -1) } : state.discards,
    hands: { ...state.hands, [player]: [...state.hands[player]!, taken] },
    indicatorEligible: state.indicatorEligible.filter(id => id !== player),
  };
}

function discard(state: OkeyState, player: string, id: string, finishing: boolean): OkeyState {
  if (state.stage !== 'discard') throw new RuleError('must_draw');
  const hand = state.hands[player]!;
  const tile = hand.find(item => item.id === id);
  if (!tile) throw new RuleError('tile_not_owned');

  const remaining = hand.filter(item => item.id !== id);
  const next: OkeyState = {
    ...state,
    hands: { ...state.hands, [player]: remaining },
    discards: { ...state.discards, [player]: [...state.discards[player]!, tile] },
    indicatorEligible: state.indicatorEligible.filter(eligible => eligible !== player),
  };

  if (!finishing) {
    const discardTurnsWithoutStock = (state.discardTurnsWithoutStock ?? 0) + Number(state.drewFromDiscard === true);
    const advanced: OkeyState = { ...next, discardTurnsWithoutStock, stage: 'draw', turn: rightOf(state.turn) };
    return discardTurnsWithoutStock >= maxDiscardTurnsWithoutStock
      ? closeRound({ ...advanced, drawCause: 'no_stock_progress' })
      : advanced;
  }

  const grouping = groupOkeyHand(remaining, state.indicator, state.config.circularSequences === true);
  if (!grouping) throw new RuleError('invalid_winning_hand');
  const joker = jokerFace(state.indicator);
  const jokerDiscard = isOkey(tile, joker);
  const debit = finishDebit(grouping.kind, jokerDiscard);
  const winners = winningSeats(state, player);
  return closeRound({
    ...next,
    winningHand: {
      ...grouping, player, discard: publicTile(tile, joker), jokerDiscard, debit,
      charged: state.config.players.filter(id => !winners.includes(id)),
      before: { ...state.scores },
    },
  }, player, debit);
}

function finishDebit(kind: WinningKind, jokerDiscard: boolean): number {
  return (kind === 'pairs' ? 4 : 2) * (jokerDiscard ? 2 : 1);
}

function apply(state: OkeyState, player: string, action: GameAction): OkeyState {
  if (!state.config.players.includes(player)) throw new RuleError('not_a_player');
  if (state.roundResult) throw new RuleError('round_ended');
  if (action.type === 'indicator') return claimIndicator(state, player);
  if (player !== seat(state, state.turn)) throw new RuleError('not_your_turn');

  switch (action.type) {
    case 'draw':
    case 'take':
      return draw(state, player, action.type);
    case 'discard':
    case 'finish':
      return discard(state, player, action.id, action.type === 'finish');
    default:
      throw new RuleError('invalid_action');
  }
}

function project(state: OkeyState, player: string, version: number): OkeyView {
  const ownIndex = state.config.players.indexOf(player);
  if (ownIndex < 0) throw new RuleError('not_a_player');

  const joker = jokerFace(state.indicator);
  const visible = (tile: PhysicalTile) => publicTile(tile, joker);
  const turn = seat(state, state.turn);
  const takingFrom = seat(state, leftOf(state.turn));
  const ownPredecessor = seat(state, leftOf(ownIndex));
  const discards = Object.fromEntries(state.config.players.map(id => {
    const pile = state.discards[id]!;
    return [id, (id === player || id === ownPredecessor ? pile : pile.slice(-1)).map(visible)];
  }));

  const legal: string[] = [];
  if (!state.roundResult) {
    if (mayClaimIndicator(state, player)) legal.push('indicator');
    if (turn === player) {
      if (state.stage === 'draw') {
        legal.push('draw');
        if (state.discards[takingFrom]!.length > 0) legal.push('take');
      } else {
        legal.push('discard', 'finish');
      }
    }
  }

  const revealed: Record<string, Tile[]> = Object.create(null);
  if (state.indicatorClaim) revealed[state.indicatorClaim.player] = [visible(state.indicatorClaim.tile)];
  if (state.roundResult?.roundWinner) {
    const winner = state.roundResult.roundWinner;
    revealed[winner] = state.hands[winner]!.map(visible);
  }

  return {
    kind: 'okey',
    circularSequences: state.config.circularSequences === true,
    rule: state.config.teams ? partnershipRule : classicRule,
    version,
    turn,
    counts: Object.fromEntries(state.config.players.map(id => [id, state.hands[id]!.length])),
    stock: state.stock.length,
    round: state.round,
    result: state.result,
    scores: { ...state.scores },
    roundResult: state.roundResult,
    legal,
    hand: state.hands[player]!.map(visible),
    indicator: visible(state.indicator),
    joker,
    discards,
    takingFrom,
    revealed,
    winningHand: state.winningHand,
    drawCause: state.drawCause,
  };
}

function next(state: OkeyState, random: Random): OkeyState {
  if (!state.roundResult || state.result) throw new RuleError('no_next_round');
  return deal(state.config, random, rightOf(state.dealer), state.round + 1, state.scores);
}

function bestFinish(hand: readonly PhysicalTile[], indicator: NumberedTile, circular = false): PhysicalTile | null {
  let best: PhysicalTile | null = null;
  let score = 0;
  const joker = jokerFace(indicator);
  const considered = new Set<string>();
  for (const tile of hand) {
    const signature = `${tile.color}-${tile.number}`;
    if (considered.has(signature)) continue;
    considered.add(signature);

    const jokerDiscard = isOkey(tile, joker);
    if (score >= (jokerDiscard ? 8 : 4)) continue;
    const kind = validateOkeyHand(hand.filter(other => other.id !== tile.id), indicator, circular);
    if (!kind) continue;
    const awarded = finishDebit(kind, jokerDiscard);
    if (awarded > score) {
      best = tile;
      score = awarded;
    }
  }
  return best;
}

function affinity(tile: PhysicalTile, hand: readonly PhysicalTile[], indicator: NumberedTile): number {
  const joker = jokerFace(indicator);
  if (isOkey(tile, joker)) return 100;
  const face = effectiveFace(tile, joker);
  let score = 0;
  const seen = new Set<string>();
  for (const other of hand) {
    if (other.id === tile.id || isOkey(other, joker)) continue;
    const neighbor = effectiveFace(other, joker);
    const signature = `${neighbor.color}-${neighbor.number}`;
    if (seen.has(signature)) continue;
    seen.add(signature);

    if (face.number === neighbor.number) score += face.color === neighbor.color ? 1.8 : 1.2;
    else if (face.color === neighbor.color) {
      const diff = Math.abs(face.number - neighbor.number);
      const ace = face.number === 1 || neighbor.number === 1;
      if (diff === 1 || (ace && diff === 12)) score += 1.45;
      else if (diff === 2 || (ace && diff === 11)) score += 0.8;
    }
  }
  return score;
}

function weakestTile(hand: readonly PhysicalTile[], indicator: NumberedTile): PhysicalTile {
  let tile = hand[0]!;
  let score = affinity(tile, hand, indicator);
  for (const option of hand.slice(1)) {
    const nextScore = affinity(option, hand, indicator);
    if (nextScore < score) {
      tile = option;
      score = nextScore;
    }
  }
  return tile;
}

function bot(state: OkeyState): GameAction | null {
  if (state.roundResult) return null;
  const player = seat(state, state.turn);
  if (mayClaimIndicator(state, player)) return { type: 'indicator' };
  const hand = state.hands[player]!;
  if (state.stage === 'discard') {
    const finish = bestFinish(hand, state.indicator, state.config.circularSequences === true);
    return finish ? { type: 'finish', id: finish.id }
      : { type: 'discard', id: weakestTile(hand, state.indicator).id };
  }

  const previous = state.discards[seat(state, leftOf(state.turn))]!.at(-1);
  if (previous) {
    const expanded = [...hand, previous];
    if (bestFinish(expanded, state.indicator)) return { type: 'take' };
    if (state.stock.length && affinity(previous, hand, state.indicator) >= 2.2
      && weakestTile(expanded, state.indicator).id !== previous.id) return { type: 'take' };
  }
  return { type: 'draw' };
}

function timeout(state: OkeyState): GameAction | null {
  if (state.roundResult) return null;
  if (state.stage === 'draw') return { type: 'draw' };
  const hand = state.hands[seat(state, state.turn)]!;
  return { type: 'discard', id: weakestTile(hand, state.indicator).id };
}

export const okey: GamePlugin<OkeyState, OkeyView> = {
  ruleVersion: classicRule,
  start,
  project,
  apply,
  next,
  bot,
  timeout,
};
