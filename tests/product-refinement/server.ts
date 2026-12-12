import {activityView} from '../../apps/server/src/retention';
import {makeShape} from '../../packages/game-cizgi/src/drawing';
/** Loopback-only synthetic room transport. Uses the normal web main.tsx/App and real components.
 * No production server, authentication, accounts, database, or external service is mounted. */
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {createServer as createViteServer} from 'vite';
import {Server} from 'socket.io';
import {Store} from '../../apps/server/src/store';
import {SocialRooms} from '../../apps/server/src/social';
import {gameDriver} from '../../apps/server/src/game-room';
import {cizgi,type CizgiState} from '../../packages/game-cizgi/src';
import {okey,createOkeyTiles,type OkeyState} from '../../packages/game-okey/src';
import {renk} from '../../packages/game-renk/src';
import {goygoyFixture} from '../goygoy-fixture';
import type {GoygoyState} from '../../packages/game-goygoy/src';
import type {GameAction,GameId} from '../../packages/shared/src';
import {commandSchema} from '../../apps/server/src/protocol';
import {registerPublicContent} from '../../apps/server/src/public-content';
import Fastify from 'fastify';
const port=Number(process.env.BIMASA_REFINEMENT_PORT??43212),root=resolve('apps/web');
const vite=await createViteServer({root,configFile:resolve(root,'vite.config.ts'),server:{middlewareMode:true,proxy:{},hmr:{port:port+1000}}});
const guide=Fastify();registerPublicContent(guide,`http://127.0.0.1:${port}`,{cizgi:true,kelime:false});await guide.ready();
const ids=Array.from({length:10},()=>randomUUID());let store:Store,rooms:SocialRooms,offset=0,features={cizgi:true,kelime:false};
const now=()=>Date.now()+offset;
function act(seat:number,action:GameAction){const room=rooms.roomFor(ids[seat])!;rooms.command(ids[seat],{type:'game.action',roomId:room.id,version:room.match!.version,actionId:randomUUID(),action})}
function submit(seat:number){const room=rooms.roomFor(ids[seat])!,state=room.match!.state as CizgiState;act(seat,state.step%2?{type:'cizgi.drawing',step:state.step,drawing:{strokes:[makeShape('circle',[.2,.15],[.7,.95],'#FFD54F',5,true),makeShape('triangle',[.22,.05],[.38,.4],'#FF7597',5,true),makeShape('triangle',[.54,.05],[.7,.4],'#FF7597',5,true),{color:'#243c32',tool:'pencil',size:7,points:[[.2,.75],[.22,.4],[.35,.2],[.5,.35],[.65,.2],[.78,.4],[.8,.75],[.2,.75]]},{color:'#c03b45',tool:'pencil',size:10,points:[[.4,.5],[.42,.5]]},{color:'#c03b45',tool:'pencil',size:10,points:[[.6,.5],[.62,.5]]},{color:'#243c32',tool:'pencil',size:5,points:[[.4,.65],[.5,.7],[.6,.65]]}]}}:{type:'cizgi.text',text:state.step===0?'Bir kedi Ay’da çay içiyor.':'Uzay kedisi çay bahçesi açmış.',step:state.step})}
function hostOkey(state:OkeyState){const host=state.config.players[0],dealer=state.config.players[state.turn];[state.hands[host],state.hands[dealer]]=[state.hands[dealer],state.hands[host]];state.turn=0;}
function setup(game:GameId='cizgi',stage='draw',count=5){
 offset=0;store=new Store();rooms=new SocialRooms(store,now,60000,{cizgi:gameDriver(cizgi),okey:gameDriver(okey),renk:gameDriver(renk),goygoy:gameDriver(goygoyFixture)});
 const n=game==='okey'?4:count;
 for(let i=0;i<n;i++){store.data.profiles[ids[i]]={id:ids[i],nickname:['Sentetik Ada','Sentetik Deniz','Sentetik Ekin','Sentetik Can','Sentetik Mavi','Sentetik Ay','Sentetik Gül','Sentetik Cem','Sentetik Ela','Sentetik Ali'][i],avatar:(['owl','panda','fox','cat','bear'] as const)[i%5],language:'tr'};rooms.connect(ids[i])}
 for(const id of ids.slice(0,n)){
  (store.data.profileDetails??={})[id]={bio:'Oyun bahane, sohbet şahane.',interests:['Çizim','Masa oyunları'],preferredLanguages:['tr'],favorites:['cizgi','okey'],tone:'forest',banner:'coast',share:true};
  (store.data.statistics??={})[id]={cizgi:{played:7,wins:0},renk:{played:12,wins:5,losses:7},kelime:{played:3,wins:1,losses:2}};
 }
 if(stage==='landing')return;
 if(stage==='practice'){rooms.command(ids[0],{type:'room.practice',game:'okey',mode:'classic',chat:false,language:'tr',beginner:true});hostOkey(rooms.roomFor(ids[0])!.match!.state as OkeyState);return;}
 rooms.command(ids[0],{type:'room.create',game,mode:'classic',capacity:n,chat:true,language:'tr',...(game==='okey'&&{beginner:true})});const room=rooms.roomFor(ids[0])!;
 for(const id of ids.slice(1,n))rooms.command(id,{type:'room.join',code:room.code!});rooms.command(ids[0],{type:'room.start'});for(const id of ids.slice(0,n))rooms.command(id,{type:'room.ready'});
 if(game==='okey')hostOkey(room.match!.state as OkeyState);
 if(game==='cizgi'){
  const target=stage==='write'?0:stage==='draw'?1:stage==='guess'?2:n;
  while((room.match!.state as CizgiState).step<target)for(let i=0;i<n;i++)submit(i);
 }
 if(game==='goygoy'){
  for(let i=0;i<n;i++)act(i,{type:'goygoy.submit',card:(room.match!.state as GoygoyState).hands[ids[i]][0]});
  const state=room.match!.state as GoygoyState;
  for(let i=0;i<n;i++)act(i,{type:'goygoy.favorite',entry:state.entries.find(e=>e.owner!==ids[i])!.id});
 }
 room.messages.push({id:randomUUID(),author:store.data.profiles[ids[1]],text:'Bu hikâye nereye gidiyor? 👀',time:now(),reactions:{}});
}
const http=createServer(async(req,res)=>{
 const url=new URL(req.url!,'http://127.0.0.1');const seat=Number(/fixtureSeat=(\d+)/.exec(req.headers.cookie??'')?.[1]??0);
 const json=(data:unknown,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Robots-Tag':'noindex'});res.end(JSON.stringify(data))};
 try{
 if(url.pathname.startsWith('/api/cizgi/')){const parts=url.pathname.split('/');try{return json(rooms.cizgiDrawing(ids[seat],parts[3],parts[4],Number(parts[5]),Number(parts[6]),url.searchParams.get('export')==='1'))}catch{return json({error:'not_found'},404)}}
 if(url.pathname==='/api/activity')return json(activityView(store.data,now(),ids[seat]));
 if(url.pathname==='/api/config')return json({authMode:'local',features, beta:{feedback:false}});
 if(url.pathname.startsWith('/api/profile/'))return json(rooms.profileView(ids[seat],url.pathname.endsWith('/me')?ids[seat]:url.pathname.split('/').at(-1)!));
 if(url.pathname==='/api/public-profile/settings')return json({username:'sentetik_ada',visible:false});
 if(url.pathname==='/api/push')return json({publicKey:null,preferences:{enabled:false,follows:false,invites:false,activity:false,quietStart:22,quietEnd:8,timeZone:'Asia/Baku'}});
 if(url.pathname==='/__fixture/profile'){store.data.statistics![ids[seat]]=url.searchParams.get('kind')==='empty'?{}:{cizgi:{played:7,wins:0}};publish();return json({ok:true})}
 if(url.pathname==='/api/session')return json({authMode:'local',profile:store.data.profiles[ids[seat]]});
 if(url.pathname==='/api/visit')return json({ok:true});
 if(url.pathname==='/api/presence')return json({online:5,tables:[],goygoyDeckSize:300});
 if(url.pathname==='/__fixture/view')return json(rooms.session(ids[seat]));
 if(url.pathname==='/__fixture/setup'){const game=url.searchParams.get('game')??'cizgi';if(!['cizgi','okey','renk','goygoy'].includes(game))throw Error('fixture_game');features={cizgi:url.searchParams.get('release')!=='off',kelime:false};setup(game as GameId,url.searchParams.get('stage')??'draw',Number(url.searchParams.get('count')??5));publish();return json({ok:true})}
 if(url.pathname==='/__fixture/okey-rematch'){
  const room=rooms.roomFor(ids[0])!,state=room.match!.state as OkeyState,tiles=createOkeyTiles();
  const take=(color:string,number:number,copy=0)=>tiles.filter(t=>t.color===color&&t.number===number)[copy];
  const pairs=(['red','yellow'] as const).flatMap((color,index)=>(index?[8,10,12]:[1,2,3,6]).flatMap(n=>[take(color,n),take(color,n,1)]));
  state.indicator=take('red',4) as OkeyState['indicator'];state.turn=0;state.stage='discard';state.hands[ids[0]]=[...pairs,take('red',5)];state.indicatorEligible=[];
  act(0,{type:'finish',id:take('red',5).id});
  for(const p of room.players.filter(p=>!p.bot))rooms.command(p.id,{type:'room.next'});
  for(const p of room.players.filter(p=>!p.bot))rooms.command(p.id,{type:'room.rematch'});
  hostOkey(room.match!.state as OkeyState);publish();return json({ok:true});
 }
 if(url.pathname==='/__fixture/submit'){submit(Number(url.searchParams.get('seat')??1));publish();return json({ok:true})}
 if(url.pathname==='/__fixture/aftergame'){const count=rooms.roomFor(ids[0])!.players.length;for(let i=0;i<count;i++)act(i,{type:'cizgi.revealReady',ready:true});publish();return json({ok:true})}
 if(url.pathname==='/__fixture/consent'){for(let i=0;i<rooms.roomFor(ids[0])!.players.length;i++)act(i,{type:'cizgi.consent',allowed:true});publish();return json({ok:true})}
 if(url.pathname==='/__fixture/finish'){const room=rooms.roomFor(ids[0])!;while((room.match!.state as CizgiState).step<room.players.length)for(let i=0;i<room.players.length;i++)submit(i);publish();return json({ok:true})}
 if(url.pathname==='/__fixture/advance'){offset+=Number(url.searchParams.get('ms')??1000);rooms.tick();publish();return json({ok:true})}
 if(url.pathname.startsWith('/oyunlar')||['/nasil-oynanir','/topluluk','/robots.txt','/sitemap.xml'].includes(url.pathname)){const result=await guide.inject(req.url!);res.writeHead(result.statusCode,result.headers);res.end(result.body);return}
 if(url.pathname.startsWith('/api/'))return json({error:'synthetic_fixture_no_service'},404);
 vite.middlewares(req,res,()=>{res.statusCode=404;res.end('Not found')});
 }catch(error){json({error:error instanceof Error?error.message:'fixture'},400)}
});
const io=new Server(http,{maxHttpBufferSize:64000});
function publish(){for(const socket of io.sockets.sockets.values()){const i=Number(/fixtureSeat=(\d+)/.exec(socket.handshake.headers.cookie??'')?.[1]??0);if(store.data.profiles[ids[i]])socket.emit('session',rooms.session(ids[i]))}}
let queue=Promise.resolve();
io.on('connection',socket=>{const seat=Number(/fixtureSeat=(\d+)/.exec(socket.handshake.headers.cookie??'')?.[1]??0),id=ids[seat];rooms.connect(id);socket.emit('session',rooms.session(id));socket.on('clock',ack=>ack(now()));socket.on('command',(input,ack)=>{queue=queue.then(()=>{try{rooms.command(id,commandSchema.parse(input));JSON.stringify({...store.data,rooms:[...rooms.rooms.values()]});publish();ack({ok:true})}catch(error){ack({ok:false,error:error instanceof Error?error.message:'fixture'})}})});socket.on('disconnect',()=>rooms.disconnect(id))});
setup();await new Promise<void>(r=>http.listen(port,'127.0.0.1',r));console.log(`Synthetic normal-entry fixture: http://127.0.0.1:${port}`);
const timer=setInterval(()=>{if(rooms.tick())publish()},500);
async function close(){clearInterval(timer);await io.close();http.close();await vite.close();await guide.close()}
process.on('SIGTERM',()=>void close());process.on('SIGINT',()=>void close());
