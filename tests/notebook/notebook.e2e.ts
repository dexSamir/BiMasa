import {expect, test} from '@playwright/test'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import AxeBuilder from '@axe-core/playwright'

const file = join(tmpdir(), 'BiMasa-notebook.html')
test.beforeAll(() => { execFileSync(process.execPath, ['tests/notebook/build.mjs', file]) })
test.beforeEach(async ({page}) => {
  await page.goto(pathToFileURL(file).href)
  await expect(page.getByRole('searchbox')).toBeVisible()
  await page.evaluate(()=>document.fonts.ready)
})

test('local entries adapt to language, time zone, theme and text width', async ({page})=>{
  for(const [width,height] of [[1440,960],[390,844],[360,780],[430,900],[768,1024],[1024,768],[1280,800],[1920,1080],[740,360]]) {
    await page.setViewportSize({width,height})
    for (const theme of ['light','dark']) {
      const root = page.locator('html')
      if(await root.getAttribute('data-theme')!==theme) await page.locator('.preferences button').click()
      await expect(root).toHaveAttribute('data-theme',theme)
      for (const lang of ['tr','az','en']) {
        await page.getByRole('combobox').selectOption(lang)
        await expect(root).toHaveAttribute('lang',lang)
        await expect(page.locator('time').first()).toHaveText('12:15')
        const issues=await page.evaluate(()=>Array.from(document.querySelectorAll('html, .paper, .pages, .tools, article, button, time, select'))
          .filter(el=>el.scrollWidth>el.clientWidth+1 || (el.matches('button, select') && el.getBoundingClientRect().height<44))
          .map(el=>el.outerHTML.slice(0,100)))
        expect(issues,`${width}/${lang}/${theme}`).toEqual([])
        if (lang==='tr' && (width===1440 || width===390)) {
          if(process.env.NOTEBOOK_EVIDENCE)await page.screenshot({path:join(process.env.NOTEBOOK_EVIDENCE,`journal-${width}-${theme}.png`),fullPage:true})
          const {violations}=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze()
          expect(violations.map(v=>[v.id,v.nodes.map(n=>n.target)])).toEqual([])
        }
      }
    }
  }
  expect(await page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>/^https?:/.test(e.name)))).toEqual([])
})

test('pointer travel, search, scroll, drawer and dialog remain independent', async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  const first=page.locator('article').first()
  const action=first.getByRole('button',{name:/İşaretle/})
  const before=await first.boundingBox()
  await first.locator('h2').hover()
  const target=(await action.boundingBox())!
  await page.mouse.move(target.x+target.width/2,target.y+target.height/2,{steps:15})
  await page.mouse.down()
  await page.mouse.up()
  await expect(action).toHaveAttribute('aria-pressed','false')
  expect(await first.boundingBox()).toEqual(before)
  const search=page.getByRole('searchbox')
  const placement=await search.boundingBox()
  await search.fill('x'.repeat(300))
  await expect(page.getByRole('status')).toBeVisible()
  expect(await search.boundingBox()).toEqual(placement)
  await search.fill('nane')
  await expect(page.locator('article')).toHaveCount(1)
  await search.press('Tab')
  const index=page.getByRole('button',{name:'Dizin'})
  await expect(index).toBeFocused()
  await expect(index).toHaveCSS('outline-style','solid')
  await index.press('Enter')
  const dialog=page.getByRole('dialog')
  await expect(dialog).toHaveCSS('animation-name','none')
  await dialog.locator('.index-row').last().click()
  await expect(dialog).toHaveAccessibleName('Bir tüy')
  await page.keyboard.press('Escape')
  await expect(index).toBeFocused()
  await expect(search).toHaveValue('nane')
  await search.clear()
  await page.locator('.pages').evaluate(e=>e.scrollTop=e.scrollHeight)
  expect(await page.locator('.pages').evaluate(e=>e.scrollTop)).toBeGreaterThan(0)
  expect(await search.boundingBox()).toEqual(placement)
  await page.getByRole('button',{name:'İşaretliler'}).click()
  await expect(page.locator('article')).toHaveCount(1)
  await expect(page.locator('.pages')).toHaveJSProperty('scrollTop',0)
})
