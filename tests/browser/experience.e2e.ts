import {randomUUID} from 'node:crypto'
import {mkdir} from 'node:fs/promises'
import {expect,test} from '@playwright/test'
import {addRenkPlayer,room,type Player} from './helpers'

const evidence='/Users/samirhebibov/Documents/BiMasa/docs/experience'
test('full seven-card social game reveals winners, reconnects, and records verified profile statistics',async ({browser,baseURL})=>{
  await mkdir(evidence,{recursive:true})
  const peers:Player[]=[]
  try {
    for(const name of ['Masa Sahibi','Deniz','Ece']) {
      const peer=await addRenkPlayer(browser,baseURL!,name);peers.push(peer)
      await peer.page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close'}).click()
    }
    const [host,...guests]=peers
    expect(await host.wire.command({type:'room.create',game:'goygoy',mode:'trio',capacity:3,length:'quick',chat:true,language:'en'})).toEqual({ok:true})
    const table=room(host.wire.view)
    for(const guest of guests)expect(await guest.wire.command({type:'room.join',code:table.code!,inviteRoom:table.id})).toEqual({ok:true})
    expect(await host.wire.command({type:'room.start'})).toEqual({ok:true})
    for(const peer of peers)expect(await peer.wire.command({type:'room.ready'})).toEqual({ok:true})
    for(const peer of peers)await peer.wire.wait(v=>v.room?.board?.kind==='goygoy')
    const hand=host.page.getByRole('list',{name:'Your meme hand'})
    await expect(hand.locator('li')).toHaveCount(7)
    await host.page.locator('.goygoy-hand img').evaluateAll(images=>Promise.all(images.map(img=>(img as HTMLImageElement).decode())))
    await host.page.setViewportSize({width:1600,height:1000})
    await host.page.screenshot({path:evidence+'/goygoy-selection.png',fullPage:true})
    const initial=room(host.wire.view).board!
    await host.page.reload()
    await expect(hand.locator('li')).toHaveCount(7)
    const reconnected=await host.page.locator('.goygoy-hand img').evaluateAll(images=>images.map(img=>img.getAttribute('src')))
    if(initial.kind==='goygoy')expect(reconnected).toEqual(initial.hand.map(card=>card.asset))
    await host.page.setViewportSize({width:390,height:844})
    await host.page.screenshot({path:evidence+'/goygoy-mobile.png',fullPage:true})
    await host.page.setViewportSize({width:1280,height:900})
    for(let round=1;round<=3;round++) {
      for(const peer of peers){
        await peer.wire.wait(v=>v.room?.board?.kind==='goygoy'&&v.room.board.phase==='selection'&&v.room.board.round===round)
        const board=room(peer.wire.view).board!
        if(board.kind!=='goygoy')throw Error('board')
        expect(board.hand).toHaveLength(7)
        expect(await peer.wire.command({type:'game.action',roomId:table.id,actionId:randomUUID(),version:board.version,action:{type:'goygoy.submit',card:board.hand[0].id}})).toEqual({ok:true})
      }
      if(round===1){await expect(host.page.getByRole('heading',{name:'Pick your favorite'})).toBeVisible();await host.page.screenshot({path:evidence+'/goygoy-voting.png',fullPage:true})}
      for(const peer of peers){
        await peer.wire.wait(v=>v.room?.board?.kind==='goygoy'&&v.room.board.phase==='voting')
        const board=room(peer.wire.view).board!
        if(board.kind!=='goygoy')throw Error('board')
        expect(await peer.wire.command({type:'game.action',roomId:table.id,actionId:randomUUID(),version:board.version,action:{type:'goygoy.favorite',entry:board.eligible[0]}})).toEqual({ok:true})
      }
      await host.wire.wait(v=>v.room?.board?.kind==='goygoy'&&v.room.board.phase==='results')
      if(round===1){await expect(host.page.locator('.goygoy-reveal')).toBeVisible();await host.page.screenshot({path:evidence+'/goygoy-reveal.png',fullPage:true})}
      if(round<3)for(const peer of peers){
        await peer.wire.wait(v=>v.room?.board?.kind==='goygoy'&&v.room.board.phase==='results')
        const board=room(peer.wire.view).board!
        expect(await peer.wire.command({type:'game.action',roomId:table.id,actionId:randomUUID(),version:board.version,action:{type:'goygoy.ready'}})).toEqual({ok:true})
      }
    }
    const profile=await host.page.request.get('/api/profile/me').then(r=>r.json())
    expect(profile.statistics.goygoy.played).toBe(1)
    await host.page.getByRole('button',{name:'Masa Sahibi · Profile'}).click()
    await expect(host.page.locator('.profile-metrics')).toContainText('1')
    await host.page.screenshot({path:evidence+'/profile-dark.png',fullPage:true})
    await host.page.keyboard.press('Escape')
    await host.page.getByRole('button',{name:'Switch to light theme'}).click()
    await host.page.getByRole('button',{name:'Masa Sahibi · Profile'}).click()
    await expect(host.page.locator('.profile-metrics')).toBeVisible()
    await host.page.screenshot({path:evidence+'/profile-light.png',fullPage:true})
  } finally {for(const peer of peers){peer.wire.close();await peer.context.close()}}
})
