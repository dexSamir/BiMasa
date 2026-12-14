import { describe, expect, it } from 'vitest';
import type { Random } from '@bimasa/game-core';
import type { Card, Color, GameAction } from '@bimasa/shared';
import { renk, type RenkState } from './index';

const seats = ['a', 'b', 'c', 'd'];
const unchanged: Random = (limit) => limit - 1;

function seeded(seed: number): Random {
  return (limit) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 2 ** 32 * limit);
  };
}

function number(id: string, color: Color, rank: number): Card {
  return { id, color, kind: 'number', number: rank };
}

function action(id: string, kind: Card['kind'], color: Color | null = null): Card {
  return { id, kind, color };
}

function fixture(overrides: Partial<RenkState> = {}): RenkState {
  return {
    ...renk.start({ players: seats, length: 'quick', teams: false }, unchanged),
    turn: 0,
    dealer: 3,
    direction: 1,
    color: 'red',
    discards: [number('top', 'red', 5)],
    hands: [
      [number('a1', 'red', 7), number('a2', 'yellow', 8), number('a3', 'blue', 1)],
      [number('b1', 'green', 6)],
      [number('c1', 'red', 8)],
      [number('d1', 'blue', 5)],
    ],
    stock: [
      number('stock1', 'red', 1), number('stock2', 'red', 2),
      number('stock3', 'red', 3), number('stock4', 'red', 4),
      number('stock5', 'red', 5), number('stock6', 'red', 6),
    ],
    pending: null,
    ...overrides,
  };
}

function view(state: RenkState, seat = 'a') {
  return renk.project(state, seat, 18);
}

function play(state: RenkState, seat: string, command: GameAction) {
  return renk.apply(state, seat, command, unchanged);
}

function setHand(state: RenkState, hand: Card[]) {
  return { ...state, hands: [hand, ...state.hands.slice(1)] };
}

describe('Renk deal and opening cards', () => {
  it('deals seven cards to every seat and accounts for 108 unique physical cards', () => {
    const state = renk.start({ players: seats, length: 'standard', teams: false }, seeded(30));
    const cards = [...state.hands.flat(), ...state.stock, ...state.discards];
    expect(cards).toHaveLength(108);
    expect(new Set(cards.map((card) => card.id)).size).toBe(108);
    for (const color of ['red', 'yellow', 'green', 'blue']) {
      const colored = cards.filter((card) => card.color === color);
      const numbers = colored.filter((card) => card.kind === 'number');
      expect(numbers).toHaveLength(19);
      for (let rank = 0; rank <= 9; rank++) {
        expect(numbers.filter((card) => card.number === rank)).toHaveLength(rank === 0 ? 1 : 2);
      }
      for (const kind of ['draw2', 'reverse', 'skip']) {
        expect(colored.filter((card) => card.kind === kind)).toHaveLength(2);
      }
    }
    expect(cards.filter((card) => card.kind === 'wild').length).toBe(4);
    expect(cards.filter((card) => card.kind === 'wild4').length).toBe(4);
    expect(state.hands.every((hand) => hand.length === 7 || hand.length === 9)).toBe(true);
    expect(state.hands.flat()).toHaveLength(state.discards[0].kind === 'draw2' ? 30 : 28);
  });

  it('applies every opening effect and reintroduces opening Wild Draw Four into the stock', () => {
    const openings = new Map<Card['kind'], RenkState>();
    for (let seed = 1; seed <= 400; seed++) {
      const state = renk.start({ players: seats, length: 'quick', teams: false }, seeded(seed));
      openings.set(state.discards[0].kind, state);
    }
    expect([...openings.keys()].sort()).toEqual(['draw2', 'number', 'reverse', 'skip', 'wild']);
    for (const [kind, state] of openings) {
      const dealer = state.dealer;
      const starter = (dealer + 1) % 4;
      const expectedTurn = kind === 'reverse'
        ? dealer
        : kind === 'draw2' || kind === 'skip' ? (starter + 1) % 4 : starter;
      expect(view(state).turn).toBe(seats[expectedTurn]);
      expect(view(state).direction).toBe(kind === 'reverse' ? -1 : 1);
      expect(view(state).counts[seats[starter]]).toBe(kind === 'draw2' ? 9 : 7);
      expect([...state.hands.flat(), ...state.stock].filter((card) => card.kind === 'wild4')).toHaveLength(4);
    }
  });

  it('lets only the opening Wild starter choose the color without consuming their turn', () => {
    const state = fixture({ color: null, discards: [action('opening', 'wild')] });
    expect(view(state).legal).toEqual(['chooseColor']);
    expect(view(state).color).toBeNull();
    expect(() => play(state, 'b', { type: 'chooseColor', color: 'blue' })).toThrow('not_your_turn');
    const chosen = play(state, 'a', { type: 'chooseColor', color: 'blue' });
    expect(view(chosen).color).toBe('blue');
    expect(view(chosen).turn).toBe('a');
    expect(view(chosen).playable).toEqual(['a3']);
  });

  it('rejects duplicate player IDs and limits partnership games to four seats', () => {
    expect(() => renk.start({ players: ['a', 'a'], length: 'quick', teams: false }, unchanged))
      .toThrow('invalid_seats');
    expect(() => renk.start({ players: seats.slice(0, 3), length: 'quick', teams: true }, unchanged))
      .toThrow('invalid_seats');
  });
});

