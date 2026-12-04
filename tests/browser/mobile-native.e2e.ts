import { expect, test } from '@playwright/test'
import { addRenkPlayer, confirmAge, english, fitsViewport, setup, WireSession } from './helpers'

test('wake lock follows active play, visibility and the player preference', async ({ browser, baseURL }) => {
  const { context, page, wire } = await addRenkPlayer(browser, baseURL!, 'Wake Player')
  try {
    await page.addInitScript(() => {
      let visibility: DocumentVisibilityState = 'visible'
      Object.defineProperty(document, 'visibilityState', { get: () => visibility })
      const probe = { requests: 0, releases: 0, deny: false, visibility(value: DocumentVisibilityState) {
        visibility = value
        document.dispatchEvent(new Event('visibilitychange'))
      }, revoke() {} }
      Object.assign(window, { wakeProbe: probe })
      Object.defineProperty(navigator, 'wakeLock', { value: { async request(type: string) {
        if (type !== 'screen') throw Error('unexpected lock')
        probe.requests++
        if (probe.deny) throw new DOMException('Battery saver', 'NotAllowedError')
        const target = new EventTarget()
        const sentinel = Object.assign(target, { released: false, async release() {
          if (this.released) return
          this.released = true
          probe.releases++
          target.dispatchEvent(new Event('release'))
        } })
        probe.revoke = () => { void sentinel.release() }
        return sentinel
      } } })
    })
    await page.reload()
    await page.setViewportSize({ width: 390, height: 844 })
    const read = () => page.evaluate(() => {
      const probe = Reflect.get(window, 'wakeProbe')
      return [probe.requests, probe.releases]
    })
    expect(await read()).toEqual([0, 0])
    expect(await wire.command({ type:'room.practice', game:'renk', mode:'duel', chat:false, language:'en' })).toEqual({ ok:true })
    await expect(page.locator('.card-hand')).toBeVisible()
    await expect.poll(read).toEqual([1, 0])
    await page.evaluate(() => Reflect.get(window, 'wakeProbe').visibility('hidden'))
    await expect.poll(read).toEqual([1, 1])
    await page.evaluate(() => Reflect.get(window, 'wakeProbe').visibility('visible'))
    await expect.poll(read).toEqual([2, 1])
    await page.evaluate(() => {
      const probe = Reflect.get(window, 'wakeProbe')
      probe.deny = true
      probe.revoke()
      probe.visibility('visible')
    })
    await expect.poll(read).toEqual([3, 2])
    await page.evaluate(() => {
      const probe = Reflect.get(window, 'wakeProbe')
      probe.deny = false
      probe.visibility('visible')
    })
    await expect.poll(read).toEqual([4, 2])
    await page.getByRole('button', { name:'Table controls' }).click()
    await page.getByRole('button', { name:'Table settings' }).click()
    const preference = page.getByRole('checkbox', { name:'Keep the screen awake while playing' })
    await preference.uncheck()
    await expect.poll(read).toEqual([4, 3])
    await preference.check()
    await expect.poll(read).toEqual([5, 3])
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name:'Leave table', exact:true }).click()
    const leave = page.getByRole('dialog', { name:'Leave this practice table?' })
    await leave.getByRole('button', { name:'Leave table', exact:true }).click()
    await expect.poll(read).toEqual([5, 4])
    await expect(page.getByRole('button', { name:'Play now', exact:true })).toBeVisible()
    const previous = page.url()
    expect(await wire.command({ type:'room.practice', game:'renk', mode:'duel', chat:false, language:'en' })).toEqual({ ok:true })
    await expect(page).toHaveURL(/\/masa$/)
    await page.getByRole('button', { name:'Leave table', exact:true }).click()
    await leave.getByRole('button', { name:'Return to the game' }).click()
    await expect(page).not.toHaveURL(previous)
    await expect.poll(read).toEqual([6, 4])
  } finally { wire.close(); await context.close() }
})

