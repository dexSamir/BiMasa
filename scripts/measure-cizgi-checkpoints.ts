/** Isolated loopback transport + actual createServer batching and Store file persistence. */
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {io,type Socket} from 'socket.io-client';
import {createServer} from '../apps/server/src/server';
import {drawingSchema,simplifyPoints} from '../packages/game-cizgi/src/drawing';
import type {PerformanceSample} from '../apps/server/src/performance-metrics';
import type {Ack,Command,Drawing,SessionView} from '../packages/shared/src';
const directory=await mkdtemp(join(tmpdir(),'bimasa-checkpoints-')),path=join(directory,'runtime.json');
let now=Date.now();const samples:PerformanceSample[]=[],clients:Array<{socket:Socket;view?:SessionView}>=[];
const app=await createServer({secret:'synthetic-checkpoint-benchmark-at-least-32-characters',features:{cizgi:true},storePath:path,now:()=>now,observe:sample=>samples.push(sample)});
const url=await app.listen({host:'127.0.0.1',port:0});
async function waitFor(check:()=>boolean){const until=Date.now()+5000;while(!check()){if(Date.now()>until)throw Error('fixture_timeout');await new Promise(r=>setTimeout(r,10))}}
async function send(index:number,command:Command){const start=performance.now();const ack=await clients[index].socket.timeout(5000).emitWithAck('command',command) as Ack;if(!ack.ok)throw Error(ack.error);return performance.now()-start}
function summary(values:number[]){values.sort((a,b)=>a-b);return {samples:values.length,p50:+values[Math.floor(values.length*.5)].toFixed(3),p95:+values[Math.min(values.length-1,Math.floor(values.length*.95))].toFixed(3)}}
const drawing=(marks:number,points:number,color='#1976D2'):Drawing=>({strokes:Array.from({length:marks},(_,i)=>({tool:'pencil',color,size:5,points:simplifyPoints(Array.from({length:points},(_,p)=>[p/(points-1),.5+Math.sin(p*.19+i)*.35]))}))});
try{
 for(let i=0;i<10;i++){
  const response=await app.inject({method:'POST',url:'/api/guest',remoteAddress:`198.18.0.${i+1}`,payload:{adult:true}});if(response.statusCode!==200)throw Error(`fixture_identity_${response.statusCode}`);
  const socket=io(url,{transports:['websocket'],extraHeaders:{cookie:`bimasa_session=${response.cookies[0].value}`},forceNew:true});const client={socket,view:undefined as SessionView|undefined};clients.push(client);socket.on('session',(view:SessionView)=>{client.view=view});await waitFor(()=>!!client.view);
 }
 await send(0,{type:'room.create',game:'cizgi',mode:'classic',capacity:10,chat:true,language:'tr'});
 for(let i=1;i<10;i++)await send(i,{type:'room.join',code:clients[0].view!.room!.code!});
 await send(0,{type:'room.start'});for(let i=0;i<10;i++)await send(i,{type:'room.ready'});
 await waitFor(()=>clients.every(c=>c.view?.room?.board?.kind==='cizgi'));
 const room=clients[0].view!.room!;
 await Promise.all(clients.map((_,i)=>send(i,{type:'game.action',roomId:room.id,version:room.board!.version,actionId:randomUUID(),action:{type:'cizgi.text',step:0,text:'Synthetic private sentence'}})));
 await waitFor(()=>clients.every(c=>c.view?.room?.board?.kind==='cizgi'&&c.view.room.board.step===1));
 const baselineBytes=Buffer.byteLength(await readFile(path,'utf8')),runs=[];
 for(const [name,marks,points] of [['typical',24,50],['dense',40,60]] as const){
  const acknowledgments:number[]=[],bytes:number[]=[],start=samples.length;
  for(let round=1;round<=4;round++){
   now+=1600;const value=drawingSchema.parse(drawing(marks,points,round%2?'#1976D2':'#E53935'));
   const commands=clients.map(():Command=>({type:'cizgi.draft',roomId:room.id,matchId:room.rackKey!,revision:(name==='dense'?4:0)+round,action:{type:'cizgi.drawing',drawing:value,step:1}}));
   bytes.push(...commands.map(c=>Buffer.byteLength(JSON.stringify(c))));acknowledgments.push(...await Promise.all(commands.map((c,i)=>send(i,c))));
  }
  const timings=samples.slice(start),snapshotBytes=Buffer.byteLength(await readFile(path,'utf8'));
  runs.push({name,players:10,checkpoints:40,marks,pointsPerMark:points,commandBytes:bytes[0],snapshotBytes,baselineBytes,acknowledgmentMs:summary(acknowledgments),durableWrites:timings.filter(s=>s.kind==='persist').length,persistMs:summary(timings.filter(s=>s.kind==='persist').map(s=>s.ms))});
 }
 const beforeDuplicate=samples.filter(s=>s.kind==='persist').length;
 await send(0,{type:'cizgi.draft',roomId:room.id,matchId:room.rackKey!,revision:8,action:{type:'cizgi.drawing',drawing:drawing(40,60),step:1}});
 const duplicateWrites=samples.filter(s=>s.kind==='persist').length-beforeDuplicate;
 const output={method:'Ten synthetic Socket.IO participants, actual createServer game batches and Store.save JSON/write/rename to temporary disk. Eight draft changes/player, 1600ms simulated spacing; two fixtures, 40 checkpoint acknowledgments each. Timings use actual wall time; local disk and loopback only.',clientCoalescingMs:1500,serverRateLimit:'8 checkpoints per player per 10 seconds',maximumDraftsPerActiveRoom:10,duplicateWrites,runs};
 await writeFile('docs/experience-upgrade/checkpoint-performance.json',JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify(output,null,2));
}finally{for(const c of clients)c.socket.disconnect();await app.close();await rm(directory,{recursive:true,force:true})}
