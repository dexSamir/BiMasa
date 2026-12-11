import {setTimeout as delay} from 'node:timers/promises';
import {expect,it} from 'vitest';
import {createServer} from '../apps/server/src/server';
it('keeps HTTP readers behind the durable daily write and fails closed after a storage failure',async()=>{
 let gate:Promise<void>|undefined,release:()=>void=()=>{},entered:()=>void=()=>{},fail=false;
 const app=await createServer({features:{kelime:true,dailyKelime:true},secret:'daily-durability-secret-at-least-32-characters',database:{load:async()=>undefined,save:async()=>{if(gate){entered();await gate;}if(fail)throw Error('simulated storage failure');},close:async()=>{}}});
 try{
  const guest=await app.inject({method:'POST',url:'/api/guest',payload:{adult:true}}),cookie=`bimasa_session=${guest.cookies[0]!.value}`;
  const headers={cookie};expect((await app.inject({method:'POST',url:'/api/kelime-daily',headers,payload:{type:'start'}})).statusCode).toBe(200);
  gate=new Promise<void>(resolve=>{release=resolve});const saving=new Promise<void>(resolve=>{entered=resolve});
  const answer=app.inject({method:'POST',url:'/api/kelime-daily',headers,payload:{type:'answer',index:0,text:''}}).then(response=>response);
  await saving;let visible=false;const reader=app.inject({url:'/api/kelime-daily',headers}).then(response=>{visible=true;return response});
  await delay(20);expect(visible).toBe(false);release();expect((await answer).statusCode).toBe(200);expect((await reader).json().index).toBe(1);
  gate=undefined;fail=true;expect((await app.inject({method:'POST',url:'/api/kelime-daily',headers,payload:{type:'answer',index:1,text:''}})).statusCode).toBe(409);
  const unavailable=await app.inject({url:'/api/kelime-daily',headers});expect(unavailable.statusCode).toBe(500);expect(unavailable.json()).not.toHaveProperty('results');
 }finally{release();await app.close();}
});