test('Back can be cancelled and reload restores the private hand before intentional departure', async ({ browser, baseURL }) => {
  const first = await addRenkPlayer(browser, baseURL!, 'First Guest')
  const second = await addRenkPlayer(browser, baseURL!, 'Second Guest')
  try {
    const players = [first, second]
    const { page, wire } = first
    for (const player of players) {
      await player.page.keyboard.press('Escape')
      expect(await player.wire.command({ type:'queue.join', game:'renk', mode:'duel', chat:false, language:'en' })).toEqual({ ok:true })
    }
    await Promise.all(players.map(player => player.wire.wait(view => view.room?.status === 'ready')))
    for (const player of players) expect(await player.wire.command({ type:'room.ready' })).toEqual({ ok:true })
    const room = (await wire.wait(view => view.room?.status === 'playing')).room!
    await expect(page).toHaveURL(/\/masa$/)
    await expect(page.locator('.card-hand')).toBeVisible()
    const before = await page.locator('.card-hand [data-piece-id]').evaluateAll(elements => elements.map(element => element.getAttribute('data-piece-id')))
    await page.goBack()
    const leave = page.getByRole('dialog', { name:'Leave this table?' })
    await expect(leave).toBeVisible()
    await leave.getByRole('button', { name:'Return to the game' }).click()
    await expect(page).toHaveURL(/\/masa$/)
    expect(wire.view.room?.id).toBe(room.id)
    await page.reload()
    await expect(page.locator('.card-hand')).toBeVisible()
    expect(await page.locator('.card-hand [data-piece-id]').evaluateAll(elements => elements.map(element => element.getAttribute('data-piece-id')))).toEqual(before)
    await page.goBack()
    await expect(leave).toBeVisible()
    await leave.getByRole('button', { name:'Leave table', exact:true }).click()
    await expect(page).toHaveURL(baseURL! + '/')
    await expect(page.getByRole('button', { name:'Play now', exact:true })).toBeVisible()
    await second.wire.wait(view => view.room?.board?.result?.reason === 'abandoned')
  } finally {
    for (const { context, wire } of [first, second]) { wire.close(); await context.close() }
  }
})

test('a direct challenge survives eligibility and refresh, then seats the guest without a code field', async ({ browser, baseURL }, info) => {
  const host = await addRenkPlayer(browser, baseURL!, 'Host Guest')
  const guest = await browser.newContext({ baseURL, viewport:{ width:390, height:844 }, reducedMotion:'reduce' })
  const page = await guest.newPage()
  try {
    await host.page.keyboard.press('Escape')
    expect(await host.wire.command({type:'room.challenge', game:'renk', mode:'duel', chat:true, language:'en'})).toEqual({ok:true})
    const table = (await host.wire.wait(view => Boolean(view.room?.directChallenge))).room!
    const url = new URL('/', baseURL!)
    url.search = new URLSearchParams({join:table.code!, room:table.id, challenge:'1'}).toString()
    expect(url.searchParams.get('room')).toBe(table.id)
    expect(url.searchParams.get('challenge')).toBe('1')
    await page.addInitScript(() => localStorage.setItem('bimasa.language', 'en'))
    await page.goto(url.href)
    const age = page.getByRole('dialog', { name:'Welcome to the table' })
    await expect(age).toContainText('You’ve been challenged!')
    await page.reload()
    await confirmAge(page)
    const challenge = page.getByRole('dialog', { name:'You’ve been challenged!' })
    await expect(challenge).toContainText('Ready to meet at the UNO table?')
    await expect(challenge.getByRole('textbox')).toHaveCount(0)
    await page.screenshot({ path:info.outputPath('challenge-mobile.png') })
    await challenge.getByRole('button', { name:'Accept challenge', exact:true }).click()
    await expect.poll(() => host.wire.view.room?.players.length).toBe(2)
    await expect(page).not.toHaveURL(/\?join=/)
    await host.page.getByRole('button', { name:'Start game', exact:true }).click()
    await Promise.all([host.page, page].map(player => player.getByRole('button', {name:'I’m ready', exact:true}).click()))
    await expect(page.locator('.card-hand')).toBeVisible()
    await expect(page).toHaveURL(/\/masa$/)
  } finally {
    host.wire.close()
    await host.context.close()
    await guest.close()
  }
})

test('the homepage demonstration pauses on request, outside view, and for reduced motion', async ({ page }, info) => {
  await page.setViewportSize({ width:390, height:844 })
  await page.goto('/')
  await english(page)
  const preview = page.locator('.gameplay-demo')
  const moving = preview.locator('.demo-move')
  await expect(preview).toContainText('Gameplay preview')
  await expect(moving).toHaveCSS('animation-play-state', 'running')
  await preview.getByRole('button', { name:'Pause preview' }).click()
  await expect(moving).toHaveCSS('animation-play-state', 'paused')
  await preview.getByRole('button', { name:'Resume preview' }).click()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(moving).toHaveCSS('animation-play-state', 'paused')
  await page.emulateMedia({ reducedMotion:'reduce' })
  await page.evaluate(() => window.scrollTo(0, 0))
  await preview.getByRole('button', { name:'Okey', exact:true }).click()
  await expect(moving).toHaveCSS('animation-name', 'none')
  await expect(preview.locator('.demo-felt')).toHaveAttribute('data-game', 'okey')
  await expect(page.getByRole('button', { name:'Play now', exact:true })).toBeInViewport()
  await page.screenshot({ path:info.outputPath('homepage-mobile.png') })
  await page.setViewportSize({ width:1440, height:900 })
  await page.screenshot({ path:info.outputPath('homepage-desktop.png') })
})