describe('Renk turn and draw rules', () => {
  it('validates ownership and matches against the active color, exact number or exact action symbol', () => {
    const state = setHand(fixture(), [
      number('same-color', 'red', 3),
      number('same-number', 'blue', 5),
      number('wrong', 'green', 3),
      action('skip', 'skip', 'green'),
      action('wild', 'wild'),
    ]);
    expect(view(state).playable).toEqual(['same-color', 'same-number', 'wild']);
    expect(() => play(state, 'a', { type: 'play', id: 'wrong' })).toThrow('invalid_card');
    expect(() => play(state, 'a', { type: 'play', id: 'b1' })).toThrow('card_not_owned');
    expect(() => play(state, 'a', { type: 'play', id: 'wild' })).toThrow('color_required');
    expect(() => play(state, 'b', { type: 'draw' })).toThrow('not_your_turn');

    const onSkip = { ...state, discards: [action('red-skip', 'skip', 'red')] };
    expect(view(onSkip).playable).toEqual(['same-color', 'skip', 'wild']);
  });

  it('allows passing or playing only a playable draw when taking a card voluntarily', () => {
    const state = fixture();
    const afterDraw = play(state, 'a', { type: 'draw' });
    expect(view(afterDraw).turn).toBe('a');
    expect(view(afterDraw).drawn).toBe('stock6');
    expect(view(afterDraw).playable).toEqual(['stock6']);
    expect(view(afterDraw, 'b').drawn).toBeNull();
    expect(() => play(afterDraw, 'a', { type: 'play', id: 'a1' })).toThrow('invalid_card');
    expect(() => play(afterDraw, 'a', { type: 'draw' })).toThrow('cannot_draw');
    const passed = play(afterDraw, 'a', { type: 'pass' });
    expect(view(passed).turn).toBe('b');
    expect(view(passed).hand.map((card) => card.id)).toContain('stock6');
    const played = play(afterDraw, 'a', { type: 'play', id: 'stock6' });
    expect(view(played).top.id).toBe('stock6');
    expect(view(played).turn).toBe('b');
  });

  it('ends the turn after drawing a card that cannot be played', () => {
    const state = fixture({ stock: [number('unplayable', 'green', 9)] });
    const next = play(state, 'a', { type: 'draw' });
    expect(view(next).turn).toBe('b');
    expect(view(next).hand.map((card) => card.id)).toContain('unplayable');
  });

  it('recycles old discards without recycling the top or changing selected color', () => {
    const state = fixture({
      stock: [],
      discards: [number('lower', 'red', 9), number('upper', 'red', 8), action('top-wild', 'wild')],
    });
    const next = play(state, 'a', { type: 'draw' });
    expect(view(next).top.id).toBe('top-wild');
    expect(view(next).color).toBe('red');
    expect(view(next).drawn).toBe('upper');
    expect(view(next).stock).toBe(1);
  });

  it('ends a physically blocked round after every seat has failed to draw', () => {
    let state = fixture({
      stock: [],
      hands: seats.map((seat) => [number(seat, 'green', 1)]),
    });
    for (const seat of seats) {
      expect(view(state).result).toBeNull();
      state = play(state, seat, { type: 'draw' });
    }
    expect(view(state).result).toMatchObject({ reason: 'draw', winners: [] });
  });

  it('keeps the turn playable instead of ending it when the stock is empty and there is a match', () => {
    const state = fixture({ stock: [] });
    expect(view(state).legal).toEqual(['play']);
    expect(() => play(state, 'a', { type: 'draw' })).toThrow('cannot_draw');
    expect(renk.timeout(state)).toEqual({ type: 'play', id: 'a1' });
  });

  it.each([
    { kind: 'skip', expected: 'c', direction: 1 },
    { kind: 'reverse', expected: 'd', direction: -1 },
    { kind: 'draw2', expected: 'c', direction: 1 },
  ] as const)('applies $kind from the current seat in a four-player round', ({ kind, expected, direction }) => {
    const state = setHand(fixture(), [
      action('special', kind, 'red'), number('left', 'yellow', 2), number('also-left', 'blue', 3),
    ]);
    const next = play(state, 'a', { type: 'play', id: 'special' });
    expect(view(next).turn).toBe(expected);
    expect(view(next).direction).toBe(direction);
    expect(view(next).counts.b).toBe(kind === 'draw2' ? 3 : 1);
  });

  it.each(['skip', 'reverse', 'draw2'] as const)('gives the actor another turn after %s in a duel', (kind) => {
    const state = setHand(fixture({
      players: seats.slice(0, 2),
      hands: [[number('a', 'red', 4)], [number('b', 'green', 5)]],
      scores: [0, 0],
    }), [action('special', kind, 'red'), number('left', 'yellow', 2), number('also-left', 'blue', 3)]);
    const next = play(state, 'a', { type: 'play', id: 'special' });
    expect(view(next).turn).toBe('a');
    expect(view(next).counts.b).toBe(kind === 'draw2' ? 3 : 1);
  });
});

