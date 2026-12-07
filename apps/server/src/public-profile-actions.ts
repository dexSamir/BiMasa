import {createHash,createHmac,randomUUID} from 'node:crypto';
import type {FastifyInstance,FastifyRequest} from 'fastify';
import {z} from 'zod';
import {RuleError} from '../../../packages/game-core/src/index';
import type {Store} from './store';
import {canonicalUsername,publicProfile} from './public-profiles';

const input=z.object({reason:z.enum(['harassment','spam','underage','other'])}).strict();
/** Public handles are resolved only on the server. No account/session endpoint is exposed here. */
export function registerPublicProfileActions(app:FastifyInstance,options:{
 store:Store;now:()=>number;secret:string;enabled:()=>boolean;
 viewer:(request:FastifyRequest)=>string|undefined;
 address:(request:FastifyRequest)=>string;
 originAllowed:(request:FastifyRequest)=>boolean;
 limited:(key:string,limit:number,window:number)=>boolean;
 commit:<T>(write:()=>T)=>Promise<T>;
 block:(viewer:string,username:string)=>void;
 afterBlock:()=>void;
}) {
 const {store,now}=options;
 for(const action of ['report','block'] as const)app.post(`/api/public-profiles/:username/${action}`,async(request,reply)=>{
  reply.header('Cache-Control','private, no-store').header('Vary','Cookie');
  if(!options.originAllowed(request))return reply.code(403).send({error:'invalid_origin'});
  if(!options.enabled())return reply.code(404).send({error:'profile_unavailable'});
  const viewer=options.viewer(request),parsed=input.safeParse(request.body);
  if(action==='block'&&!viewer)return reply.code(401).send({error:'unauthorized'});
  if(action==='report'&&!parsed.success)return reply.code(400).send({error:'invalid_payload'});
  const address=createHmac('sha256',options.secret).update(`public-profile-report:${options.address(request)}`).digest('hex');
  if(options.limited(`profile-action:${address}`,12,3600_000))return reply.code(429).send({error:'rate_limit'});
  try {
   const response=await options.commit(()=>{
    if(options.viewer(request)!==viewer)throw new RuleError('unauthorized');
    const username=canonicalUsername((request.params as {username:string}).username);
    const suspension=viewer&&store.data.suspensions[viewer];
    if(suspension&&(suspension.until===null||suspension.until>now()))throw new RuleError('suspended');
    const target=store.data.usernameClaims?.[username];
    if(action==='block'&&viewer&&target&&store.data.blocks[viewer]?.includes(target))return {ok:true};
    const profile=publicProfile(store.data,username,now(),viewer);
    if(!profile||!target)throw new RuleError('profile_unavailable');
    if(viewer===target)throw new RuleError('invalid_action');
    if(action==='block'){options.block(viewer!,username);return {ok:true};}
    // Preserve the exact publicly visible content; never accept client-supplied evidence or target IDs.
    const text=JSON.stringify({username:profile.username,nickname:profile.nickname,bio:profile.bio,interests:profile.interests});
    const contentId=`profile:${target}:${createHash('sha256').update(text).digest('hex')}`;
    const reporter=viewer??`anonymous:${address}`;
    const reports=store.data.reports,time=now(),recent=reports.filter(r=>r.reporter===reporter&&r.created>time-86400_000);
    if(recent.some(r=>r.contentId===contentId))return {ok:true};
    if(recent.length>=12)throw new RuleError('rate_limit');
    reports.push({id:randomUUID(),reporter,player:target,contentId,reason:parsed.success?parsed.data.reason:'other',created:time,evidence:{id:contentId,text,time}});
    store.track('report',time);return {ok:true};
   });
   if(action==='block')options.afterBlock();
   return response;
  }catch(error){return reply.code(error instanceof RuleError?(error.code==='rate_limit'?429:error.code==='storage_unavailable'?503:error.code==='unauthorized'?401:409):503).send({error:error instanceof RuleError?error.code:'storage_unavailable'});}
 });
}
