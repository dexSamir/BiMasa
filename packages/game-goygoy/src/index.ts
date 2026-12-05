import {RuleError, shuffled, type GameConfig, type GamePlugin, type Random} from '../../game-core/src/index'
import {
  goygoyCardsNeeded, goygoyHandSizeFor, goygoyMaxPlayers, goygoyMinPlayers, goygoyRounds,
  type GameAction, type GameResult, type GoygoyAction, type GoygoyRating, type GoygoyView,
} from '../../shared/src/index'
import {playableMemes, approvedSituations, meme, situation, type GoygoyDeck} from './content'

type Entry = {id: string; owner: string; card: string}
type Scored = Entry & {units: number; votes: number; qualified: boolean}
type Round = {situation: string; entries: Scored[]}
export type GoygoyState = {
  contentReview?: boolean
  rule?: 'goygoy-2'
  favorites?: Record<string, string | null>
  players: string[]
  phase: GoygoyView['phase']
  rounds: number
  situations: string[]
  deck: string[]
  hands: Record<string, string[]>
  selections: Record<string, string>
  entries: Entry[]
  ballots: Record<string, GoygoyRating[]>
  readiness: string[]
  points: Record<string, number>
  history: Round[]
  roundResult: GameResult | null
  result: GameResult | null
}

// Each possible ballot count divides 420. Hold scores in these units for exact ties.
const unitsPerPoint = 420
export type GoygoyTiming = Readonly<Record<GoygoyView['phase'], number>>
export const goygoyPhaseDuration: GoygoyTiming = {selection:30_000, voting:25_000, results:10_000}

function start({players, length, teams, recentSituations = [], recentMemes = [], goygoyDeck}: GameConfig & {goygoyDeck?: GoygoyDeck}, random: Random, resolveDeck: typeof playableMemes): GoygoyState {
  const rounds = goygoyRounds[length]
  if (teams || players.length < goygoyMinPlayers || players.length > goygoyMaxPlayers ||
      new Set(players).size !== players.length || !rounds) throw new RuleError('game_mode')
  const recentSituationKeys = new Set(recentSituations.map(id => id.replace(/-v\d+$/, '')))
  const eligible = approvedSituations.filter(id => !recentSituationKeys.has(id.replace(/-v\d+$/, '')))
  const situations = shuffled(eligible.length >= rounds ? eligible : approvedSituations, random).slice(0, rounds)
  const cardsNeeded = goygoyCardsNeeded(players.length, length)
  const memeIds = [...new Set(resolveDeck(goygoyDeck))]
  if (situations.length < rounds || memeIds.length < cardsNeeded) throw new RuleError('goygoy_deck')
  // Prefer unseen cards, then reuse the least recently seen only as capacity requires.
  const recent = new Map(recentMemes.map((id, index) => [id, index]))
  const fresh = shuffled(memeIds.filter(id => !recent.has(id)), random)
  const reused = shuffled(memeIds.filter(id => recent.has(id)), random)
    .sort((a,b) => recent.get(a)! - recent.get(b)!)
  const deck = [...fresh, ...reused].slice(0, cardsNeeded)
  return {
    players, rounds, situations, deck, phase:'selection', rule:'goygoy-2', favorites:{},
    hands:Object.fromEntries(players.map(id => [id, deck.splice(0, goygoyHandSizeFor(length))])),
    selections:{}, entries:[], ballots:{}, readiness:[], history:[],
    points:Object.fromEntries(players.map(id => [id, 0])), roundResult:null, result:null,
  }
}

function eligibleEntries(state: GoygoyState, player: string) {
  return state.entries.filter(entry => entry.owner !== player)
}

