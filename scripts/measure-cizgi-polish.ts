/** Synthetic loopback replay. No application accounts or external services. */
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {Server} from 'socket.io';
import {io} from 'socket.io-client';
import {Store} from '../apps/server/src/store';
import {SocialRooms} from '../apps/server/src/social';
import {gameDriver} from '../apps/server/src/game-room';
import {cizgi,type CizgiState} from '../packages/game-cizgi/src';
import {drawingPointCount,drawingSchema,makeShape,simplifyPoints} from '../packages/game-cizgi/src/drawing';
import {commandSchema} from '../apps/server/src/protocol';
import type {Command,Drawing,GameAction,SessionView} from '../packages/shared/src';
const bytes=(value:unknown)=>Buffer.byteLength(JSON.stringify(value));
const ids=Array.from({length:10},(_,i)=>`00000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`);
const fixture=(strokes:number,points:number,mixed=false):Drawing=>({strokes:Array.from({length:strokes},(_,i)=>mixed&&i%2?makeShape((['rectangle','circle','triangle'] as const)[i%3],[.1,.1],[.8,.8],'#1976D2',5,i%3===0):({color:'#347fd0',size:5,tool:'pencil' as const,points:simplifyPoints(Array.from({length:points},(_,p)=>[p/(points-1),.5+Math.sin(p*.19+i)*.35]))}))});
function complete(drawing:Drawing){let state=cizgi.start({players:ids,length:'quick',teams:false},()=>0);while(state.step<10)for(const p of ids){const action:GameAction=state.step%2?{type:'cizgi.drawing',step:state.step,drawing}:{type:'cizgi.text',step:state.step,text:'Synthetic sentence. '.repeat(8)};state=cizgi.apply(state,p,action,()=>0)}return state}
function summary(values:number[]){const rows=[...values].sort((a,b)=>a-b);return {samples:rows.length,p50:Number(rows[Math.floor(rows.length*.5)].toFixed(3)),p95:Number(rows[Math.min(rows.length-1,Math.floor(rows.length*.95))].toFixed(3))}}
async function replay(drawing:Drawing,legacy:boolean,compressed:boolean){
 const directory=await mkdtemp(join(tmpdir(),'bimasa-cizgi-perf-')),store=new Store(join(directory,'runtime.json')),driver=gameDriver(cizgi);
 if(legacy){const apply=driver.apply;driver.apply=(state,player,action)=>apply(structuredClone(state),player,action)}
 const rooms=new SocialRooms(store,()=>100000,60000,{cizgi:driver});for(const id of ids){store.data.profiles[id]={id,nickname:'Synthetic player',avatar:'owl',language:'en'};rooms.connect(id)}
 rooms.command(ids[0],{type:'room.create',game:'cizgi',mode:'classic',capacity:10,chat:true,language:'en'});const room=rooms.roomFor(ids[0])!;for(const id of ids.slice(1))rooms.command(id,{type:'room.join',code:room.code!});rooms.command(ids[0],{type:'room.start'});for(const id of ids)rooms.command(id,{type:'room.ready'});
 room.match!.state=complete(drawing);room.match!.version=101;room.match!.turnVersion=101;room.deadline=null;store.data.rooms=[room];
 const snapshotBytes=bytes(store.data);
 const payload=()=>{const session=rooms.session(ids[0]);if(!legacy)return session;return {...session,room:{...session.room!,board:{...session.room!.board!,chains:structuredClone((room.match!.state as CizgiState).chains)}}}};
 const initial=payload(),http=createServer(),transport=new Server(http,{perMessageDeflate:compressed,maxHttpBufferSize:64000});
 const timings={queue:[] as number[],mutation:[] as number[],persist:[] as number[],projection:[] as number[],ack:[] as number[]};let queue=Promise.resolve(),ackBeforePersist=false,committed=101;
 transport.on('connection',socket=>{socket.on('seed',ack=>{socket.emit('session',payload());ack()});socket.on('command',(input:unknown,ack)=>{const entered=performance.now();queue=queue.then(async()=>{try{timings.queue.push(performance.now()-entered);let start=performance.now();rooms.command(ids[0],commandSchema.parse(input));timings.mutation.push(performance.now()-start);start=performance.now();await store.save();timings.persist.push(performance.now()-start);committed=room.match!.version;start=performance.now();const value=payload();socket.emit('session',value);timings.projection.push(performance.now()-start);ack({ok:true,version:room.match!.version})}catch(error){ack({ok:false,error:String(error)})}})})});
 await new Promise<void>(resolve=>http.listen(0,'127.0.0.1',resolve));const address=http.address();if(!address||typeof address==='string')throw Error('address');
 const client=io(`http://127.0.0.1:${address.port}`,{transports:['websocket'],forceNew:true});
 try{
  await new Promise<void>((resolve,reject)=>{client.once('connect',resolve);client.once('connect_error',reject)});
  const tcp=(client.io.engine.transport as unknown as {ws:{_socket:{bytesRead:number}}}).ws._socket;
  let firstReceived=()=>{};const initialReceived=new Promise<void>(r=>{firstReceived=r});client.once('session',()=>firstReceived());const before=tcp.bytesRead;await client.timeout(5000).emitWithAck('seed');await initialReceived;const initialWireBytes=tcp.bytesRead-before;
  const updates:SessionView[]=[];client.on('session',view=>updates.push(view));const wireStart=tcp.bytesRead;
  const tasks=Array.from({length:12},(_,i)=>{const start=performance.now(),command:Command={type:'game.action',roomId:room.id,version:101,actionId:randomUUID(),action:i<8?{type:'cizgi.react',chain:i%10,reaction:'👏'}:{type:'cizgi.revealReady',ready:i%2===0}};return client.timeout(15000).emitWithAck('command',command).then(ack=>{if(!ack.ok)throw Error(ack.error);if(committed<ack.version)ackBeforePersist=true;timings.ack.push(performance.now()-start)})});
  await Promise.all(tasks);await queue;
  return {mode:legacy?'baseline full-history replay':'current metadata',compression:compressed?'experimental WebSocket permessage-deflate':'uncompressed WebSocket (service default)',snapshotBytes,initialRevealJsonBytes:bytes(initial),initialRevealWireBytes:initialWireBytes,initialRevealGzipReferenceBytes:gzipSync(JSON.stringify(initial)).length,initialRevealBrotliReferenceBytes:brotliCompressSync(JSON.stringify(initial)).length,repeatedUpdateJsonBytes:Math.round(updates.reduce((n,v)=>n+bytes(v),0)/updates.length),repeatedUpdateWireBytes:Math.round((tcp.bytesRead-wireStart)/12),commitBeforeAcknowledgment:!ackBeforePersist,timings:Object.fromEntries(Object.entries(timings).map(([key,values])=>[key,summary(values)]))};
 }finally{client.disconnect();await new Promise<void>(resolve=>transport.close(()=>resolve()));http.close();await rm(directory,{recursive:true,force:true})}
}
const fixtures={typical:fixture(24,50),dense:fixture(40,60),typicalMixed:fixture(24,50,true),denseMixed:fixture(40,60,true)};
const measurements=Object.fromEntries(Object.entries(fixtures).map(([key,d])=>{drawingSchema.parse(d);const state=complete(d);return [key,{marks:d.strokes.length,points:drawingPointCount(d.strokes),drawingBytes:bytes(d),actionBytes:bytes({type:'game.action',roomId:ids[0],version:1,actionId:ids[1],action:{type:'cizgi.drawing',step:1,drawing:d}}),stateBytes:bytes(state),projectionBytes:bytes(cizgi.project(state,ids[0],101))}]}));
const replayResults=[];for(const compressed of [false,true])for(const [name,legacy] of [['dense',true],['dense',false],['denseMixed',false]] as const)replayResults.push({fixture:name,...await replay(fixtures[name],legacy,compressed)});
const output={method:'12 concurrent commands, one observing client, ten frozen synthetic participants; existing Store.save JSON/write/rename; baseline restores full-history projection and action cloning; no production compression setting changed',units:'raw bytes and milliseconds; TCP wire bytes include Socket.IO/WebSocket framing; gzip/brotli are reference calculations, not HTTP transport measurements',fixtures:measurements,replays:replayResults};
await writeFile('docs/game-refinement/polish-performance.json',JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify(output,null,2));
