import {expect,it} from 'vitest';
import {isolatedNetwork} from './helpers/isolated-network';
it('persists and broadcasts rapid readiness changes, then commits one start despite a cancellation race',async()=>{
 const f=await isolatedNetwork(3,5);
 try{
  expect(await f.command(0,{type:'room.create',game:'kelime',mode:'classic',capacity:3,chat:true,language:'en'})).toEqual({ok:true});
  const room=f.rooms.roomFor(f.ids[0])!;
  for(const seat of [1,2])await f.command(seat,{type:'room.join',code:room.code!});
  await f.command(0,{type:'room.start'});
  for(const ready of [true,true,false,true,false])expect(await f.command(0,{type:'room.ready',ready})).toEqual({ok:true});
  await f.flush();expect(f.snapshot()!.rooms[0].players[0].ready).toBe(false);
  await expect.poll(()=>f.views.get(1)!.room!.players.find(p=>p.id===f.ids[0])?.ready).toBe(false);
  await f.command(0,{type:'room.ready',ready:true});await f.command(1,{type:'room.ready',ready:true});
  const [start,cancel]=await Promise.all([f.command(2,{type:'room.ready',ready:true}),f.command(0,{type:'room.ready',ready:false})]);
  expect(start).toEqual({ok:true});expect(cancel).toEqual({ok:false,error:'no_ready_check'});
  expect(room.status).toBe('playing');expect(f.snapshot()!.rooms[0].status).toBe('playing');
 }finally{await f.close()}
});