describe('Renk last-card calls and challenges', () => {
  it('lets only the player with one card declare', () => {
    const state = setHand(fixture(), [number('played', 'red', 4), number('remaining', 'red', 7)]);
    const next = play(state, 'a', { type: 'play', id: 'played' });
    expect(view(next).vulnerable).toBe('a');
    expect(view(next, 'a').legal).toContain('declare');
    expect(view(next, 'c').legal).not.toContain('catch');
    const declared = play(next, 'a', { type: 'declare' });
    expect(view(declared).vulnerable).toBeNull();
    expect(() => play(declared, 'c', { type: 'catch' })).toThrow('nothing_to_catch');
  });

  it('draws one card when the declaration expires without moving the continuing turn', () => {
    const state = setHand(fixture(), [number('played', 'red', 4), number('remaining', 'red', 7)]);
    const next = play(state, 'a', { type: 'play', id: 'played' });
    const expired = renk.expireDeclaration!(next, unchanged);
    expect(view(expired).counts.a).toBe(2);
    expect(view(expired).turn).toBe('b');
    expect(() => play(expired, 'a', { type: 'declare' })).toThrow('nothing_to_declare');
  });

  it('clears an expired declaration once if no draw or recyclable discard remains', () => {
    const state = setHand(fixture({ stock: [], turn: 1, vulnerable: 0 }), [number('remaining', 'red', 7)]);
    const cleared = renk.expireDeclaration!(state, unchanged);
    expect(view(cleared)).toMatchObject({ turn: 'b', vulnerable: null, counts: { a: 1 } });
    expect(renk.expireDeclaration!(cleared, unchanged)).toBe(cleared);
  });

  it('holds subsequent turns until a declaration or its expiration', () => {
    const state = setHand(fixture(), [number('played', 'red', 4), number('remaining', 'red', 7)]);
    const next = play(state, 'a', { type: 'play', id: 'played' });
    expect(() => play(next, 'b', { type: 'play', id: 'b1' })).toThrow('declaration_window');
    expect(view(next).vulnerable).toBe('a');
    expect(() => play(next, 'b', { type: 'draw' })).toThrow('declaration_window');
    const declared = play(next, 'a', { type: 'declare' });
    expect(view(play(declared, 'b', { type: 'draw' })).vulnerable).toBeNull();
    expect(view(play(state, 'a', { type: 'play', id: 'played', declare: true })).vulnerable).toBeNull();
  });

  it('resolves UNO before Draw Two and applies both penalties without permitting a stack', () => {
    const state = setHand(fixture(), [action('d2', 'draw2', 'red'), number('remaining', 'blue', 7)]);
    const next = play(state, 'a', { type: 'play', id: 'd2' });
    expect(view(next, 'b').legal).not.toContain('accept');
    expect(view(next, 'b').playable).toEqual([]);
    expect(view(next, 'c').vulnerable).toBe('a');
    expect(() => play(next, 'b', { type: 'play', id: 'b1' })).toThrow('declaration_window');
    const expired = renk.expireDeclaration!(next, unchanged);
    const settled = play(expired, 'b', { type: 'accept' });
    expect(view(settled).counts).toMatchObject({ a: 2, b: 3 });
    expect(view(settled).turn).toBe('c');
  });

  it.each([
    { response: 'accept', sameColor: true, a: 2, b: 5, next: 'c', succeeded: undefined },
    { response: 'challenge', sameColor: true, a: 6, b: 1, next: 'b', succeeded: true },
    { response: 'challenge', sameColor: false, a: 2, b: 7, next: 'c', succeeded: false },
  ] as const)('settles $response with prior active-color match $sameColor', ({ response, sameColor, a, b, next, succeeded }) => {
    const state = setHand(fixture(), [
      action('plus4', 'wild4'), action('other-wild', 'wild'), number('prior', sameColor ? 'red' : 'yellow', 5),
    ]);
    const pending = play(state, 'a', { type: 'play', id: 'plus4', color: 'green' });
    expect(view(pending, 'b').legal).toEqual(['accept', 'challenge']);
    expect(() => play(pending, 'c', { type: 'challenge' })).toThrow('not_your_turn');
    expect(JSON.stringify(view(pending, 'b'))).not.toContain('other-wild');
    expect(JSON.stringify(view(pending, 'b'))).not.toContain('prior');
    const result = play(pending, 'b', { type: response });
    expect(view(result).counts).toMatchObject({ a, b });
    expect(view(result).turn).toBe(next);
    expect(view(result).color).toBe('green');
    expect(view(result).lastChallenge?.succeeded).toBe(succeeded);
  });

  it('uses the eligibility snapshot even when UNO expiry adds a matching card after the Wild Draw Four', () => {
    const state = setHand(fixture(), [action('plus4', 'wild4'), number('left', 'green', 5)]);
    const pending = play(state, 'a', { type: 'play', id: 'plus4', color: 'blue' });
    const expired = renk.expireDeclaration!(pending, unchanged);
    const settled = play(expired, 'b', { type: 'challenge' });
    expect(view(settled).lastChallenge?.succeeded).toBe(false);
    expect(view(settled).counts.a).toBe(2);
  });

  it('returns a duel to the actor after an accepted Wild Draw Four', () => {
    const state = fixture({
      players: seats.slice(0, 2),
      hands: [
        [action('plus4', 'wild4'), number('left', 'green', 5)],
        [number('opponent', 'blue', 6)],
      ],
      scores: [0, 0],
    });
    const pending = play(state, 'a', { type: 'play', id: 'plus4', color: 'green', declare: true });
    const settled = play(pending, 'b', { type: 'accept' });
    expect(view(settled).turn).toBe('a');
    expect(view(settled).counts.b).toBe(5);
    expect(view(settled).result).toBeNull();
  });

  it('counts final Wild Draw Four challenge cards in the round score', () => {
    const pending = play(setHand(fixture(), [action('last', 'wild4')]), 'a', {
      type: 'play', id: 'last', color: 'green',
    });
    expect(view(pending).result).toBeNull();
    const settled = play(pending, 'b', { type: 'challenge' });
    expect(view(settled).result).toMatchObject({ winners: ['a'], scores: { a: 40 } });
    expect(view(settled).counts.b).toBe(7);
  });

  it('counts a forced final Draw Two before declaring the winner', () => {
    const state = setHand(fixture(), [action('d2', 'draw2', 'red')]);
    const result = play(state, 'a', { type: 'play', id: 'd2' });
    expect(view(result).counts.b).toBe(3);
    expect(view(result).result).toMatchObject({ winners: ['a'], scores: { a: 30 } });
  });
});

