import {mkdtemp, readdir, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {basename, extname, join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {expect, test, type Page} from '@playwright/test'
import {build} from 'vite'
import {messages, peer, player, time} from './presentation-data'

const web = fileURLToPath(new URL('../../apps/web/', import.meta.url))
const entry = fileURLToPath(new URL('./presentation-fixture.tsx', import.meta.url))
const origin = 'http://bimasa-fixture.test'
const artTypes: Record<string,string> = {'.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'}
let output: string
let stylesheet: string

test.use({offline:false, serviceWorkers:'block', timezoneId:'Asia/Baku'})
test.beforeAll(async () => {
  output = await mkdtemp(join(tmpdir(), 'bimasa-components-'))
  await build({
    root:web, configFile:join(web,'vite.config.ts'), publicDir:false, logLevel:'error',
    build:{outDir:output, cssCodeSplit:false, rollupOptions:{input:entry,output:{entryFileNames:'fixture.js'}}},
  })
  stylesheet = (await readdir(join(output,'assets'))).find(file=>file.endsWith('.css'))!
})
test.afterAll(async () => { if(output) await rm(output,{recursive:true,force:true}) })

test.beforeEach(async ({page,context}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  await context.routeWebSocket('**/*', socket=>socket.close())
  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin || route.request().method() !== 'GET') return route.abort()
    if (url.pathname === '/') {
      return route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="en" data-theme="dark"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/${stylesheet}"><div id="root"></div><script type="module" src="/fixture.js"></script></html>`})
    }
    if (url.pathname === '/api/config') return route.fulfill({json:{features:{cizgi:true,publicProfiles:true}}})
    if (url.pathname === '/api/profile/me') return route.fulfill({json:{
      ...player, username:'ada', details:{bio:'A quiet evening by the window.',interests:['Illustration'],preferredLanguages:['az','en'],favorites:['okey'],tone:'forest',share:false,banner:'coast'},
      statistics:{okey:{played:12,wins:4}}, recentStats:{since:time,friendMatches:2,rematches:1,lastMatch:{game:'okey',result:'win',time}},
    }})
    if (url.pathname === '/api/public-profile/settings') return route.fulfill({json:{username:'ada',visible:false}})
    if (url.pathname === '/api/push') return route.fulfill({json:{enabled:false}})
    if (url.pathname === '/api/dm/'+peer.id) return route.fulfill({json:{player:peer.id,messages,receipts:{delivered:messages[1].time,read:messages[1].time}}})
    if (url.pathname.startsWith('/api/cizgi/')) return route.fulfill({json:{strokes:[]}})
    if (url.pathname === '/fixture.js' || url.pathname.startsWith('/assets/')) {
      return route.fulfill({path:join(output,url.pathname.startsWith('/assets/')?'assets':'',basename(url.pathname))})
    }
    if (url.pathname.startsWith('/art/') && artTypes[extname(url.pathname)]) {
      return route.fulfill({path:join(web,'public/art',basename(url.pathname)),contentType:artTypes[extname(url.pathname)]})
    }
    return route.abort()
  })
})

async function show(page:Page, view:string, theme='dark', language='en') {
  await page.goto(`${origin}/?view=${view}&theme=${theme}&lang=${language}`)
}
async function fits(page:Page) {
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1)
}

