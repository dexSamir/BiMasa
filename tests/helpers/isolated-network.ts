/** Account-free transport fixture, NOT the application authentication/server stack. */
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {Server} from 'socket.io';
import {io,type Socket} from 'socket.io-client';
import {setTimeout as delay} from 'node:timers/promises';
import {Store,type SocialData} from '../../apps/server/src/store';
import {SocialRooms} from '../../apps/server/src/social';
import {gameDriver} from '../../apps/server/src/game-room';
import {kelime} from '../../packages/game-kelime/src/index';
import {goygoy} from '../../packages/game-goygoy/src/index';
import {commandSchema} from '../../apps/server/src/protocol';
import type {Ack,Command,SessionView} from '../../packages/shared/src/index';
export async function isolatedNetwork(players=4,writeDelay=0){
 const http=createServer(),transport=new Server(http,{transports:['websocket']}),store=new Store();let now=100_000;
 const rooms=new SocialRooms(store,()=>now,60000,{kelime:gameDriver(kelime),goygoy:gameDriver(goygoy)});
 const ids:string[]=Array.from({length:players},(_,i)=>{const id=randomUUID();store.data.profiles[id]={id,nickname:`Fixture ${i}`,avatar:'owl',language:'en'};return id});
 let queue=Promise.resolve(),snapshot:SocialData|undefined;const wait:number[]=[],persist:number[]=[],bytes:number[]=[],clients:Socket[]=[],views=new Map<number,SessionView>();
 transport.on('connection',socket=>{
  const seat=Number(socket.handshake.auth.seat),id=ids[seat];if(!id){socket.disconnect();return;}
  rooms.connect(id);socket.emit('session',rooms.session(id));
  socket.on('command',(input:unknown,ack:(value:Ack)=>void)=>{
   const entered=performance.now();queue=queue.then(async()=>{
    wait.push(performance.now()-entered);
    try{const command=commandSchema.parse(input);rooms.command(id,command);const writing=performance.now();
     const encoded=JSON.stringify({...store.data,rooms:[...rooms.rooms.values()]});bytes.push(Buffer.byteLength(encoded));
     if(writeDelay)await delay(writeDelay);snapshot=JSON.parse(encoded) as SocialData;persist.push(performance.now()-writing);
     for(const peer of transport.sockets.sockets.values()){const target=ids[Number(peer.handshake.auth.seat)];if(target)peer.emit('session',rooms.session(target));}
     ack({ok:true});
    }catch(e){ack({ok:false,error:e instanceof Error?e.message:'fixture_error'});}
   });
  });
  socket.on('disconnect',()=>rooms.disconnect(id));
 });
 await new Promise<void>(resolve=>http.listen(0,'127.0.0.1',resolve));const address=http.address();if(!address||typeof address==='string')throw Error('fixture address');const port=address.port;
 async function connect(seat:number){
  const client=io(`http://127.0.0.1:${port}`,{transports:['websocket'],auth:{seat},forceNew:true,autoConnect:false});clients[seat]=client;
  await new Promise<void>((resolve,reject)=>{client.on('session',(view:SessionView)=>{views.set(seat,view);resolve()});client.once('connect_error',reject);client.connect()});return client;
 }
 for(let i=0;i<players;i++)await connect(i);
 const command=async(seat:number,value:Command)=>await clients[seat]!.timeout(3000).emitWithAck('command',value) as Ack;
 return {ids,rooms,store,clients,views,command,connect,wait,persist,bytes,snapshot:()=>snapshot,advance:(ms:number)=>{now+=ms;rooms.tick()},flush:()=>queue,close:async()=>{clients.forEach(c=>c.disconnect());await queue;await new Promise<void>(resolve=>transport.close(()=>resolve()));}};
}