describe('Renk match outcomes and private projections', () => {
  it('scores across rounds and ends at the 500-point threshold', () => {
    const state = setHand(fixture({ length: 'standard', scores: [479, 20, 0, 0] }), [number('last', 'red', 9)]);
    const finish = play(state, 'a', { type: 'play', id: 'last' });
    expect(view(finish).result).toBeNull();
    expect(view(finish).roundResult).toMatchObject({ roundWinner: 'a', scores: { a: 498 } });
    const next = renk.next(finish, seeded(109));
    expect(view(next).round).toBe(2);
    expect(view(next).roundResult).toBeNull();
    expect(view(next).scores.a).toBe(498);
    expect(next.dealer).toBe(0);
    const finishMatch = play(setHand({ ...next, turn: 0, color: 'red', hands: state.hands }, [
      number('last', 'red', 9),
    ]), 'a', { type: 'play', id: 'last' });
    expect(view(finishMatch).result).toMatchObject({ winners: ['a'], scores: { a: 517 } });
    expect(() => renk.next(finishMatch, unchanged)).toThrow('no_next_round');
  });

  it('scores both opposing hands without charging the winning partner’s hand', () => {
    const state = setHand(fixture({ teams: true }), [number('last', 'red', 1)]);
    const result = play(state, 'a', { type: 'play', id: 'last' });
    expect(view(result).rule).toBe('renk-partnership-v1');
    expect(view(result).result).toMatchObject({ winners: ['a', 'c'], scores: { a: 11, b: 0, c: 11, d: 0 } });
  });

  it('scores every face value, colored action and wild remaining at settlement', () => {
    const state = fixture({
      hands: [
        [number('last', 'red', 1)],
        [number('zero', 'red', 0), action('skip', 'skip', 'red'), action('reverse', 'reverse', 'blue')],
        [action('draw2', 'draw2', 'red'), action('wild', 'wild')],
        [action('wild4', 'wild4'), number('nine', 'yellow', 9)],
      ],
    });
    const result = play(state, 'a', { type: 'play', id: 'last' });
    expect(view(result).result?.scores.a).toBe(169);
  });

  it('never serializes another hand or the draw pile, and stays immutable across projections and moves', () => {
    const state = fixture();
    const before = JSON.stringify(state);
    const ownView = view(state);
    const serialized = JSON.stringify(ownView);
    expect(ownView.version).toBe(18);
    expect(ownView.counts).toEqual({ a: 3, b: 1, c: 1, d: 1 });
    expect(serialized).not.toContain('b1');
    expect(serialized).not.toContain('stock6');
    ownView.hand[0].number = 0;
    ownView.top.number = 0;
    const after = play(state, 'a', { type: 'play', id: 'a1' });
    expect(view(after).top.id).toBe('a1');
    expect(JSON.stringify(state)).toBe(before);
    expect(() => view(state, 'unknown')).toThrow('not_seated');
  });

  it('uses safe timeout defaults for opening choice, drawn cards, and pending challenges', () => {
    expect(renk.timeout(fixture({ color: null }))).toMatchObject({ type: 'chooseColor' });
    expect(renk.timeout(play(fixture(), 'a', { type: 'draw' }))).toEqual({ type: 'pass' });
    const pending = play(setHand(fixture(), [action('last', 'wild4')]), 'a', {
      type: 'play', id: 'last', color: 'blue',
    });
    expect(renk.timeout(pending)).toEqual({ type: 'accept' });
    expect(renk.timeout(play(pending, 'b', { type: 'accept' }))).toBeNull();
  });

  it('replays seeded bot matches identically while conserving every card', () => {
    const simulate = (seed: number) => {
      const random = seeded(seed);
      let state = renk.start({ players: seats, length: 'quick', teams: false }, random);
      const log: GameAction[] = [];
      for (let move = 0; !state.result && move < 1500; move++) {
        const cards = [...state.hands.flat(), ...state.stock, ...state.discards];
        expect(cards).toHaveLength(108);
        expect(new Set(cards.map(({ id }) => id)).size).toBe(108);
        const next = renk.bot(state);
        expect(next).not.toBeNull();
        log.push(next!);
        state = renk.apply(state, seats[state.turn], next!, random);
      }
      expect(state.result?.winners.length).toBe(1);
      return { log, result: state.result };
    };
    for (const seed of [17, 83, 1010]) {
      expect(simulate(seed)).toEqual(simulate(seed));
    }
  });
});

