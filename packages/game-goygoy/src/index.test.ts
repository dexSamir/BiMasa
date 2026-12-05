import {describe, expect, it} from 'vitest'
import {advanceGoygoy} from './index'
import {goygoyFixture as goygoy} from '../../../tests/goygoy-fixture'

const players = ['one', 'two', 'three']
const random = (max: number) => max - 1
const start = () => goygoy.start({players, length:'quick', teams:false}, random)
const project = (state: ReturnType<typeof start>, player: string) => goygoy.project(state, player, 1)
const submit = (state: ReturnType<typeof start>, player: string) =>
  goygoy.apply(state, player, {type:'goygoy.submit', card:project(state, player).hand[0]!.id}, random)
function legacy(state: ReturnType<typeof start>) {
  const snapshot = JSON.parse(JSON.stringify(state)) as typeof state
  delete snapshot.rule
  delete snapshot.favorites
  return snapshot
}
const chooseAll = () => players.reduce(submit, legacy(start()))
const vote = (state: ReturnType<typeof start>, player: string, rating: number | null) =>
  goygoy.apply(state, player, {type:'goygoy.vote', ratings:project(state, player).eligible.map(entry => ({entry, rating}))}, random)

describe('Goygoy', () => {
  it('supports explicit deck selection and the largest mixed match', () => {
    for (const pack of ['global', 'turkey'] as const) {
      const state = goygoy.start({players, length:'quick', teams:false, goygoyDeck:pack}, random)
      expect(project(state, 'one').hand.every(card => card.asset.startsWith(`/goygoy/memes/${pack}/`))).toBe(true)
    }
    const fullTable = Array.from({length:8}, (_, index) => String(index))
    const state = goygoy.start({players:fullTable, length:'extended', teams:false}, random)
    const ids = [...Object.values(state.hands).flat(), ...state.deck]
    expect(new Set(ids).size).toBe(104)
    expect(ids.some(id => !id.startsWith('imgflip-'))).toBe(true)
    const local = goygoy.start({players:fullTable, length:'extended', teams:false, goygoyDeck:'turkey'}, random)
    expect(new Set([...Object.values(local.hands).flat(),...local.deck]).size).toBe(104)
  })

  it('projects unique private hands, concealed submissions and anonymous voting', () => {
    let state = start()
    expect(new Set(players.flatMap(player => project(state, player).hand.map(card => card.id))).size).toBe(21)
    expect(project(state, 'observer').hand).toEqual([])
    const card = project(state, 'one').hand[0]!
    expect(() => goygoy.apply(state, 'two', {type:'goygoy.submit', card:card.id}, random)).toThrow('card_not_owned')
    state = submit(state, 'one')
    expect(project(state,'two').entries).toEqual([])
    expect(JSON.stringify(project(state, 'two'))).not.toContain(card.id)
    state = submit(submit(state, 'two'), 'three')
    expect(project(state,'two').phase).toBe('voting')
    expect(project(state,'two').entries).toHaveLength(3)
    expect(project(state,'two').entries.every(entry => !('owner' in entry))).toBe(true)
    expect(project(state,'observer').entries).toEqual([])
  })

  it('recovers only the last revealed round during play without identifying current submissions', () => {
    let state = players.reduce(submit, start())
    state = players.reduce((current, player) => goygoy.apply(current, player, {type:'goygoy.favorite', entry:null}, random), state)
    const revealed = project(state,'one').history[0]!
    state = goygoy.next(state)
    const restored = JSON.parse(JSON.stringify(state)) as typeof state
    expect(project(restored,'one').history).toEqual([revealed])
    expect(project(restored,'one').entries).toEqual([])
    state = players.reduce(submit, restored)
    expect(project(state,'two').history).toEqual([revealed])
    expect(project(state,'two').entries.every(entry => !('owner' in entry))).toBe(true)
    expect(project(state,'two').history[0]!.situation.id).not.toBe(project(state,'two').situation.id)
  })

  it('rejects invalid and duplicate ratings and discloses scores only after voting', () => {
    const state = chooseAll()
    const view = project(state, 'one')
    const own = view.entries.find(entry => !view.eligible.includes(entry.id))!
    expect(() => goygoy.apply(state, 'one', {type:'goygoy.vote', ratings:[{entry:own.id,rating:5}]}, random)).toThrow('invalid_vote')
    expect(() => vote(state, 'one', 6)).toThrow('invalid_vote')
    const voted = vote(state, 'one', 4)
    expect(() => vote(voted, 'one', 4)).toThrow('already_voted')
    expect(project(voted,'two').scores).toEqual({one:0,two:0,three:0})
    const scored = vote(vote(voted, 'two', 2), 'three', 4)
    expect(project(scored,'one').scores).toEqual({one:3,two:4,three:3})
    expect(project(scored,'one').roundResult?.winners).toEqual(['two'])
  })

  it('advances on timeouts without auto-submitting, protects against abstention and deduplicates draws', () => {
    const state = submit(submit(legacy(start()), 'one'), 'two')
    const voting = advanceGoygoy(JSON.parse(JSON.stringify(state)), random)
    expect(project(voting,'one').entries).toHaveLength(2)
    const voted = vote(vote(voting, 'two', 5), 'three', 5)
    const scored = advanceGoygoy(voted, random)
    expect(project(scored,'one').scores).toEqual({one:0,two:0,three:0})
    const next = goygoy.next(scored)
    expect(project(next,'one').hand).toHaveLength(7)
    expect(project(next,'one').hand).not.toContainEqual(project(state,'one').hand[0])
    expect(project(next,'one').situation.id).not.toBe(project(state,'one').situation.id)
  })

  it('withholds a submitter’s points when their confirmed ballot omits a required rating', () => {
    let state = chooseAll()
    const ratings = project(state,'one').eligible.map((entry,index) => ({entry,rating:index === 0 ? 5 : null}))
    state = goygoy.apply(state,'one',{type:'goygoy.vote',ratings},random)
    state = vote(vote(state,'two',5),'three',5)
    const entry = project(state,'one').history[0]!.entries.find(entry => entry.owner === 'one')
    expect(entry).toMatchObject({votes:2,score:0,qualified:false})
  })

  it('supports eight players for seven rounds, preserves history and declares shared winners', () => {
    const group = Array.from({length:8}, (_, index) => `player-${index}`)
    let state = goygoy.start({players:group,length:'extended',teams:false}, random)
    const situations = new Set<string>()
    for (let round = 1; round <= 7; round++) {
      situations.add(project(state, group[0]!).situation.id)
      expect(group.every(player => project(state,player).hand.length === 7)).toBe(true)
      state = group.reduce(submit, state)
      const entries = state.entries
      state = group.reduce((current, player, index) => goygoy.apply(current, player, {
        type:'goygoy.favorite', entry:entries.find(entry => entry.owner === group[(index + 1) % group.length])!.id,
      }, random), state)
      if (round < 7) state = goygoy.next(state)
    }
    expect(situations.size).toBe(7)
    expect(project(state,group[0]!).result?.winners).toEqual(group)
    expect(project(state,group[0]!).history).toHaveLength(7)
  })
})

