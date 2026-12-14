import {expect, test} from '@playwright/test'
import {addRenkPlayer, confirmAge, english, fitsViewport, setup} from './helpers'

test('three new guests play Goygoy through selection, voting and the same social table', async ({browser, baseURL}) => {
  const viewports = [{width:320,height:568},{width:390,height:844},{width:430,height:932}]
  const contexts = await Promise.all(viewports.map(viewport => browser.newContext({baseURL,viewport})))
  try {
    const pages = await Promise.all(contexts.map(context => context.newPage()))
    await Promise.all(pages.map(async page => {
      const memeRequests: string[] = []
      page.on('request', request => {
        const path = new URL(request.url()).pathname
        if (path.startsWith('/goygoy/') || path.startsWith('/assets/GoygoyBoard-')) memeRequests.push(path)
      })
      await page.goto('/')
      await english(page)
      expect(memeRequests).toEqual([])
      await page.goto('/#oyunlar');
      await page.getByRole('button',{name:'Goygoy · Game settings'}).click()
      await confirmAge(page)
      const settings = setup(page)
      await settings.getByText('3 rounds',{exact:true}).click()
      await settings.getByRole('button',{name:'Quick play',exact:true}).click()
    }))
    await Promise.all(pages.map(async page => {
      await page.getByRole('button',{name:'I’m ready'}).click()
      await expect(page.getByRole('heading',{name:'Pick your meme'})).toBeVisible()
      await fitsViewport(page)
    }))

    await pages[0]!.emulateMedia({reducedMotion:'reduce'})
    const mobile = pages[1]!
    const mobileMain = mobile.locator('main')
    await mobileMain.getByRole('button',{name:'Table controls'}).click()
    await mobileMain.getByRole('link',{name:'BiMasa · Home'}).click()
    const leave = mobile.getByRole('dialog',{name:'Leave this table?'})
    await expect(leave).toBeVisible()
    await leave.getByRole('button',{name:'Return to the game'}).click()
    await expect(mobile.getByRole('heading',{name:'Pick your meme'})).toBeVisible()
    await expect(mobile.locator('.goygoy-hand .goygoy-meme>strong')).toHaveCount(0)
    const situation = await mobile.locator('.goygoy-situation h2').innerText()
    const hand = mobile.getByRole('list', {name:'Your meme hand'})
    await hand.getByRole('button',{name:/^Enlarge/}).last().click()
    await expect(mobile.getByRole('dialog').getByText(situation,{exact:true})).toBeVisible()
    await expect(mobile.locator('.goygoy-description')).not.toHaveAttribute('open','')
    await mobile.getByText('Show card description',{exact:true}).click()
    await expect(mobile.locator('.goygoy-description')).toHaveAttribute('open','')
    await expect(hand.getByRole('button',{pressed:true})).toHaveCount(0)
    await mobile.screenshot({path:'/tmp/bimasa-goygoy-context-preview.png'})
    await mobile.keyboard.press('Escape')
    const firstImage = mobile.getByRole('list', {name:'Your meme hand'}).locator('img').first()
    await firstImage.scrollIntoViewIfNeeded()
    await expect(firstImage).toHaveAttribute('src', /^\/(?:goygoy\/memes\/|api\/goygoy-review\/cards\/)/)
    await expect.poll(() => firstImage.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    await mobile.screenshot({path:'/tmp/bimasa-goygoy-mobile.png'})

    const fallbackPage = pages[0]!
    await fallbackPage.route(/\/(?:goygoy\/memes|api\/goygoy-review\/cards)\//, route => route.abort())
    await fallbackPage.reload()
    const failedCard = fallbackPage.getByRole('list', {name:'Your meme hand'}).getByRole('button').first()
    await failedCard.click()
    await fallbackPage.locator('.goygoy-actions').getByRole('button',{name:/^Enlarge/}).click()
    await expect(fallbackPage.getByRole('dialog').getByText('Meme image unavailable.')).toBeVisible()
    await fallbackPage.keyboard.press('Escape')
    await fallbackPage.unroute(/\/(?:goygoy\/memes|api\/goygoy-review\/cards)\//)

    await pages[0]!.locator('.goygoy-board').evaluate(board => board.setAttribute('data-continuity','preserved'))
    for (let round = 1; round <= 3; round++) {
      for (const [index, page] of pages.entries()) {
        await expect(page.getByRole('list',{name:'Your meme hand'}).locator('button[aria-pressed]')).toHaveCount(7)
        await page.getByRole('list',{name:'Your meme hand'}).locator('button[aria-pressed=false]').first().click()
        await expect(page.getByRole('button',{name:'Submit meme'})).toBeEnabled()
        if (index === 0) {
          await expect(page.locator('.goygoy-hand li[data-picked]')).toHaveCSS('transform','none')
        }
        await page.getByRole('button',{name:'Submit meme'}).click()
        if (index === 0 && round > 1) {
          const recap = page.locator('.goygoy-recap')
          await recap.getByText('While you wait · Last round',{exact:true}).click()
          await expect(recap.locator('.goygoy-credit')).toHaveCount(3)
          if (round === 2) await page.screenshot({path:'/tmp/bimasa-goygoy-wait-recap.png',fullPage:true})
          await page.reload()
          await expect(page.locator('.goygoy-recap')).toBeVisible()
        }
        if (index === 0) {
          await expect(page.locator('.goygoy-phase-banner')).toContainText('Waiting for other players')
          await expect(page.getByRole('button',{name:'Submit meme'})).toHaveCount(0)
          await expect(page.locator('.goygoy-card-back')).toHaveCount(1)
        }
      }
      await Promise.all(pages.map(async page => {
        await expect(page.getByRole('heading',{name:'Pick your favorite'})).toBeVisible()
        await expect(page.locator('.goygoy-credit')).toHaveCount(0)
        await expect(page.locator('.goygoy-situation h2')).toBeVisible()
        await expect(page.getByRole('button',{name:'Submit meme'})).toHaveCount(0)
        const favorites = page.getByRole('list',{name:'Pick your favorite'}).locator('button[aria-pressed=false]')
        await expect(favorites).toHaveCount(2)
        await expect(page.getByRole('button',{name:'Lock vote'})).toBeDisabled()
        await favorites.first().click()
        await expect(page.getByRole('list',{name:'Pick your favorite'}).getByRole('button',{pressed:true})).toHaveCount(1)
        await fitsViewport(page)
      }))
      if (round === 2) {
        const options = await Promise.all(pages.map(page => page.locator('.goygoy-ballot button[aria-pressed]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label')!))))
        const uniqueVotes = options[0]!.flatMap(a => options[1]!.flatMap(b => options[2]!.map(c => [a,b,c])))
          .find(votes => new Set(votes).size === 3)!
        expect(uniqueVotes).toBeDefined()
        await Promise.all(pages.map((page,index) => page.getByRole('list',{name:'Pick your favorite'})
          .getByRole('button',{name:uniqueVotes[index]!,exact:true}).click()))
      }
      if (round === 1) {
        await pages[1]!.setViewportSize({width:844,height:390})
        await pages[2]!.setViewportSize({width:1280,height:800})
        await fitsViewport(pages[1]!)
        await fitsViewport(pages[2]!)
        await pages[2]!.screenshot({path:'/tmp/bimasa-goygoy-vote.png'})
        expect(await pages[2]!.locator('.goygoy-meme img').first().evaluate((element: HTMLImageElement) =>
          element.complete && element.naturalWidth > 0)).toBe(true)
      }
      if (round === 1) {
        const page = pages[0]!
        const own = page.locator('.goygoy-ballot li').filter({has:page.getByText('Your meme',{exact:true})})
        await own.getByRole('button',{name:/^Enlarge/}).click()
        await expect(page.getByRole('dialog').getByRole('button',{name:'Lock vote'})).toHaveCount(0)
        await page.keyboard.press('Escape')
        const eligible = page.locator('.goygoy-ballot li').filter({has:page.getByRole('button',{pressed:true})})
        await eligible.getByRole('button',{name:/^Enlarge/}).click()
        await expect(page.getByRole('dialog').getByText(await page.locator('.goygoy-situation h2').innerText(),{exact:true})).toBeVisible()
        await page.getByRole('dialog').getByRole('button',{name:'Lock vote'}).click()
        await expect(page.getByRole('dialog')).toHaveCount(0)
      } else await pages[0]!.getByRole('button',{name:'Lock vote'}).click()
      await expect(pages[0]!.locator('.goygoy-phase-banner')).toContainText('Vote saved')
      await expect(pages[0]!.getByRole('button',{name:'Lock vote'})).toHaveCount(0)
      await expect(pages[0]!.locator('.goygoy-ballot button[aria-pressed]')).toHaveCount(0)
      await pages[0]!.reload()
      await expect(pages[0]!.locator('.goygoy-phase-banner')).toContainText('Vote saved')
      await expect(pages[0]!.getByRole('button',{name:'Lock vote'})).toHaveCount(0)
      await pages[0]!.locator('.goygoy-board').evaluate(board => board.setAttribute('data-continuity','preserved'))
      await Promise.all(pages.slice(1).map(page => page.getByRole('button',{name:'Lock vote'}).click()))
      if (round < 3) await expect(pages[0]!.locator('.goygoy-board')).toHaveAttribute('data-continuity','preserved')
      if (round === 1) {
        await expect(pages[0]!.getByRole('heading',{name:'Round results'})).toBeVisible()
        await expect(pages[2]!.getByRole('heading',{name:'Round results'})).toBeVisible()
        const roundComposer = pages[2]!.getByRole('textbox',{name:'Write a message'})
        if (!await roundComposer.isVisible()) await pages[2]!.getByRole('button',{name:'Open chat',exact:true}).first().click()
        await roundComposer.fill('That meme got me.')
        await roundComposer.press('Enter')
        await expect(pages[0]!.locator('[data-speech-author]').getByText('That meme got me.')).toBeVisible()
      }
      if (round < 3) {
        await expect(pages[0]!.locator('.goygoy-revealed .goygoy-credit')).toHaveCount(3)
        await expect(pages[0]!.locator('.goygoy-revealed li[data-best]')).toHaveCount(round === 2 ? 3 : 1)
        if (round === 2) {
          await expect(pages[0]!.locator('.goygoy-winner')).toHaveCount(3)
          await pages[2]!.screenshot({path:'/tmp/bimasa-goygoy-tied-round.png',fullPage:true})
        }
        await Promise.all(pages.map(async page => {
          await expect(page.getByRole('heading',{name:'Round results'})).toBeVisible()
          await page.getByRole('button',{name:'Ready for next round'}).click()
        }))
      }
    }
    await Promise.all(pages.map(async page => {
      const advance = page.locator('.goygoy-reveal').getByRole('button', {name:'Continue', exact:true})
      await expect(advance).toBeDisabled()
      await expect(page.getByRole('heading', {name:/^Match (winner|tied)/})).toBeVisible()
      await expect(advance).toBeEnabled({timeout:15_000})
      await advance.click()
    }))
    await Promise.all(pages.map(async page => {
      await expect(page.locator('.result-celebration').getByRole('heading',{name:/^(Game over!|Round drawn)$/})).toBeVisible()
      await expect(page.getByRole('heading',{name:'Aftergame Lounge',exact:true})).toBeVisible()
      await page.getByRole('button',{name:'Match memes'}).click()
      await expect(page.getByRole('heading',{name:/^Match favorite/})).toBeVisible()
      await page.locator('.goygoy-results section .goygoy-meme').first().click()
      const moment = page.locator('.goygoy-preview')
      await expect(moment.locator('.goygoy-preview-situation')).not.toBeEmpty()
      await page.context().grantPermissions(['clipboard-read','clipboard-write'])
      await moment.getByRole('button',{name:'Copy moment'}).click()
      await expect(moment.getByRole('button',{name:'Moment copied'})).toBeVisible()
      const copied = await page.evaluate(() => navigator.clipboard.readText())
      expect(copied).toContain(await moment.locator('.goygoy-preview-situation').innerText())
      expect(copied).toContain('BiMasa · Goygoy')
      await page.keyboard.press('Escape')
      await page.locator('.goygoy-results section .goygoy-meme').first().click()
      await page.evaluate(() => Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async () => { throw new Error('Permission denied') }}}))
      await moment.getByRole('button',{name:'Copy moment'}).click()
      await expect(moment.getByRole('textbox',{name:'Copy this moment'})).toHaveValue(copied)
      await page.screenshot({path:'/tmp/bimasa-goygoy-share-moment.png'})
      await page.keyboard.press('Escape')
      await page.getByRole('dialog',{name:'Results'}).getByRole('button',{name:'Close'}).click()
      await fitsViewport(page)
    }))
    const composer = pages[0]!.getByRole('textbox',{name:'Write a message'})
    await composer.fill('One more round after tea?')
    await composer.press('Enter')
    await expect(pages[2]!.getByRole('log',{name:'Chat'}).getByText('One more round after tea?')).toBeVisible()
    await expect(pages[2]!.locator('[data-speech-author]').getByText('One more round after tea?')).toBeVisible()
    await Promise.all(pages.map(page => page.getByRole('button',{name:'Play again',exact:true}).click()))
    for (const page of pages) await expect(page.getByRole('heading',{name:'Pick your meme'})).toBeVisible()
    await expect(pages[2]!.locator('[data-speech-author]').getByText('One more round after tea?')).toBeHidden()
    const secondComposer = pages[2]!.getByRole('textbox',{name:'Write a message'})
    await secondComposer.fill('New round, same table!')
    await secondComposer.press('Enter')
    await expect(pages[0]!.locator('[data-speech-author]').getByText('New round, same table!')).toBeVisible()
  } finally {
    await Promise.all(contexts.map(context => context.close()))
  }
})

