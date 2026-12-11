import type {FastifyInstance,FastifyRequest} from 'fastify';
import {RuleError} from '../../../packages/game-core/src/index';
import type {GameRooms} from './game-room';
/** Reads join the existing durable queue. Never read a mutated, uncommitted room. */
export function registerCizgiContent(app:FastifyInstance,context:{rooms:GameRooms;viewer:(request:FastifyRequest)=>string|undefined;read:<T>(work:()=>Promise<T>)=>Promise<T>}) {
 app.get('/api/cizgi/:room/:match/:chain/:step',async(request,reply)=>{
  reply.header('Cache-Control','private, no-store').header('Vary','Cookie').header('X-Content-Type-Options','nosniff');
  return context.read(async()=>{
   const viewer=context.viewer(request);if(!viewer)return reply.code(404).send({error:'not_found'});
   const params=request.params as {room:string;match:string;chain:string;step:string};
   try{return context.rooms.cizgiDrawing(viewer,params.room,params.match,Number(params.chain),Number(params.step),(request.query as {export?:string}).export==='1')}
   catch(error){if(error instanceof RuleError)return reply.code(404).send({error:'not_found'});throw error}
  });
 });
}