describe('favorite ballots', () => {
  const favorite = (state: ReturnType<typeof start>, player: string, entry: string | null) =>
    goygoy.apply(state, player, {type:'goygoy.favorite', entry}, random)

  it('locks one anonymous favorite, rejects self-votes, and counts only real votes after reveal', () => {
    const state = players.reduce(submit, start())
    const view = project(state, 'one')
    expect(view.rule).toBe('goygoy-2')
    const own = view.entries.find(entry => !view.eligible.includes(entry.id))!
    expect(() => favorite(state, 'one', own.id)).toThrow('invalid_vote')
    expect(() => favorite(state, 'one', 'r0-1')).toThrow('invalid_vote')
    const voted = favorite(state, 'one', view.eligible[0]!)
    expect(() => favorite(voted, 'one', null)).toThrow('already_voted')
    expect(project(voted, 'two').scores).toEqual({one:0,two:0,three:0})
    const resumed = JSON.parse(JSON.stringify(voted)) as typeof voted
    const scored = advanceGoygoy(favorite(resumed, 'two', null), random)
    expect(project(scored, 'three').roundResult).toEqual({
      winners:['two'], scores:{one:0,two:1,three:0}, reason:'finish',
    })
  })

  it('scores a zero-vote round without a winner and shares ties', () => {
    const state = players.reduce(submit, start())
    const empty = players.reduce((current, player) => favorite(current, player, null), state)
    expect(project(empty, 'one').roundResult?.winners).toEqual([])
    const tied = players.reduce((current, player, index) => {
      const nextPlayer = players[(index + 1) % players.length]
      const entry = state.entries.find(item => item.owner === nextPlayer)!
      return favorite(current, player, entry.id)
    }, state)
    expect(project(tied, 'one').roundResult?.winners).toEqual(players)
  })
})


it('deals the complete authentic catalog by default without changing permission records', async () => {
  const {goygoy: defaultGame} = await import('./index')
  const {approvedMemes,approvedAssets} = await import('./content')
  expect(approvedMemes().every(id=>approvedAssets.some(card=>card.id===id))).toBe(true)
  expect(defaultGame.deckSize).toBeGreaterThanOrEqual(500)
  const state = defaultGame.start({players,length:'quick',teams:false},random)
  expect(Object.values(state.hands).every(hand => hand.length === 7)).toBe(true)
})

it('continues saved two-card matches without changing their hands or reintroducing submitted cards', () => {
  let state = start()
  state.hands = Object.fromEntries(players.map(id => [id,state.hands[id]!.slice(0,2)]))
  state = players.reduce(submit,state)
  state = advanceGoygoy(state,random)
  const submitted = state.entries.map(entry => entry.card)
  const resumed = goygoy.next(JSON.parse(JSON.stringify(state)))
  expect(Object.values(resumed.hands).every(hand => hand.length === 2)).toBe(true)
  expect(Object.values(resumed.hands).flat().some(id => submitted.includes(id))).toBe(false)
})
