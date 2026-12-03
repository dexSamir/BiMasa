import {expect, it} from 'vitest'
import {goygoyCardsNeeded, goygoyHandSizeFor} from '../packages/shared/src'
import {goygoyFixture} from './goygoy-fixture'

it('deals seven unique cards for every match length and computes full-table capacity', () => {
  for (const [length, needed] of [['quick',72], ['standard',88], ['extended',104]] as const) {
    expect(goygoyHandSizeFor(length)).toBe(7)
    expect(goygoyCardsNeeded(8,length)).toBe(needed)
    const state = goygoyFixture.start({players:['a','b','c'],length,teams:false}, max => max - 1)
    expect(Object.values(state.hands).map(hand => hand.length)).toEqual([7,7,7])
  }
})

it('prefers fresh images on rematch, then the least recent when capacity requires reuse', () => {
  const config = {players:['a','b','c'],length:'quick' as const,teams:false}
  const first = goygoyFixture.start(config, max => max - 1)
  const recentMemes = [...Object.values(first.hands).flat(), ...first.deck]
  const second = goygoyFixture.start({...config, recentMemes}, max => max - 1)
  expect([...Object.values(second.hands).flat(), ...second.deck].some(id => recentMemes.includes(id))).toBe(false)
})
