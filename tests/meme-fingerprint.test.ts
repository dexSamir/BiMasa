import {expect,it} from 'vitest'
import {imageDifferenceHash,imageHashDistance} from '../packages/game-goygoy/src/image-fingerprint'
it('recognizes a re-encoded reaction despite small brightness changes',()=>{
  const pixels=Array.from({length:288},(_,i)=>i%4===3 ? 255 : Math.floor(i/4)%9*20)
  const hash=imageDifferenceHash(pixels)
  expect(imageDifferenceHash(pixels.map((x,i)=>i%4===3 ? x:x+2))).toBe(hash)
  expect(imageHashDistance(hash,'ffffffffffffffff')).toBe(64)
  expect(imageHashDistance('f000000000000000','e000000000000000')).toBe(1)
})