function project(state: GoygoyState, player: string, version: number): GoygoyView {
  const member = state.players.includes(player)
  const {phase} = state
  const roundIndex = state.history.length - Number(phase === 'results')
  const ownHand = member && phase === 'selection' ? state.hands[player]!.map(meme) : []
  const entries = phase !== 'selection' && member ? state.entries.map(({id, card}) => ({id,meme:meme(card)})) : []
  return {
    kind:'goygoy', rule:state.rule ?? 'goygoy-1', turn:'', version, round:roundIndex + 1, rounds:state.rounds, phase,
    hand:ownHand, entries,
    situation:situation(state.situations[roundIndex]!),
    eligible:phase === 'voting' && member ? eligibleEntries(state,player).map(entry => entry.id) : [],
    completed:phase === 'selection' ? Object.keys(state.selections) : phase === 'voting' ? Object.keys(state.favorites ?? state.ballots) : state.readiness,
    counts:Object.fromEntries(state.players.map(id => [id, state.hands[id]!.length])),
    scores:scoreValues(state.points), roundResult:state.roundResult, result:state.result, stock:state.deck.length, legal:[],
    // Only completed, already revealed rounds are included; current entries stay anonymous.
    history:(state.result ? state.history : state.history.slice(-1)).map(round => ({
      situation:situation(round.situation),
      entries:round.entries.map(({id,card,owner,units,votes,qualified}) => ({id,meme:meme(card),owner,score:units / unitsPerPoint,votes,qualified})),
    })),
  }
}

function scoreValues(points: Record<string, number>) {
  return Object.fromEntries(Object.entries(points).map(([id, units]) => [id, units / unitsPerPoint]))
}

function resultFor(points: Record<string, number>): GameResult {
  const best = Math.max(...Object.values(points))
  const winners = best > 0 ? Object.keys(points).filter(id => points[id] === best) : []
  return {winners, scores:scoreValues(points), reason:winners.length === 1 ? 'finish' : 'draw'}
}

function scoreRound(state: GoygoyState): GoygoyState {
  const favorites = state.rule === 'goygoy-2' ? Object.values(state.favorites ?? {}) : null
  const ratings = Object.values(state.ballots).flat()
  const pointChanges = Object.fromEntries(state.players.map(player => [player, 0]))
  const entries = state.entries.map(entry => {
    if (favorites) {
      const votes = favorites.filter(id => id === entry.id).length
      const units = votes * unitsPerPoint
      pointChanges[entry.owner] = units
      return {...entry, units, votes, qualified:votes > 0}
    }
    const received = ratings.flatMap(({entry:id,rating}) => id === entry.id && rating !== null ? [rating] : [])
    // A meme needs at least two incoming ratings. To qualify, its owner must
    // also have rated two other entries, or every entry if fewer are available.
    // Explicit skips complete a ballot but contribute neither a vote nor points.
    const outgoing = state.ballots[entry.owner]?.filter(({rating}) => rating !== null).length ?? 0
    const required = Math.min(2,eligibleEntries(state,entry.owner).length)
    const qualified = outgoing >= required && received.length >= 2
    const units = qualified ? received.reduce((total, rating) => total + rating, 0) * (unitsPerPoint / received.length) : 0
    pointChanges[entry.owner] = units
    return {...entry, units, votes:received.length, qualified}
  })
  const points = Object.fromEntries(state.players.map(id => [id, state.points[id]! + pointChanges[id]!]))
  const history = [...state.history, {situation:state.situations[state.history.length]!, entries}]
  return {
    ...state, phase:'results', history, points, roundResult:resultFor(pointChanges),
    result:history.length === state.rounds ? resultFor(points) : null,
  }
}

function reveal(state: GoygoyState, random: Random): GoygoyState {
  const entries = shuffled(Object.entries(state.selections), random).map(([owner,card], index) => ({
    owner, card, id:`r${state.history.length + 1}-${index + 1}`,
  }))
  if (!entries.length) return scoreRound(state)
  return {...state, phase:'voting', entries}
}

function next(state: GoygoyState): GoygoyState {
  if (state.phase !== 'results' || state.result) throw new RuleError('round_in_progress')
  const deck = [...state.deck]
  const hands = Object.fromEntries(state.players.map(player => {
    const selected = state.selections[player]
    const hand = state.hands[player]!
    return [player, selected ? [...hand.filter(card => card !== selected), deck.shift()!] : hand]
  }))
  return {...state, phase:'selection', hands, deck, selections:{}, ballots:{}, ...(state.rule && {favorites:{}}), entries:[], readiness:[], roundResult:null}
}

