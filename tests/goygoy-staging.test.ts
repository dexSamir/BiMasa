import {expect, it} from 'vitest'
import {createServer} from '../apps/server/src/server'

it('makes the complete default catalog available to every authenticated player', async () => {
  const {io} = await import('socket.io-client')
  const {randomUUID} = await import('node:crypto')
  const {resolve} = await import('node:path')
  const {approvedAssets, approvedMemes, memeDeckCatalog} = await import('../packages/game-goygoy/src/content')
  const {goygoyRounds} = await import('../packages/shared/src')
  type Session = import('../packages/shared/src').SessionView
  type Command = import('../packages/shared/src').Command
  type Ack = import('../packages/shared/src').Ack
  let snapshot: import('../apps/server/src/store').SocialData | undefined
  const database = {load:async()=>snapshot,save:async(data:NonNullable<typeof snapshot>)=>{snapshot=structuredClone(data)},close:async()=>{}}
  const secret = 'staging-test-secret-at-least-32-characters'
  const first = await createServer({secret,database})
  const identities: {id:string;cookie:string}[] = []
  try {
    for (let index = 0; index < 9; index++) {
      const guest = await first.inject({method:'POST',url:'/api/guest',payload:{adult:true},remoteAddress:`198.18.0.${index + 1}`})
      expect(guest.statusCode).toBe(200)
      identities.push({id:guest.json().profile.id,cookie:'bimasa_session=' + guest.cookies[0]!.value})
    }
  } finally {await first.close()}
  let clock=Date.now()
  const hosted = await createServer({secret,database,now:()=>clock,secure:true,webRoot:resolve('apps/web/public')})
  const url = await hosted.listen({host:'127.0.0.1',port:0})
  const peers = identities.map(identity => {
    const socket = io(url,{transports:['websocket'],extraHeaders:{cookie:identity.cookie},autoConnect:false})
    const peer = {...identity,socket,view:undefined as Session | undefined}
    socket.on('session',(view:Session) => {peer.view = view})
    return peer
  })
  const command = (peer: typeof peers[number],value:Command): Promise<Ack> => peer.socket.timeout(3000).emitWithAck('command',value)
  const board = (peer: typeof peers[number]) => {
    const view = peer.view?.room?.board
    if (view?.kind !== 'goygoy') throw Error('Expected a Goygoy board')
    return view
  }
  const action = (peer:typeof peers[number],value:import('../packages/shared/src').GoygoyAction) => command(peer,{
    type:'game.action',roomId:peer.view!.room!.id,version:board(peer).version,actionId:randomUUID(),action:value,
  })
  try {
    await Promise.all(peers.map(peer => new Promise<void>((resolve,reject) => {
      peer.socket.once('session',()=>resolve());peer.socket.once('connect_error',reject);peer.socket.connect()
    })))
    const [host] = peers
    const outsider = peers[8]!
    expect((await hosted.inject({url:'/api/presence',headers:{cookie:host!.cookie}})).json().goygoyDeckSize).toBe(memeDeckCatalog.length)
    for (const cookie of [undefined,host!.cookie+'tampered']) {
      expect((await hosted.inject({url:'/api/presence',headers:cookie ? {cookie}:{}})).json().goygoyDeckSize).toBe(memeDeckCatalog.length)
      expect((await hosted.inject({url:'/api/goygoy-review/cards/ahmet-cakar',headers:cookie ? {cookie}:{}})).statusCode).toBe(404)
    }
    const reviewed = memeDeckCatalog.filter(card => !approvedAssets.some(approval => approval.id === card.id))
    expect(memeDeckCatalog.length).toBeGreaterThanOrEqual(500)
    expect(reviewed.length).toBeGreaterThan(0)
    for (const card of reviewed) {
      const image = await hosted.inject({url:`/api/goygoy-review/cards/${card.id}`,headers:{cookie:host!.cookie}})
      expect(image.statusCode).toBe(200)
      expect(image.headers['cache-control']).toBe('private, no-cache, must-revalidate')
      const conditional = await hosted.inject({url:`/api/goygoy-review/cards/${card.id}`,headers:{cookie:host!.cookie,'if-none-match':image.headers.etag!}})
      expect(conditional.statusCode).toBe(304)
      expect(conditional.body).toBe('')
      expect((await hosted.inject({url:`/api/goygoy-review/cards/${card.id}`,headers:{'if-none-match':image.headers.etag!}})).statusCode).toBe(404)
      expect(image.headers['content-type']).toMatch(/^image\/webp/)
      expect((await hosted.inject(`/goygoy/memes/${card.pack}/${card.localFilename}`)).statusCode).toBe(404)
    }
    expect((await hosted.inject({url:'/api/goygoy-review/cards/ahmet-cakar',headers:{cookie:outsider.cookie}})).statusCode).toBe(200)
    // Every player count and match length works with ordinary signed sessions.
    for (let capacity = 3; capacity <= 8; capacity++) for (const length of ['quick','standard','extended'] as const) {
      expect(await command(host!,{type:'room.practice',game:'goygoy',mode:'classic',capacity,length,chat:false,language:'en'})).toEqual({ok:true})
      expect(board(host!).hand).toHaveLength(7)
      expect(board(host!).rounds).toBe(goygoyRounds[length])
      expect(host!.view?.room?.players).toHaveLength(capacity)
      expect(await command(host!,{type:'room.leave'})).toEqual({ok:true})
    }
    expect(await command(outsider,{type:'room.practice',game:'goygoy',mode:'classic',capacity:8,length:'extended',chat:false,language:'en'})).toEqual({ok:true})
    expect(await command(outsider,{type:'room.leave'})).toEqual({ok:true})
    expect(await command(host!,{type:'room.create',game:'goygoy',mode:'classic',capacity:8,length:'extended',chat:true,language:'en'})).toEqual({ok:true})
    const room = host!.view!.room!
    expect(await command(outsider,{type:'room.join',code:room.code!,inviteRoom:room.id})).toEqual({ok:true})
    expect(await command(outsider,{type:'room.leave'})).toEqual({ok:true})
    for (const peer of peers.slice(1,8)) expect(await command(peer,{type:'room.join',code:room.code!,inviteRoom:room.id})).toEqual({ok:true})
    expect(await command(host!,{type:'room.start'})).toEqual({ok:true})
    for (const peer of peers.slice(0,8)) expect(await command(peer,{type:'room.ready'})).toEqual({ok:true})
    await expect.poll(()=>host!.view?.room?.board?.kind).toBe('goygoy')
    const dealt = new Set<string>()
    for (let round = 1; round <= 7; round++) {
      for (const peer of peers.slice(0,8)) {
        await expect.poll(()=>peer.view?.room?.board?.kind === 'goygoy' && board(peer).phase === 'selection' && board(peer).round === round).toBe(true)
        const hand = board(peer).hand
        expect(hand).toHaveLength(7)
        for (const card of hand) {
          dealt.add(card.id)
          expect(memeDeckCatalog.some(item => item.id === card.id)).toBe(true)
          if (reviewed.some(item => item.id === card.id)) {
            expect(card.asset).toBe(`/api/goygoy-review/cards/${card.id}`)
            expect(card.credit).toBeUndefined() // No invented license/approval.
          }
        }
        expect(await action(peer,{type:'goygoy.submit',card:hand[0]!.id})).toEqual({ok:true})
      }
      for (const peer of peers.slice(0,8)) {
        await expect.poll(()=>board(peer).phase).toBe('voting')
        expect(board(peer).entries.every(entry => !('owner' in entry))).toBe(true)
        expect(await action(peer,{type:'goygoy.favorite',entry:board(peer).eligible[0]!})).toEqual({ok:true})
      }
      await expect.poll(()=>board(host!).phase).toBe('results')
      clock+=5_000
      if (round < 7) for (const peer of peers.slice(0,8)) expect(await action(peer,{type:'goygoy.ready'})).toEqual({ok:true})
    }
    expect(dealt.size).toBe(104)
    expect(board(host!).history).toHaveLength(7)
    expect(board(host!).result).toBeTruthy()
    expect(approvedMemes().every(id=>approvedAssets.some(card=>card.id===id))).toBe(true)
    expect(snapshot?.statistics?.[host!.id]?.goygoy?.played).toBe(1) // Normal matches retain verified statistics.
  } finally {for (const peer of peers) peer.socket.disconnect();await hosted.close()}
},30_000)
