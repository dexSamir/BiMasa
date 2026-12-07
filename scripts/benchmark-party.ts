import {randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {io} from 'socket.io-client';
import {createServer} from '../apps/server/src/server';
import type {SocialData} from '../apps/server/src/store';
import type {PerformanceSample} from '../apps/server/src/performance-metrics';
import {allKelimeQuestions as kelimeQuestions} from '../packages/game-kelime/src/curated';
import type {KelimeState} from '../packages/game-kelime/src/index';
import type {Ack,Command,SessionView} from '../packages/shared/src/index';

function summary(values:number[]) {
  const sorted=[...values].sort((a,b)=>a-b);
  const p=(n:number)=>Number((sorted[Math.max(0,Math.ceil(sorted.length*n)-1)]??0).toFixed(3));
  return {count:values.length,p50:p(.5),p95:p(.95),p99:p(.99)};
}
const mode=process.env.BIMASA_BENCH_MODE==='classic'?'classic':'party';
async function benchmark(databaseDelayMs:number) {
  let snapshot:SocialData|undefined,recording=false;
  const samples:PerformanceSample[]=[],propagation:number[]=[];
  const app=await createServer({secret:'synthetic-benchmark-secret-at-least-32-characters',observe:sample=>{if(recording)samples.push(sample)},database:{load:async()=>undefined,save:async data=>{const serializing=performance.now();const encoded=JSON.stringify(data);if(recording)samples.push({kind:'serialize',ms:performance.now()-serializing});const writing=performance.now();await delay(databaseDelayMs);snapshot=JSON.parse(encoded) as SocialData;if(recording)samples.push({kind:'database',ms:performance.now()-writing})},close:async()=>{}}});
  const url=await app.listen({host:'127.0.0.1',port:0});
  const peers:Array<{id:string;socket:ReturnType<typeof io>;view?:SessionView}>=[];
  async function command(peer:typeof peers[number],command:Command) {const ack=await peer.socket.timeout(5000).emitWithAck('command',command) as Ack;if(!ack.ok)throw Error(ack.error);}
  try {
    for(let index=0;index<6;index++) {
      const response=await app.inject({method:'POST',url:'/api/guest',payload:{adult:true},remoteAddress:`198.18.0.${index+1}`});
      const socket=io(url,{transports:['websocket'],extraHeaders:{cookie:`bimasa_session=${response.cookies[0]!.value}`},autoConnect:false});
      const peer={id:response.json().profile.id as string,socket,view:undefined as SessionView|undefined};peers.push(peer);
      await new Promise<void>((resolve,reject)=>{socket.on('session',(view:SessionView)=>{peer.view=view;resolve()});socket.on('connect_error',reject);socket.connect()});
    }
    const roomIds:string[]=[];
    for(const group of [peers.slice(0,3),peers.slice(3)]) {
      const host=group[0]!;
      await command(host,{type:'room.create',game:'kelime',mode:'trio',capacity:3,chat:true,language:'tr',kelime:{...(mode==='party'&&{mode}),lives:2,turnSeconds:20,difficulty:'mixed'}});
      const room=snapshot!.rooms.find(r=>r.host===host.id)!;roomIds.push(room.id);
      for(const peer of group.slice(1))await command(peer,{type:'room.join',code:room.code!});
      await command(host,{type:'room.start'});for(const peer of group)await command(peer,{type:'room.ready'});
    }
    let lobbyPassesOnOrdinaryActions=0;
    for(let round=0;round<5;round++) {
      for(let turn=0;turn<6;turn++) {
        const before=samples.filter(s=>s.kind==='lobby').length;
        recording=true;
        await Promise.all(roomIds.map(async id=>{
          const room=snapshot!.rooms.find(r=>r.id===id)!,state=room.match!.state as KelimeState;
          const peer=peers.find(p=>p.id===state.turn)!;
          const answer=kelimeQuestions.find(q=>q.id===state.questionId)!.answers.find(a=>!state.used.some(u=>u.id===a.id))!;
          const actionId=randomUUID();
          const sent=performance.now();
          const opponent=peers.find(p=>p.id!==peer.id&&p.view?.room?.id===id)!;
          const observed=new Promise<void>((resolve,reject)=>{
            const timer=setTimeout(()=>{opponent.socket.off('session',handle);reject(Error('Propagation timeout'))},5000);
            function handle(view:SessionView) {if(view.room?.board?.move?.actionId===actionId){clearTimeout(timer);opponent.socket.off('session',handle);propagation.push(performance.now()-sent);resolve();}}
            opponent.socket.on('session',handle);
          });
          await command(peer,{type:'game.action',roomId:id,version:room.match!.version,actionId,action:{type:'kelime.answer',text:answer.text}});
          await observed;
        }));
        recording=false;
        if(!(round===4&&turn===5))lobbyPassesOnOrdinaryActions+=samples.filter(s=>s.kind==='lobby').length-before;
      }
      if(mode==='party'&&round<4)for(const id of roomIds){const room=snapshot!.rooms.find(r=>r.id===id)!;await command(peers.find(p=>p.id===room.host)!,{type:'room.next'});}
    }
    const kinds=[...new Set(samples.map(s=>s.kind))];
    return {mode,databaseDelayMs,rooms:2,players:6,actions:60,opponentPropagationMs:summary(propagation),timingsMs:Object.fromEntries(kinds.map(kind=>[kind,summary(samples.filter(s=>s.kind===kind).map(s=>s.ms))])),lobbyPassesOnOrdinaryActions};
  } finally {for(const peer of peers)peer.socket.disconnect();await app.close();}
}
const results=[];
for(const latency of [0,25,80])results.push(await benchmark(latency));
const output={environment:'local loopback, in-memory snapshots, simulated database delay; not production',results};
if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(output,null,2)+'\n');
console.info(JSON.stringify(output,null,2));
