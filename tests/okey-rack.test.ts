import { expect, test } from 'vitest'
import type { Tile } from '@bimasa/shared'
import { arrangeRack, moveRackTile, reconcileRack } from '../apps/web/src/okey-rack'
const tile = (id: string, number: number, color: Tile['color'] = 'red'): Tile => ({ id, number, color })

test('rack preserves gaps and duplicate-valued identities across moves, draws and discards', () => {
  const one = tile('one', 7)
  const another = tile('another', 7)
  let rack = reconcileRack([], [one, another])
  const initial = rack
  expect(moveRackTile(rack, 'one', 24)).toBe(initial)
  rack = moveRackTile(rack, 'one', 18)
  expect(rack[0]).toBeNull()
  expect(rack[18]).toBe('one')
  const drawn = tile('new', 9)
  rack = reconcileRack(rack, [one, another, drawn], 22)
  expect(rack[22]).toBe('new')
  expect(moveRackTile(rack, 'another', 18)[1]).toBe('one')
  rack = reconcileRack(rack, [one, drawn])
  expect(rack[1]).toBeNull()
  expect(rack[18]).toBe('one')
  expect(rack[22]).toBe('new')
  expect(reconcileRack(['one', 'one'], [one]).filter(Boolean)).toEqual(['one'])
})

test('explicit sorting groups runs and same-face pairs without losing tiles', () => {
  const hand = [tile('r1', 1), tile('r2', 2), tile('r3', 3), tile('r1-pair', 1), tile('blue', 1, 'blue')]
  const joker = { color: 'yellow', number: 5 } as const
  const sets = arrangeRack(hand, joker, 'sets')
  const pairs = arrangeRack(hand, joker, 'pairs')
  expect(sets.slice(0, 4)).toEqual(['r1', 'r2', 'r3', null])
  expect(pairs.slice(0, 3)).toEqual(['r1', 'r1-pair', null])
  for (const rack of [sets, pairs]) expect(rack.filter(Boolean).sort()).toEqual(hand.map(tile => tile.id).sort())
})
