import { expect, test } from '@playwright/test'
import { confirmAge, english, fitsViewport, screenshot, WireSession } from './helpers'

test('instant play skips setup for new and returning guests', async ({ browser, baseURL }, info) => {
  const contexts = await Promise.all([browser.newContext({ baseURL, viewport: { width: 320, height: 720 } }), browser.newContext({ baseURL })])
  try {
    const pages = await Promise.all(contexts.map(context => context.newPage()))
    const [first, second] = pages
    for (const page of pages) {
      await page.goto('/')
      await english(page)
      await page.getByRole('button', { name: 'Play now', exact: true }).click()
      await confirmAge(page)
      await expect(page.getByRole('dialog', { name: 'Take a seat' })).toHaveCount(0)
      await expect(page.getByRole('heading', { name: /waiting for players|ready to play/i })).toBeVisible()
    }
    const readyAt = Date.now()
    await Promise.all(pages.map(page => page.getByRole('button', { name: 'I’m ready' }).click()))
    await Promise.all(pages.map(page => expect(page.locator('.card-hand')).toBeVisible()))
    await info.attach('local-activation-timing', { body: JSON.stringify({ readyToBothHandsMs: Date.now() - readyAt }), contentType: 'application/json' })
    const wire = await WireSession.connect(first)
    try {
      expect(wire.view.room?.length).toBe('standard')
      expect(wire.view.room?.practice).toBe(false)
      expect(wire.view.profile.nickname).toBeTruthy()
      await wire.command({ type: 'room.leave' })
      await expect(first.getByRole('button', { name: 'Play now', exact: true })).toBeVisible()
      await screenshot(first, info, 'instant-play-320')
      await first.reload()
      await first.getByRole('button', { name: 'Play now', exact: true }).click()
      await expect(first.getByRole('dialog')).toHaveCount(0)
      await expect(first.getByRole('heading', { name: /waiting for players/i })).toBeVisible()
      await fitsViewport(first)
    } finally {
      wire.close()
    }
    await second.close()
  } finally {
    await Promise.all(contexts.map(context => context.close()))
  }
})

test('a waiting guest can practice with a continuing search and accept a human match', async ({ browser, baseURL }, info) => {
  const contexts = await Promise.all([browser.newContext({ baseURL, viewport: { width: 390, height: 844 } }), browser.newContext({ baseURL })])
  try {
    const [practice, challenger] = await Promise.all(contexts.map(context => context.newPage()))
    await practice.clock.install()
    await practice.goto('/')
    await english(practice)
    await practice.getByRole('button', { name: 'Play now', exact: true }).click()
    await confirmAge(practice)
    await expect(practice.getByRole('heading', { name: 'Waiting for players' })).toBeVisible()
    await expect(practice.getByText('Play with bots while you wait?')).toHaveCount(0)
    await practice.clock.fastForward(26_000)
    await expect(practice.getByText('Play with bots while you wait?')).toBeVisible()
    await practice.getByRole('checkbox', { name: 'Keep looking for players' }).check()
    await practice.getByRole('button', { name: 'Start practice', exact: true }).click()
    await expect(practice.locator('.card-hand')).toBeVisible()
    await expect(practice.getByText(/bot/i).first()).toBeVisible()
    await screenshot(practice, info, 'practice-search-390')
    await challenger.goto('/')
    await english(challenger)
    await challenger.getByRole('button', { name: 'Play now', exact: true }).click()
    await confirmAge(challenger)
    await expect(practice.getByRole('button', { name: 'Join human match' })).toBeVisible()
    await practice.getByRole('button', { name: 'Join human match' }).click()
    await Promise.all([practice, challenger].map(page => page.getByRole('button', { name: 'I’m ready' }).click()))
    await expect(practice.locator('.card-hand')).toBeVisible()
    await expect(challenger.locator('.card-hand')).toBeVisible()
  } finally {
    await Promise.all(contexts.map(context => context.close()))
  }
})

