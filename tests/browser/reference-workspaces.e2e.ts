import { expect, test } from '@playwright/test'
import type { SocialProfile } from '@bimasa/shared'
import { addRenkPlayer, fitsViewport } from './helpers'

test('reference workspaces preserve real social actions and responsive profile information', async ({browser,baseURL},info) => {
  const owner=await addRenkPlayer(browser,baseURL!,'Meraklı Kuş')
  const friend=await addRenkPlayer(browser,baseURL!,'Dadluş')
  const outsider=await addRenkPlayer(browser,baseURL!,'Panda')
  const players=[owner,friend,outsider]
  const {page}=owner
  const ownerId=owner.wire.view.profile.id
  const friendId=friend.wire.view.profile.id
  const ownerRoute='/?view=profil'
  const visitorRoute=ownerRoute+'&oyuncu='+encodeURIComponent(friendId)
  const full=page.locator('.full-profile')
  const tabs=page.locator('.mobile-main-nav')
  const capture=async(name:string)=>{
    if (!name.includes('keyboard')) {
      await page.evaluate(()=>{window.scrollTo({top:0,left:0,behavior:'instant'}); (document.activeElement as HTMLElement)?.blur()})
    }
    await page.screenshot({path:info.outputPath(name+'.png'),animations:'disabled'})
  }

  try {
    for(const peer of players) await peer.page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await owner.wire.command({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'})
    const table=owner.wire.view.room!
    await friend.wire.command({type:'room.join',code:table.code!})
    expect(await owner.wire.command({type:'friend.request',player:friendId})).toEqual({ok:true})
    expect(await friend.wire.command({type:'friend.accept',player:ownerId})).toEqual({ok:true})
    for(const {wire} of [friend,owner]) await wire.command({type:'room.leave'})

    await outsider.page.goto('/?view=profil&oyuncu='+encodeURIComponent(friendId))
    await expect(outsider.page.locator('.full-profile-page .status-panel')).toBeVisible()
    await expect(outsider.page.getByText('Dadluş',{exact:true})).toHaveCount(0)

    const details={bio:'Oyunlarla tanışmayı, yeni insanlarla sohbet etmeyi ve birlikte hikâyeler kurmayı seviyorum.',interests:['Oyun','Hikâye','Sohbet'],
      preferredLanguages:['tr'],favorites:['renk','cizgi'],tone:'forest',share:true,showFollowCounts:true}
    for(const peer of [owner,friend]) {
      expect((await peer.page.request.post('/api/profile',{data:{...peer.wire.view.profile,recentAllowed:true,details}})).ok()).toBe(true)
    }
    const profileSettings=await page.request.get('/api/config').then(response=>response.json())
    if(profileSettings.features.publicProfiles) {
      expect((await page.request.post('/api/public-profile/settings',{data:{username:'merakli_kus',visible:false}})).ok()).toBe(true)
    }

    expect(await outsider.wire.command({type:'queue.join',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true})
    await page.goto('/?view=masalar#canli-masalar')
    await expect(page.locator('.discovery-tables li')).toHaveCount(1)
    await expect(page.locator('.discovery-tables li')).toContainText('1 / 2')
    await page.locator('.live-filters').getByRole('button',{name:'Okey',exact:true}).click()
    await expect(page.locator('.discovery-tables li')).toHaveCount(0)
    await page.locator('.live-filters').getByRole('button',{name:'UNO',exact:true}).click()
    await expect(page.locator('.discovery-tables li')).toHaveCount(1)
    await page.locator('.live-filters').locator('button').first().click()

    for(const [width,height] of [[1280,800],[1440,900],[1920,1080],[360,844],[390,844],[430,932],[768,1024]]) {
      await page.setViewportSize({width,height})
      await fitsViewport(page)
      await expect(page.locator('.discovery-art')).toHaveJSProperty('complete',true)
      if(width===1440||width===390) await capture('discovery-'+width)
    }
    await page.goto('/')
    await page.setViewportSize({width:390,height:844})
    await expect(tabs.locator('a,button')).toHaveCount(4)
    await tabs.getByRole('link',{name:'Tables'}).click()
    await expect(tabs.getByRole('link',{name:'Tables'})).toHaveAttribute('aria-current','page')
    await expect(page.locator('#live-lobby-heading')).toBeInViewport()
    await page.goBack()
    await expect(tabs.getByRole('link',{name:'Games'})).toHaveAttribute('aria-current','page')
    await page.goForward()
    await expect(tabs.getByRole('link',{name:'Tables'})).toHaveAttribute('aria-current','page')
    await tabs.getByRole('link',{name:'Games'}).click()

    expect(await friend.wire.command({type:'dm.send',player:ownerId,text:'Bir el daha oynayalım mı?'})).toEqual({ok:true})
    await tabs.getByRole('button',{name:'Friends'}).click()
    const workspace=page.locator('.social-workspace')
    await expect(workspace.getByRole('searchbox')).toBeVisible()
    await workspace.getByRole('searchbox').fill('No matching friend')
    await expect(workspace.locator('.friend-thread-open')).toHaveCount(0)
    await workspace.getByRole('searchbox').clear()
    await workspace.locator('.friends-tabs').getByRole('button',{name:'Requests'}).click()
    await expect(workspace.locator('.friend-requests')).toBeVisible()
    await workspace.locator('.friends-tabs').getByRole('button',{name:'Conversations'}).click()
    await expect.poll(()=>workspace.locator('.friends-tab-indicator').evaluate(node=>getComputedStyle(node).transform)).toBe('none')
    await capture('friends-list-390')
    await workspace.locator('.friend-thread-open').click()
    const composer=workspace.locator('.direct-conversation').getByRole('textbox',{name:'Write a message'})
    await composer.fill('Kesinlikle! Bu sefer Okey mi?')
    await workspace.getByRole('button',{name:'Send',exact:true}).click()
    await expect(workspace.getByRole('log')).toContainText('Kesinlikle! Bu sefer Okey mi?')
    await composer.fill('Taslak korunur')
    await page.setViewportSize({width:1440,height:900})
    const received=workspace.locator('.chat-message').filter({hasText:'Bir el daha oynayalım mı?'})
    await received.getByRole('button',{name:'Reply',exact:true}).focus()
    await page.keyboard.press('Enter')
    await expect(workspace.locator('.compose-reply')).toBeVisible()
    await workspace.locator('.direct-header .profile-open').click()
    const drawer=page.locator('.friend-profile-drawer')
    await expect(drawer.getByRole('button',{name:'View full profile'})).toBeVisible()
    await capture('friends-contextual-profile-1440')
    await drawer.getByRole('button',{name:'Close',exact:true}).click()
    await expect(composer).toHaveValue('Taslak korunur')
    await expect(workspace.locator('.compose-reply')).toBeVisible()
    await workspace.getByRole('button',{name:'Cancel reply'}).click()
    await received.getByRole('button',{name:'React',exact:true}).focus()
    await page.keyboard.press('Enter')
    await page.getByRole('dialog',{name:'Message actions'}).getByRole('button',{name:'React 💚',exact:true}).click()
    await expect(received.locator('.reaction-row')).toContainText('💚')
    expect(await friend.wire.command({type:'room.create',game:'okey',mode:'classic',chat:true,language:'en'})).toEqual({ok:true})
    expect(await friend.wire.command({type:'friend.invite',player:ownerId})).toEqual({ok:true})
    await expect(workspace.locator('.social-invite-card')).toBeVisible()

    for(const [width,height] of [[1280,800],[1440,900],[1920,1080],[360,844],[390,844],[430,932],[768,1024]]) {
      await page.setViewportSize({width,height})
      await fitsViewport(page)
      await expect(composer).toBeInViewport()
      if(width<=680) {
        const nav=await tabs.boundingBox()
        const input=await composer.boundingBox()
        expect(input!.y+input!.height).toBeLessThan(nav!.y)
      } else await expect(workspace.locator('.social-front')).toBeVisible()
      if(width===1440||width===390) await capture('friends-conversation-'+width)
    }
    await page.setViewportSize({width:390,height:844})
    await composer.focus()
    // Emulate the visual viewport change a soft keyboard sends to the layout.
    await page.evaluate(()=>{
      Object.defineProperty(window.visualViewport,'height',{configurable:true,value:487})
      window.visualViewport?.dispatchEvent(new Event('resize'))
    })
    await expect(tabs).toBeHidden()
    expect((await composer.boundingBox())!.y).toBeLessThan(487)
    await capture('friends-keyboard-390')
    await page.evaluate(()=>{
      Reflect.deleteProperty(window.visualViewport!,'height')
      window.visualViewport?.dispatchEvent(new Event('resize'))
    })
    await expect(tabs).toBeVisible()
    await page.goBack()
    await expect(workspace.locator('.social-front')).toBeVisible()
    await page.goForward()
    await expect(composer).toHaveValue('Taslak korunur')
    await workspace.locator('.social-invite-card').getByRole('button',{name:'Close',exact:true}).click()

    // Keep the signed-in API and its authorization status. Enrich only authorized
    // responses with synthetic aggregate data to exercise sparse match displays.
    await page.route(/\/api\/profile\/(?:me|[^/]+)$/,async route=>{
      const response=await route.fetch()
      if(!response.ok()) return route.fulfill({response})
      const player=await response.json() as SocialProfile
      if(!player.details || ![ownerId,friendId].includes(player.id)) return route.fulfill({response})
      await route.fulfill({response,json:{...player,details:{...player.details,badge:'firstMatch'},
        statistics:{renk:{played:2,wins:0,losses:1},cizgi:{played:2,wins:0},kelime:{played:3,wins:1,losses:2}},
        recentStats:{since:Date.now()-86_400_000,friendMatches:3,rematches:1,
          lastMatch:{game:'renk',result:'loss',time:Date.now()-600_000},winningStreak:{count:0,exact:true}}}})
    })
    await tabs.getByRole('button',{name:'Profile'}).click()
    await expect(tabs.getByRole('button',{name:'Profile'})).toHaveAttribute('aria-current','page')
    await expect(full.getByRole('heading',{name:'Meraklı Kuş'})).toBeVisible()
    await expect(full.getByRole('button',{name:'Edit profile'})).toBeEnabled()
    if(profileSettings.features.publicProfiles) {
      const visibility=full.getByRole('switch')
      await expect(visibility).toBeEnabled()
      await expect(visibility).toHaveAttribute('aria-checked','false')
      await visibility.click()
      await expect(visibility).toHaveAttribute('aria-checked','true')
      await expect(full.getByRole('button',{name:'Share profile'})).toBeVisible()
    }
    await expect(full.locator('.profile-game-stats [data-game=cizgi] progress')).toHaveCount(0)
    await expect(full.locator('.profile-game-stats [data-game=renk] progress')).toHaveAttribute('value','0')
    await expect(full.locator('.profile-game-stats [data-game=kelime]')).toContainText('Past game')
    await expect(full.locator('.profile-metrics').getByText('20%',{exact:true})).toBeVisible()
    await expect(full.locator('.profile-activity-row')).toHaveCount(1)
    const ownText=await full.innerText()
    for(const [width,height] of [[1280,800],[1440,900],[1920,1080],[360,844],[390,844],[430,932],[768,1024]]) {
      await page.setViewportSize({width,height})
      await fitsViewport(page)
      expect(await full.innerText()).toEqual(ownText)
      if(width===1440||width===390) await capture('own-profile-'+width)
    }
    await page.goto(visitorRoute)
    await expect(full.getByRole('heading',{name:'Dadluş'})).toBeVisible()
    await expect(full.getByRole('button',{name:'Edit profile'})).toHaveCount(0)
    await expect(full.getByRole('switch')).toHaveCount(0)
    await full.getByRole('button',{name:'Follow',exact:true}).click()
    await expect(full.getByRole('button',{name:'Unfollow'})).toBeVisible()
    const otherText=await full.innerText()
    for(const [width,height] of [[1280,800],[1440,900],[1920,1080],[360,844],[390,844],[430,932],[768,1024]]) {
      await page.setViewportSize({width,height})
      await fitsViewport(page)
      expect(await full.innerText()).toEqual(otherText)
      expect(await full.locator('.full-profile-hero').evaluate(node=>node.scrollTop)).toBe(0)
      if(width===1440||width===390) await capture('visitor-profile-'+width)
    }
    await page.unroute(/\/api\/profile\/(?:me|[^/]+)$/)
    await friend.wire.command({type:'social.block',player:ownerId})
    await page.reload()
    await expect(page.locator('.full-profile-page .status-panel')).toBeVisible()
  } finally {
    for(const {wire,context} of players) {wire.close();await context.close()}
  }
})
