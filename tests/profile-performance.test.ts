import {expect,it} from 'vitest'
import {bestVerifiedGame} from '../apps/web/src/profile-statistics'
it('only highlights a clear best game after at least ten verified games',()=>{
  expect(bestVerifiedGame([{game:'okey',played:1,wins:1},{game:'renk',played:20,wins:12}])).toBe('renk')
  expect(bestVerifiedGame([{game:'okey',played:1,wins:1}])).toBeUndefined()
  expect(bestVerifiedGame([{game:'okey',played:10,wins:5},{game:'renk',played:20,wins:10}])).toBeUndefined()
})
