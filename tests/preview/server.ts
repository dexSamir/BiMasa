/** Loopback-only, account-free product-component harness. Never mounts the application server/authentication. */
import {createServer as createHttpServer} from 'node:http';
import {createServer as createViteServer} from 'vite';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {Store} from '../../apps/server/src/store';
import {SocialRooms} from '../../apps/server/src/social';
import {gameDriver} from '../../apps/server/src/game-room';
import {renk} from '../../packages/game-renk/src';
import {okey} from '../../packages/game-okey/src';
import {kelime} from '../../packages/game-kelime/src';
import {goygoyFixture} from '../goygoy-fixture';
import {commandSchema} from '../../apps/server/src/protocol';
import type {GameId,GoygoyAction} from '../../packages/shared/src';
import type {GoygoyState} from '../../packages/game-goygoy/src';
import {registerPublicContent} from '../../apps/server/src/public-content';
import Fastify from 'fastify';
const root=resolve('apps/web'),port=Number(process.env.BIMASA_PREVIEW_PORT??43210);
const guide=Fastify();registerPublicContent(guide,`http://127.0.0.1:${port}`);await guide.ready();
const vite=await createViteServer({configFile:resolve('apps/web/vite.config.ts'),root,server:{middlewareMode:true,proxy:{}},plugins:[{name:'synthetic-preview-entry',enforce:'pre',transform(_code,id){if(id===resolve(root,'src/main.tsx'))return `import '/@fs/${resolve('tests/preview/main.tsx')}'`;}}]});
let store:Store,rooms:SocialRooms,ids:string[],now=Date.now(),offsetMs=0,generation=0;
function setup(game:GameId='okey',stage='playing'){
 generation++;store=new Store();rooms=new SocialRooms(store,()=>now,60000,{renk:gameDriver(renk),okey:gameDriver(okey),kelime:gameDriver(kelime),goygoy:gameDriver(goygoyFixture)});
 ids=Array.from({length:game==='okey'?4:3},()=>randomUUID());
 for(let i=0;i<ids.length;i++){
  const id=ids[i];store.data.profiles[id]={id,nickname:['Sentetik Ada','Sentetik Deniz','Sentetik Ekin','Sentetik Can'][i],avatar:i%2?'panda':'owl',language:'tr'};
  (store.data.profileDetails??={})[id]={bio:'Yalnızca sentetik önizleme',interests:[],preferredLanguages:[],favorites:['okey','goygoy'],tone:'forest',share:true};
  (store.data.statistics??={})[id]={renk:{played:12,wins:5,draws:1,losses:6},okey:{played:8,wins:4,draws:0,losses:4}};
  rooms.connect(id);
 }
 rooms.command(ids[0],{type:'room.create',game,mode:'classic',capacity:ids.length,length:'quick',beginner:game==='renk'||game==='okey',chat:true,challenges:false,language:'tr',...(game==='kelime'&&{kelime:{mode:'party',lives:2,turnSeconds:20,difficulty:'mixed'}})});
 const room=rooms.roomFor(ids[0])!;
 for(const id of ids.slice(1))rooms.command(id,{type:'room.join',code:room.code!});
 rooms.command(ids[0],{type:'room.start'});
 if(stage!=='ready')for(const id of ids)rooms.command(id,{type:'room.ready'});
 if(game==='goygoy' && stage==='final'){
  (room.match!.state as GoygoyState).rounds=1;
  for(const id of ids)act(id,{type:'goygoy.submit',card:(room.match!.state as GoygoyState).hands[id][0]});
  for(let i=0;i<ids.length;i++)act(ids[i],{type:'goygoy.favorite',entry:(room.match!.state as GoygoyState).entries.find(e=>e.owner===ids[(i+1)%ids.length])!.id});
 }
 for(const [i,text] of ['Bir el daha?','Rövanş?','İyi oyun! 👏','Bu mesaj birden fazla satıra yayıldığında da menü küçük kalır.'].entries()) {now+=600;offsetMs+=600;rooms.command(ids[i%2],{type:'chat.send',text});}
 return room;
}
function act(id:string,action:GoygoyAction){const room=rooms.roomFor(id)!;rooms.command(id,{type:'game.action',roomId:room.id,version:room.match!.version,actionId:randomUUID(),action})}
setup();
const server=createHttpServer(async(req,res)=>{
 const url=new URL(req.url!,'http://127.0.0.1');
 const json=(value:unknown,code=200)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store','X-Robots-Tag':'noindex'});res.end(JSON.stringify(value))};
 try{
  if(url.pathname.startsWith('/goygoy/memes/')) {
   // Original geometric reaction placeholders; no private service images or catalog delivery.
   const n=[...url.pathname].reduce((sum,c)=>sum+c.charCodeAt(0),0)%3;
   const colors=['#b8d89d','#d7c69b','#9ec7c7'];
   res.writeHead(200,{'Content-Type':'image/svg+xml','Cache-Control':'no-store'});
   res.end(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 260"><rect width="240" height="260" fill="${colors[n]}"/><circle cx="120" cy="112" r="74" fill="#f6efda"/><path d="M72 ${n===0?76:68}l28 8m40 0l28 -8" fill="none" stroke="#263d32" stroke-width="8" stroke-linecap="round"/><circle cx="91" cy="105" r="7" fill="#263d32"/><circle cx="149" cy="105" r="7" fill="#263d32"/><path d="${['M84 139q36 30 72 0','M87 151q33 -22 66 0','M100 144h40'][n]}" fill="none" stroke="#263d32" stroke-width="7" stroke-linecap="round"/><text x="120" y="223" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#263d32">Sentetik tepki ${n+1}</text></svg>`);return;
  }
  if(url.pathname==='/api/config')return json({features:{kelimeParty:false}});
  if(url.pathname==='/__preview/view')return json({generation,serverNow:now,session:rooms.session(ids[Number(url.searchParams.get('seat')??0)]??ids[0])});
  if(url.pathname.startsWith('/api/profile/'))return json(rooms.profileView(ids[0],url.pathname.split('/').at(-1)!));
  if(url.pathname==='/__preview/setup') {const game=url.searchParams.get('game');if(!['renk','okey','goygoy','kelime'].includes(game??''))return json({error:'game'},400);setup(game as GameId,url.searchParams.get('stage')??'playing');return json({ok:true})}
  if(url.pathname==='/__preview/advance') {offsetMs+=Number(url.searchParams.get('ms')??1000);now=Date.now()+offsetMs;rooms.tick();return json({ok:true})}
  if(url.pathname==='/__preview/command'&&req.method==='POST'){
   let body='';for await(const chunk of req){body+=chunk;if(body.length>16384)throw Error('body')}
   rooms.command(ids[Number(url.searchParams.get('seat')??0)]??ids[0],commandSchema.parse(JSON.parse(body)));return json({ok:true});
  }
  if(url.pathname.startsWith('/oyunlar')||['/robots.txt','/sitemap.xml','/nasil-oynanir','/topluluk'].includes(url.pathname)){const result=await guide.inject(req.url!);res.writeHead(result.statusCode,result.headers);res.end(result.body);return;}
  vite.middlewares(req,res,()=>{res.statusCode=404;res.end('Not found')});
 }catch(error){json({ok:false,error:error instanceof Error?error.message:'fixture'},400)}
});
await new Promise<void>(resolve=>server.listen(port,'127.0.0.1',resolve));
console.log(`Synthetic playable preview: http://127.0.0.1:${port}`);
const timer=setInterval(()=>{now=Date.now()+offsetMs;rooms.tick()},500);
async function close(){clearInterval(timer);server.close();await vite.close();await guide.close()}
process.once('SIGTERM',()=>void close());process.once('SIGINT',()=>void close());