it.each([2, 3, 4, 5, 6, 7, 8, 9, 10])('deals and advances a %i-player free-for-all', count => {
  const ids = Array.from({ length: count }, (_, index) => `player-${index}`);
  const random = seeded(count + 3);
  let state = renk.start({ players: ids, length: 'quick', teams: false }, random);
  expect(state.hands).toHaveLength(count);
  expect(state.hands.every(hand => hand.length >= 7)).toBe(true);
  const seen = new Set<string>();
  for (let step = 0; step < 45 && !state.result; step++) {
    const player = ids[state.turn];
    seen.add(player);
    const move = renk.bot(state);
    expect(move).not.toBeNull();
    if (move) state = renk.apply(state, player, move, random);
  }
  expect(seen.size).toBeGreaterThan(1);
});

describe('BiMasa stacking and final 0/7', () => {
  const plus = (id:string, kind:'draw2'|'wild4'): Card => ({id,kind,color:kind==='draw2'?'red':null});
  it.each([[0,false],[7,false],[0,true],[7,true]])('finishes final %s before transfer, teams=%s', (rank, teams) => {
    const state = fixture({sevenZero:true, teams:Boolean(teams), hands:[[number('last','red',Number(rank))],[number('b','blue',1)],[number('c','green',2)],[number('d','yellow',3)]]});
    const won = play(state,'a',{type:'play',id:'last'});
    expect(won.result?.winners).toEqual(teams?['a','c']:['a']);
    expect(won.swapPending).toBeNull();expect(won.pending).toBeNull();expect(won.hands[0]).toEqual([]);
    expect(won.hands[1]).toEqual(state.hands[1]);
    expect(()=>play(won,'a',{type:'play',id:'last'})).toThrow('round_over');
  });
  it.each([['draw2','draw2',4],['draw2','wild4',6],['wild4','wild4',8]] as const)('accumulates %s → %s', (first,second,count) => {
    let state=fixture({stacking:true,hands:[[plus('a+',first),number('a','blue',1)],[plus('b+',second),number('b','green',1)],[number('c','green',2)],[number('d','yellow',3)]]});
    state=play(state,'a',{type:'play',id:'a+',color:'red',declare:true});
    expect(view(state,'b').playable).toContain('b+');
    state=play(state,'b',{type:'play',id:'b+',color:'red',declare:true});
    expect(view(state,'c').penaltyCount).toBe(count);expect(view(state,'c').playable).toEqual([]);
    const before=state.hands[2].length;
    state=play(state,'c',{type:'accept'});
    expect(state.hands[2].length).toBe(before+Math.min(count,8));expect(state.pending).toBeNull();expect(state.turn).toBe(3);
  });
  it('rejects +2 over +4 and unrelated cards; bots stack only legal cards',()=>{
    const state=fixture({stacking:true,color:'green',pending:{kind:'wild4',actor:3,hadMatchingColor:false,amount:8},hands:[[plus('two','draw2'),number('a','red',7),plus('four','wild4')],...fixture().hands.slice(1)]});
    expect(()=>play(state,'a',{type:'play',id:'two'})).toThrow('invalid_card');
    expect(()=>play(state,'a',{type:'play',id:'a'})).toThrow('invalid_card');
    expect(renk.bot(state)).toMatchObject({type:'play',id:'four'});
    expect(renk.timeout(state)).toEqual({type:'accept'});
    expect(JSON.stringify(view(state,'b'))).not.toContain('hadMatchingColor');
  });
  it('successful latest +4 challenge restores earlier penalty; failed challenge draws total plus two',()=>{
    const previous={kind:'draw2' as const,actor:3,amount:2};
    const state=fixture({stacking:true,pending:{kind:'wild4',actor:3,hadMatchingColor:true,amount:6,previous}});
    const success=play(state,'a',{type:'challenge'});
    expect(success.pending).toEqual(previous);expect(success.turn).toBe(0);expect(success.hands[3]).toHaveLength(state.hands[3].length+4);
    const failed=play({...state,pending:{...state.pending!,kind:'wild4',actor:3,hadMatchingColor:false}},'a',{type:'challenge'});
    expect(failed.pending).toBeNull();expect(failed.turn).toBe(1);
  });
  it('keeps legacy matches non-stacking across rounds',()=>{
    const state=fixture();expect(view(state).stacking).toBe(false);
    expect(renk.start({players:seats,length:'quick',teams:true,stacking:true},unchanged).stacking).toBe(true);
  });
});

