import {randomUUID} from 'node:crypto'
import type {SessionView} from '@bimasa/shared'
import {expect,test} from '@playwright/test'
import {addRenkPlayer,fitsViewport,planMove,renkBoard,room,type Player} from './helpers'

test('premium workspaces use real data and preserve conversation state across presentation changes',async({browser,baseURL},info)=>{
 test.setTimeout(180_000)
 const peers:Player[]=[]
 try {
  for(const name of ['Design Deniz','Design Ece']) {
   const peer=await addRenkPlayer(browser,baseURL!,name);peers.push(peer)
   await peer.page.getByRole('dialog',{name:'Take a seat'}).getByRole('button',{name:'Close',exact:true}).click()
  }
  const [a,b]=peers
  const capture=async(name:string)=>{await a.page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur()});await a.page.screenshot({path:info.outputPath(`${name}.png`),fullPage:true,animations:'disabled'})}
  await a.page.setViewportSize({width:1440,height:900})
  await capture('discovery-empty-desktop')
  await a.page.setViewportSize({width:390,height:844});await capture('discovery-empty-mobile')
  await a.page.getByRole('button',{name:'Switch to light theme'}).click();await capture('discovery-mobile-light')
  await a.page.getByRole('button',{name:'Switch to dark theme'}).click();await a.page.setViewportSize({width:1440,height:900})
  expect(await b.wire.command({type:'queue.join',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true})
  await a.page.goto('/?view=masalar#canli-masalar')
  await expect(a.page.locator('.live-tables li')).toHaveCount(1)
  await capture('discovery-populated-desktop')
  await a.page.getByRole('checkbox',{name:'Available seats only'}).check()
  await capture('discovery-filters')
  for(const width of [360,390,430,768,844,1280,1440,1920]) {
   await a.page.setViewportSize({width,height:width===844?390:width===1280?800:width===1920?1080:900});await fitsViewport(a.page)
   if(width===390)await capture('discovery-populated-mobile')
  }
  await b.wire.command({type:'room.leave'})
  expect(await a.wire.command({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true})
  expect(await b.wire.command({type:'room.join',code:room(a.wire.view).code!})).toEqual({ok:true})
  expect(await a.wire.command({type:'friend.request',player:b.wire.view.profile.id})).toEqual({ok:true})
  expect(await b.wire.command({type:'friend.accept',player:a.wire.view.profile.id})).toEqual({ok:true})
  expect(await b.wire.command({type:'dm.send',player:a.wire.view.profile.id,text:'A synthetic hello for the design review.'})).toEqual({ok:true})
  await a.page.setViewportSize({width:1440,height:900})
  await a.page.getByRole('button',{name:/^Friends/}).filter({visible:true}).first().click()
  await a.page.getByRole('button',{name:'Direct message · Design Ece'}).click()
  const composer=a.page.locator('.direct-conversation').getByRole('textbox',{name:'Write a message'})
  await expect(a.page.locator('.direct-conversation .chat-message')).toHaveCount(1)
  await composer.fill('Let’s play another round!')
  await a.page.locator('.direct-conversation').getByRole('button',{name:'Send',exact:true}).click()
  await expect(a.page.locator('.direct-conversation .chat-message.mine')).toBeVisible()
  await composer.fill('Draft survives the profile drawer')
  for(const width of [1280,1440,1920]) {await a.page.setViewportSize({width,height:width===1280?800:width===1920?1080:900});await fitsViewport(a.page);await expect(composer).toBeInViewport()}
  await a.page.setViewportSize({width:1440,height:900});await capture('friends-desktop')
  await a.page.locator('.direct-header .profile-open').click()
  await expect(a.page.locator('.friend-profile-drawer')).toBeVisible()
  await expect(a.page.locator('.friend-profile-drawer .profile-overview')).toBeVisible()
  await expect(a.page.locator('.friend-profile-drawer').getByText('Loading...', {exact:true})).toHaveCount(0)
  await capture('friends-profile')
  await a.page.locator('.friend-profile-drawer').getByRole('button',{name:'Close',exact:true}).click()
  await expect(composer).toHaveValue('Draft survives the profile drawer')
  for(const width of [360,390,430]) {
   await a.page.setViewportSize({width,height:844});await fitsViewport(a.page);await expect(composer).toBeInViewport()
  }
  await capture('friends-mobile-conversation')
  await composer.focus();await a.page.setViewportSize({width:430,height:520})
  await expect(composer).toBeInViewport();await capture('friends-mobile-composer')
  await a.page.setViewportSize({width:390,height:844})
  await a.page.getByRole('button',{name:'Back',exact:true}).click()
  await expect(a.page.locator('.social-front')).toBeVisible()
  await capture('friends-mobile-list')
  await a.page.locator('.friends-tabs').getByRole('button',{name:'Requests',exact:true}).click()
  await expect(a.page.locator('.friend-requests')).toBeVisible()
  await a.page.locator('.friends-tabs').getByRole('button',{name:'Friends',exact:true}).click()
  await a.page.getByRole('searchbox').fill('No matching friend')
  await expect(a.page.locator('.friend-thread-open')).toHaveCount(0)
  await a.page.locator('.social-workspace').getByRole('button',{name:'Close',exact:true}).click()
  await a.page.setViewportSize({width:1440,height:900})
  await a.page.getByRole('button',{name:'Switch to light theme'}).click()
  await a.page.getByRole('button',{name:/^Friends/}).filter({visible:true}).first().click()
  await a.page.getByRole('button',{name:'Direct message · Design Ece'}).click()
  await expect(a.page.locator('.social-thread > .direct-conversation')).toHaveCSS('opacity','1')
  await capture('friends-desktop-light')
  await a.page.setViewportSize({width:390,height:844});await capture('friends-mobile-light')
  await a.page.locator('.direct-header').getByRole('button',{name:'Back',exact:true}).click()
  await a.page.locator('.social-workspace').getByRole('button',{name:'Close',exact:true}).click()
  await a.page.getByRole('button',{name:'Switch to dark theme'}).click()
  await a.page.setViewportSize({width:1440,height:900})
  await b.wire.command({type:'room.leave'})
  await a.wire.command({type:'room.leave'})
  expect(await a.wire.command({type:'room.create',game:'renk',mode:'duel',chat:true,language:'en'})).toEqual({ok:true})
  expect(await b.wire.command({type:'room.join',code:room(a.wire.view).code!})).toEqual({ok:true})
  expect(await a.wire.command({type:'room.start'})).toEqual({ok:true})
  for(const peer of peers)expect(await peer.wire.command({type:'room.ready'})).toEqual({ok:true})
  await a.wire.wait(v=>v.room?.board?.kind==='renk')
  for(let n=0;n<500&&!renkBoard(a.wire.view).result;n++) {
   const current=renkBoard(a.wire.view), actor=peers.find(p=>p.wire.view.profile.id===(current.vulnerable ?? current.turn))!
   const board=renkBoard(await actor.wire.wait(v=>v.room?.board?.version===current.version))
   expect(await actor.wire.command({type:'game.action',roomId:room(actor.wire.view).id,version:board.version,actionId:randomUUID(),action:planMove(board)})).toEqual({ok:true})
   await a.wire.wait(v=>(v.room?.board?.version??0)>board.version)
  }
  await expect(a.page.locator('.result-celebration')).toBeVisible()
  const winners=renkBoard(a.wire.view).result!.winners
  expect(await a.page.locator('.result-winner').count()).toBe(winners.length)
  expect(await a.wire.command({type:'chat.send',text:'That was a great game!'})).toEqual({ok:true})
  expect(await b.wire.command({type:'chat.send',text:'One more round with the same table?'})).toEqual({ok:true})
  await expect(a.page.locator('.aftergame-chat .chat-message')).toHaveCount(2)
  for(const width of [1280,1440,1920]){await a.page.setViewportSize({width,height:width===1280?800:width===1920?1080:900});await fitsViewport(a.page)}
  await a.page.setViewportSize({width:1440,height:900});await capture('results-desktop')
  const chat=a.page.locator('.aftergame-chat'), input=chat.getByRole('textbox',{name:'Write a message'})
  await input.fill('Keep this lounge draft')
  await input.evaluate(el=>el.setAttribute('data-preserved-node','yes'))
  await chat.getByRole('button',{name:'Expand chat'}).click()
  await expect(a.page.locator('.lounge-expanded')).toBeVisible()
  await expect(input).toHaveValue('Keep this lounge draft')
  await expect(input).toHaveAttribute('data-preserved-node','yes')
  await expect(b.page.locator('.lounge-expanded')).toHaveCount(0)
  await expect(chat.locator('.dm-receipt')).toHaveCount(0)
  await capture('lounge-desktop-expanded')
  for(const width of [360,390,430,768,844,1280,1440,1920]) {
   await a.page.setViewportSize({width,height:width===844?390:width===1280?800:width===1920?1080:900});await fitsViewport(a.page)
  }
  await a.page.setViewportSize({width:390,height:844});await expect(input).toBeInViewport();await capture('lounge-mobile-expanded')
  await chat.getByRole('button',{name:'Show results'}).click()
  await expect(input).toHaveValue('Keep this lounge draft')
  await capture('results-mobile')
  await a.page.getByRole('button',{name:'Switch to light theme'}).click()
  await capture('results-mobile-light')
  await a.page.getByRole('button',{name:'Switch to dark theme'}).click()
  await a.page.setViewportSize({width:1440,height:900})
  const firstMessage=chat.locator('.chat-message').first()
  await firstMessage.getByRole('button',{name:'React',exact:true}).focus();await a.page.keyboard.press('Enter')
  await a.page.getByRole('dialog',{name:'Message actions'}).getByRole('button',{name:'React 👏',exact:true}).click()
  await expect(firstMessage.locator('.reaction-row button')).toHaveText('👏 1')
  await firstMessage.getByRole('button',{name:'Reply',exact:true}).focus();await a.page.keyboard.press('Enter')
  await expect(chat.locator('.compose-reply')).toBeVisible()
  await chat.getByRole('log').evaluate(node=>node.scrollTop=0)
  await chat.getByRole('button',{name:'Expand chat'}).click()
  await expect(chat.locator('.compose-reply')).toBeVisible()
  await expect(firstMessage.locator('.reaction-row button')).toHaveText('👏 1')
  await expect(input).toHaveValue('Keep this lounge draft')
  await expect.poll(()=>chat.getByRole('log').evaluate(node=>node.scrollTop)).toBe(0)
  await chat.getByRole('button',{name:'Show results'}).click()
  await expect(chat.locator('.compose-reply')).toBeVisible()
  await chat.getByRole('button',{name:'Cancel reply'}).click()
  // Renderer-only fixtures travel through the normal app entry and socket boundary.
  // These are labelled synthetic outcomes, never sent to or stored by the server.
  let outcome:'team'|'draw'|'cizgi'='team'
  const projectOutcome=(session:SessionView)=>{
   const table=session.room
   if(!table?.board?.result)return session
   const board=table.board
   if(outcome==='team') {table.mode='teams';board.result={winners:table.players.map(p=>p.id),reason:'finish',scores:{}}}
   if(outcome==='draw')board.result={winners:[],reason:'draw',scores:{}}
   if(outcome==='cizgi') {
    table.game='cizgi'
    table.board={...board,kind:'cizgi',phase:'reveal',step:0,phases:1,hand:[],roster:table.players.map(p=>p.id),submitted:[],submittedByYou:false,consent:[],readiness:[],reactions:{},chains:[],result:{winners:[],reason:'finish',scores:{}}}
   }
   table.board!.version+=outcome==='team'?1000:outcome==='draw'?2000:3000
   table.completedResult=undefined
   return session
  }
  for(const variant of ['team','draw','cizgi'] as const) {
   outcome=variant
   const renderPage=await a.context.newPage()
   await renderPage.setViewportSize({width:1440,height:900})
   await renderPage.routeWebSocket('**/socket.io/**',socket=>{
    const server=socket.connectToServer()
    server.onMessage(message=>{
     if(typeof message==='string'&&message.startsWith('42[')) {
      const event=JSON.parse(message.slice(2)) as [string,SessionView]
      if(event[0]==='session') {event[1]=projectOutcome(event[1]);socket.send('42'+JSON.stringify(event));return}
     }
     socket.send(message)
    })
   })
   await renderPage.goto(baseURL!)
   await expect(renderPage.locator('.result-celebration')).toBeVisible()
   await expect(renderPage.locator('.result-winner')).toHaveCount(variant==='team'?2:0)
   await renderPage.screenshot({path:info.outputPath(`results-synthetic-${variant}.png`),fullPage:true,animations:'disabled'})
   await renderPage.close()
  }

 } finally {for(const peer of peers){peer.wire.close();await peer.context.close()}}
})
