import { expect, test } from '@playwright/test'
import { addRenkPlayer, planMove } from './helpers'

for (const game of ['renk', 'okey'] as const) {
  test(`${game} commits a real move from its mobile controls in portrait and landscape`, async ({ browser, baseURL }, info) => {
    const { context, page, wire } = await addRenkPlayer(browser, baseURL!, 'Touch Guest')
    try {
      await page.keyboard.press('Escape')
      await page.emulateMedia({ reducedMotion:'reduce' })
      await page.setViewportSize({width:320,height:568})
      expect(await wire.command({type:'room.practice', game, mode:game === 'renk' ? 'duel' : 'classic', chat:false, language:'en'})).toEqual({ok:true})
      const sizes = [{width:320,height:568},{width:844,height:390}]
      for (const size of sizes) {
        await page.setViewportSize(size)
        const state = await wire.wait(view => view.room?.board?.turn === view.profile.id && !view.room.board.roundResult)
        const board = state.room!.board!
        if (board.kind === 'renk') {
          const move = board.legal.includes('draw') ? {type:'draw'} as const : planMove(board)
          if (move.type === 'draw') {
            const primary = page.locator('.gameplay-dock').getByRole('button',{name:'Draw a card',exact:true})
            await expect(primary).toBeInViewport({ratio:1})
            await primary.click()
          } else if (move.type === 'chooseColor') {
            await page.locator('.uno-controls').getByRole('button',{name:'Choose color',exact:true}).click()
            await page.locator('.color-option').first().click()
          } else if (move.type === 'play') {
            await page.locator(`.card-hand [data-piece-id="${move.id}"]`).click()
            const primary = page.getByRole('button',{name:'Play card',exact:true})
            await expect(primary).toBeInViewport({ratio:1})
            await primary.click()
            if (move.color) await page.locator('.color-option').first().click()
          } else if (move.type === 'accept') {
            await page.locator('.uno-controls .button.primary').click()
          } else if (move.type === 'pass') {
            await page.locator('.uno-controls').getByRole('button',{name:'Pass',exact:true}).click()
          } else throw Error(`Unexpected UNO fallback move: ${move.type}`)
        } else if (board.legal.includes('draw')) {
          const primary = page.locator('.gameplay-dock').getByRole('button',{name:'Draw a tile',exact:true})
          await expect(primary).toBeInViewport({ratio:1})
          await primary.click()
        } else {
          await page.locator('.rack-tile').first().click()
          const primary = page.getByRole('button',{name:'Discard tile',exact:true})
          await expect(primary).toBeInViewport({ratio:1})
          await primary.click()
        }
        const after = await wire.wait(view => Boolean(view.room?.board && view.room.board.version > board.version))
        expect(after.room?.id).toBe(state.room?.id)
        await page.screenshot({path:info.outputPath(`${game}-move-${size.width}x${size.height}.png`), animations:'disabled'})
      }
    } finally { wire.close(); await context.close() }
  })
}
