import { describe, expect, it } from 'vitest';
import type { TileColor } from '../src/original/core';
import { createOkeyTiles, okey, validateOkeyHand, type OkeyState } from '../src/original/okey';
import type { NumberedTile } from '../src/original/tiles';

const seats = ['Ada', 'Bora', 'Cem', 'Deniz'];
const sample = { players: seats, length: 'quick', teams: false } as const;
const config = { ...sample, players: [...seats] };
const zero = () => 0;

function seeded(seed: number) {
  return (max: number) => {
    seed = (Math.imul(1_664_525, seed) + 1_013_904_223) >>> 0;
    return Math.floor(seed / 2 ** 32 * max);
  };
}

function tile(color: TileColor, number: number, copy = 0): NumberedTile {
  const exact = createOkeyTiles().filter((item): item is NumberedTile => item.color === color && item.number === number)[copy];
  if (!exact) throw new Error('fixture_tile_missing');
  return exact;
}

function falseJoker(copy = 0) {
  return createOkeyTiles().filter(item => item.color === null)[copy]!;
}

function run(color: TileColor, ...values: number[]) {
  return values.map(value => tile(color, value));
}

const indicator = tile('red', 4);

function sevenPairs() {
  return (['red', 'yellow'] as const).flatMap((color, ci) =>
    (ci === 0 ? [1, 2, 3, 6] : [8, 10, 12]).flatMap(number => [
      tile(color, number), tile(color, number, 1),
    ]));
}

function established(state: OkeyState, claimant = seats[state.turn]) {
  return {
    ...state,
    indicator,
    hands: { ...state.hands, [claimant]: [...sevenPairs(), tile('red', 5)] },
    indicatorEligible: [],
  };
}

