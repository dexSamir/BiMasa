import {describe, expect, it} from 'vitest'
import {createServer} from '../apps/server/src/server'
import {createGoygoy} from '../packages/game-goygoy/src'
import {stagingCards} from '../packages/game-goygoy/src/staging'

describe('Goygoy staging availability', () => {
  it('supports eight players for seven rounds without repeated cards', () => {
    const game = createGoygoy(() => stagingCards.map(card => card.id))
    const state = game.start({players:Array.from({length:8},(_,i)=>String(i)),length:'extended',teams:false}, max=>max-1)
    expect(new Set([...state.deck,...Object.values(state.hands).flat()]).size).toBe(104)
    expect(game.project(state,'0',1).rule).toBe('goygoy-2')
  })
  it('requires an authorized signed session for test images and availability', async () => {
    const app = await createServer({secret:'staging-test-secret-at-least-32-characters',goygoyStagingTesters:['tester']})
    try {
      const guest = await app.inject({method:'POST',url:'/api/guest',payload:{adult:true}})
      const cookie = 'bimasa_session=' + guest.cookies[0]!.value
      expect((await app.inject({url:'/api/goygoy-review/cards/ahmet-cakar',headers:{cookie}})).statusCode).toBe(404)
      expect((await app.inject('/api/goygoy-review/cards/ahmet-cakar')).statusCode).toBe(404)
      expect((await app.inject({url:'/api/presence',headers:{cookie}})).json().goygoyDeckSize).toBeLessThan(27)
    } finally { await app.close() }
  })
})

it('refuses hosted review mode', async () => {
  await expect(createServer({secret:'staging-test-secret-at-least-32-characters',secure:true,goygoyLocalReview:true})).rejects.toThrow('local development')
})
it('exposes the review catalog only over a signed local session', async () => {
  const app = await createServer({secret:'staging-test-secret-at-least-32-characters',goygoyLocalReview:true})
  try {
    const guest = await app.inject({method:'POST',url:'/api/guest',payload:{adult:true},headers:{host:'localhost'}})
    const cookie = 'bimasa_session=' + guest.cookies[0]!.value
    expect((await app.inject({url:'/api/presence',headers:{host:'localhost',cookie}})).json().goygoyDeckSize).toBe(118)
    expect((await app.inject({url:'/api/goygoy-review/cards/ahmet-cakar',headers:{host:'localhost',cookie}})).statusCode).toBe(200)
    expect((await app.inject({url:'/api/goygoy-review/cards/ahmet-cakar',headers:{host:'localhost'}})).statusCode).toBe(404)
    expect((await app.inject({url:'/api/presence',headers:{host:'example.com',cookie}})).statusCode).toBe(403)
  } finally {await app.close()}
})

it('authorizes hosted testers with signed sessions and reports the real approved capacity', async () => {
  const {io} = await import('socket.io-client')
  const {approvedMemes} = await import('../packages/game-goygoy/src/content')
  const testers: string[] = []
  const app = await createServer({secret:'staging-test-secret-at-least-32-characters',goygoyStagingTesters:testers})
  await app.close()
  // Create identities first so the server allowlist uses real persisted player IDs.
  let snapshot: import('../apps/server/src/store').SocialData | undefined
  const database = {load:async()=>snapshot,save:async(data:NonNullable<typeof snapshot>)=>{snapshot=structuredClone(data)},close:async()=>{}}
  const first = await createServer({secret:'staging-test-secret-at-least-32-characters',database})
  const guest = await first.inject({method:'POST',url:'/api/guest',payload:{adult:true}})
  const cookie = 'bimasa_session=' + guest.cookies[0]!.value
  const id = guest.json().profile.id
  await first.close()
  const hosted = await createServer({secret:'staging-test-secret-at-least-32-characters',database,goygoyStagingTesters:[id]})
  const url = await hosted.listen({host:'127.0.0.1',port:0})
  const socket = io(url,{transports:['websocket'],extraHeaders:{cookie}})
  try {
    await new Promise<void>((resolve,reject)=>{socket.once('session',()=>resolve());socket.once('connect_error',reject)})
    expect((await hosted.inject({url:'/api/presence',headers:{cookie}})).json().goygoyDeckSize).toBe(approvedMemes().length)
    expect((await hosted.inject('/api/presence')).json().goygoyDeckSize).toBe(0)
    const command = {type:'room.practice',game:'goygoy',mode:'trio',chat:false,language:'en',length:'quick'}
    let session: import('../packages/shared/src').SessionView | undefined
    socket.on('session', view => {session = view})
    expect(await socket.timeout(3000).emitWithAck('command',command)).toEqual({ok:true})
    await expect.poll(() => session?.room?.status).toBe('playing')
    expect(session?.room?.board).toMatchObject({kind:'goygoy',phase:'selection',hand:expect.any(Array)})
    const board = session?.room?.board
    if (board?.kind === 'goygoy') {
      expect(board.hand).toHaveLength(2)
      expect(board.hand.every(card => approvedMemes().includes(card.id))).toBe(true)
    }
    expect((await hosted.inject({url:'/api/goygoy-review/cards/ahmet-cakar',headers:{cookie}})).statusCode).toBe(404)
  } finally {socket.disconnect();await hosted.close()}
})
