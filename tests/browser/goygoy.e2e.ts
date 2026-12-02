import {expect, test} from '@playwright/test'
import {addRenkPlayer, confirmAge, english, fitsViewport, setup} from './helpers'

test('three new guests play Goygoy through selection, voting and the same social table', async ({browser, baseURL}, info) => {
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
      await page.getByRole('button',{name:'Goygoy · Take a seat'}).click()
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

    const mobile = pages[1]!
    const firstImage = mobile.getByRole('list', {name:'Your meme hand'}).locator('img').first()
    await firstImage.scrollIntoViewIfNeeded()
    await expect(firstImage).toHaveAttribute('src', /^\/goygoy\/memes\//)
    await expect.poll(() => firstImage.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    await mobile.screenshot({path:info.outputPath('goygoy-mobile.png')})

    const fallbackPage = pages[0]!
    await fallbackPage.route('**/goygoy/memes/**', route => route.abort())
    await fallbackPage.reload()
    const failedCard = fallbackPage.getByRole('list', {name:'Your meme hand'}).getByRole('button').first()
    await failedCard.click()
    await expect(fallbackPage.getByRole('dialog').getByText('Meme image unavailable.')).toBeVisible()
    await fallbackPage.keyboard.press('Escape')
    await fallbackPage.unroute('**/goygoy/memes/**')

    for (let round = 1; round <= 3; round++) {
      await Promise.all(pages.map(async page => {
        await expect(page.getByRole('list',{name:'Your meme hand'}).getByRole('button')).toHaveCount(7)
        await page.getByRole('list',{name:'Your meme hand'}).getByRole('button').first().click()
        await page.getByRole('dialog').getByRole('button',{name:'Submit meme'}).click()
      }))
      await Promise.all(pages.map(async page => {
        await expect(page.getByRole('heading',{name:'Rate the memes'})).toBeVisible()
        const ratings = page.getByRole('combobox',{name:/^Rate ·/})
        await expect(ratings).toHaveCount(2)
        await ratings.nth(0).selectOption('4')
        await ratings.nth(1).selectOption('4')
        await fitsViewport(page)
      }))
      if (round === 1) {
        await pages[1]!.setViewportSize({width:844,height:390})
        await pages[2]!.setViewportSize({width:1280,height:800})
        await fitsViewport(pages[1]!)
        await fitsViewport(pages[2]!)
        expect(await pages[2]!.locator('.goygoy-meme img').first().evaluate((element: HTMLImageElement) =>
          element.complete && element.naturalWidth > 0)).toBe(true)
      }
      await Promise.all(pages.map(page => page.getByRole('button',{name:'Submit votes'}).click()))
      if (round < 3) {
        await Promise.all(pages.map(async page => {
          await expect(page.getByRole('heading',{name:'Round results'})).toBeVisible()
          await page.getByRole('button',{name:'Ready for next round'}).click()
        }))
      }
    }
    await Promise.all(pages.map(async page => {
      await expect(page.getByText('Game over, chat goes on!',{exact:true})).toBeVisible()
      await page.getByRole('button',{name:'Match memes'}).click()
      await expect(page.getByRole('heading',{name:'Highest-rated meme'})).toBeVisible()
      await page.getByRole('dialog',{name:'Results'}).getByRole('button',{name:'Close'}).click()
      await fitsViewport(page)
    }))
    const composer = pages[0]!.getByRole('textbox',{name:'Write a message'})
    await composer.fill('One more round after tea?')
    await composer.press('Enter')
    await expect(pages[2]!.getByRole('log',{name:'Chat'}).getByText('One more round after tea?')).toBeVisible()
    await expect(pages[2]!.locator('[data-speech-author]').getByText('One more round after tea?')).toBeVisible()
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