describe('traditional Okey setup and turns', () => {
  it('has 106 distinct physical tiles and a balanced tile distribution', () => {
    const tiles = createOkeyTiles();
    expect(new Set(tiles.map(item => item.id)).size).toBe(106);
    for (const color of ['red', 'yellow', 'blue', 'black']) {
      for (let number = 1; number <= 13; number++) {
        expect(tiles.filter(tile => tile.color === color && tile.number === number)).toHaveLength(2);
      }
    }
    expect(tiles.filter(tile => tile.color === null && tile.number === null)).toHaveLength(2);
  });

  it('rejects duplicate or incomplete seat assignment', () => {
    for (const players of [['Ada', 'Ada', 'Cem', 'Deniz'], ['Ada', 'Bora', 'Cem']]) {
      expect(() => okey.start({...config, players}, zero)).toThrow('invalid_players');
    }
  });

  it('deals 15 to the player right of the dealer, 14 to the others, and leaves 48 in stock', () => {
    const state = okey.start(config, zero);
    expect(state.turn).toBe(3);
    expect(Object.values(state.hands).map(hand => hand.length)).toEqual([14, 14, 14, 15]);
    expect(state.stock).toHaveLength(48);
    expect(new Set([state.indicator, ...state.stock, ...Object.values(state.hands).flat()].map(tile => tile.id)).size).toBe(106);
    expect(state.indicator.color).not.toBeNull();
  });

  it('wraps the dynamic Okey from 13 to 1 and labels numbered true jokers only', () => {
    const state = okey.start(config, zero);
    state.indicator = tile('black', 13);
    state.hands.Ada = [tile('black', 1), tile('black', 1, 1), falseJoker(), falseJoker(1), tile('black', 2)];
    const view = okey.project(state, 'Ada', 9);
    expect(view.joker).toEqual({ color: 'black', number: 1 });
    expect(view.hand.map(tile => tile.joker)).toEqual([true, true, undefined, undefined, undefined]);
    expect(view.version).toBe(9);
  });

  it('projects drawn true and false jokers only to the player who drew them', () => {
    for (const [drawn, wildcard] of [[tile('red', 5), true], [falseJoker(), undefined]] as const) {
      const state = okey.start(config, zero);
      const spare = state.stock.find(tile => tile.id !== drawn.id && tile.id !== indicator.id)!;
      const hands = Object.fromEntries(Object.entries(state.hands).map(([player, hand]) =>
        [player, hand.map(tile => tile.id === drawn.id ? spare : tile)]));
      const other = hands.Deniz![0]!;
      const waiting = okey.apply({ ...state, hands, indicator, stock: [drawn] }, 'Deniz', { type: 'discard', id: other.id }, zero);
      const dealt = okey.apply(waiting, 'Cem', { type: 'draw' }, zero);
      const own = okey.project(dealt, 'Cem', 1).hand.at(-1)!;
      expect(own).toMatchObject(drawn);
      expect(own.joker).toBe(wildcard);
      expect(okey.project(dealt, 'Ada', 1).hand.some(tile => tile.id === drawn.id)).toBe(false);
    }
  });

  it('rejects foreign or out-of-turn tiles and walks the four seats counterclockwise', () => {
    let state = okey.start(config, zero);
    const initial = structuredClone(state);
    expect(() => okey.apply(state, 'Cem', {type: 'discard', id: state.hands.Deniz![0]!.id}, zero)).toThrow('not_your_turn');
    expect(() => okey.apply(state, 'Deniz', {type: 'discard', id: state.hands.Cem![0]!.id}, zero)).toThrow('tile_not_owned');
    for (const [player, next] of [['Deniz', 'Cem'], ['Cem', 'Bora'], ['Bora', 'Ada'], ['Ada', 'Deniz']]) {
      const owned = state.hands[player]![0]!.id;
      state = okey.apply(state, player, {type: 'discard', id: owned}, zero);
      expect(okey.project(state, player, 0).turn).toBe(next);
      if (next !== 'Deniz') state = okey.apply(state, next, {type: 'draw'}, zero);
    }
    expect(state.hands.Deniz).toHaveLength(14);
    expect(initial.hands.Deniz).toHaveLength(15);
  });

  it('takes only the latest preceding discard and keeps older pile visibility private', () => {
    let state = okey.start(config, zero);
    const hidden = tile('black', 11);
    const exposed = state.hands.Deniz![0]!;
    state.discards.Deniz = [hidden];
    state = okey.apply(state, 'Deniz', {type: 'discard', id: exposed.id}, zero);
    expect(okey.project(state, 'Cem', 0).discards.Deniz!.map(tile => tile.id)).toEqual([hidden.id, exposed.id]);
    expect(okey.project(state, 'Deniz', 0).discards.Deniz).toHaveLength(2);
    expect(okey.project(state, 'Bora', 0).discards.Deniz!.map(tile => tile.id)).toEqual([exposed.id]);
    const privateId = state.hands.Ada![0]!.id;
    expect(JSON.stringify(okey.project(state, 'Cem', 0))).not.toContain(JSON.stringify(privateId));
    const next = okey.apply(state, 'Cem', {type: 'take'}, zero);
    expect(next.hands.Cem!.at(-1)?.id).toBe(exposed.id);
    expect(next.discards.Deniz).toEqual([hidden]);
    expect(next.stock).toHaveLength(48);
    expect(() => okey.apply(next, 'Cem', {type: 'take'}, zero)).toThrow('must_discard');
  });

  it('keeps the previous discard available after the last draw', () => {
    let state = okey.start(config, zero);
    state.stock = [state.stock[0]!];
    state = okey.apply(state, 'Deniz', {type: 'discard', id: state.hands.Deniz![0]!.id}, zero);
    state = okey.apply(state, 'Cem', {type: 'draw'}, zero);
    expect(state.stock).toHaveLength(0);
    expect(state.roundResult).toBeNull();
    state = okey.apply(state, 'Cem', {type: 'discard', id: state.hands.Cem![0]!.id}, zero);
    expect(okey.project(state, 'Bora', 0).legal).toEqual(expect.arrayContaining(['take', 'draw']));
    const taking = okey.apply(state, 'Bora', {type: 'take'}, zero);
    expect(taking.roundResult).toBeNull();
    const ending = okey.apply(state, 'Bora', {type: 'draw'}, zero);
    expect(ending.result).toMatchObject({ reason: 'draw', winners: [] });
    expect(ending.scores).toEqual({ Ada: 20, Bora: 20, Cem: 20, Deniz: 20 });
  });
});

