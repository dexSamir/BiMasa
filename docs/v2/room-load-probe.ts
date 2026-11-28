import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { setTimeout as pause } from 'node:timers/promises';
import { io, type Socket } from 'socket.io-client';
import { createServer } from '../../apps/server/src/server';
import type { Ack, Command, GameAction, RenkView, SessionView } from '../../packages/shared/src/index';

const rooms = Number(process.argv[2] ?? 10);
const duration = Number(process.argv[3] ?? 20);
if (![10, 25, 50, 100].includes(rooms) || !Number.isFinite(duration) || duration < 5 || duration > 180) {
  throw new Error('Usage: npx tsx docs/v2/room-load-probe.ts <10|25|50|100> <5–180 seconds>');
}

type Events = { session: (view: SessionView) => void };
type Commands = { command: (command: Command, ack: (response: Ack) => void) => void };
type Metrics = {acks:number[]; moves:number[]; persist:number[]; queue:number[]; bytes:number; depth:number; errors:number};
const metrics:Metrics = {acks:[],moves:[],persist:[],queue:[],bytes:0,depth:0,errors:0};
let measuring = false;

class Client {
  readonly socket: Socket<Events, Commands>;
  view?: SessionView;

  constructor(origin: string, readonly cookie: string) {
    this.socket = io(origin, {transports:['websocket'],forceNew:true,autoConnect:false,
      extraHeaders:{cookie},reconnection:false, timeout:4_000});
    this.socket.on('session', view => {
      this.view = view;
      if (measuring) metrics.bytes += Buffer.byteLength(JSON.stringify(view));
    });
  }

  async wait(check: (view:SessionView) => boolean) {
    if (this.view && check(this.view)) return this.view;
    return new Promise<SessionView>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.socket.off('session', callback);
        reject(new Error('session update timed out'));
      }, 6_000);
      const callback = (view:SessionView) => {
        if (!check(view)) return;
        clearTimeout(timeout);
        this.socket.off('session',callback);
        resolve(view);
      };
      this.socket.on('session',callback);
    });
  }

  async connect() {
    this.view = undefined;
    const initial = this.wait(() => true);
    this.socket.connect();
    await initial;
  }

  async command(command:Command) {
    const start = performance.now();
    const ack = await this.socket.timeout(6_000).emitWithAck('command',command);
    if (measuring && command.type === 'game.action') metrics.acks.push(performance.now()-start);
    if (!ack.ok) throw new Error(ack.error);
  }
}

function move(board:RenkView):GameAction {
  if (board.legal.includes('chooseColor')) return {type:'chooseColor',color:'red'};
  if (board.legal.includes('accept')) return {type:'accept'};
  if (board.playable.length) {
    const card = board.hand.find(card => card.id === board.playable[0])!;
    return {type:'play',id:card.id,color:card.color || 'red',declare:true};
  }
  return {type:board.legal.includes('pass') ? 'pass' : 'draw'};
}

const directory = await mkdtemp(join(tmpdir(),'bimasa-load-'));
const clock = monitorEventLoopDelay({resolution:10});
const app = await createServer({secret:randomUUID()+randomUUID(),storePath:join(directory,'state.json'),
  observe: ({kind,ms,depth}) => { if (measuring) { metrics[kind].push(ms); metrics.depth=Math.max(metrics.depth,depth); } },
});
const origin = await app.listen({host:'127.0.0.1',port:0});
const clients:Client[] = [];
let connects = 0;
let reconnects = 0;
let replacements = 0;

function distribution(values:number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a,b) => a-b);
  const percentile = (n:number) => +sorted[Math.min(sorted.length-1, Math.ceil(n*sorted.length)-1)]!.toFixed(2);
  return {p50:percentile(.5),p95:percentile(.95),p99:percentile(.99),n:sorted.length};
}