test('the selected game starts preloading by intent and a stale chunk recovers through an explicit reload', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, serviceWorkers:'block' })
  let wire: WireSession | undefined
  try {
    const page = await context.newPage()
    await page.goto('/')
    await english(page)
    await page.getByRole('button', { name:/· Profile$/ }).click()
    await confirmAge(page)
    await page.getByRole('dialog', {name:'Profile'}).getByRole('button', {name:'Close', exact:true}).click()
    await expect(page.getByRole('dialog', {name:'Profile'})).toHaveCount(0)
    wire = await WireSession.connect(page)
    const scripts: string[] = []
    await page.route('**/assets/*', route => {
      const path = new URL(route.request().url()).pathname
      scripts.push(path)
      return /\/GameBoards-[\w-]+\.js$/.test(path) ? route.abort() : route.continue()
    })
    await page.getByRole('button', { name:'UNO · Take a seat' }).click()
    await expect(setup(page)).toBeVisible()
    await expect.poll(() => scripts.filter(path => /\/GameBoards-.*\.js$/.test(path)).length).toBe(1)
    await page.keyboard.press('Escape')
    expect(await wire.command({ type:'room.practice', game:'renk', mode:'duel', chat:false, language:'en' })).toEqual({ ok:true })
    const room = (await wire.wait(view => view.room?.status === 'playing')).room!
    await expect(page.getByRole('heading', { name:'The game couldn’t load' })).toBeVisible()
    expect(scripts.filter(path => /\/GameBoards-.*\.js$/.test(path))).toHaveLength(1)
    expect(scripts.some(path => /\/OkeyBoard-.*\.js$/.test(path))).toBe(false)
    await page.unroute('**/assets/*')
    await page.getByRole('button', { name:'Reload and reconnect' }).click()
    await expect(page.locator('.card-hand')).toBeVisible()
    expect(wire.view.room?.id).toBe(room.id)
  } finally { wire?.close(); await context.close() }
})

test('beginner search only changes speed after the player chooses the standard fallback', async ({ browser, baseURL }, info) => {
  const { context, page, wire } = await addRenkPlayer(browser, baseURL!, 'Beginner Guest')
  try {
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width:390, height:844 })
    await page.getByRole('button', { name:/Beginner table Learn/ }).click()
    await page.getByRole('dialog', { name:'Choose a game' }).getByRole('button', { name:/UNO/ }).click()
    await expect(setup(page).getByRole('checkbox', { name:/Beginner table/ })).toBeChecked()
    await setup(page).getByRole('button', { name:'Quick play', exact:true }).click()
    const first = (await wire.wait(view => Boolean(view.room?.beginner))).room!
    const fallback = page.getByRole('button', { name:'Search at standard speed' })
    await expect(page.getByRole('heading', {name:'Waiting for players'})).toBeVisible()
    await expect(fallback).toBeVisible({timeout:30_000})
    expect(wire.view.room?.id).toBe(first.id)
    await expect(page.getByRole('button', { name:'Start practice', exact:true })).toBeVisible()
    await page.screenshot({ path:info.outputPath('beginner-waiting-mobile.png') })
    await fallback.click()
    const standard = await wire.wait(view => Boolean(view.room && !view.room.beginner))
    expect(standard.room?.id).not.toBe(first.id)
  } finally { wire.close(); await context.close() }
})

const phoneSizes = [[320,568], [360,800], [375,667], [390,844], [393,852], [430,932], [667,375], [740,360], [844,390], [852,393], [932,430], [768,1024], [1440,900]]

for (const game of ['renk', 'okey'] as const) {
  test(`${game} renders the requested phone, tablet and desktop sizes with an operable rack`, async ({ browser, baseURL }, info) => {
    const { context, page, wire } = await addRenkPlayer(browser, baseURL!, 'Matrix Guest')
    try {
      await page.keyboard.press('Escape')
      await page.emulateMedia({ reducedMotion:'reduce' })
      expect(await wire.command({ type:'room.practice', game, mode:game === 'renk' ? 'duel' : 'classic', chat:false, language:'en' })).toEqual({ ok:true })
      const snapshot = await wire.wait(view => view.room?.board?.turn === view.profile.id)
      const rack = page.locator(game === 'renk' ? '.card-hand' : '.okey-rack')
      const board = page.locator(game === 'renk' ? '.renk-table' : '.okey-table')
      const piece = rack.locator('[data-piece-id]').first()
      await piece.click()
      for (const [width, height] of phoneSizes) {
        await page.setViewportSize({ width:width!, height:height! })
        await page.evaluate(() => window.scrollTo(0, 0))
        await fitsViewport(page)
        await expect.soft(board, `${width}×${height}`).toBeInViewport({ ratio:.96 })
        await expect.soft(rack, `${width}×${height}`).toBeInViewport({ ratio:.98 })
        await expect.soft(piece, `${width}×${height}`).toHaveAttribute('aria-pressed', 'true')
        if (game === 'okey') await expect(rack.locator('[data-slot]')).toHaveCount(32)
        await page.screenshot({ path:info.outputPath(`${game}-${width}x${height}.png`), animations:'disabled' })
      }
      expect(wire.view.room?.id).toBe(snapshot.room?.id)
      expect(wire.view.room?.board?.version).toBe(snapshot.room?.board?.version)
    } finally { wire.close(); await context.close() }
  })
}