describe('exact winning Okey hand search', () => {
  it('accepts singleton endpoints for rank 1 and rejects an interior wrap', () => {
    const remainder = [...run('blue', 3, 4, 5, 6), ...run('black', 3, 4, 5, 6), ...run('yellow', 10, 11, 12)];
    expect(validateOkeyHand([...run('red', 1, 2, 3), ...remainder], indicator)).toBe('melds');
    expect(validateOkeyHand([...run('red', 12, 13, 1), ...remainder], indicator)).toBe('melds');
    expect(validateOkeyHand([...run('red', 13, 1, 2), ...remainder], indicator)).toBeNull();
  });

  it('accepts a long run and searches alternate melds where duplicates must split', () => {
    const hand = [
      ...run('black', 2, 3, 4, 5, 6, 7, 8, 9),
      tile('red', 9), tile('blue', 9), tile('black', 9, 1),
      ...run('yellow', 11, 12, 13),
    ];
    expect(validateOkeyHand(hand, indicator)).toBe('melds');
    expect(validateOkeyHand([...hand.slice(0, 10), tile('black', 9), ...hand.slice(11)], indicator)).toBeNull();
  });

  it('accepts a false joker only as the indicated fixed face', () => {
    const remainder = [...run('blue', 2, 3, 4, 5), ...run('black', 2, 3, 4, 5), ...run('yellow', 10, 11, 12)];
    expect(validateOkeyHand([tile('red', 4), falseJoker(), tile('red', 6), ...remainder], indicator)).toBe('melds');
    expect(validateOkeyHand([tile('red', 6), falseJoker(), tile('red', 8), ...remainder], indicator)).toBeNull();
    expect(validateOkeyHand([tile('red', 6), tile('red', 5), tile('red', 8), ...remainder], indicator)).toBe('melds');
  });

  it('requires distinct colors for a set and can complete either sets or runs with true jokers', () => {
    const remainder = [...run('blue', 2, 3, 4, 5), ...run('black', 2, 3, 4, 5), ...run('yellow', 10, 11, 12)];
    expect(validateOkeyHand([tile('blue', 9), tile('black', 9), tile('blue', 9, 1), ...remainder], indicator)).toBeNull();
    expect(validateOkeyHand([tile('blue', 9), tile('black', 9), tile('red', 5), ...remainder], indicator)).toBe('melds');
    expect(validateOkeyHand([tile('blue', 7), tile('red', 5), tile('red', 5, 1), ...remainder], indicator)).toBe('melds');
  });

  it('validates seven exact pairs, including two true jokers paired together', () => {
    const hand = sevenPairs();
    expect(validateOkeyHand(hand, indicator)).toBe('pairs');
    expect(validateOkeyHand([...hand.slice(0, 13), tile('blue', 12)], indicator)).toBeNull();
    expect(validateOkeyHand([...hand.slice(0, 13), tile('red', 5)], indicator)).toBe('pairs');
    expect(validateOkeyHand([...hand.slice(0, 12), tile('red', 5), tile('red', 5, 1)], indicator)).toBe('pairs');
    expect(validateOkeyHand(hand.slice(0, 13), indicator)).toBeNull();
  });

  it('checks ambiguous duplicate-heavy racks within the server turn budget', () => {
    const cards = [
      ...run('blue', 9, 10, 11, 12, 13, 1),
      ...[9, 10, 11, 13, 1].map(number => tile('blue', number, 1)),
      tile('black', 2), tile('yellow', 7), tile('red', 5),
    ];
    const winning = [
      ...run('blue', 8, 9, 10, 11, 12, 13, 1), ...run('blue', 6, 7),
      ...[8, 9, 10, 11].map(number => tile('blue', number, 1)), tile('red', 5),
    ];
    for (let attempt = 0; attempt < 1_000; attempt++) {
      const rotation = attempt % cards.length;
      expect(validateOkeyHand([...cards.slice(rotation), ...cards.slice(0, rotation)], indicator)).toBeNull();
      expect(validateOkeyHand(winning, indicator)).toBe('melds');
    }
  }, 3_000);
});