try {
  for (let index=0;index<rooms*4;index++) {
    const response = await app.inject({method:'POST',url:'/api/guest',payload:{adult:true},
      remoteAddress:`192.0.${Math.floor(index/200)+2}.${index%200+1}`});
    if (response.statusCode !== 200) throw new Error(`fixture signup failed ${response.statusCode}`);
    const set=response.cookies[0]!;
    clients.push(new Client(origin,`${set.name}=${set.value}`));
  }
  for (let start=0;start<clients.length;start+=20) {
    await Promise.all(clients.slice(start,start+20).map(client=>client.connect()));
  }
  const groups = Array.from({length:rooms},(_,i)=>clients.slice(i*4,i*4+4));
  async function seat(group:Client[]) {
    const host=group[0]!;
    await host.command({type:'room.create',game:'renk',mode:'classic',language:'tr',chat:false,length:'quick'});
    const code=host.view!.room!.code!;
    for (const client of group.slice(1)) await client.command({type:'room.join',code});
    await host.command({type:'room.start'});
    await Promise.all(group.map(client=>client.wait(view=>view.room?.status === 'ready')));
    for (const client of group) await client.command({type:'room.ready'});
    await Promise.all(group.map(client=>client.wait(view=>view.room?.board?.kind === 'renk')));
  }
  for (const group of groups) await seat(group);
  const heap = {start:process.memoryUsage().heapUsed,end:0,peak:0};
  heap.peak=heap.start;
  const cpuStart=process.cpuUsage();
  const start=performance.now();
  const end=start+duration*1000;
  clock.enable();
  measuring=true;
  const sampler=setInterval(() => {heap.peak=Math.max(heap.peak,process.memoryUsage().heapUsed);},250);
  try {
    await Promise.all(groups.map(async (group,index)=>{
      await pause((index%20)*10);
      let steps=0;
      while(performance.now()<end) {
        try {
          const pivot=group[0]!;
          const room=pivot.view?.room;
          const board=room?.board;
          if (!room || !board || board.kind!=='renk') throw new Error('missing board');
          if (room.status==='aftergame') {
            for (const client of group) await client.command({type:'room.rematch'});
            await Promise.all(group.map(client=>client.wait(view=>(view.room?.board?.version??0)>board.version)));
          } else {
            const actor=group.find(client=>client.view?.profile.id===board.turn)!;
            const actorView=await actor.wait(view=>view.room?.board?.version===board.version);
            const active=actorView.room!.board as RenkView;
            const issued=performance.now();
            const receipt=group.find(client=>client!==actor)!.wait(view=>(view.room?.board?.version??0)>active.version)
              .then(()=>metrics.moves.push(performance.now()-issued));
            await Promise.all([receipt,actor.command({
              type:'game.action',roomId:room.id,actionId:randomUUID(),version:active.version,action:move(active),
            })]);
          }
          steps++;
          if (steps % 12===0) {
            const follower=group[0]!;
            const version=follower.view!.room!.board!.version;
            const hand = follower.view!.room!.board!.hand.map(item=>item.id).join(',');

            connects++;
            follower.socket.disconnect();
            await pause(80);
            await follower.connect();
            const restored=await follower.wait(view=>view.room?.id===room.id && (view.room.board?.version??0)===version);
            if (restored.room?.board?.hand.map(item=>item.id).join(',') === hand) reconnects++;
            else throw new Error('private hand differs after reconnect');
          }
          if (steps % 80===0) {
            for (const client of group) await client.command({type:'room.leave'});
            await seat(group);
            replacements++;

          }
        } catch(error) {
          metrics.errors++;
          if (metrics.errors<=5) console.error(error);
          await pause(100);
        }
        await pause(355);
      }
    }));
  } finally { clearInterval(sampler); }
  measuring=false;
  const elapsed = (performance.now()-start)/1000;
  const cpu=process.cpuUsage(cpuStart);
  heap.end=process.memoryUsage().heapUsed;
  clock.disable();
  console.log(JSON.stringify({rooms,connections:clients.length,seconds:+elapsed.toFixed(2),ackMs:distribution(metrics.acks),
    peerUpdateMs:distribution(metrics.moves),queueMs:distribution(metrics.queue),persistMs:distribution(metrics.persist),
    maxQueueDepth:metrics.depth,eventLoopP95Ms:+(clock.percentile(95)/1e6).toFixed(2),
    eventLoopP99Ms:+(clock.percentile(99)/1e6).toFixed(2),cpuOneCorePct:+(((cpu.user+cpu.system)/1e4)/elapsed).toFixed(1),
    heapMiB:Object.fromEntries(Object.entries(heap).map(([key,value])=>[key,+(value/1048576).toFixed(2)])),
    reconnects, reconnectAttempts:connects, roomReplacements:replacements, errors:metrics.errors,
    jsonBytesPerRoomSecond:Math.round(metrics.bytes/rooms/elapsed),
  }));
} finally {
  for (const client of clients) client.socket.disconnect();
  await app.close();
  await rm(directory,{recursive:true,force:true});
}
