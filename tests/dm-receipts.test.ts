import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {describe,it,expect} from 'vitest';
import {Store} from '../apps/server/src/store';
import {SocialRooms} from '../apps/server/src/social';
import {commandSchema} from '../apps/server/src/protocol';

function fixture(){
 let now=1_800_000_000_000;
 const store=new Store(),rooms=new SocialRooms(store,()=>now,60_000,{});
 const [a,b,c]=Array.from({length:3},()=>randomUUID());
 for(const id of [a,b,c]){store.data.profiles[id]={id,nickname:'Synthetic',avatar:'owl',language:'en'};rooms.connect(id)}
 store.data.friends[a]=[b];store.data.friends[b]=[a];
 const send=(text:string)=>{now+=1000;rooms.command(a,{type:'dm.send',player:b,text});return rooms.direct(a,b).at(-1)!};
 return {a,b,c,store,rooms,send};
}
describe('authorized direct-message watermarks',()=>{
 it('distinguishes persistence, explicit delivery and explicit read, monotonically across out-of-order and duplicate commands',()=>{
  const {a,b,rooms,send}=fixture(),first=send('First'),last=send('Second');
  expect(rooms.directReceipts(a,b)).toEqual({delivered:0,read:0});
  rooms.command(b,commandSchema.parse({type:'dm.delivered',player:a,message:last.id}));
  expect(rooms.directReceipts(a,b)).toEqual({delivered:last.time,read:0});
  expect(rooms.command(b,{type:'dm.delivered',player:a,message:first.id})).toBe(false);
  rooms.command(b,{type:'dm.read',player:a,message:last.id});
  expect(rooms.command(b,{type:'dm.read',player:a,message:last.id})).toBe(false);
  expect(rooms.command(b,{type:'dm.read',player:a,message:first.id})).toBe(false);
  expect(rooms.directReceipts(a,b)).toEqual({delivered:last.time,read:last.time});
  expect(rooms.session(b).unread[a]).toBe(0);
 });
 it('keeps unread clearing private while read sharing is disabled and recovers receipt state across reconnect/snapshot',()=>{
  const {a,b,rooms,store,send}=fixture(),first=send('Private read');
  rooms.command(b,{type:'dm.receipts',enabled:false});rooms.command(b,{type:'dm.read',player:a,message:first.id});
  expect(rooms.session(b).unread[a]).toBe(0);expect(rooms.directReceipts(a,b)).toEqual({delivered:first.time,read:0});
  rooms.command(b,{type:'dm.receipts',enabled:true});expect(rooms.directReceipts(a,b).read).toBe(0);
  const last=send('Shared read');rooms.command(b,{type:'dm.read',player:a,message:last.id});
  rooms.disconnect(b);rooms.connect(b);
  const recovered=new SocialRooms(new Store(undefined,structuredClone(store.data)),()=>1_800_000_000_000,60_000,{});
  expect(recovered.directReceipts(a,b)).toEqual({delivered:last.time,read:last.time});
  rooms.command(a,{type:'dm.receipts',enabled:false});expect(rooms.directReceipts(a,b).read).toBe(0);
 });
 it('rejects nonfriends, unknown messages and blocked conversations without exposing private activity',()=>{
  const {a,b,c,rooms,send}=fixture(),message=send('Authorized');
  expect(()=>rooms.command(c,{type:'dm.delivered',player:a,message:message.id})).toThrow('friend_required');
  expect(rooms.command(b,{type:'dm.read',player:a,message:randomUUID()})).toBe(false);
  rooms.command(a,{type:'social.block',player:b});
  expect(()=>rooms.directReceipts(a,b)).toThrow('friend_required');
  expect(()=>rooms.command(b,{type:'dm.read',player:a,message:message.id})).toThrow('friend_required');
  expect(rooms.session(a).directPreviews?.[b]).toBeUndefined();
 });
});


describe('receipt snapshot compatibility and recovery',()=>{
 it('restores a legacy JSON snapshot without inventing receipts from existing unread cursors',()=>{
  const {a,b,rooms,store,send}=fixture(),first=send('Legacy read'),last=send('Still unread');
  store.data.dmRead[`${b}:${a}`]=first.time;
  const saved=JSON.parse(JSON.stringify(store.data));
  expect(saved).not.toHaveProperty('dmDelivered');
  expect(saved).not.toHaveProperty('dmReadReceipts');
  expect(saved).not.toHaveProperty('dmReceiptsDisabled');
  const restored=new SocialRooms(new Store(undefined,saved),()=>1_800_000_010_000,60_000,{});
  restored.connect(a);restored.connect(b);
  expect(restored.direct(a,b)).toEqual(rooms.direct(a,b));
  expect(restored.session(b).unread[a]).toBe(1);
  expect(restored.directReceipts(a,b)).toEqual({delivered:0,read:0});
  expect(restored.session(b).readReceiptsEnabled).toBe(true);
  restored.command(b,{type:'dm.delivered',player:a,message:last.id});
  expect(restored.directReceipts(a,b)).toEqual({delivered:last.time,read:0});
  restored.command(b,{type:'dm.read',player:a,message:last.id});
  expect(restored.directReceipts(a,b)).toEqual({delivered:last.time,read:last.time});
  expect(restored.session(b).unread[a]).toBe(0);
 });
 it('round-trips receipt watermarks and privacy through the real file snapshot and keeps updates monotonic after recovery',async()=>{
  const directory=mkdtempSync(join(tmpdir(),'bimasa-receipts-'));
  try {
   const {a,b,rooms,store,send}=fixture(),first=send('Before recovery'),last=send('Private read after recovery');
   rooms.command(b,{type:'dm.read',player:a,message:first.id});
   rooms.command(b,{type:'dm.receipts',enabled:false});
   rooms.command(b,{type:'dm.read',player:a,message:last.id});
   const path=join(directory,'snapshot.json'),disk=new Store(path,store.data);
   await disk.save();
   const encoded=JSON.parse(readFileSync(path,'utf8'));
   expect(encoded.dmDelivered[`${b}:${a}`]).toBe(last.time);
   expect(encoded.dmReadReceipts[`${b}:${a}`]).toBe(first.time);
   expect(encoded.dmReceiptsDisabled[b]).toBe(true);
   const recoveredStore=new Store(path),restored=new SocialRooms(recoveredStore,()=>1_800_000_010_000,60_000,{});
   restored.connect(a);restored.connect(b);
   expect(restored.direct(a,b)).toEqual(rooms.direct(a,b));
   expect(restored.session(b).readReceiptsEnabled).toBe(false);
   expect(restored.session(b).unread[a]).toBe(0);
   expect(restored.directReceipts(a,b)).toEqual({delivered:last.time,read:0});
   expect(restored.command(b,{type:'dm.delivered',player:a,message:first.id})).toBe(false);
   expect(restored.command(b,{type:'dm.read',player:a,message:first.id})).toBe(false);
   restored.command(b,{type:'dm.receipts',enabled:true});
   expect(restored.directReceipts(a,b)).toEqual({delivered:last.time,read:first.time});
   restored.command(a,{type:'social.block',player:b});await recoveredStore.save();
   const blocked=new SocialRooms(new Store(path),()=>1_800_000_010_000,60_000,{});
   expect(()=>blocked.directReceipts(a,b)).toThrow('friend_required');
   expect(recoveredStore.data.dmDelivered?.[`${b}:${a}`]).toBeUndefined();
   expect(recoveredStore.data.dmReadReceipts?.[`${b}:${a}`]).toBeUndefined();
  } finally {rmSync(directory,{recursive:true,force:true});}
 });
});
