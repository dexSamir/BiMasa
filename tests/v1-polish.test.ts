import {randomUUID} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import Fastify from 'fastify';
import {SocialRooms} from '../apps/server/src/social';
import {Store} from '../apps/server/src/store';
import {gameDriver} from '../apps/server/src/game-room';
import {renk} from '../packages/game-renk/src';
import {okey} from '../packages/game-okey/src';
import {kelime} from '../packages/game-kelime/src';
import {goygoyFixture as goygoy} from './goygoy-fixture';
import type {GoygoyState} from '../packages/game-goygoy/src';
import type {Command,GameId} from '../packages/shared/src';
import {commandSchema} from '../apps/server/src/protocol';
import {teachingEnabled,teachingPreferenceKey} from '../apps/web/src/teaching-preference';
import {indexingAllowed,publicPage,publicPages,registerPublicContent} from '../apps/server/src/public-content';
import {allKelimeQuestions,curatedKelimeQuestions} from '../packages/game-kelime/src/curated';
import {partyMatcher} from '../packages/game-kelime/src/party-matcher';

function table(game:GameId='goygoy'){
 let now=100_000;
 const store=new Store(),rooms=new SocialRooms(store,()=>now,60_000,{goygoy:gameDriver(goygoy),renk:gameDriver(renk),okey:gameDriver(okey),kelime:gameDriver(kelime)});
 const ids=Array.from({length:game==='okey'?4:3},()=>randomUUID());
 for(const id of ids){store.data.profiles[id]={id,nickname:'Synthetic',avatar:'owl',language:'tr'};rooms.connect(id);}
 rooms.command(ids[0],{type:'room.create',game,mode:'classic',capacity:ids.length,chat:true,language:'tr'});
 const room=rooms.roomFor(ids[0])!;
 for(const id of ids.slice(1))rooms.command(id,{type:'room.join',code:room.code!});
 rooms.command(ids[0],{type:'room.start'});
 const begin=()=>{for(const id of ids)rooms.command(id,{type:'room.ready',ready:true})};
 const action=(id:string,action:Extract<Command,{type:'game.action'}>['action'])=>rooms.command(id,{type:'game.action',roomId:room.id,version:room.match!.version,actionId:randomUUID(),action});
 return {store,rooms,ids,room,begin,action,tick:(ms:number)=>{now+=ms;rooms.tick()}};
}

describe('authoritative readiness',()=>{
 it.each(['renk','okey','goygoy','kelime'] as const)('%s supports explicit duplicate-ready and cancel before commit',game=>{
  const f=table(game),[a,b]=f.ids;
  f.rooms.command(a,commandSchema.parse({type:'room.ready',ready:true}));
  f.rooms.command(a,{type:'room.ready',ready:true});
  expect(f.rooms.view(f.room,b).players.find(s=>s.id===a)?.ready).toBe(true);
  if(game==='kelime'){f.room.kelime!.mode='party';f.rooms.releaseFeatures.kelimeParty=false;}
  f.rooms.command(a,{type:'room.ready',ready:false});
  if(game==='kelime')f.rooms.releaseFeatures.kelimeParty=true;
  f.rooms.disconnect(a);f.rooms.connect(a);
  expect(f.rooms.view(f.room,a).players.find(s=>s.id===a)?.ready).toBe(false);
  expect(f.room.status).toBe('ready');f.begin();
  expect(f.room.status).toBe('playing');
  expect(()=>f.rooms.command(a,{type:'room.ready',ready:false})).toThrow('no_ready_check');
  expect(f.room.status).toBe('playing');
 });
 it('rematch cancellation survives reconnect and cannot roll back a started match',()=>{
  const f=table('renk');f.begin();f.room.status='aftergame';
  for(const ready of [true,true,false,true,false])f.rooms.command(f.ids[0],{type:'room.rematch',ready});
  expect(f.room.rematch).toEqual([]);
  for(const id of f.ids.slice(1))f.rooms.command(id,{type:'room.rematch',ready:true});
  expect(f.room.status).toBe('aftergame');
  f.rooms.command(f.ids[0],{type:'room.rematch',ready:true});
  expect(f.room.status).toBe('playing');
  expect(()=>f.rooms.command(f.ids[0],{type:'room.rematch',ready:false})).toThrow('rematch_unavailable');
 });
});