describe('Okey online stock progress policy', () => {
  it('resets the discard-only turn count when a player draws from stock', () => {
    const opened = okey.start(config, zero);
    const starter = seats[opened.turn]!;
    const discarded = okey.apply(opened, starter, {type:'discard',id:opened.hands[starter]![0]!.id}, zero);
    const almostRepeated = {...discarded, discardTurnsWithoutStock:31};
    const actor = seats[almostRepeated.turn]!;
    const drawn = okey.apply(almostRepeated, actor, {type:'draw'}, zero);
    const result = okey.apply(drawn, actor, {type:'discard',id:drawn.hands[actor]!.at(-1)!.id}, zero);
    expect(result.discardTurnsWithoutStock).toBe(0);
    expect(result.roundResult).toBeNull();
    expect(result.stock).toHaveLength(opened.stock.length - 1);
  });

  it('permits an otherwise valid finish on the last discard-only turn', () => {
    const state = {...established(okey.start(config, zero)), discardTurnsWithoutStock:31, drewFromDiscard:true};
    const finished = okey.apply(state, 'Deniz', {type:'finish',id:tile('red',5).id}, zero);
    expect(finished.result).toMatchObject({reason:'finish'});
    expect(finished.drawCause).toBeUndefined();
    const winning = okey.project(finished,'Ada',1).winningHand;
    expect(winning).toMatchObject({kind:'pairs',debit:8,before:{Ada:20,Bora:20,Cem:20,Deniz:20}});
    expect(winning?.groups.every(group => group.kind === 'pair' && group.tiles[0]?.as.number === group.tiles[1]?.as.number)).toBe(true);
    expect(winning?.groups).toHaveLength(7);
  });
});

