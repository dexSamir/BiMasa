import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium} from '@playwright/test';
import {createServer} from '../../apps/server/src/server';
import {okey, type OkeyState} from '../../packages/game-okey/src/index';
import type {GameAction, OkeyView, Tile} from '../../packages/shared/src/index';
import {addRenkPlayer, WireSession, planMove} from '../../tests/browser/helpers';

const dir=await mkdtemp(join(tmpdir(),'bimasa-multiplayer-audit-'));
let offset=0;
const options={now:()=>Date.now()+offset,secret:randomUUID()+randomUUID(),webRoot:resolve('dist/web'),storePath:join(dir,'snapshot.json'),grace:60_000};
const browser=await chromium.launch();
let app=await createServer(options);
const origin=await app.listen({host:'127.0.0.1',port:0});
const port=Number(new URL(origin).port);
const peers=[];
const log=(message:string, details?:unknown)=>console.info(message,details??'');
const makeOkeyMove=(board:OkeyView, actor:string):GameAction=>{
  const tiles=(items:Tile[])=>items as OkeyState['stock'];
  const dummy={
    config:{players:[actor,board.takingFrom,'placeholder-a','placeholder-b']}, turn:0,
    stage:board.legal.includes('discard')?'discard':'draw', indicator:board.indicator,
    indicatorEligible:board.legal.includes('indicator')?[actor]:[],
    hands:{[actor]:tiles(board.hand)}, stock:Array(board.stock).fill(null),
    discards:{[board.takingFrom]:tiles(board.discards[board.takingFrom]??[])},
    roundResult:null, indicatorClaim:null,
  } as OkeyState;
  const action=okey.bot(dummy);
  assert(action);
  return action;
};
try {
  for (const name of ['Denetim Bir','Denetim İki','Denetim Üç','Denetim Dört']) {
    const peer=await addRenkPlayer(browser,origin,name);
    await peer.page.keyboard.press('Escape');
    peers.push(peer);
  }
  const one=peers[0]!;
  async function start(game:'renk'|'okey') {
    for(const peer of peers) assert.deepEqual(await peer.wire.command({type:'queue.join',game,mode:'classic',chat:true,language:'tr',length:game==='okey'?'standard':'quick'}),{ok:true});
    await Promise.all(peers.map(p=>p.wire.wait(v=>v.room?.status==='ready')));
    for(const peer of peers) assert.deepEqual(await peer.wire.command({type:'room.ready'}),{ok:true});
    await Promise.all(peers.map(p=>p.wire.wait(v=>v.room?.board?.kind===game)));
    assert.equal(new Set(peers.map(p=>p.wire.view.room!.id)).size,1);
    for(const peer of peers) assert(peer.wire.view.room!.players.every(seat=>!seat.bot));
    const ids=peers.map(p=>p.wire.view.room!.board!.hand.map(tile=>tile.id));
    for(const [i,peer] of peers.entries()) {
      const payload=JSON.stringify(peer.wire.view);
      for(const [j,hand] of ids.entries()) if(i!==j) for(const id of hand) assert(!payload.includes(JSON.stringify(id)));
    }
    log(game+' four human seats and opponent hands hidden',{sizes:ids.map(list=>list.length)});
  }
  async function complete(game:'renk'|'okey') {
    const rounds=[];
    for(let moves=0;moves<8500;moves++) {
      const visible=one.wire.view.room!.board!;
      if (visible.result) {
        log(game+' completed',{round:visible.round,moves,reason:visible.result.reason,scores:Object.values(visible.result.scores),roundReasons:rounds.map(row=>row.result.reason)});
        return;
      }
      if (visible.roundResult) {
        rounds.push({round:visible.round,result:visible.roundResult});
        assert.deepEqual(await one.wire.command({type:'room.next'}),{ok:true});
        await one.wire.wait(v=>(v.room?.board?.version??0)>visible.version);
        continue;
      }
      const peer=peers.find(p=>p.wire.view.profile.id===visible.turn)!;
      const room=(await peer.wire.wait(v=>(v.room?.board?.version??0)>=visible.version)).room!;
      const board=room.board!;
      let action=board.kind==='renk'?planMove(board):makeOkeyMove(board,peer.wire.view.profile.id);
      if(board.kind==='okey' && action.type==='take' && moves%19===0) action={type:'draw'};
      const command={type:'game.action' as const,roomId:room.id,version:board.version,actionId:randomUUID(),action};
      if (moves===0) {
        const invalid={...command,action:{type:game==='renk'?'take':'pass'} as GameAction};
        const rejected=await peer.wire.command(invalid);
        assert.equal(rejected.ok,false);
        assert.equal(peer.wire.view.room!.board!.version,board.version);
        const results=await Promise.all([peer.wire.command(command),peer.wire.command({...command,actionId:randomUUID()})]);
        assert.equal(results.filter(a=>a.ok).length,1);
        assert(results.some(a=>!a.ok && a.error==='stale_state'));
        log(game+' invalid action unchanged; concurrent distinct commands serialize',results);
        assert.deepEqual(await peer.wire.command(command),{ok:true});
      } else {
        const ack=await peer.wire.command(command);
        assert.deepEqual(ack,{ok:true},JSON.stringify({action,ack,board:board.version}));
      }
      await one.wire.wait(v=>(v.room?.board?.version??0)>visible.version);
      if (game==='okey') await new Promise(resolve=>setTimeout(resolve,40));
    }
    throw Error(game+' move cap exhausted');
  }
  await start('renk');
  await one.page.locator('.card-hand').waitFor();
  const before=one.wire.view.room!.board!;
  await one.page.reload();
  await one.page.locator('.card-hand').waitFor();
  const tab=await one.context.newPage();
  await tab.goto(origin);
  await tab.locator('.card-hand').waitFor();
  const duplicate=await WireSession.connect(tab);
  assert.equal(duplicate.view.profile.id,one.wire.view.profile.id);
  assert.deepEqual(duplicate.view.room!.board!.hand,before.hand);
  assert.equal(duplicate.view.online,4);
  duplicate.close();
  await tab.close();
  log('refresh and duplicate tab preserve private hand; distinct presence remains four');
  await one.page.getByRole('button',{name:'Close chat',exact:true}).click();
  await one.page.getByRole('button',{name:'Open chat',exact:true}).click();
  await one.page.getByRole('textbox',{name:'Write a message'}).fill('Audit table message');
  await one.page.getByRole('button',{name:'Send',exact:true}).click();
  await peers[1]!.page.getByText('Audit table message',{exact:true}).waitFor();
  log('real UI chat toggle, send and delivery passed');
  await complete('renk');
  for(const peer of peers) assert.deepEqual(await peer.wire.command({type:'room.rematch'}),{ok:true});
  await one.wire.wait(v=>v.room?.status==='playing');
  log('Renk unanimous rematch returned to playing');
  const roomId=one.wire.view.room!.id;
  const recovery=one.wire.view.room!.board!;
  // Prevent browser reconnection while intentionally replacing the local process.
  for(const peer of peers) {
    await peer.context.setOffline(true);
    peer.wire.close();
  }
  await app.close();
  app=await createServer(options);
  await app.listen({host:'127.0.0.1',port});
  await Promise.all(peers.map(async peer=>{
    await peer.context.setOffline(false);
    peer.wire=await WireSession.connect(peer.page);
    assert.equal(peer.wire.view.room!.id,roomId);
  }));
  assert.deepEqual(one.wire.view.room!.board!.hand,recovery.hand);
  assert.equal(one.wire.view.room!.board!.version,recovery.version);
  log('server restart recovered exact Renk room, version and private hand');
  for(const peer of peers) assert.deepEqual(await peer.wire.command({type:'room.leave'}),{ok:true});
  await start('okey');
  await one.page.locator('.okey-table').waitFor();
  await complete('okey');
  for(const peer of peers) assert.deepEqual(await peer.wire.command({type:'room.rematch'}),{ok:true});
  await one.wire.wait(v=>v.room?.status==='playing');
  log('Okey unanimous rematch returned to playing');
  const departing=peers[3]!;
  await departing.context.setOffline(true);
  departing.wire.close();
  await one.wire.wait(v=>Boolean(v.room?.players.some(seat=>seat.id===departing.wire.view.profile.id && seat.reconnectUntil)));
  offset+=60_100;
  const abandoned=await one.wire.wait(v=>v.room?.board?.result?.reason==='abandoned');
  assert.deepEqual(abandoned.room!.board!.result!.winners,[]);
  log('client offline beyond grace abandons Okey without winner');
} finally {
  for(const peer of peers) peer.wire.close();
  await browser.close();
  await app.close();
  await rm(dir,{recursive:true,force:true});
}
