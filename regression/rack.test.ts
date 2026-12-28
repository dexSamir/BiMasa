import { expect, test } from 'vitest'
import type { Tile } from '../src/original/core'
import { configFor, defaults } from "../src/modes"
import { resizeRack, openRackSlot, arrangeRack, initialRack, okeyPracticeGroups, migrateRack, moveRackTile, rackColumns, rackSize, reconcileRack } from '../src/original/rack'
const tile = (id: string, number: number, color: Tile['color'] = 'red'): Tile => ({ id, number, color })

test('rack preserves gaps and duplicate-valued identities across moves, draws and discards', () => {
  const one = tile('one', 7)
  const another = tile('another', 7)
  let rack = reconcileRack([], [one, another])
  const initial = rack
  expect(moveRackTile(rack, 'one', rackSize)).toBe(initial)
  rack = moveRackTile(rack, 'one', 18)
  expect(rack[0]).toBeNull()
  expect(rack[18]).toBe('one')
  const drawn = tile('new', 9)
  rack = reconcileRack(rack, [one, another, drawn], 22)
  expect(rack[22]).toBe('new')
  const inserted = moveRackTile(rack, 'another', 18, 'after')
  expect(inserted[1]).toBeNull()
  expect(inserted.slice(17, 19)).toEqual(['one', 'another'])
  rack = reconcileRack(rack, [one, drawn])
  expect(rack[1]).toBeNull()
  expect(rack[18]).toBe('one')
  expect(rack[22]).toBe('new')
  expect(reconcileRack(['one', 'one'], [one]).filter(Boolean)).toEqual(['one'])
})

test('inserts to either side by shifting only to the first gap in the target row', () => {
  const rack = Object.assign(Array<string | null>(rackSize).fill(null), {
    1: '2', 2: '3', 3: '4', 4: '5', 6: 'unrelated', [rackColumns]: '7',
  })
  expect(moveRackTile(rack, '7', 3, 'after').slice(0, 7)).toEqual(['2', '3', '4', '7', '5', null, 'unrelated'])
  expect(moveRackTile(rack, '7', 1, 'before').slice(0, 7)).toEqual([null, '7', '2', '3', '4', '5', 'unrelated'])
  expect(moveRackTile(rack, '4', 1, 'before').slice(0, 7)).toEqual([null, '4', '2', '3', '5', null, 'unrelated'])
  expect(moveRackTile(rack, '7', rackColumns - 1, 'before')[rackColumns - 1]).toBe('7')

  const fullPrefix = [...rack]
  fullPrefix[0] = 'edge'
  expect(moveRackTile(fullPrefix, '7', 3, 'after')).toBe(fullPrefix)
})

test('migrates the old lower shelf without moving a tile to a different row or column', () => {
  const saved = Object.assign(Array<string | null>(24).fill(null), { 11: 'top-edge', 12: 'bottom-start', 23: 'bottom-edge' })
  const expanded = migrateRack(saved)
  expect(expanded).toHaveLength(rackSize)
  expect(expanded[11]).toBe('top-edge')
  expect(expanded[rackColumns]).toBe('bottom-start')
  expect(expanded[rackColumns + 11]).toBe('bottom-edge')
  expect(expanded.filter(Boolean)).toEqual(saved.filter(Boolean))
})

test('initial rack maximizes complete groups, keeps useful pairs together and is deterministic', () => {
  const hand = [tile('r1', 1), tile('r2', 2), tile('r3', 3), tile('r4', 4), tile('r5', 5),
    tile('b3', 3, 'blue'), tile('y3', 3, 'yellow'), tile('b4', 4, 'blue'), tile('y4', 4, 'yellow'),
    tile('b8', 8, 'blue'), tile('b9', 9, 'blue'), tile('single', 12, 'black')]
  const joker = { color: 'black', number: 4 } as const
  const rack = initialRack(hand, joker)
  expect(rack).toEqual(initialRack([...hand].reverse(), joker))
  expect(rack.filter(Boolean).sort()).toEqual(hand.map(piece => piece.id).sort())
  const groups = rack.join(' ').split(/\s{2,}/).map(group => group.trim().split(' ').filter(Boolean))
  expect(groups.filter(group => group.length >= 3).flat()).toHaveLength(6)
  expect(groups).toContainEqual(['b8', 'b9'])
  expect(rack.at(-1)).toBe('single')
})

test('initial rack uses the printed joker as its natural face and keeps physical copies distinct', () => {
  const joker = { color: 'black', number: 4 } as const
  const hand = [{ ...tile('wild', 4, 'black'), joker: true }, { id: 'false', color: null, number: null },
    tile('black5', 5, 'black'), tile('black6', 6, 'black'), tile('red7a', 7), tile('red7b', 7)]
  const rack = initialRack(hand, joker)
  expect(rack.slice(0, 4)).toEqual(expect.arrayContaining(['wild', 'false', 'black5', 'black6']))
  expect(rack.filter(Boolean).sort()).toEqual(hand.map(piece => piece.id).sort())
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

test('practice suggestions use a true joker as a wildcard and keep the false joker on its printed face', () => {
  const joker = { color: 'black', number: 4 } as const
  const hand = [tile('red11', 11), tile('red13', 13), tile('another-red13', 13),
    { ...tile('wild', 4, 'black'), joker: true }, { id: 'false', color: null, number: null }]
  const groups = okeyPracticeGroups(hand, joker)
  expect(groups).toHaveLength(1)
  expect(groups[0].map(piece => piece.id)).toEqual(['red11', 'wild', 'red13'])
})

test('sorting and suggestions share the circular rule without losing tile identities',()=>{
 for(const color of ['red','yellow','blue','black'] as const){
  const hand=[tile('thirteen',13,color),tile('one',1,color),tile('two',2,color)];
  const joker={color:'black',number:8} as const;
  expect(okeyPracticeGroups(hand,joker,false)).toEqual([]);
  expect(okeyPracticeGroups(hand,joker,true).flat().map(t=>t.id)).toEqual(['thirteen','one','two']);
  expect(arrangeRack(hand,joker,'sets',true).filter(Boolean)).toEqual(['thirteen','one','two']);
 }
});

test('incoming tiles make a gap in either row without moving a tile across rows',()=>{
 for(const offset of [0,16]){
 const rack=Array<string|null>(32).fill(null)
 for(let i=0;i<14;i++)rack[offset+i]=String(i)
 for(const side of ['before','after'] as const)for(let j=0;j<16;j++){
 const next=openRackSlot(rack,offset+j,side)!
 expect(next[offset+j]).toBeNull()
 expect(next.filter(Boolean)).toEqual(rack.filter(Boolean))
 expect(next.slice(offset,offset+16).filter(Boolean)).toHaveLength(14)
 }
 expect(openRackSlot(rack,-1,'after')).toBeUndefined()
 }
})

test('mobile rack keeps all tiles and uses its own row boundaries', () => {
  const ids = Array.from({ length: 15 }, (_, i) => String(i))
  const mobile = resizeRack([...ids, ...Array(17).fill(null)], 13)
  expect(mobile).toHaveLength(26)
  expect(mobile.filter(Boolean)).toEqual(ids)
  expect(moveRackTile(mobile, '14', 12, 'before')).toBe(mobile)
  expect(openRackSlot(mobile, 12, 'before')).toBeUndefined()
  expect(resizeRack(mobile, 16).filter(Boolean)).toEqual(ids)
})

test('every Okey room uses circular runs including older client requests', () => {
  expect(defaults(1).circular).toBe(true)
  expect(configFor(1, { ...defaults(1), circular: false })?.circular).toBe(true)
})
