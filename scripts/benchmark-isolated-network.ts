/** Measures the account-free transport fixture only. Does not enter the application service. */
import {writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Store} from '../apps/server/src/store';
import {monitorEventLoopDelay} from 'node:perf_hooks';
import {randomUUID} from 'node:crypto';
import {isolatedNetwork} from '../tests/helpers/isolated-network';
import {allKelimeQuestions} from '../packages/game-kelime/src/curated';
import type {KelimeState} from '../packages/game-kelime/src/index';
import type {SessionView} from '../packages/shared/src/index';
function summary(values:number[]){const s=[...values].sort((a,b)=>a-b);const p=(n:number)=>Number((s[Math.max(0,Math.ceil(s.length*n)-1)]??0).toFixed(3));return {count:s.length,p50:p(.5),p95:p(.95),p99:p(.99)}}
const results=[];
for(const writeDelay of [0,5]){
 const f=await isolatedNetwork(6,writeDelay),lag=monitorEventLoopDelay({resolution:10}),propagation:number[]=[];lag.enable();
 try{
  const rooms=[];
  for(const host of [0,3]){await f.command(host,{type:'room.create',game:'kelime',mode:'classic',capacity:3,chat:true,language:'en',kelime:{mode:'party',lives:2,turnSeconds:20,difficulty:'mixed'}});const room=f.rooms.roomFor(f.ids[host]!)!;rooms.push(room);for(const seat of [host+1,host+2])await f.command(seat,{type:'room.join',code:room.code!});await f.command(host,{type:'room.start'});for(const seat of [host,host+1,host+2])await f.command(seat,{type:'room.ready'});}
  f.wait.length=0;f.persist.length=0;f.bytes.length=0;
  for(let step=0;step<30;step++)await Promise.all(rooms.map(async room=>{
   const state=room.match!.state as KelimeState;if(state.party!.roundResult){await f.command(f.ids.indexOf(room.host),{type:'room.next'});return;}
   if(state.result)return;const seat=f.ids.indexOf(state.turn),observer=room.players.find(p=>p.id!==state.turn)!,peer=f.clients[f.ids.indexOf(observer.id)]!,version=room.match!.version;
   const q=allKelimeQuestions.find(q=>q.id===state.questionId)!,answer=q.answers.find(a=>!state.used.some(u=>u.id===a.id))!;const started=performance.now();
   const seen=new Promise<void>(resolve=>{const listener=(view:SessionView)=>{if(view.room?.id===room.id&&(view.room.board?.version??0)>version){propagation.push(performance.now()-started);peer.off('session',listener);resolve()}};peer.on('session',listener)});
   const ack=await f.command(seat,{type:'game.action',roomId:room.id,version,actionId:randomUUID(),action:{type:'kelime.answer',text:answer.text}});if(!ack.ok)throw Error(ack.error);await seen;
  }));
  const directory=await mkdtemp(join(tmpdir(),'bimasa-isolated-file-')),fileTimings:number[]=[];
  let fileRecovery=false;
  try {
   const file=join(directory,'synthetic-state.json'),adapter=new Store(file,f.snapshot());
   for(let i=0;i<25;i++){adapter.data.analytics.push({name:'synthetic_file_benchmark',time:i});const start=performance.now();await adapter.save();fileTimings.push(performance.now()-start);}
   const recovered=new Store(file);fileRecovery=recovered.data.rooms.map(r=>r.id).join(',')===f.snapshot()!.rooms.map(r=>r.id).join(',');
   if(!fileRecovery)throw Error('Synthetic file recovery mismatch');
  }finally{await rm(directory,{recursive:true,force:true})}
  results.push({atomicFileAdapterSaveMs:summary(fileTimings),atomicFileLogicalRecovery:fileRecovery,simulatedWriteDelayMs:writeDelay,concurrentRooms:2,clients:6,queueWaitMs:summary(f.wait),fixturePersistMs:summary(f.persist),snapshotBytes:summary(f.bytes),opponentPropagationMs:summary(propagation),eventLoopDelayMs:{p50:lag.percentile(50)/1e6,p95:lag.percentile(95)/1e6,p99:lag.percentile(99)/1e6}});
 }finally{lag.disable();await f.close()}
}
const report={scope:'Isolated Socket.IO + Rooms fixture, JSON serialization and simulated storage; NOT production app/PostgreSQL/device measurements.',results};if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
