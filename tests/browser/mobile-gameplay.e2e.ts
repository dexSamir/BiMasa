import { expect, test } from '@playwright/test'
import { addRenkPlayer, fitsViewport } from './helpers'

const sizes = [
  { name: 'portrait', width: 390, height: 844 },
  { name: 'landscape', width: 844, height: 390 },
]

for (const game of ['renk', 'okey'] as const) {
  for (const language of ['tr', 'en'] as const) {
    test(`${game} gameplay fits both smartphone orientations in ${language}`, async ({ browser, baseURL }, info) => {
      const { page, context, wire } = await addRenkPlayer(browser, baseURL!, 'Masa Bir')
      try {
        await page.getByRole('dialog', { name: 'Take a seat' }).getByRole('button', { name: 'Close' }).click()
        if (language === 'tr') await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('tr')
        await page.setViewportSize(sizes[0])
        expect(await wire.command({
          type: 'room.practice', game, mode: game === 'okey' ? 'classic' : 'duel', chat: false, language,
        })).toEqual({ ok: true })
        const snapshot = await wire.wait(view => view.room?.board?.turn === view.profile.id)
        const initial = snapshot.room!.board!
        const board = page.locator(game === 'okey' ? '.okey-table' : '.renk-table')
        const rack = page.locator(game === 'okey' ? '.okey-rack' : '.card-hand')
        const heading = page.getByRole('heading', { level: 1, name: language === 'tr' ? 'Sıra sende' : 'Your turn', exact: true })
        await expect(heading).toBeVisible()

        const hotCard = initial.kind === 'renk' ? initial.playable[0] : undefined
        const canDiscard = initial.kind === 'okey' && initial.legal.includes('discard')
        if (hotCard) await rack.locator(`[data-piece-id="${hotCard}"]`).first().click()
        if (canDiscard) await rack.locator('.rack-tile').first().click()
        const primary = hotCard
          ? page.getByRole('button', { name: language === 'tr' ? 'Kartı oyna' : 'Play card', exact: true })
          : canDiscard
            ? page.getByRole('button', { name: language === 'tr' ? 'Taşı at' : 'Discard tile', exact: true })
            : initial.kind === 'okey' ? board.locator('.stock-tile')
              : initial.legal.includes('chooseColor') ? page.locator('.uno-controls .button.primary') : board.locator('.stock-card')
        await expect(rack).toHaveAttribute('aria-label', game === 'okey'
          ? language === 'tr' ? 'Istakan' : 'Your rack'
          : language === 'tr' ? 'Elindeki kartlar' : 'Your hand')
        for (const { name, width, height } of sizes) {
          await page.setViewportSize({ width, height })
          await page.evaluate(() => window.scrollTo(0, 0))
          await page.screenshot({ path: info.outputPath(`${game}-${language}-${width}x${height}.png`), animations: 'disabled' })

          await expect.soft(page.locator('.site-header'), name).toBeHidden({ timeout: 500 })
          await expect.soft(page.locator('.site-footer'), name).toBeHidden({ timeout: 500 })
          await expect.soft(heading, name).toBeInViewport({ ratio: 1, timeout: 500 })
          await expect.soft(board, name).toBeInViewport({ ratio: 1, timeout: 500 })
          await expect.soft(rack, name).toBeInViewport({ ratio: 1, timeout: 500 })
          await expect.soft(primary, name).toBeInViewport({ ratio: 1, timeout: 500 })
          const surface = (await board.boundingBox())!
          const pieces = (await rack.boundingBox())!
          if (name === 'landscape') expect.soft(pieces.x).toBeGreaterThan(surface.x + surface.width)
          else expect.soft(pieces.y - surface.y - surface.height).toBeLessThan(104)
          await expect.soft(page.getByRole('button', { name: language === 'tr' ? 'Masadan ayrıl' : 'Leave table', exact: true }), name).toBeInViewport({ ratio: 1, timeout: 500 })
          await fitsViewport(page)
          if (game === 'okey') {
            await expect(rack.locator('[data-slot]')).toHaveCount(32)
            const dimensions = await rack.evaluate(element => {
              const print = element.querySelector('.tile-print b')!
              return { overflow: element.scrollWidth - element.clientWidth, font: parseFloat(getComputedStyle(print).fontSize), tileWidth:element.querySelector('.rack-slot')!.getBoundingClientRect().width, overflowMode:getComputedStyle(element).overflowX }
            })
            expect.soft(dimensions.tileWidth, name).toBeGreaterThanOrEqual(32)
            expect.soft(dimensions.overflowMode, name).toBe('auto')
            const end = await rack.evaluate(element => { element.scrollLeft = element.scrollWidth; return element.scrollLeft })
            expect.soft(end, name).toBeGreaterThanOrEqual(dimensions.overflow - 1)
            await rack.evaluate(element => { element.scrollLeft = 0 })
            expect.soft(dimensions.font, name).toBeGreaterThanOrEqual(17)
            await expect.soft(page.getByRole('region', { name: language === 'tr' ? 'Okey antrenman rehberi' : 'Okey practice guide' }), name)
              .toHaveClass(/context-tip/, { timeout: 500 })
            expect.soft((await page.locator('.context-tip').boundingBox())!.height).toBeLessThan(82)
          }
          expect(wire.view.room?.id).toBe(snapshot.room?.id)
          expect(wire.view.room?.board?.version).toBe(initial.version)
        }
        await expect(page.locator('html')).toHaveAttribute('lang', language)
      } finally {
        wire.close()
        await context.close()
      }
    })
  }
}

test('landscape table chat opens from the HUD and keeps the hand and draft on rotation', async ({ browser, baseURL }) => {
  const first = await addRenkPlayer(browser, baseURL!, 'Masa Bir')
  const second = await addRenkPlayer(browser, baseURL!, 'Masa İki')
  try {
    const players = [first, second]
    for (const { page } of players) {
      await page.keyboard.press('Escape')
      await page.setViewportSize({ width: 844, height: 390 })
    }
    for (const { wire } of players) {
      expect(await wire.command({ type: 'queue.join', game: 'renk', mode: 'duel', chat: true, language: 'en' })).toEqual({ ok: true })
    }
    await Promise.all(players.map(({ wire }) => wire.wait(view => view.room?.status === 'ready')))
    for (const { wire } of players) expect(await wire.command({ type: 'room.ready' })).toEqual({ ok: true })
    const snapshot = await first.wire.wait(view => view.room?.status === 'playing')
    const { page } = first
    const open = page.getByRole('button', { name: 'Open chat', exact: true })
    if (await page.getByRole('button', { name: 'Close chat', exact: true }).isVisible()) {
      await page.getByRole('button', { name: 'Close chat', exact: true }).click()
    }
    await expect(open).toBeInViewport({ ratio: 1 })
    await open.click()
    const draft = page.getByRole('textbox', { name: 'Write a message' })
    await expect(draft).toBeInViewport({ ratio: 1 })
    await draft.fill('Draft survives rotation')
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(draft).toHaveValue('Draft survives rotation')
    await page.getByRole('button', { name: 'Close chat', exact: true }).click()
    await expect(open).toBeFocused()
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(page.locator('.card-hand')).toBeInViewport({ ratio: 1 })
    await open.click()
    await expect(draft).toHaveValue('Draft survives rotation')
    expect(first.wire.view.room?.id).toBe(snapshot.room?.id)
    expect(first.wire.view.room?.board?.version).toBe(snapshot.room?.board?.version)
  } finally {
    for (const { context, wire } of [first, second]) {
      wire.close()
      await context.close()
    }
  }
})
