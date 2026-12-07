import {sendNotification as sendWebPush,type PushSubscription} from 'web-push';
import {createECDH} from 'node:crypto';
import {z} from 'zod';
import type {PushPreferences} from '../../../packages/shared/src/index';
import type {SocialData} from './store';

export type PushCategory='follows'|'invites'|'activity';
type Subscription=PushSubscription&{created:number;expirationTime?:number|null};
export type PushData={subscriptions:Record<string,Subscription[]>;preferences:Record<string,PushPreferences>;receipts:Record<string,Array<{id:string;category:PushCategory;time:number}>>};
export type PushConfig={publicKey:string;privateKey:string;subject:string};
export function pushConfigFromEnv(env:NodeJS.ProcessEnv):PushConfig|undefined {
  const publicKey=env.WEB_PUSH_PUBLIC_KEY,privateKey=env.WEB_PUSH_PRIVATE_KEY,subject=env.WEB_PUSH_SUBJECT;
  if(!publicKey&&!privateKey&&!subject)return undefined;
  try {
    if(!publicKey||!privateKey||!subject||! /^(mailto:|https:\/\/)/.test(subject))throw Error();
    const pair=createECDH('prime256v1');pair.setPrivateKey(Buffer.from(privateKey,'base64url'));
    if(pair.getPublicKey().toString('base64url')!==publicKey)throw Error();
    return {publicKey,privateKey,subject};
  }catch{throw new Error('Web Push requires a matching VAPID key pair and a valid contact subject.');}
}
export const defaultPushPreferences:PushPreferences={enabled:false,follows:false,invites:false,activity:false,quietStart:22,quietEnd:8,timeZone:'Europe/Istanbul'};
export const pushPreferencesSchema=z.object({enabled:z.boolean(),follows:z.boolean(),invites:z.boolean(),activity:z.boolean(),quietStart:z.number().int().min(0).max(23),quietEnd:z.number().int().min(0).max(23),timeZone:z.string().max(80).refine(value=>{try{new Intl.DateTimeFormat('en',{timeZone:value});return true;}catch{return false;}})});
export function safePushEndpoint(endpoint:string) {
  try {
    const url=new URL(endpoint);
    return url.protocol==='https:'&&!url.username&&!url.password&&!url.hash&&(!url.port||url.port==='443')&&
      (url.hostname==='fcm.googleapis.com'||url.hostname.endsWith('.push.services.mozilla.com')||url.hostname==='web.push.apple.com'||url.hostname.endsWith('.notify.windows.com'));
  }catch{return false;}
}
export const pushSubscriptionSchema=z.object({endpoint:z.string().max(2048).refine(safePushEndpoint),expirationTime:z.number().nullable().optional(),keys:z.object({p256dh:z.string().regex(/^[\w-]+$/).refine(v=>Buffer.from(v,'base64url').length===65),auth:z.string().regex(/^[\w-]+$/).refine(v=>Buffer.from(v,'base64url').length===16)})});
export function quietNow(preferences:PushPreferences,now:number) {
  const hour=Number(new Intl.DateTimeFormat('en',{timeZone:preferences.timeZone,hour:'numeric',hourCycle:'h23'}).format(now));
  const {quietStart:start,quietEnd:end}=preferences;
  return start===end?false:start<end?hour>=start&&hour<end:hour>=start||hour<end;
}
export function pushAllowed(data:SocialData,recipient:string,actor:string,category:PushCategory,now:number) {
  if(recipient===actor||!data.profiles[actor]||!data.profiles[recipient]||data.blocks[recipient]?.includes(actor)||data.blocks[actor]?.includes(recipient))return false;
  for(const id of [recipient,actor]) {const sanction=data.suspensions[id];if(sanction&&(sanction.until===null||sanction.until>now))return false;}
  if(category==='follows')return data.follows?.[actor]?.[recipient]?.active===true;
  return Boolean(data.friends[recipient]?.includes(actor)&&data.friends[actor]?.includes(recipient))&&(category!=='activity'||data.friendActivity?.[recipient]===true);
}
type Job={recipient:string;actor:string;category:PushCategory;id:string;subscriptions:Subscription[]};
export function pushService(data:SocialData,config:PushConfig|undefined,now:()=>number,expired:(recipient:string,endpoint:string)=>void,send=sendWebPush) {
  const state=()=>data.push??={subscriptions:{},preferences:{},receipts:{}};
  const queue:Job[]=[];let active=0,closed=false;
  function prepare(recipient:string,actor:string,category:PushCategory,id:string):Job[] {
    if(!config||closed||!pushAllowed(data,recipient,actor,category,now()))return [];
    const push=state(),preferences=push.preferences[recipient]??defaultPushPreferences;
    if(!preferences.enabled||!preferences[category]||quietNow(preferences,now()))return [];
    const receipts=(push.receipts[recipient]??[]).filter(r=>r.time>now()-86_400_000);
    if(receipts.some(r=>r.id===id)||receipts.length>=6||receipts.filter(r=>r.category===category&&r.time>now()-3_600_000).length>=3)return [];
    const subscriptions=(push.subscriptions[recipient]??[]).filter(s=>!s.expirationTime||s.expirationTime>now());
    if(!subscriptions.length)return [];
    push.receipts[recipient]=[...receipts,{id,category,time:now()}].slice(-100);
    return [{recipient,actor,category,id,subscriptions}];
  }
  async function work(job:Job) {
    if(!config||closed||!pushAllowed(data,job.recipient,job.actor,job.category,now()))return;
    const preferences=state().preferences[job.recipient]??defaultPushPreferences;
    if(!preferences.enabled||!preferences[job.category]||quietNow(preferences,now()))return;
    // Lock screens never contain names, messages, room credentials or private links.
    const payload=JSON.stringify({title:'BiMasa',body:job.category==='follows'?'Yeni bir takip bildirimin var.':'Arkadaşlarından masaya bir davet var.',tag:job.id,url:'/?social=1'});
    for(const subscription of job.subscriptions) {
      if(!state().subscriptions[job.recipient]?.some(s=>s.endpoint===subscription.endpoint))continue;
      try {await send(subscription,payload,{TTL:120,urgency:'normal',timeout:5_000,vapidDetails:{subject:config.subject,publicKey:config.publicKey,privateKey:config.privateKey}});}
      catch(error){const status=(error as {statusCode?:number}).statusCode;if(status===404||status===410)expired(job.recipient,subscription.endpoint);}
    }
  }
  function drain() {
    while(!closed&&active<2&&queue.length) {
      const job=queue.shift()!;active++;
      void work(job).finally(()=>{active--;drain();});
    }
  }
  return {prepare,deliver(jobs:Job[]){if(closed)return;queue.push(...jobs.slice(0,Math.max(0,100-queue.length)));drain();},close(){closed=true;queue.length=0;}};
}
