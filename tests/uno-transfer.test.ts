import { expect, test } from 'vitest'
import { unoTransferPath, unoTransferRoutes } from '../apps/web/src/uno-transfer'

test('seven exchanges seats on two distinct paths', () => {
  const transfer = {kind:'swap', players:['a','b'], direction:1} as const
  const move = {...transfer, players:[...transfer.players]}
  const left = {x:.1,y:.5}, right = {x:.9,y:.5}
  expect(unoTransferRoutes(move)).toEqual([{from:'a',to:'b'}, {from:'b',to:'a'}])
  const out = unoTransferPath(left,right,move), back = unoTransferPath(right,left,move)
  expect(out[0]).toEqual(left)
  expect(out.at(-1)).toEqual(right)
  expect(out[8].y).toBeGreaterThan(.5)
  expect(back[8].y).toBeLessThan(.5)
})

test.each([1, -1] as const)('zero follows direction %s instead of mirroring the same path', direction => {
  const move = {kind:'rotate' as const, players:['a','b','c','d'], direction}
  expect(unoTransferRoutes(move).map(route => route.to)).toEqual(direction === 1 ? ['b','c','d','a'] : ['d','a','b','c'])
  const start = {x:.5,y:.9}, end = {x:.5,y:.1}
  const path = unoTransferPath(start,end,{...move,players:['a','b']})
  expect(path[0]).toEqual(start)
  expect(path.at(-1)).toEqual(end)
  expect((path[8].x - .5) * direction).toBeLessThan(0)
})