describe('Okey finish, showing, scoring and recovery', () => {
  it('rejects invalid declarations atomically', () => {
    const state = okey.start(config, zero);
    const turn = seats[state.turn]!;
    const strictFixture = {...state, indicator, hands: {...state.hands, [turn]: [
      ...sevenPairs().slice(0, 13), tile('black', 13), tile('black', 12),
    ]}};
    const before = structuredClone(strictFixture);
    expect(() => okey.apply(strictFixture, turn, {type: 'finish', id: tile('black', 12).id}, zero)).toThrow('invalid_winning_hand');
    expect(strictFixture).toEqual(before);
  });

  it('debits eight from each opponent when a seven-pair player discards a true joker', () => {
    const state = established(okey.start(config, zero));
    const finished = okey.apply(state, 'Deniz', {type: 'finish', id: tile('red', 5).id}, zero);
    expect(finished.result).toEqual({
      reason: 'finish',
      winners: ['Deniz'],
      scores: {Ada: 12, Bora: 12, Cem: 12, Deniz: 20},
      roundWinner: 'Deniz',
    });
    const view = okey.project(finished, 'Ada', 1);
    expect(view.revealed?.Deniz).toHaveLength(14);
    expect(view.revealed?.Cem).toBeUndefined();
    expect(finished.discards.Deniz!.at(-1)?.id).toBe(tile('red', 5).id);
  });

  it('identifies the substituted face of the true joker in a terminal seven-pair witness', () => {
    const state = established(okey.start(config, zero));
    const joker = tile('red',5);
    const discard = tile('black',2);
    state.hands.Deniz = [...sevenPairs().slice(0,13), joker, discard];
    const finished = okey.apply(state,'Deniz',{type:'finish',id:discard.id},zero);
    const win = okey.project(finished,'Ada',1).winningHand!;
    const replacement = win.groups.flatMap(group => group.tiles).find(({tile}) => tile.id === joker.id);
    expect(replacement).toMatchObject({tile:{joker:true},as:{color:'yellow',number:12}});
    expect(win).toMatchObject({kind:'pairs',jokerDiscard:false,debit:4});
  });

  it('applies an ordinary pair debit when a printed false joker is the finishing discard', () => {
    const state = established(okey.start(config, zero));
    state.hands.Deniz![14] = falseJoker();
    const finished = okey.apply(state, 'Deniz', {type: 'finish', id: falseJoker().id}, zero);
    expect(finished.scores.Cem).toBe(16);
  });

  it('shares team scores and rotates the deal independently between standard rounds', () => {
    const state = established(okey.start({ ...config, teams: true, length: 'standard' }, zero));
    const finished = okey.apply(state, 'Deniz', {type: 'finish', id: tile('red', 5).id}, zero);
    expect(finished.result).toBeNull();
    expect(finished.roundResult?.winners).toEqual(['Bora', 'Deniz']);
    expect(finished.scores).toEqual({Ada: 12, Bora: 20, Cem: 12, Deniz: 20});
    const next = okey.next(finished, zero);
    expect(next.round).toBe(2);
    expect(next.turn).toBe(2);
    expect(next.scores).toEqual(finished.scores);
    expect(okey.project(next, 'Ada', 2).rule).toBe('okey-partnership-v2');

    const second = established(next, 'Cem');
    second.scores = {Ada: 20, Bora: 6, Cem: 20, Deniz: 6};
    const match = okey.apply(second, 'Cem', {type: 'finish', id: tile('red', 5).id}, zero);
    expect(match.result?.winners).toEqual(['Ada', 'Cem']);
    expect(match.scores).toEqual({Ada: 20, Bora: -2, Cem: 20, Deniz: -2});
    expect(() => okey.next(match, zero)).toThrow('no_next_round');
  });

  it('allows the identity-matching indicator claim only before its holder draws', () => {
    let state = okey.start(config, zero);
    state.indicator = indicator;
    state.hands.Ada![0] = tile('red', 4, 1);
    state.indicatorEligible = ['Ada'];
    const claimed = okey.apply(state, 'Ada', {type: 'indicator'}, zero);
    expect(claimed.scores).toEqual({Ada: 20, Bora: 19, Cem: 19, Deniz: 19});
    const visible = okey.project(claimed, 'Bora', 1);
    expect(visible.revealed?.Ada?.map(tile => tile.id)).toEqual([tile('red', 4, 1).id]);
    expect(() => okey.apply(claimed, 'Ada', {type: 'indicator'}, zero)).toThrow('indicator_unavailable');
    state = {...state, turn: 0, stage: 'draw'};
    const late = okey.apply(state, 'Ada', {type: 'draw'}, zero);
    expect(() => okey.apply(late, 'Ada', {type: 'indicator'}, zero)).toThrow('indicator_unavailable');
  });

  it('advances a stalled draw or discard with an action valid for the current seat', () => {
    const state = okey.start(config, zero);
    const first = okey.timeout(state);
    expect(first?.type).toBe('discard');
    const following = okey.apply(state, 'Deniz', first!, zero);
    expect(okey.timeout(following)).toEqual({type: 'draw'});
    const resumed = okey.apply(following, 'Cem', okey.timeout(following)!, zero);
    expect(resumed.hands.Cem).toHaveLength(15);
  });

  it('runs real bot actions without violating conservation and can resume JSON snapshots', () => {
    let wins = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const rng = seeded(seed);
      let state = okey.start(config, rng);
      for (let step = 0; step < 210 && !state.result; step++) {
        const action = okey.bot(state);
        expect(action).not.toBeNull();
        const actor = seats[state.turn]!;
        state = okey.apply(state, actor, action!, rng);
        if (step % 13 === 0) state = JSON.parse(JSON.stringify(state)) as OkeyState;
        const tiles = [state.indicator, ...state.stock, ...Object.values(state.hands).flat(), ...Object.values(state.discards).flat()];
        expect(new Set(tiles.map(tile => tile.id)).size).toBe(106);
        expect(tiles).toHaveLength(106);
      }
      expect(state.result).not.toBeNull();
      if (state.result?.reason === 'finish') wins++;
      expect(okey.timeout(state)).toBeNull();
    }
    expect(wins).toBeGreaterThan(0);
  }, 12_000);
});

