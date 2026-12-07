import {randomUUID} from 'node:crypto';
import Fastify from 'fastify';
import {expect,it} from 'vitest';
import {Store} from '../apps/server/src/store';
import {SocialRooms} from '../apps/server/src/social';
import {registerPublicProfileActions} from '../apps/server/src/public-profile-actions';
import {savePublicProfile,publicProfile} from '../apps/server/src/public-profiles';
async function fixture(commitGate?:()=>Promise<void>){
 const app=Fastify(),store=new Store(),now=()=>100_000,rooms=new SocialRooms(store,now,60000,{});
 const owner=randomUUID(),reader=randomUUID();let viewer:string|undefined,enabled=true,limited=false,commits=0;
 for(const id of [owner,reader])store.data.profiles[id]={id,nickname:'Synthetic friend',avatar:'owl',language:'en'};
 store.data.profileDetails={[owner]:{bio:'A friendly puzzle table',interests:[],favorites:[],share:false,preferredLanguages:[],tone:'forest'}};
 savePublicProfile(store.data,owner,{username:'fixture_owner',visible:true});
 registerPublicProfileActions(app,{store,now,secret:'synthetic-test-secret-not-a-real-credential',enabled:()=>enabled,viewer:()=>viewer,address:()=> '127.0.0.1',originAllowed:r=>!r.headers.origin||r.headers.origin==='http://fixture.local',limited:()=>limited,commit:async write=>{const result=write();await commitGate?.();commits++;return result},block:(id,name)=>rooms.blockPublicProfile(id,name),afterBlock:()=>{}});
 const post=(action:string,payload:Record<string,unknown>={reason:'other'})=>app.inject({method:'POST',url:`/api/public-profiles/fixture_owner/${action}`,payload});
 return {app,store,owner,reader,post,viewer:(id?:string)=>{viewer=id},enabled:(v:boolean)=>{enabled=v},limit:()=>{limited=true},commits:()=>commits};
}
it('preserves server-owned public evidence without exposing internal identifiers and deduplicates reports',async()=>{
 const f=await fixture();try{
  expect((await f.post('report')).statusCode).toBe(200);
  const report=f.store.data.reports[0]!;expect(report.player).toBe(f.owner);expect(report.reporter).toMatch(/^anonymous:[a-f0-9]{64}$/);
  expect(report.evidence!.text).toContain('A friendly puzzle table');expect(report.contentId).toMatch(/^profile:/);
  expect((await f.post('report')).json()).toEqual({ok:true});expect(f.store.data.reports).toHaveLength(1);
  f.store.data.profiles[f.owner]!.nickname='Edited name';expect((await f.post('report')).statusCode).toBe(200);
  expect(f.store.data.reports).toHaveLength(2);expect(report.evidence!.text).not.toContain('Edited name');
  const forged=await f.post('report',{reason:'other',player:f.reader,evidence:'forged'});expect(forged.statusCode).toBe(400);
  expect(JSON.stringify((await f.post('report')).json())).not.toContain(f.owner);
 }finally{await f.app.close()}
});
it('enforces visibility, origin, rate, suspension and release controls',async()=>{
 const f=await fixture();try{
  expect((await f.app.inject({method:'POST',url:'/api/public-profiles/fixture_owner/report',headers:{origin:'https://other.example'},payload:{reason:'spam'}})).statusCode).toBe(403);
  f.viewer(f.reader);f.store.data.suspensions[f.reader]={created:0,until:null,reason:'fixture'};expect((await f.post('report')).statusCode).toBe(409);delete f.store.data.suspensions[f.reader];
  f.store.data.publicProfiles![f.owner]!.visible=false;expect((await f.post('report')).statusCode).toBe(409);f.store.data.publicProfiles![f.owner]!.visible=true;
  f.enabled(false);expect((await f.post('report')).statusCode).toBe(404);f.enabled(true);f.limit();expect((await f.post('report')).statusCode).toBe(429);
  expect(f.store.data.reports).toHaveLength(0);
 }finally{await f.app.close()}
});
it('requires an authenticated viewer for blocking and reuses social cleanup without publishing identifiers',async()=>{
 const f=await fixture();try{
  expect((await f.post('block',{})).statusCode).toBe(401);f.viewer(f.reader);
  f.store.data.friends[f.reader]=[f.owner];f.store.data.friends[f.owner]=[f.reader];
  const result=await f.post('block',{});expect(result.json()).toEqual({ok:true});expect(f.store.data.blocks[f.reader]).toContain(f.owner);expect((await f.post('block',{})).json()).toEqual({ok:true});expect(f.store.data.blocks[f.reader]).toHaveLength(1);
  expect(f.store.data.friends[f.reader]).toEqual([]);expect(publicProfile(f.store.data,'fixture_owner',100_000,f.reader)).toBeNull();expect(publicProfile(f.store.data,'fixture_owner',100_000)).not.toBeNull();
 }finally{await f.app.close()}
});
it('enforces persisted per-reporter daily limits beyond the request limiter',async()=>{
 const f=await fixture();try{
  f.viewer(f.reader);f.store.data.reports=Array.from({length:12},(_,i)=>({id:randomUUID(),reporter:f.reader,player:f.owner,reason:'other',created:99_000,evidence:null,contentId:`old-${i}`}));
  expect((await f.post('report')).statusCode).toBe(429);expect(f.store.data.reports).toHaveLength(12);
 }finally{await f.app.close()}
});

it('waits for the persistence callback and never acknowledges a failed commit',async()=>{
 let release:()=>void=()=>{};const gate=new Promise<void>(resolve=>{release=resolve});
 const f=await fixture(()=>gate);try{
  let acknowledged=false;const request=f.post('report').then(response=>{acknowledged=true;return response});
  await new Promise(resolve=>setTimeout(resolve,15));expect(acknowledged).toBe(false);release();expect((await request).statusCode).toBe(200);
 }finally{release();await f.app.close()}
 const failed=await fixture(async()=>{throw Error('synthetic disk failure')});try{expect((await failed.post('report')).statusCode).toBe(503)}finally{await failed.app.close()}
});
