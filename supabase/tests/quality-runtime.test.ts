import {randomUUID} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import postgres from 'postgres';
import {openPostgres} from '../../apps/server/src/postgres';
import {Store} from '../../apps/server/src/store';
import {SocialRooms} from '../../apps/server/src/social';
import {gameDriver} from '../../apps/server/src/game-room';
import {kelime,type KelimeState} from '../../packages/game-kelime/src/index';
import {goygoy,type GoygoyState} from '../../packages/game-goygoy/src/index';
import {startDaily} from '../../apps/server/src/daily-kelime';

const url=process.env.BIMASA_TEST_DATABASE_URL;
describe.skipIf(!url)('isolated PostgreSQL product-state recovery (no account or service access)',()=>{
 it('recovers active versioned games and new runtime collections, and fences stale writers',async()=>{
  const target=new URL(url!);
  if(process.env.BIMASA_TEST_DATABASE_DISPOSABLE!=='yes' ||
   !['127.0.0.1','localhost'].includes(target.hostname) ||
   target.pathname!=='/bimasa_quality_test') throw Error('Requires an explicitly disposable local bimasa_quality_test database');
  const inspect=postgres(url!,{max:1});
  try {
   // Refuse populated targets before opening any application writer.
   const [row]=await inspect`select count(*)::int as count from bimasa_private.runtime_snapshot`;
   const [profiles]=await inspect`select count(*)::int as count from bimasa_private.player_profiles`;
   expect(row!.count).toBe(0);expect(profiles!.count).toBe(0);
   const [login]=await inspect`select rolsuper,rolbypassrls,rolcreatedb,rolcreaterole,
    pg_has_role(current_user,'bimasa_runtime','MEMBER') as runtime,
    has_schema_privilege(current_user,'bimasa_private','CREATE') as schema_create,
    has_table_privilege(current_user,'bimasa_private.runtime_snapshot','DELETE,TRUNCATE,REFERENCES') as destructive
    from pg_roles where rolname=current_user`;
   expect(login).toEqual({rolsuper:false,rolbypassrls:false,rolcreatedb:false,rolcreaterole:false,
    runtime:true,schema_create:false,destructive:false});
  }finally{await inspect.end();}
  const database=await openPostgres(url!),stale=await openPostgres(url!);
  try {
   const store=new Store(),now=Date.now();
   const rooms=new SocialRooms(store,()=>now,60000,{kelime:gameDriver(kelime),goygoy:gameDriver(goygoy)});
   const groups=[0,1].map(()=>Array.from({length:4},()=>randomUUID()));
   for(const [index,ids] of groups.entries()) {
    for(const id of ids){store.data.profiles[id]={id,nickname:'Synthetic fixture',avatar:'owl',language:'en'};rooms.connect(id);}
    const host=ids[0]!,game=index===0?'kelime':'goygoy';
    rooms.command(host,{type:'room.create',game,mode:'classic',capacity:4,chat:true,language:'en',length:'quick',
     ...(game==='kelime'?{kelime:{mode:'party',lives:2,turnSeconds:20,difficulty:'mixed'}}:{goygoyMode:'writing'})});
    const room=rooms.roomFor(host)!;
    for(const id of ids.slice(1,3))rooms.command(id,{type:'room.join',code:room.code!});
    rooms.command(host,{type:'room.start'});for(const id of ids.slice(0,3))rooms.command(id,{type:'room.ready'});
    if(game==='kelime') {
     const state=room.match!.state as KelimeState;
     rooms.command(state.turn,{type:'game.action',roomId:room.id,version:room.match!.version,actionId:randomUUID(),action:{type:'kelime.answer',text:'A friendly original fixture answer'}});
     const jury=(room.match!.state as KelimeState).party!.jury!;
     expect(jury.eligible).toHaveLength(2);
     const deadline=room.deadline;
     rooms.command(jury.eligible[0]!,{type:'game.action',roomId:room.id,version:room.match!.version,actionId:randomUUID(),action:{type:'kelime.jury',approve:true}});
     expect((room.match!.state as KelimeState).party!.jury!.votes).toEqual({[jury.eligible[0]!]:true});
     expect(room.deadline).toBe(deadline);
    }else {
     rooms.command(host,{type:'game.action',roomId:room.id,version:room.match!.version,actionId:randomUUID(),action:{type:'goygoy.caption',text:'Our team brought extra snacks.'}});
    }
    rooms.command(ids[3]!,{type:'room.join',code:room.code!});
   }
   const player=groups[0]![0]!;
   store.data.dailyKelime={definitions:{},attempts:{}};startDaily(store.data.dailyKelime,player,now);
   store.data.publicProfiles={[player]:{username:'synthetic_fixture',visible:false}};
   store.data.usernameClaims={synthetic_fixture:player};
   store.data.kelimeRarityStatistics={fixture:{selected:1,opportunities:100}};
   store.data.push={subscriptions:{},preferences:{},receipts:{[player]:[{id:'fixture-receipt',category:'activity',time:now}]}};
   const snapshot=structuredClone({...store.data,rooms:[...rooms.rooms.values()]});
   await database.save(snapshot);
   const normalized=postgres(url!,{max:1});
   try {
    const profiles=await normalized`select id,nickname,avatar,language from bimasa_private.player_profiles order by id`;
    expect([...profiles]).toEqual(Object.values(snapshot.profiles).sort((a,b)=>a.id.localeCompare(b.id)));
    const [saved]=await normalized`select format_version,revision::text,payload from bimasa_private.runtime_snapshot`;
    expect(saved!.format_version).toBe(2);expect(saved!.revision).toBe('1');
    expect(saved!.payload).not.toHaveProperty('profiles');
   }finally{await normalized.end();}
   const recovered=await openPostgres(url!);
   try {
    expect(await recovered.load()).toEqual(snapshot);
    const restored=new SocialRooms(new Store(undefined,await recovered.load()),()=>now,60000,{kelime:gameDriver(kelime),goygoy:gameDriver(goygoy)});
    const party=restored.roomFor(player)!;
    expect((party.match!.state as KelimeState).party!.jury).toBeDefined();
    expect((party.match!.state as KelimeState).party!.jury).toEqual((snapshot.rooms[0]!.match!.state as KelimeState).party!.jury);
    expect((party.match!.state as KelimeState).party!.rarity).toEqual((snapshot.rooms[0]!.match!.state as KelimeState).party!.rarity);
    expect(party.deadline).toBe(snapshot.rooms[0]!.deadline);
    expect(party.players.find(p=>p.id===groups[0]![3])!.pending).toBe(true);
    expect((restored.roomFor(groups[1]![0]!)!.match!.state as GoygoyState).rule).toBe('goygoy-3');
    await expect(stale.save(snapshot)).rejects.toThrow('changed by another process');
   }finally{await recovered.close();}
  }finally{await Promise.all([database.close(),stale.close()]);}
 });
});
