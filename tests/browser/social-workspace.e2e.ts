import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { addRenkPlayer, screenshot } from './helpers'

test('mobile social workspace preserves a direct-message draft and the active table', async ({browser,baseURL}, info) => {
  const host = await addRenkPlayer(browser,baseURL!,'Masa Ev Sahibi')
  const guest = await addRenkPlayer(browser,baseURL!,'Masa Arkadaşı')
  try {
    for (const {page} of [host,guest]) await page.getByRole('dialog').getByRole('button',{name:'Close',exact:true}).click()
    expect(await host.wire.command({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true})
    const room = (await host.wire.wait(view=>Boolean(view.room?.code))).room!
    expect(await guest.wire.command({type:'room.join',code:room.code!})).toEqual({ok:true})
    expect(await host.wire.command({type:'friend.request',player:guest.wire.view.profile.id})).toEqual({ok:true})
    expect(await guest.wire.command({type:'friend.accept',player:host.wire.view.profile.id})).toEqual({ok:true})
    await host.wire.command({type:'room.start'})
    await host.wire.command({type:'room.ready'})
    await guest.wire.command({type:'room.ready'})
    await host.wire.wait(view=>view.room?.status==='playing')
    await expect(host.page.locator('.renk-table')).toBeVisible()
    await host.page.setViewportSize({width:390,height:844})
    const open = () => host.page.getByRole('button',{name:'Friends',exact:true}).filter({visible:true}).first().click()
    const workspace = host.page.getByRole('dialog')
    const gameAudit = await new AxeBuilder({page:host.page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
    expect(gameAudit.violations.map(violation=>({id:violation.id,targets:violation.nodes.map(node=>node.target)}))).toEqual([])
    await open()
    await workspace.getByRole('button',{name:/Direct message/}).click()
    const textbox = workspace.getByRole('textbox',{name:'Write a message'})
    await textbox.fill('Bir sonraki el için taslak')
    await workspace.getByRole('button',{name:'Back',exact:true}).click()
    await workspace.getByRole('button',{name:/Direct message/}).click()
    await expect(textbox).toHaveValue('Bir sonraki el için taslak')
    const audit = await new AxeBuilder({page:host.page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
    expect(audit.violations.map(violation=>({id:violation.id,targets:violation.nodes.map(node=>node.target)}))).toEqual([])
    await screenshot(host.page, info, 'mobile-social-workspace')
    await workspace.getByRole('button',{name:'Close',exact:true}).click()
    await expect(host.page.locator('.renk-table')).toBeVisible()
    expect(host.wire.view.room?.id).toBe(room.id)
    const hostId = host.wire.view.profile.id
    expect(await host.wire.command({type:'social.block',player:guest.wire.view.profile.id})).toEqual({ok:true})
    expect((await guest.page.request.get(`/api/dm/${hostId}`)).status()).toBe(403)
    expect(await guest.wire.command({type:'dm.send',player:hostId,text:'Can you still see this?'})).toEqual({ok:false,error:'friend_required'})
    for (const {wire} of [host,guest]) {
      if (wire.view.room) expect(await wire.command({type:'room.leave'})).toEqual({ok:true})
      await wire.wait(view=>!view.room)
      expect(await wire.command({type:'queue.join',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true})
    }
    expect(host.wire.view.room).toBeFalsy()
    expect(guest.wire.view.room).toBeFalsy()
  } finally {
    for (const player of [host,guest]) {
      player.wire.close()
      await player.context.close()
    }
  }
})