export function advanceGoygoy(state: GoygoyState, random: Random): GoygoyState {
  if (state.phase === 'selection') return reveal(state,random)
  if (state.phase === 'voting') return scoreRound(state)
  return next(state)
}

function apply(state: GoygoyState, player: string, action: GameAction, random: Random): GoygoyState {
  if (!state.players.includes(player) || state.result) throw new RuleError('no_game')
  if (state.phase === 'selection' && action.type === 'goygoy.submit') {
    if (state.selections[player]) throw new RuleError('already_submitted')
    if (!state.hands[player]!.includes(action.card)) throw new RuleError('card_not_owned')
    const updated = {...state, selections:{...state.selections, [player]:action.card}}
    return Object.keys(updated.selections).length === state.players.length ? reveal(updated,random) : updated
  }
  if (state.phase === 'voting' && state.rule === 'goygoy-2' && action.type === 'goygoy.favorite') {
    const favorites = state.favorites ?? {}
    if (Object.hasOwn(favorites, player)) throw new RuleError('already_voted')
    const eligible = eligibleEntries(state, player)
    if (!eligible.length || (action.entry !== null && !eligible.some(entry => entry.id === action.entry))) {
      throw new RuleError('invalid_vote')
    }
    const updated = {...state, favorites:{...favorites, [player]:action.entry}}
    return state.players.every(id => Object.hasOwn(updated.favorites, id) || !eligibleEntries(state,id).length)
      ? scoreRound(updated) : updated
  }
  if (state.phase === 'voting' && !state.rule && action.type === 'goygoy.vote') {
    if (state.ballots[player]) throw new RuleError('already_voted')
    const eligible = eligibleEntries(state,player)
    const {ratings} = action
    const valid = ratings.length === eligible.length && new Set(ratings.map(vote => vote.entry)).size === eligible.length &&
      ratings.every(({entry,rating}) => eligible.some(candidate => candidate.id === entry) &&
        (rating === null || (Number.isInteger(rating) && rating >= 1 && rating <= 5)))
    if (!valid) throw new RuleError('invalid_vote')
    const updated = {...state, ballots:{...state.ballots, [player]:ratings}}
    return state.players.every(id => updated.ballots[id] || !eligibleEntries(state,id).length) ? scoreRound(updated) : updated
  }
  if (state.phase === 'results' && action.type === 'goygoy.ready') {
    if (state.readiness.includes(player)) throw new RuleError('already_ready')
    const updated = {...state, readiness:[...state.readiness,player]}
    return updated.readiness.length === state.players.length ? next(updated) : updated
  }
  throw new RuleError('goygoy_phase')
}

export function goygoyBot(state: GoygoyState, player: string): GoygoyAction | null {
  if (state.phase === 'selection' && !state.selections[player]) {
    const hand = state.hands[player]!
    return {type:'goygoy.submit',card:hand[(state.history.length + state.players.indexOf(player)) % hand.length]!}
  }
  if (state.phase === 'voting' && state.rule === 'goygoy-2') {
    const eligible = eligibleEntries(state, player)
    if (!eligible.length || Object.hasOwn(state.favorites ?? {}, player)) return null
    const index = (state.players.indexOf(player) + state.history.length) % eligible.length
    return {type:'goygoy.favorite', entry:eligible[index]!.id}
  }
  if (state.phase === 'voting' && !state.ballots[player] && eligibleEntries(state,player).length) {
    return {type:'goygoy.vote',ratings:eligibleEntries(state,player).map(({id}, index) => ({
      entry:id, rating:3 + (index + state.players.indexOf(player) + state.history.length) % 3,
    }))}
  }
  return state.phase === 'results' && !state.readiness.includes(player) ? {type:'goygoy.ready'} : null
}

export function createGoygoy(resolveDeck: typeof playableMemes = playableMemes) {
  return {
    ruleVersion:'goygoy-2',
    deckSize:new Set(resolveDeck()).size,
    start:(options: GameConfig & {goygoyDeck?: GoygoyDeck}, random: Random) => start(options, random, resolveDeck),
    project, apply, next, bot:() => null, timeout:() => null,
  } satisfies GamePlugin<GoygoyState, GoygoyView> & {deckSize: number}
}
export const goygoy = createGoygoy()
