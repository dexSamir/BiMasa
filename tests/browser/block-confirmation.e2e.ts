import {mkdir} from 'node:fs/promises'
import {expect, test} from '@playwright/test'
import {addRenkPlayer, room, type Player} from './helpers'

test('blocking asks first, cancellation preserves the relationship, confirmation sends once', async ({browser,baseURL}) => {
  const peers: Player[] = []
  try {
    for (const name of ['Block Host','Block Guest']) {
      const peer = await addRenkPlayer(browser,baseURL!,name)
      peers.push(peer)
      await peer.page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click()
    }
    const [host,guest] = peers
    expect(await host.wire.command({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true})
    const table = room(host.wire.view)
    expect(await guest.wire.command({type:'room.join',code:table.code!,inviteRoom:table.id})).toEqual({ok:true})
    let blocks = 0
    // Inspect actual command frames sent by the browser, not a mock block handler.
    await host.page.reload()
    host.page.on('websocket',socket => socket.on('framesent',({payload}) => {
      if (String(payload).includes('"social.block"')) blocks++
    }))
    await host.page.reload()
    await host.page.getByRole('button',{name:/Player options · Block Guest|Open Block Guest’s profile/}).click()
    const profile = host.page.getByRole('dialog',{name:/Block Guest/})
    await profile.getByText('More actions',{exact:true}).click()
    await profile.getByRole('button',{name:'Block',exact:true}).click()
    const confirmation = host.page.getByRole('dialog',{name:'Block this player?',exact:true})
    await expect(confirmation).toContainText('Block Guest')
    expect(blocks).toBe(0)
    await mkdir('docs/experience',{recursive:true})
    await host.page.screenshot({path:'docs/experience/block-confirmation.png'})
    await confirmation.getByRole('button',{name:'Cancel',exact:true}).click()
    await expect(confirmation).toHaveCount(0)
    expect(blocks).toBe(0)
    await expect(profile).toBeVisible()
    await profile.getByRole('button',{name:'Block',exact:true}).click()
    await confirmation.getByRole('button',{name:'Block',exact:true}).click()
    await expect(confirmation).toHaveCount(0)
    expect(blocks).toBe(1)
    const result = await host.page.request.get('/api/profile/'+guest.wire.view.profile.id)
    expect(result.status()).toBe(404)
    expect(await result.json()).toEqual({error:'player_not_found'})
  } finally { for (const peer of peers) {peer.wire.close();await peer.context.close()} }
})