test('an inactive UNO tab announces a real turn and restores its title', async ({ browser, baseURL }) => {
  const contexts = await Promise.all([browser.newContext({ baseURL }), browser.newContext({ baseURL })])
  const wires: WireSession[] = []
  try {
    const pages = await Promise.all(contexts.map(context => context.newPage()))
    for (const page of pages) {
      await page.addInitScript(() => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
        localStorage.setItem('bimasa.turnVibration', 'on')
        localStorage.setItem('bimasa.sound', 'on')
        const createOscillator = AudioContext.prototype.createOscillator
        AudioContext.prototype.createOscillator = function () {
          const oscillator = createOscillator.call(this)
          const setFrequency = oscillator.frequency.setValueAtTime.bind(oscillator.frequency)
          oscillator.frequency.setValueAtTime = (frequency, at) => {
            if (frequency === 590) document.documentElement.dataset.turnSounds = String(Number(document.documentElement.dataset.turnSounds ?? 0) + 1)
            return setFrequency(frequency, at)
          }
          return oscillator
        }
        Object.defineProperty(navigator, 'vibrate', { value: () => {
          document.documentElement.dataset.turnCues = String(Number(document.documentElement.dataset.turnCues ?? 0) + 1)
          return true
        } })
      })
      await page.goto('/')
      await english(page)
      await page.getByRole('button', { name: 'Play now', exact: true }).click()
      await confirmAge(page)
      await expect(page.getByRole('heading', { name: /waiting for players|ready to play/i })).toBeVisible()
      wires.push(await WireSession.connect(page))
    }
    await Promise.all(pages.map(page => page.getByRole('button', { name: 'I’m ready' }).click()))
    await Promise.all(wires.map(wire => wire.wait(view => view.room?.board?.kind === 'renk')))
    const turn = wires[0].view.room!.board!.turn
    const actorIndex = wires.findIndex(wire => wire.view.profile.id === turn)
    const actor = pages[actorIndex]
    const waiting = pages[1 - actorIndex]
    await expect(actor).toHaveTitle('Your turn!')
    await expect(actor.locator('html')).toHaveAttribute('data-turn-cues', '1')
    await expect(actor.locator('html')).toHaveAttribute('data-turn-sounds', '1')
    await actor.reload()
    await expect(actor).toHaveTitle('Your turn!')
    await expect(actor.locator('html')).not.toHaveAttribute('data-turn-cues', /.+/)
    await expect(actor.locator('html')).not.toHaveAttribute('data-turn-sounds', /.+/)
    const card = waiting.locator('.card-hand [data-piece-id]').first()
    await card.focus()
    await waiting.keyboard.press('Enter')
    await expect(waiting.getByText('It is another player’s turn.', { exact: true })).toBeVisible()
    await expect(card).toHaveAttribute('aria-pressed', 'true')
    await actor.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect(actor).toHaveTitle(/BiMasa/)
  } finally {
    for (const wire of wires) wire.close()
    await Promise.all(contexts.map(context => context.close()))
  }
})

test('instant play remembers an explicit game-only search from advanced settings', async ({ page }) => {
  await page.goto('/')
  await english(page)
  await page.goto('/#oyunlar');
  await page.getByRole('button', { name: 'Game settings', exact:true }).click()
  await page.getByRole('dialog', { name: 'Choose a game' }).getByRole('button', { name: /^UNO/ }).click()
  await confirmAge(page)
  const setup = page.getByRole('dialog', { name: 'Take a seat' })
  await setup.getByRole('button', { name: 'Table settings & house rules' }).click()
  await setup.getByText('Just play', { exact:true }).click()
  await expect(setup.getByRole('radio', { name: 'Just play', exact:true })).toBeChecked()
  await setup.getByRole('button', { name: 'Quick play', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Waiting for players' })).toBeVisible()
  const wire = await WireSession.connect(page)
  try {
    expect(wire.view.room?.chat).toBe(false)
    await wire.command({ type: 'queue.cancel' })
    await expect(page.getByRole('button', { name: 'Play now', exact: true })).toBeEnabled()
    await page.reload()
    await page.getByRole('button', { name: 'Play now', exact: true }).click()
    const restored = await wire.wait(view => view.room?.status === 'waiting')
    expect(restored.room?.chat).toBe(false)
    expect(restored.room?.length).toBe('quick')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  } finally {
    wire.close()
  }
})
