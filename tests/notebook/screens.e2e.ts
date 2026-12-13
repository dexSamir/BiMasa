import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import AxeBuilder from '@axe-core/playwright'
import {test,expect,type Page} from '@playwright/test'

const file=join(tmpdir(),'BiMasa-screens.html')
const evidence=process.env.BIMASA_VISUALS
const sizes=[[360,740],[390,844],[430,932],[768,1024],[1024,768],[1280,800],[1440,960],[1920,1080]]
const screens=['Maç sonrası','Arkadaşlar','Sonuçlar','Oyunlar','Masalar','Masa hazırlığı','Renk','Okey','Goygoy','Çizgi Zinciri','Profil','Ayarlar']
const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
async function visit(page:Page,name:string) {
  await button(page,'Ekranlar').click()
  await page.getByRole('dialog').getByRole('button',{name:new RegExp(name+'$')}).click()
  await expect(page.locator('.proof b')).toHaveText(name)
}
async function shot(page:Page,name:string){
  if(evidence) await page.screenshot({path:join(evidence,name+'.png'),animations:'disabled'})
}

test.beforeAll(()=>{execFileSync(process.execPath,['tests/notebook/build.mjs','--screens',file])})
test.beforeEach(async({page})=>{
  page.on('request',r=>expect(r.url()).toMatch(/^(file|data):/))
  page.on('pageerror',error=>{throw error})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(pathToFileURL(file).href)
  await page.locator('.bubble').first().waitFor()
  await page.evaluate(()=>document.fonts.ready)
})

for(const dark of [false,true]) test('all screen widths, overflow and accessible names · '+(dark?'dark':'light'),async({page})=>{
  test.setTimeout(100000)
  if(dark) await button(page,'Koyu tema').click()
  for(const screen of screens) {
    await visit(page,screen)
    for(const [width,height] of sizes) {
      await page.setViewportSize({width,height})
      const issues=await page.evaluate(()=>Array.from(document.querySelectorAll<HTMLElement>(
        'html,main,.conversation,.compose,.post,.bubble,.score,.rack,.brand,.game,.bm-choices,button:not(:disabled),time,.felt,.studio,.board,.memes,.bio,.filters'))
        .filter(el=>el.offsetWidth && (el.scrollWidth>el.clientWidth+1 && el.clientWidth>0 ||
          el.matches('button') && (el.offsetWidth<44 || el.offsetHeight<44)))
        .map(el=>[el.tagName,el.className,el.scrollWidth,el.clientWidth,el.offsetHeight]))
      expect.soft(issues,screen+' '+width).toEqual([])
      if(!dark && width===1440 && ['Maç sonrası','Renk','Çizgi Zinciri','Profil'].includes(screen)) {
        await shot(page,['aftergame','friends','results','games','rooms','setup','renk','okey','goygoy','drawing','profile'][screens.indexOf(screen)])
      }
      if(dark && width===390 && ['Okey','Maç sonrası'].includes(screen)) await shot(page,screen==='Okey'?'okey-mobile':'aftergame-mobile')
    }
    const {violations}=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze()
    expect.soft(violations.map(v=>[v.id,v.nodes.map(n=>n.target)]),screen).toEqual([])
  }
})

test('pointer stays in the action region and keyboard can open and dismiss reactions', async({page})=>{
  const row=page.locator('.message').last()
  const tools=row.locator('.tools')
  const bubble=row.locator('.bubble')
  const start=await bubble.boundingBox()
  await bubble.hover()
  for(const control of await tools.locator('button:visible').all()){
    const end=(await control.boundingBox())!
    for(let step=1;step<=14;step++){
      const f=step/14
      await page.mouse.move((start!.x+30)*(1-f)+(end.x+22)*f,(start!.y+18)*(1-f)+(end.y+22)*f)
      await expect(tools).toHaveCSS('opacity','1')
    }
    await expect(control).toBeVisible()
  }
  expect(await bubble.boundingBox()).toEqual(start)
  await page.mouse.move(0,0)
  await page.locator('.compose input').focus()
  await page.keyboard.press('Shift+Tab')
  await expect(tools).toHaveCSS('opacity','1')
  await expect(tools.locator('button').last()).toBeFocused()
  await expect(tools.locator('button').last()).toHaveCSS('outline-style','solid')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(tools.locator('button').last()).toBeFocused()
  await page.keyboard.press('Enter')
  await button(page,'Alkış').click()
  const chip=(await row.locator('.reactions > span').boundingBox())!
  expect(chip.height).toBeLessThanOrEqual(28)
  expect(chip.y).toBeGreaterThanOrEqual((await bubble.boundingBox())!.y+start!.height)
  expect((await bubble.boundingBox())!.width).toBe(start!.width)
})

test('reply stays above the draft across viewport changes and mobile sheets',async({page})=>{
  for(const [width,height] of [...sizes,[740,360],[390,415]]){
    await page.setViewportSize({width,height})
    const input=page.locator('.compose input')
    const row=page.locator('.message').last()
    const before=(await input.boundingBox())!
    if(width<=576){
      await row.locator('.context').click()
      await button(page,'Yanıtla').click()
    } else await row.getByRole('button',{name:/yanıtla/}).click()
    await expect(input).toBeFocused()
    await expect(page.locator('.preview')).toBeVisible()
    const after=(await input.boundingBox())!
    expect(after.y).toBeCloseTo(before.y,0)
    expect(after.y+after.height).toBeLessThanOrEqual(height)
    await expect(input).toBeInViewport({ratio:1})
    await button(page,'Yanıtı kaldır').click()
  }
})