it('reaches +12, reshuffles only covered discards and terminates the chain when the deck is exhausted',()=>{
 const four=(id:string):Card=>({id,kind:'wild4',color:null});
 let state=fixture({stacking:true,hands:[[four('f1'),number('a1','blue',1),number('a2','green',2)],[four('f2'),number('b1','blue',3),number('b2','green',4)],[four('f3'),number('c1','blue',5),number('c2','green',6)],[number('d','yellow',7)]]});
 for(const [seat,id] of [['a','f1'],['b','f2'],['c','f3']])state=play(state,seat,{type:'play',id,color:'red'});
 expect(view(state,'d').penaltyCount).toBe(12);
 const available=state.stock.length+state.discards.length-1;
 state=play(state,'d',{type:'accept'});
 expect(state.hands[3]).toHaveLength(1+available);expect(state.pending).toBeNull();expect(state.discards.at(-1)?.id).toBe('f3');
 const all=[...state.hands.flat(),...state.stock,...state.discards];expect(new Set(all.map(c=>c.id)).size).toBe(all.length);
});

it('allows an opening +2 to be stacked only in an explicitly stacking match',()=>{
 for(let seed=1;seed<=400;seed++){
  const state=renk.start({players:seats,length:'quick',teams:false,stacking:true},seeded(seed));
  if(state.discards[0].kind!=='draw2')continue;
  expect(state.hands.every(hand=>hand.length===7)).toBe(true);
  expect(state.pending).toMatchObject({kind:'draw2',amount:2});
  expect(state.turn).toBe((state.dealer+1)%4);return;
 }
 throw Error('No seeded opening +2');
});