test('a shared Goygoy challenge onboards new guests and waits for three seats', async ({browser,baseURL}) => {
  const host = await addRenkPlayer(browser,baseURL!,'Goygoy Host')
  const contexts = await Promise.all([browser.newContext({baseURL}),browser.newContext({baseURL})])
  try {
    await host.page.keyboard.press('Escape')
    expect(await host.wire.command({type:'room.challenge', game:'goygoy', mode:'trio', chat:true, language:'en'})).toEqual({ok:true})
    const table = (await host.wire.wait(view => Boolean(view.room?.directChallenge))).room!
    const url = new URL('/', baseURL!)
    url.search = new URLSearchParams({join:table.code!, room:table.id, challenge:'1'}).toString()
    const pages = []
    for (const context of contexts) {
      const page = await context.newPage()
      pages.push(page)
      await page.addInitScript(() => localStorage.setItem('bimasa.language','en'))
      await page.goto(url.href)
      await confirmAge(page)
      const challenge = page.getByRole('dialog',{name:'You’ve been challenged!'})
      await expect(challenge).toContainText('Ready to meet at the Goygoy table?')
      await expect(challenge.getByRole('textbox')).toHaveCount(0)
      await challenge.getByRole('button',{name:'Accept challenge'}).click()
      await expect.poll(() => host.wire.view.room?.players.length).toBe(pages.length + 1)
      if (pages.length === 1) await expect(host.page.getByRole('button',{name:'Start game'})).toBeDisabled()
    }
    await host.page.getByRole('button',{name:'Start game'}).click()
    await Promise.all([host.page,...pages].map(async page => {
      await page.getByRole('button',{name:'I’m ready'}).click()
      await expect(page.getByRole('heading',{name:'Pick your meme'})).toBeVisible()
    }))
  } finally {
    host.wire.close()
    await Promise.all([host.context,...contexts].map(context => context.close()))
  }
})


