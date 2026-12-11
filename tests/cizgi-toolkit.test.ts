import {randomUUID} from 'node:crypto';
import Fastify from 'fastify';
import {describe,it,expect,vi} from 'vitest';
import {drawingSchema,drawingLimits,drawingPointCount,makeShape,renderDrawing,shapeTools} from '../packages/game-cizgi/src/drawing';
import {cizgi,type CizgiState} from '../packages/game-cizgi/src';
import {Store} from '../apps/server/src/store';
import {SocialRooms} from '../apps/server/src/social';
import {gameDriver} from '../apps/server/src/game-room';
import {registerCizgiContent} from '../apps/server/src/cizgi-content';
import type {Drawing,GameAction} from '../packages/shared/src';
const stroke={tool:'pencil' as const,color:'#1976D2',size:7,points:[[.1,.2],[.3,.4]] as [number,number][]};
function context(){const trace:string[]=[],ctx={clearRect:vi.fn(),fillRect:vi.fn(),save:vi.fn(),restore:vi.fn(),scale:vi.fn(),beginPath:vi.fn(),moveTo:vi.fn(),lineTo:vi.fn(),rect:vi.fn(),ellipse:vi.fn(),arc:vi.fn(),closePath:vi.fn(),stroke:vi.fn(()=>trace.push(`stroke:${ctx.strokeStyle}`)),fill:vi.fn(()=>trace.push(`fill:${ctx.fillStyle}`)),strokeStyle:'',fillStyle:'',lineWidth:0};return {ctx,trace,canvas:ctx as unknown as CanvasRenderingContext2D}}
describe('bounded geometric primitives',()=>{
 it.each(shapeTools)('renders outlined and filled %s from either drag direction with one primitive',tool=>{
  for(const reverse of [false,true])for(const fill of [false,true]){
   const mark=makeShape(tool,reverse?[.8,.8]:[.2,.2],reverse?[.2,.2]:[.8,.8],'#1976D2',8,fill);
   expect(drawingSchema.safeParse({strokes:[mark]}).success).toBe(true);expect(JSON.stringify(mark).length).toBeLessThan(140);expect('points' in mark).toBe(false);
   const c=context();renderDrawing(c.canvas,{strokes:[mark]},1000,625);expect(c.ctx.stroke).toHaveBeenCalledTimes(1);expect(c.ctx.fill).toHaveBeenCalledTimes(fill&&tool!=='line'?1:0);
   if(tool==='square'){const [, ,w,h]=c.ctx.rect.mock.calls[0] as unknown as number[];expect(w).toBeCloseTo(h,1)}
   if(tool==='circle'){const [, ,rx,ry]=c.ctx.ellipse.mock.calls[0] as unknown as number[];expect(rx).toBeCloseTo(ry,1)}
  }
 });
 it('locks rectangles, ellipses and diagonal lines with Shift and clamps proportionally at edges',()=>{
  for(const tool of ['rectangle','ellipse','triangle'] as const){const mark=makeShape(tool,[.9,.95],[1,1],'#000000',3,false,true);expect(Math.abs(mark.to[0]-mark.from[0])).toBeCloseTo(Math.abs(mark.to[1]-mark.from[1])*.625,3)}
  const mark=makeShape('line',[.2,.2],[.6,.5],'#000000',3,false,true);expect(mark.to[0]-mark.from[0]).toBeCloseTo((mark.to[1]-mark.from[1])*.625,3);
 });
 it('preserves ordered erasing of old strokes and new filled shapes at every rendering size',()=>{
  const drawing:Drawing={strokes:[stroke,makeShape('rectangle',[.1,.1],[.8,.8],'#E53935',5,true),{...stroke,tool:'eraser'}]};
  for(const [width,height] of [[1000,625],[2000,1250],[800,500]]){const c=context();renderDrawing(c.canvas,drawing,width,height);expect(c.ctx.scale).toHaveBeenCalledWith(width/1000,height/625);expect(c.trace.at(-1)).toBe('stroke:#fffdf6');expect(c.trace).toContain('fill:#E53935')}
  expect(drawingPointCount(drawing.strokes)).toBe(4);expect(drawingSchema.parse({strokes:[stroke]})).toEqual({strokes:[stroke]});
 });
 it('enforces a combined primitive budget, point budget, strict geometry and the unchanged byte cap',()=>{
  const mark=makeShape('circle',[.1,.1],[.3,.3],'#FFFFFF',4,true);
  for(const value of [{...mark,from:[-1,0]},{...mark,to:[Infinity,0]},{...mark,fill:'yes'},{...mark,size:33},{...mark,tool:'script'},{...mark,points:[]}])expect(drawingSchema.safeParse({strokes:[value]}).success).toBe(false);
  expect(drawingSchema.safeParse({strokes:Array.from({length:121},()=>mark)}).success).toBe(false);
  const points=Array.from({length:180},(_,i)=>[.1234567890123456+i/1000,.9876543210987654] as [number,number]);
  expect(drawingSchema.safeParse({strokes:Array.from({length:13},()=>({...stroke,points}))}).success).toBe(false);expect(drawingLimits.bytes).toBe(48000);
 });
});
function fixture(){
 const store=new Store(),rooms=new SocialRooms(store,()=>100000,60000,{cizgi:gameDriver(cizgi)}),ids=Array.from({length:4},()=>randomUUID());
 for(const id of ids){store.data.profiles[id]={id,nickname:'Synthetic',avatar:'owl',language:'en'};rooms.connect(id)}
 rooms.command(ids[0],{type:'room.create',game:'cizgi',mode:'trio',capacity:3,language:'en',chat:true});const room=rooms.roomFor(ids[0])!;for(const id of ids.slice(1,3))rooms.command(id,{type:'room.join',code:room.code!});rooms.command(ids[0],{type:'room.start'});for(const id of ids.slice(0,3))rooms.command(id,{type:'room.ready'});
 const act=(id:string,action:GameAction)=>rooms.command(id,{type:'game.action',roomId:room.id,version:room.match!.version,actionId:randomUUID(),action});
 const all=()=>{for(const id of ids.slice(0,3)){const state=room.match!.state as CizgiState;act(id,state.step%2?{type:'cizgi.drawing',drawing:{strokes:[stroke,makeShape('circle',[.2,.2],[.5,.5],'#FFFF00',4,true)]},step:state.step}:{type:'cizgi.text',text:'Synthetic caption',step:state.step})}};
 return {store,rooms,ids,room,act,all};
}
describe('on-demand private drawing reads',()=>{
 it('denies pre-reveal histories and outsiders; permits only the assigned preceding drawing then the revealed entries',async()=>{
  const f=fixture(),app=Fastify();let pending=Promise.resolve();
  registerCizgiContent(app,{rooms:f.rooms,viewer:request=>request.headers['x-synthetic-player'] as string|undefined,read:work=>{const next=pending.then(work);pending=next.then(()=>{});return next}});
  const url=(chain=0)=>`/api/cizgi/${f.room.id}/${f.room.matchId}/${chain}/1`,get=(id:string|undefined,chain=0,extra='')=>app.inject({url:url(chain)+extra,headers:id?{'x-synthetic-player':id}:{}});
  try{
   expect((await get(undefined)).statusCode).toBe(404);f.all();
   f.act(f.ids[0],{type:'cizgi.drawing',step:1,drawing:{strokes:[stroke]}});expect((await get(f.ids[0],2)).statusCode).toBe(404);
   for(const id of f.ids.slice(1,3))f.act(id,{type:'cizgi.drawing',step:1,drawing:{strokes:[stroke]}});
   expect((await get(f.ids[0],1)).statusCode).toBe(200);expect((await get(f.ids[0],0)).statusCode).toBe(404);expect((await get(f.ids[3],1)).statusCode).toBe(404);
   f.all();const status=f.room.status;f.room.status='waiting';expect((await get(f.ids[0],0)).statusCode).toBe(404);f.room.status=status;const response=await get(f.ids[0],0);expect(response.statusCode).toBe(200);expect(response.headers['cache-control']).toBe('private, no-store');expect((await get(f.ids[0],0,'?export=1')).statusCode).toBe(404);
   for(const id of f.ids.slice(0,3))f.act(id,{type:'cizgi.consent',allowed:true});expect((await get(f.ids[0],0,'?export=1')).statusCode).toBe(200);
   f.store.data.blocks[f.ids[0]]=[f.ids[1]];expect((await get(f.ids[0],0)).statusCode).toBe(404);delete f.store.data.blocks[f.ids[0]];
   f.store.data.suspensions[f.ids[0]]={until:null,created:100000,reason:'synthetic'};expect((await get(f.ids[0],0)).statusCode).toBe(404);delete f.store.data.suspensions[f.ids[0]];
   expect((await app.inject({url:url().replace(f.room.matchId!,randomUUID()),headers:{'x-synthetic-player':f.ids[0]}})).statusCode).toBe(404);
   let release=()=>{};pending=new Promise<void>(r=>{release=r});let responded=false;const read=get(f.ids[0],0).then(r=>{responded=true;return r});await new Promise(r=>setTimeout(r,10));expect(responded).toBe(false);f.store.data.blocks[f.ids[0]]=[f.ids[1]];release();expect((await read).statusCode).toBe(404);
  }finally{await app.close()}
 });
 it('keeps reactions and readiness lightweight and does not copy immutable drawing histories',()=>{
  const f=fixture();f.all();f.all();f.all();const before=f.room.match!.state as CizgiState,chains=before.chains;
  const view=f.rooms.view(f.room,f.ids[0]).board!;expect(JSON.stringify(view)).not.toContain('"strokes"');
  f.act(f.ids[0],{type:'cizgi.react',chain:0,reaction:'👏'});expect((f.room.match!.state as CizgiState).chains).toBe(chains);expect(before.reactions).toEqual({});
  f.act(f.ids[0],{type:'cizgi.revealReady',ready:true});expect((f.room.match!.state as CizgiState).chains).toBe(chains);expect(JSON.stringify(f.rooms.view(f.room,f.ids[0])).length).toBeLessThan(10000);
 });
});