test('an unsupported wake lock still allows a reserved seat to reopen with the same hidden hand', async ({ browser, baseURL }, info) => {
  const first = await addRenkPlayer(browser, baseURL!, 'Restored Guest')
  const second = await addRenkPlayer(browser, baseURL!, 'Waiting Guest')
  try {
    const players = [first, second]
    for (const {page, wire} of players) {
      await page.keyboard.press('Escape')
      await page.setViewportSize({width:844,height:390})
      expect(await wire.command({type:'queue.join',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true})
    }
    await Promise.all(players.map(({wire}) => wire.wait(view => view.room?.status === 'ready')))
    for (const {wire} of players) expect(await wire.command({type:'room.ready'})).toEqual({ok:true})
    const original = (await first.wire.wait(view => view.room?.status === 'playing')).room!
    const hand = first.page.locator('.card-hand [data-piece-id]')
    await expect(hand.first()).toBeVisible()
    const pieces = await hand.evaluateAll(cards => cards.map(card => card.getAttribute('data-piece-id')))
    const firstId = first.wire.view.profile.id
    first.wire.close()
    await first.page.goto('about:blank')
    const away = await second.wire.wait(view => view.room?.players.some(seat => seat.id === firstId && seat.reconnectUntil) ?? false)
    expect(away.room?.id).toBe(original.id)
    expect(away.room?.players.find(seat => seat.id === firstId)?.reconnectUntil).toBeGreaterThan(away.serverNow)
    await first.page.addInitScript(() => Object.defineProperty(navigator, 'wakeLock', {value:undefined}))
    await first.page.goto('/masa')
    await expect(hand.first()).toBeVisible()
    expect(await hand.evaluateAll(cards => cards.map(card => card.getAttribute('data-piece-id')))).toEqual(pieces)
    await first.page.getByRole('button', {name:'Table controls'}).click()
    await first.page.getByRole('button', {name:'Table settings'}).click()
    await expect(first.page.getByRole('checkbox', {name:'Keep the screen awake while playing'})).toHaveCount(0)
    await second.wire.wait(view => view.room?.players.some(seat => seat.id === firstId && seat.connected) ?? false)
    expect(second.wire.view.room?.id).toBe(original.id)
    await first.page.keyboard.press('Escape')
    const cdp = await first.context.newCDPSession(first.page)
    await cdp.send('Emulation.setSafeAreaInsetsOverride', {insets:{top:18,left:38,right:35,bottom:12}})
    await expect(first.page.locator('.playing-table')).toHaveCSS('padding-left','38px')
    await expect(first.page.locator('.playing-table')).toHaveCSS('padding-top','18px')
    const open = first.page.getByRole('button', {name:'Open chat', exact:true})
    const close = first.page.getByRole('button', {name:'Close chat', exact:true})
    if (await open.isVisible()) await open.click()
    const composer = first.page.getByRole('textbox',{name:'Write a message'})
    await composer.fill('Draft above the keyboard')
    await first.page.evaluate(() => {
      const visual = window.visualViewport!
      Object.defineProperty(visual,'height',{value:240})
      Object.defineProperty(visual,'offsetTop',{value:0})
      visual.dispatchEvent(new Event('resize'))
    })
    await expect.poll(async () => {
      const bounds = (await composer.boundingBox())!
      return bounds.y + bounds.height
    }).toBeLessThanOrEqual(241)
    const chat = (await first.page.locator('.room-chat.open').boundingBox())!
    const cards = (await first.page.locator('.card-hand').boundingBox())!
    expect(chat.x + chat.width).toBeLessThanOrEqual(cards.x)
    await first.page.screenshot({path:info.outputPath('landscape-safe-area-keyboard.png'), animations:'disabled'})
    await close.click()
    await expect(open).toBeFocused()
    await open.click()
    await expect(composer).toHaveValue('Draft above the keyboard')
  } finally {
    for (const {context, wire} of [first, second]) { wire.close(); await context.close() }
  }
})
