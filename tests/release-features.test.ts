import {createServer} from '../apps/server/src/server';
import {randomUUID} from 'node:crypto';
import {expect,it} from 'vitest';
import {releaseFeaturesFromEnv,enabledReleaseFeatures} from '../apps/server/src/release-features';
import {SocialRooms} from '../apps/server/src/social';
import {Store} from '../apps/server/src/store';
import {gameDriver} from '../apps/server/src/game-room';
import {kelime,type KelimeState} from '../packages/game-kelime/src/index';
it('defaults new production surfaces off and validates explicit controls',()=>{
 expect(Object.values(releaseFeaturesFromEnv({NODE_ENV:'production'}))).toEqual([false,false,false,false,false,false,false]);
 expect(releaseFeaturesFromEnv({NODE_ENV:'production',BIMASA_FEATURE_KELIME_PARTY:'true'}).kelimeParty).toBe(true);
 expect(()=>releaseFeaturesFromEnv({BIMASA_FEATURE_WEB_PUSH:'yes'})).toThrow('must be true or false');
});
it('blocks new Parti creation and rematches while preserving active snapshots and reconnect',()=>{
 const store=new Store(),rooms=new SocialRooms(store,()=>100000,60000,{kelime:gameDriver(kelime)}),ids=Array.from({length:3},()=>randomUUID());
 for(const id of ids){store.data.profiles[id]={id,nickname:'Fixture',avatar:'owl',language:'en'};rooms.connect(id);}
 const config={type:'room.create' as const,game:'kelime' as const,mode:'classic' as const,capacity:3,chat:true,language:'en' as const,kelime:{mode:'party' as const,lives:1,turnSeconds:20 as const,difficulty:'mixed' as const}};
 rooms.releaseFeatures={...enabledReleaseFeatures,kelimeParty:false};expect(()=>rooms.command(ids[0]!,config)).toThrow('feature_disabled');rooms.releaseFeatures.kelimeParty=true;rooms.command(ids[0]!,config);
 const room=rooms.roomFor(ids[0]!)!;for(const id of ids.slice(1))rooms.command(id,{type:'room.join',code:room.code!});rooms.command(ids[0]!,{type:'room.start'});for(const id of ids)rooms.command(id,{type:'room.ready'});
 rooms.releaseFeatures.kelimeParty=false;rooms.disconnect(ids[1]!);rooms.connect(ids[1]!);expect(rooms.view(room,ids[1]!).board!.rule).toBe('kelime-2');
 for(let moves=0;room.status==='playing'&&moves<50;moves++){const state=room.match!.state as KelimeState;if(state.party!.roundResult){for(const id of ids)rooms.command(id,{type:'room.next'});}else rooms.command(state.turn,{type:'game.action',roomId:room.id,version:room.match!.version,actionId:randomUUID(),action:{type:'kelime.skip'}});}
 expect(room.status).toBe('aftergame');expect(()=>rooms.command(ids[0]!,{type:'room.rematch'})).toThrow('feature_disabled');
});

it('keeps secure server-factory defaults off in unauthenticated public configuration',async()=>{
 const app=await createServer({secret:'synthetic-release-config-test-secret-32-characters',secure:true});
 try{const config=await app.inject({url:'/api/config'});expect(Object.values(config.json().features)).toEqual([false,false,false,false,false,false,false]);expect((await app.inject({url:'/api/public-profiles/fixture'})).statusCode).toBe(404);}finally{await app.close()}
});

it('disables every new Kelime entry point while preserving a saved classic match and statistics',()=>{
 const store=new Store(),rooms=new SocialRooms(store,()=>100000,60000,{kelime:gameDriver(kelime)}),ids=Array.from({length:2},()=>randomUUID());
 for(const id of ids){store.data.profiles[id]={id,nickname:'Synthetic legacy',avatar:'owl',language:'tr'};rooms.connect(id)}
 const options={game:'kelime' as const,mode:'duel' as const,chat:false,language:'tr' as const};
 rooms.command(ids[0],{type:'room.create',...options});const room=rooms.roomFor(ids[0])!;rooms.command(ids[1],{type:'room.join',code:room.code!});rooms.command(ids[0],{type:'room.start'});for(const id of ids)rooms.command(id,{type:'room.ready'});
 store.data.statistics={[ids[0]]:{kelime:{played:9,wins:4,draws:1,losses:4}}};
 const saved=structuredClone({...store.data,rooms:[room]}),restoredStore=new Store(undefined,saved),restored=new SocialRooms(restoredStore,()=>100000,60000,{kelime:gameDriver(kelime)});
 restored.releaseFeatures={...enabledReleaseFeatures,kelime:false};for(const id of ids)restored.connect(id);
 const view=restored.view(restored.roomFor(ids[0])!,ids[0]);expect(view.board?.kind).toBe('kelime');expect(restoredStore.data.statistics).toEqual(store.data.statistics);
 for(const type of ['queue.join','room.create','room.practice','room.challenge'] as const)expect(()=>restored.command(ids[0],{type,...options})).toThrow('feature_disabled');
 expect(restored.publicTables()).toEqual([]);
});
