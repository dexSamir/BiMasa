import {useEffect,useState} from 'react'
import {useTranslation} from 'react-i18next'
import type {CizgiEntryView,Drawing,RoomView} from '@bimasa/shared'
import {drawingSchema} from '../../../packages/game-cizgi/src/drawing'
import {DrawingPreview} from './DrawingCanvas'
const cache=new Map<string,Drawing>(),pending=new Map<string,Promise<Drawing>>();
let activeScope='';
export const cizgiCacheLimit=12;
export function clearCizgiDrawings(){activeScope='';cache.clear();pending.clear()}
export function drawingContentKey(room:RoomView,player:string,ref:{chain:number;step:number}){return `${room.id}/${room.rackKey}/${player}/${ref.chain}/${ref.step}`}
export async function loadCizgiDrawing(room:RoomView,player:string,ref:{chain:number;step:number},fresh=false):Promise<Drawing> {
 const scope=`${room.id}/${room.rackKey}/${player}`;
 if(scope!==activeScope){activeScope=scope;cache.clear();pending.clear()}
 const key=drawingContentKey(room,player,ref),cached=cache.get(key);if(cached&&!fresh){cache.delete(key);cache.set(key,cached);return cached}
 if(!fresh&&pending.has(key))return pending.get(key)!;
 const request=fetch(`/api/cizgi/${room.id}/${room.rackKey}/${ref.chain}/${ref.step}${fresh?'?export=1':''}`,{cache:'no-store'}).then(async response=>{
  if(!response.ok)throw Error('cizgiContentUnavailable');const value=drawingSchema.parse(await response.json());
  if(activeScope===scope){cache.delete(key);cache.set(key,value);while(cache.size>cizgiCacheLimit)cache.delete(cache.keys().next().value!)}return value;
 }).finally(()=>{if(pending.get(key)===request)pending.delete(key)});
 pending.set(key,request);return request;
}
/** Remove revoked/blocked entries as soon as a new private projection arrives. */
export function pruneCizgiDrawings(room:RoomView,player:string,entries:CizgiEntryView[]){
 const allowed=new Set(entries.filter(e=>e.kind==='drawing'&&!e.fallback).map(e=>drawingContentKey(room,player,(e as Extract<CizgiEntryView,{kind:'drawing'}>).ref)));
 for(const key of cache.keys())if(!allowed.has(key))cache.delete(key);
}
export function PrivateDrawing({entry,room,player,label}:{entry:Extract<CizgiEntryView,{kind:'drawing'}>;room:RoomView;player:string;label:string}) {
 const {t}=useTranslation(),[result,setResult]=useState<{key:string;drawing?:Drawing;error?:true}>(),[attempt,setAttempt]=useState(0)
 const key=drawingContentKey(room,player,entry.ref)
 useEffect(()=>{let active=true;void loadCizgiDrawing(room,player,entry.ref).then(drawing=>{if(active)setResult({key,drawing})},()=>{if(active)setResult({key,error:true})});return()=>{active=false}},[key,attempt])
 if(result?.key===key&&result.drawing)return <DrawingPreview drawing={result.drawing} label={label}/>
 return <div className="cizgi-content-placeholder" role="status">{t(result?.key===key&&result.error?'cizgiContentUnavailable':'loading')}{result?.error&&<button className="quiet-button" onClick={()=>setAttempt(n=>n+1)}>{t('cizgiRetry')}</button>}</div>
}