describe('final Goygoy reveal',()=>{
 function final(tie=false,leader=false){
  const f=table();f.begin();
  const state=f.room.match!.state as GoygoyState;
  state.rounds=1;
  if(leader)state.points[f.ids[1]]=4200;
  for(const id of f.ids)f.action(id,{type:'goygoy.submit',card:state.hands[id][0]});
  const revealed=f.room.match!.state as GoygoyState;
  for(let i=0;i<f.ids.length;i++)f.action(f.ids[i],{type:'goygoy.favorite',entry:tie?revealed.entries.find(e=>e.owner===f.ids[(i+1)%3])!.id:revealed.entries.find(e=>e.owner===f.ids[0]&&e.owner!==f.ids[i])?.id??null});
  return f;
 }
 it.each([false,true])('retains round votes, overall winner, chat and result across reconnect, tie=%s',tie=>{
  const f=final(tie),view=()=>f.rooms.view(f.room,f.ids[0]);
  expect(f.room.status).toBe('playing');
  expect(view().board).toMatchObject({kind:'goygoy',phase:'results',result:{winners:tie?expect.arrayContaining(f.ids):[f.ids[0]]}});
  const history=(view().board as {history:unknown[]}).history;expect(history).toHaveLength(1);
  f.rooms.command(f.ids[1],{type:'chat.send',text:'Sentetik sonuç sohbeti'});
  f.rooms.disconnect(f.ids[0]);f.rooms.connect(f.ids[0]);
  expect((view().board as {history:unknown[]}).history).toEqual(history);
  expect(()=>f.action(f.ids[0],{type:'goygoy.ready'})).toThrow('goygoy_phase');
  f.tick(12_000);
  f.action(f.ids[0],{type:'goygoy.ready',ready:true});f.action(f.ids[0],{type:'goygoy.ready',ready:true});
  f.action(f.ids[0],{type:'goygoy.ready',ready:false});
  for(const id of f.ids.slice(1))f.action(id,{type:'goygoy.ready',ready:true});
  f.tick(1);expect(f.room.status).toBe('playing');
  f.action(f.ids[0],{type:'goygoy.ready',ready:true});f.tick(1);
  expect(f.room.status).toBe('aftergame');
  expect(view().messages.some(m=>m.text==='Sentetik sonuç sohbeti')).toBe(true);
  expect(f.store.data.matchProgress?.[f.ids[0]]?.currentWeek.games.goygoy?.played).toBe(1);
  f.tick(60_000);expect(f.store.data.matchProgress?.[f.ids[0]]?.currentWeek.games.goygoy?.played).toBe(1);
 });
 it('distinguishes the last-round winner from the overall winner and restores a saved reveal',()=>{
  const f=final(false,true),board=f.rooms.view(f.room,f.ids[0]).board!;
  expect(board.roundResult?.winners).toEqual([f.ids[0]]);expect(board.result?.winners).toEqual([f.ids[1]]);
  const saved=structuredClone({...f.store.data,rooms:[f.room]});
  const recovered=new SocialRooms(new Store(undefined,saved),()=>100_000,60_000,{goygoy:gameDriver(goygoy)});
  for(const id of f.ids)recovered.connect(id);
  const room=recovered.roomFor(f.ids[0])!;
  expect(room.status).toBe('playing');expect(recovered.view(room,f.ids[0]).resultReadyAt).toBe(112_000);
  expect(recovered.view(room,f.ids[0]).board).toMatchObject({phase:'results',result:board.result,roundResult:board.roundResult});
 });
 it('uses bounded fallback with disconnected players and skipped votes',()=>{
  const f=final();f.rooms.disconnect(f.ids[2]);f.tick(44_999);expect(f.room.status).toBe('playing');
  f.tick(1);expect(f.room.status).toBe('aftergame');
 });
});
it('keeps teaching disabled on fresh reads and migrates the dismissed guide',()=>{
 const map=new Map<string,string>(),storage={getItem:(key:string)=>map.get(key)??null};
 expect(teachingEnabled(storage)).toBe(false);map.set(teachingPreferenceKey,'off');
 expect(teachingEnabled(storage)).toBe(false);expect(teachingEnabled({getItem:storage.getItem})).toBe(false);
 map.delete(teachingPreferenceKey);map.set('bimasa.okeyGuide','done');expect(teachingEnabled(storage)).toBe(false);
 map.set(teachingPreferenceKey,'on');expect(teachingEnabled(storage)).toBe(true);
});
it.each([
 ['mutfak-esyalari','dondurma kepçesi','Dondurma kaşığı'],['mutfak-esyalari','kahve presi','French press'],
 ['ofis-esyalari','interaktif tahta','Akıllı tahta'],['ulasim-araclari','golf aracı','Golf arabası'],
 ['ulasim-araclari','elektrikli kaykay','Elektrikli kaykay'],
])('covers a bounded valid alternative in %s: %s',(category,text,canonical)=>{
 const q=curatedKelimeQuestions.find(q=>q.category===category)!,match=partyMatcher(q);
 expect(match(text)?.id).toBe(match(canonical)?.id);expect(match(text)?.text).toBe(canonical);
 expect(match('rastgele alakasız cevap')).toBeUndefined();
});
it('serves crawlable public pages with matching metadata and excludes staging from sitemap',async()=>{
 for(const [path,page] of Object.entries(publicPages)){
  const html=publicPage(path,'https://bimasa.example',{kelime:true,cizgi:true})!;
  expect(html).toContain(`<h1>${page.title}</h1>`);expect(html).toContain(`href="https://bimasa.example${path}"`);
  expect(html).toContain('application/ld+json');expect(html).not.toContain('aggregateRating');
 }
 expect(indexingAllowed('https://bimasa-staging.onrender.com')).toBe(false);
 const app=Fastify();registerPublicContent(app,'https://bimasa-staging.onrender.com');
 try{expect((await app.inject('/robots.txt')).body).toContain('Disallow: /');expect((await app.inject('/sitemap.xml')).body).not.toContain('<url>');expect((await app.inject('/oyunlar/okey')).statusCode).toBe(200);}finally{await app.close()}
});
it('collects aggregate duplicate evidence through the real command path without broadcasting it',()=>{
 const f=table('kelime');f.begin();
 const before=f.rooms.view(f.room,f.ids[0]).board!;
 if(before.kind!=='kelime')throw Error('fixture');
 const question=curatedKelimeQuestions.find(q=>q.id===before.question.id);
 // Klasik may use the legacy resolver; use the engine's selected question without changing the client projection.
 const selected=question??allKelimeQuestions.find(q=>q.id===before.question.id)!;
 const text=selected.answers[0].text;
 f.action(before.turn,{type:'kelime.answer',text});
 const next=f.rooms.view(f.room,f.ids[0]).board!;
 expect(()=>f.action(next.turn,{type:'kelime.answer',text})).toThrow('kelime_duplicate');
 f.tick(100);
 expect(f.store.data.kelimeAnswerFeedback?.[before.question.id]?.duplicate).toBe(1);
 expect(JSON.stringify(f.rooms.session(f.ids[0]))).not.toContain('kelimeAnswerFeedback');
});