test('Goygoy seats stay aligned with a human and bots at every supported capacity', async ({browser,baseURL}) => {
  const host = await addRenkPlayer(browser, baseURL!, 'Seat check')
  try {
    await host.page.keyboard.press('Escape')
    for (let capacity = 3; capacity <= 8; capacity++) {
      expect(await host.wire.command({type:'room.practice', game:'goygoy', mode:'classic', capacity, chat:false, language:'en'})).toEqual({ok:true})
      const seats = host.page.locator('.goygoy-board .table-seats > li')
      await expect(seats).toHaveCount(capacity)
      for (const viewport of [{width:320,height:568}, {width:844,height:390}, {width:1280,height:900}]) {
        await host.page.setViewportSize(viewport)
        await fitsViewport(host.page)
        const dimensions = await seats.evaluateAll(items => items.map(item => item.getBoundingClientRect().height))
        expect(new Set(dimensions).size).toBe(1)
        if(capacity === 8) {
          await expect(host.page.locator('.goygoy-card-back')).toHaveCount(7)
          await expect(host.page.locator('.goygoy-table li[data-ready]')).toHaveCount(7)
        }
        const geometry = await host.page.locator('.goygoy-table').evaluate(table => {
          const situation = table.querySelector('.goygoy-situation')!.getBoundingClientRect()
          const seats = [...table.querySelectorAll('.table-seats > li')].map(seat => seat.getBoundingClientRect())
          const intersects = (a:DOMRect,b:DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
          const backs = [...table.querySelectorAll('.goygoy-card-back')].map(card => card.getBoundingClientRect())
          return seats.some((seat,index) => intersects(seat,situation) || seats.slice(index+1).some(other => intersects(seat,other)) || backs.some(card => intersects(seat,card)))
        })
        expect(geometry, `No seat collisions at ${capacity} players / ${viewport.width}px`).toBe(false)
        if(capacity === 8 && viewport.width !== 844) {
          await host.page.screenshot({path:`/tmp/bimasa-goygoy-eight-${viewport.width}.png`,fullPage:true})
        }
      }
      expect(await host.wire.command({type:'room.leave'})).toEqual({ok:true})
      await expect(seats).toHaveCount(0)
    }
  } finally {
    host.wire.close()
    await host.context.close()
  }
})
