import {describe, expect, it} from 'vitest'
import {goygoy, advanceGoygoy} from './index'

const players = ['one', 'two', 'three']
const random = (max: number) => max - 1
const start = () => goygoy.start({players, length:'quick', teams:false}, random)
const project = (state: ReturnType<typeof start>, player: string) => goygoy.project(state, player, 1)
const submit = (state: ReturnType<typeof start>, player: string) =>
  goygoy.apply(state, player, {type:'goygoy.submit', card:project(state, player).hand[0]!.id}, random)
const chooseAll = () => players.reduce(submit, start())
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
    expect(() => goygoy.start({players:fullTable, length:'extended', teams:false, goygoyDeck:'turkey'}, random))
      .toThrow('goygoy_deck')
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
    const state = submit(submit(start(), 'one'), 'two')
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
      state = group.reduce((current, player) => vote(current,player,5), state)
      if (round < 7) state = goygoy.next(state)
    }
    expect(situations.size).toBe(7)
    expect(project(state,group[0]!).result?.winners).toEqual(group)
    expect(project(state,group[0]!).history).toHaveLength(7)
  })
})