test('private profile retains authorized details and editor entry in the illustrated cover layout', async ({page}) => {
  for (const [width,theme] of [[360,'light'],[768,'dark'],[1440,'light']] as const) {
    await page.setViewportSize({width,height:840})
    await show(page,'profile',theme)
    const profile = page.locator('.full-profile')
    await expect(profile.getByRole('heading',{name:'Ada',exact:true})).toBeVisible()
    await expect(profile).toContainText('Illustration')
    await expect(profile.locator('.full-profile-favorites img')).toHaveAttribute('src',/workspace-okey\.webp$/)
    await expect(profile.locator('.profile-metrics')).toContainText('12')
    await expect(profile.getByRole('switch')).not.toBeChecked()
    await expect(profile.getByRole('button',{name:'Edit profile'})).toBeEnabled()
    await expect(profile.locator('.full-profile-cover')).toHaveCSS('background-color','rgb(73, 132, 138)')
    await fits(page)
  }
  const editor = page.getByRole('button',{name:'Edit profile'})
  await editor.click()
  await expect(page.locator('.avatar-edit-dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(editor).toBeFocused()
})

test('direct message stamps, quoted text, indicators and action targets fit their bubbles', async ({page}) => {
  await page.setViewportSize({width:1440,height:900})
  await show(page,'friends','light')
  await expect(page.locator('.friend-thread-open')).toContainText('Deniz')
  const reply = page.locator('.chat-message.mine')
  await expect(reply.locator('blockquote')).toContainText(messages[0].text)
  const time = reply.locator('time')
  await expect(time).toHaveAttribute('datetime',new Date(messages[1].time).toISOString())
  await expect(time).toContainText('6:16 PM')
  await expect(time.locator('.dm-receipt')).toBeVisible()
  const row = page.locator('.chat-message').first()
  await expect(row.locator('.reaction-row button')).toHaveText('👏 1')
  expect((await row.locator('.reaction-chip').boundingBox())!.height).toBeLessThanOrEqual(28)
  await row.locator('.message-content').hover()
  const tools = row.locator('.message-hover-tools')
  const start = (await row.locator('.message-content').boundingBox())!
  const end = (await tools.getByRole('button',{name:'React',exact:true}).boundingBox())!
  for (let step=1;step<=6;step++) {
    const progress=step/6
    await page.mouse.move(start.x+start.width/2+(end.x+end.width/2-start.x-start.width/2)*progress,
      start.y+start.height/2+(end.y+end.height/2-start.y-start.height/2)*progress)
    await expect(tools).toHaveCSS('opacity','1')
  }
  await tools.getByRole('button',{name:'Reply',exact:true}).click()
  await expect(page.locator('.composer-dock .compose-reply')).toContainText(messages[0].text)
  const input = page.locator('.composer input')
  await expect(input).toBeFocused()
  for (const width of [390,768,1440]) {
    await page.setViewportSize({width,height:850})
    await expect.poll(()=>reply.evaluate(el=>{
      const stamp=el.querySelector('time')!.getBoundingClientRect(), bubble=el.getBoundingClientRect()
      return stamp.left>=bubble.left && stamp.right<=bubble.right && stamp.bottom<=bubble.bottom
    })).toBe(true)
    await expect(input).toBeInViewport()
    await fits(page)
  }
})

test('results keep scores for a team and a draw and preserve the draft across both lounge layouts', async ({page}) => {
  await page.setViewportSize({width:390,height:844})
  await show(page,'aftergame')
  await expect(page.locator('.result-winner')).toHaveCount(1)
  await expect(page.locator('.result-summary .score-list')).toContainText('84')
  const chat=page.locator('.aftergame-chat')
  const draft=chat.locator('.composer input')
  await draft.fill('An unsent draft')
  await chat.getByRole('button',{name:'Expand chat'}).click()
  await expect(page.locator('.lounge-expanded')).toBeVisible()
  await expect(page.locator('.result-seal')).toBeHidden()
  const row=chat.locator('.chat-message').first()
  await row.locator('.message-touch-trigger').click()
  await page.getByRole('dialog',{name:'Message actions'}).getByRole('button',{name:'Reply',exact:true}).click()
  await expect(chat.locator('.composer-dock .compose-reply')).toBeVisible()
  await expect(draft).toHaveValue('An unsent draft')
  await expect(draft).toBeInViewport({ratio:1})
  await page.setViewportSize({width:390,height:445})
  await expect(draft).toBeInViewport({ratio:1})
  await page.setViewportSize({width:390,height:844})
  await chat.getByRole('button',{name:'Show results'}).click()
  await expect(page.locator('.result-seal')).toBeVisible()
  await expect(chat.locator('.composer-dock .compose-reply')).toBeVisible()
  await expect(draft).toHaveValue('An unsent draft')
  await fits(page)
  await page.setViewportSize({width:1440,height:900})
  for (const [view,winners] of [['team',2],['draw',0]] as const) {
    await show(page,view,'light')
    await expect(page.locator('.result-seal')).toBeVisible()
    await expect(page.locator('.result-winner')).toHaveCount(winners)
    await expect(page.locator('.result-summary .score-list li')).toHaveCount(4)
  }
})

test('Goygoy ballot and recap render the same caption cards and visible score information', async ({page}) => {
  for (const width of [390,1440]) {
    await page.setViewportSize({width,height:900})
    await show(page,'goygoy-voting','light')
    await expect(page.locator('.goygoy-ballot .goygoy-meme strong')).toHaveCount(3)
    await expect(page.locator('.goygoy-ballot')).toContainText('Table card okey')
    await fits(page)
    await show(page,'goygoy-recap')
    await expect(page.locator('.goygoy-revealed .goygoy-credit')).toHaveCount(3)
    await expect(page.locator('.goygoy-revealed')).toContainText('Deniz')
    await fits(page)
  }
})

test('matchmaking, waiting room and game boards use the existing illustrations, controls and pieces', async ({page}) => {
  for (const [width,lang,theme] of [[360,'tr','dark'],[768,'az','light'],[1440,'en','dark']] as const) {
    await page.setViewportSize({width,height:880})
    for (const [view,selector] of [
      ['setup','.launch-preview img'], ['queue','.matchmaking-queue .lobby-introduction'], ['waiting','.lobby-progress'],
      ['renk','.renk-table'], ['okey','.okey-table'], ['goygoy','.goygoy-situation'], ['drawing','.cizgi-canvas-frame canvas'],
    ]) {
      await show(page,view,theme,lang)
      await expect(page.locator(selector)).toBeVisible()
      if (view === 'renk' || view === 'okey') await expect(page.locator('.tabletop-felt')).toHaveCSS('background-color','rgb(32, 73, 57)')
      if (view === 'renk') {
        await expect(page.locator('.tabletop-suit').first()).toBeVisible()
        await expect(page.locator('.room-chat .composer input')).toBeVisible()
      }
      if (view === 'okey') await expect(page.locator('.rack-tile .tile-motif')).toHaveCount(14)
      if (view === 'goygoy') await expect(page.locator('.goygoy-hand .goygoy-meme strong')).toHaveCount(3)
      if (view === 'waiting') await expect(page.locator(selector)).toHaveAttribute('value','2')
      await fits(page)
    }
  }
})

test('Hikâyeler keeps captions, illustrations and named actions in story and overview layouts', async ({page}) => {
  await page.setViewportSize({width:390,height:844})
  await show(page,'stories')
  await expect(page.locator('.cizgi-story-card blockquote')).toContainText('A quiet evening by the window.')
  await page.getByRole('button',{name:'View the full story'}).click()
  const overview=page.locator('.cizgi-story-overview')
  await expect(overview.locator('.cizgi-story-card')).toHaveCount(3)
  await expect(overview.locator('canvas')).toBeVisible()
  await expect(overview).toContainText('A cup of tea by the window.')
  await fits(page)
  await page.setViewportSize({width:1440,height:900})
  await expect(overview).toBeVisible()
  await fits(page)
})