test('three distinct palettes, time formats, expanded and direct conversations',async({page})=>{
  for(const dark of [false,true]){
    if(dark) await button(page,'Koyu tema').click()
    const colors=[]
    for(const [p,locale] of [['Adaçayı','tr-TR'],['Şeftali','az-AZ'],['Çini','en-US']]){
      await button(page,'Sohbet renkleri ve saat').click()
      await button(page,p).click()
      await button(page,locale).click()
      await page.keyboard.press('Escape')
      await expect(page.locator('time').last()).toHaveText(locale==='en-US'?'09:16 PM':'21:16')
      colors.push(await page.locator('[data-own=true] .bubble').last().evaluate(el=>getComputedStyle(el).backgroundColor))
      const {violations}=await new AxeBuilder({page}).include('.conversation').withRules(['color-contrast']).analyze()
      expect.soft(violations.map(v=>v.nodes.map(n=>[n.target,n.failureSummary])),p).toEqual([])
    }
    expect(new Set(colors).size).toBe(3)
  }
  await button(page,'Sohbeti genişlet').click()
  await expect(page.locator('.mini')).toBeVisible()
  await page.setViewportSize({width:390,height:844})
  await button(page,'Sohbet renkleri ve saat').click()
  await button(page,'tr-TR').click()
  await page.keyboard.press('Escape')
  await page.locator('.message').nth(5).locator('.context').click()
  await shot(page,'reactions')
  await button(page,'Yanıtla').click()
  await expect(page.locator('.compose input')).toBeFocused()
  await shot(page,'reply')
  await button(page,'Sonuçları göster').click()
  await page.locator('.summary > button').click()
  await expect(page.locator('.compose input')).toBeInViewport({ratio:1})
  await page.locator('.summary > button').click()
  await visit(page,'Arkadaşlar')
  await page.getByRole('searchbox').fill('Can')
  await page.locator('aside button').click()
  await expect(page.locator('.conversation h2')).toHaveText('Can')
  await shot(page,'friends-mobile')
  await button(page,'Konuşmalar').click()
  await expect(page.getByRole('searchbox')).toBeVisible()
})

test('alternate views and mobile keyboard tabs are readable and stay local',async({page})=>{
  for(const width of [360,1280]) {
    await page.setViewportSize({width,height:800})
    await button(page,'Taslak bilgisi').click()
    await expect(page.locator('#about')).toBeVisible()
    await page.keyboard.press('Escape')
    await visit(page,'Sonuçlar')
    await page.getByRole('tab').first().focus()
    for(const title of ['Zeytinler kazandı!','Berabere','İki birinci!','Dört hikâye hazır']){
      await page.keyboard.press('ArrowRight')
      await expect(page.getByRole('tabpanel').locator('h1')).toHaveText(title)
      await expect(page.getByRole('tab',{selected:true})).toBeFocused()
      if(width===360 && title==='Zeytinler kazandı!') await shot(page,'team-mobile')
    }
    for(const [screen, options] of [
      ['Masa hazırlığı',['Bekleme','Yeniden bağlanma']],
      ['Goygoy',['Oylama','Tur özeti','Final']],
      ['Çizgi Zinciri',['Hikâye','Hikâyeler']],
      ['Profil',['Ziyaretçi','Düzenleme']],
      ['Ayarlar',['Yükleniyor','Hata','404']],
    ] as const){
      await visit(page,screen)
      for(const name of options){
        await button(page,name).click()
        await expect(button(page,name)).toHaveAttribute('aria-pressed','true')
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name).toBe(true)
        if(width===1280 && name==='Oylama') await shot(page,'goygoy')
        if(width===360 && name==='Hikâyeler') await shot(page,'stories-mobile')
      }
    }
    await button(page,'Engelle').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await button(page,'Vazgeç').click()
    await expect(page.locator('.toast')).toBeVisible()
    await visit(page,'Oyunlar')
    await button(page,'Parti').click()
    await expect(page.locator('.catalog article')).toHaveCount(2)
    await page.getByRole('searchbox').fill('zzzz')
    await button(page,'Filtreleri temizle').click()
    await expect(page.locator('.catalog article')).toHaveCount(5)
  }
})

test('touch actions and trays work without hover', async({browser})=>{
  const context=await browser.newContext({hasTouch:true, isMobile:true, offline:true, viewport:{width:375,height:812}})
  const page=await context.newPage()
  await page.goto(pathToFileURL(file).href)
  const row=page.locator('.message').last()
  await row.locator('.context').tap()
  await button(page,'Kalp').tap()
  await expect(row.locator('.reactions')).toHaveText('💛1')
  await row.locator('.context').tap()
  await button(page,'Yanıtla').tap()
  await expect(page.locator('.compose input')).toBeInViewport({ratio:1})
  await page.setViewportSize({width:375,height:410})
  await expect(page.locator('.compose input')).toBeInViewport({ratio:1})
  await context.close()
})