describe('BiMasa circular sequences',()=>{
  const rack=()=>[...run('red',9,13,1,2),...run('yellow',9,3,4,5,6),...run('black',9,1),...run('blue',1,2,3,4)];
  it('validates the exact 15-tile regression only under circular rules after discarding black 1',()=>{
    const hand=rack(),remaining=hand.filter(t=>t.id!==tile('black',1).id);
    expect(validateOkeyHand(remaining,indicator)).toBeNull();
    expect(validateOkeyHand(remaining,indicator,true)).toBe('melds');
    for(const circularSequences of [false,true]){
      const state=okey.start({...config,circularSequences},zero),player=seats[state.turn];
      state.indicator=indicator;state.hands[player]=hand;
      if(!circularSequences)expect(()=>okey.apply(state,player,{type:'finish',id:tile('black',1).id},zero)).toThrow('invalid_winning_hand');
      else expect(okey.apply(state,player,{type:'finish',id:tile('black',1).id},zero).result?.winners).toEqual([player]);
    }
  });
  it('supports joker substitution without physical tile reuse and retains seven pairs',()=>{
    const hand=rack().filter(t=>t.id!==tile('black',1).id);
    hand[hand.findIndex(t=>t.color==='red'&&t.number===2)]=tile('red',5);
    expect(validateOkeyHand(hand,indicator,true)).toBe('melds');
    expect(validateOkeyHand([...hand.slice(1),hand[1]],indicator,true)).toBeNull();
    expect(validateOkeyHand(sevenPairs(),indicator,true)).toBe('pairs');
    expect(okey.project(okey.start(config,zero),seats[3],0).circularSequences).toBe(false);
  });
});

describe('circular complete-hand matrix',()=>{
  const rest=(size:number)=> size===3
    ? [...run('yellow',3,4,5,6),...run('blue',1,2,3,4),...['red','yellow','black'].map(c=>tile(c as TileColor,9))]
    : [...run('yellow',3,4,5,6),...run('blue',1,2,3),...['red','yellow','black'].map(c=>tile(c as TileColor,9))];
  it.each([[12,13,1],[13,1,2],[12,13,1,2],[13,1,2,3],[1,2,3]])('partitions a full hand containing %j with no rank repeated in the run',(...ranks)=>{
    const hand=[...run('red',...ranks),...rest(ranks.length)];
    expect(hand).toHaveLength(14);expect(validateOkeyHand(hand,indicator,true)).toBe('melds');
  });
  it('rejects gaps, mixed colors and repeated ranks as a required final group',()=>{
    const base=rest(3);
    for(const group of [run('red',13,2,3),[tile('red',13),tile('yellow',1),tile('red',2)],[tile('red',13),tile('red',1),tile('red',1,1)]])
      expect(validateOkeyHand([...base,...group],indicator,true)).toBeNull();
  });
  it('treats the false joker as its printed face in a circular run and uses the same rule in bot finish detection',()=>{
    const indicator=tile('red',12);
    const hand=[falseJoker(),...run('red',1,2),...rest(3)];
    expect(validateOkeyHand(hand,indicator,true)).toBe('melds');
    const state=okey.start({...config,circularSequences:true},zero),player=seats[state.turn];
    state.indicator=indicator;state.hands[player]=[...hand,tile('black',1)];
    expect(okey.bot(state)).toMatchObject({type:'finish',id:tile('black',1).id});
  });
});
