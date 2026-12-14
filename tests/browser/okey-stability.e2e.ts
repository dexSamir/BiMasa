import {expect, test} from '@playwright/test'
import {confirmAge,english,setup} from './helpers'

test('rack neighbors stay still during dragging and Escape cancellation',async ({page}) => {
  await page.setViewportSize({width:1280,height:900})
  await page.goto('/');await english(page)
  await page.goto('/#oyunlar');
  await page.getByRole('button',{name:/^Practice\b/}).first().click()
  await page.getByRole('dialog',{name:'Choose a game'}).getByRole('button',{name:/^Okey/}).click()
  await confirmAge(page)
  await setup(page).getByRole('button',{name:'Practice',exact:true}).click()
  await page.getByRole('button',{name:'Skip guide'}).click()
  const tiles=page.locator('.rack-tile')
  const before=await tiles.evaluateAll(nodes=>nodes.map(n=>({id:(n as HTMLElement).dataset.pieceId!,x:n.getBoundingClientRect().x,y:n.getBoundingClientRect().y})))
  const a=(await tiles.first().boundingBox())!,b=(await tiles.nth(3).boundingBox())!
  await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down()
  await page.mouse.move(b.x+b.width*.7,b.y+b.height/2,{steps:20})
  const samples=await tiles.evaluateAll(async nodes=>{
    const samples=[]
    for(let i=0;i<16;i++) {await new Promise(requestAnimationFrame);samples.push(nodes.map(n=>({id:(n as HTMLElement).dataset.pieceId!,x:n.getBoundingClientRect().x,y:n.getBoundingClientRect().y})))}
    return samples
  })
  for(const frame of samples)for(const tile of frame.slice(1)) {
    const original=before.find(t=>t.id===tile.id)!
    expect(Math.abs(tile.x-original.x)).toBeLessThan(.25)
    expect(Math.abs(tile.y-original.y)).toBeLessThan(.25)
  }
  await page.keyboard.press('Escape');await page.mouse.up()
  expect(await tiles.evaluateAll(nodes=>nodes.map(n=>(n as HTMLElement).dataset.pieceId))).toEqual(before.map(t=>t.id))
})

test('one completed rack placement plays one physical impact; cancellation and muted moves stay silent',async ({page})=>{
  await page.addInitScript(()=>{
    const state=window as typeof window & {tileImpacts:number}
    state.tileImpacts=0
    const create=AudioContext.prototype.createBufferSource
    AudioContext.prototype.createBufferSource=function(){
      const source=create.call(this),start=source.start.bind(source)
      source.start=(...args:Parameters<typeof start>)=>{state.tileImpacts++;start(...args)}
      return source
    }
    localStorage.setItem('bimasa.sound','on')
  })
  await page.setViewportSize({width:1280,height:900})
  await page.goto('/');await english(page)
  await page.goto('/#oyunlar');
  await page.getByRole('button',{name:/^Practice\b/}).first().click()
  await page.getByRole('dialog',{name:'Choose a game'}).getByRole('button',{name:/^Okey/}).click()
  await confirmAge(page);await setup(page).getByRole('button',{name:'Practice',exact:true}).click()
  await page.getByRole('button',{name:'Skip guide'}).click()
  const count=()=>page.evaluate(()=>(window as typeof window & {tileImpacts:number}).tileImpacts)
  const rack=page.locator('.okey-rack')
  const start=await count()
  await rack.locator('.rack-tile').first().click()
  await rack.locator('.rack-space').first().click()
  expect(await count()).toBe(start+1)
  const tile=rack.locator('.rack-tile').first(),box=(await tile.boundingBox())!
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down()
  await page.mouse.move(box.x+box.width+10,box.y+box.height/2)
  await page.keyboard.press('Escape');await page.mouse.up()
  expect(await count()).toBe(start+1)
  // dnd-kit retains its click suppression listener for 50ms after cancellation.
  await page.waitForTimeout(60)
  await page.getByRole('button',{name:'Mute game sound',exact:true}).click()
  expect(await page.evaluate(()=>localStorage.getItem('bimasa.sound'))).toBe('off')
  const muted=await count()
  await rack.locator('.rack-tile').first().click();await rack.locator('.rack-space').first().click()
  expect(await count()).toBe(muted)
})
