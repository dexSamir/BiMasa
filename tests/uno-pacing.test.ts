import {expect,test} from 'vitest';
import {GameRooms,gameDriver} from '../apps/server/src/game-room';
import {Store} from '../apps/server/src/store';
import {renk,type RenkState} from '../packages/game-renk/src/index';
import type {RenkView} from '../packages/shared/src/index';
function setup(capacity=4) {
 let now=10_000;
 const store=new Store(); store.data.profiles.a={id:'a',nickname:'Ada',avatar:'cat',language:'tr'};
 const rooms=new GameRooms(store,()=>now,undefined,{renk:gameDriver(renk)});
 rooms.connect('a'); rooms.command('a',{type:'room.practice',game:'renk',mode:'classic',capacity,chat:false,language:'tr',sevenZero:true});
 const room=rooms.roomFor('a')!, match=room.match!, state=match.state as RenkState;
 Object.assign(state,{turn:1,color:'red',direction:1,pending:null,drawn:null,discards:[{id:'top',color:'red',kind:'number',number:8}],hands:room.players.map((_,i)=>[{id:`${i}x`,color:'red',kind:'number',number:3},{id:`${i}y`,color:'red',kind:'number',number:4},{id:`${i}z`,color:'blue',kind:'number',number:6}])});
 return {rooms,room,state,match,tick:(ms:number)=>{now+=ms;return rooms.tick(true)},view:()=>rooms.view(room,'a').board as RenkView,advance:(ms:number)=>{now+=ms;}};
}
test('consecutive bot turns each wait a full readable interval and preserve the human timer',()=>{
 const {rooms,room,match,tick,view}=setup(); const initial=match.version;
 expect(rooms.nextUnoActionAt()).toBe(11_000);
 expect(tick(999)).toBe(false); expect(match.version).toBe(initial);
 expect(tick(1)).toBe(true); expect(view().turn).toBe(room.players[2].id);
 expect(tick(0)).toBe(false); expect(tick(999)).toBe(false); expect(tick(1)).toBe(true);
 expect(tick(1000)).toBe(true); expect(view().turn).toBe('a');
 expect(room.deadline).toBe(58_000); expect(rooms.nextUnoActionAt()).toBe(Infinity);
});
test('special cards and transfers receive extra presentation time',()=>{
 const {state,tick,room,match}=setup();state.hands[1][0]={id:'reverse',color:'red',kind:'reverse'};
 tick(1000);expect(match.botAt).toBe(12_350);expect(room.deadline).toBe(56_000);
});
test('pending seven selection recovers on reconnect, resolves disconnected timeout once and records no fake draws',()=>{
 const {rooms,room,state,match,advance}=setup(); state.turn=0;state.hands[0][0]={id:'seven',color:'red',kind:'number',number:7};
 rooms.command('a',{type:'game.action',roomId:room.id,version:match.version,actionId:'swap-play',action:{type:'play',id:'seven'}});
 expect(room.deadline).toBe(20_000);rooms.disconnect('a');advance(4000);rooms.connect('a');
 expect(room.deadline).toBe(20_000);expect(rooms.view(room,'a').turnDurationMs).toBe(10_000);
 expect((rooms.view(room,'a').board as RenkView).swapPending?.actor).toBe('a');rooms.disconnect('a');advance(6000);rooms.tick();
 expect((state as RenkState).sevenZero).toBe(true);
 expect((match.state as RenkState).swapPending).toBeNull();expect(match.move?.handTransfer?.kind).toBe('swap');expect(match.move?.draws).toBeUndefined();
 const version=match.version;rooms.tick();expect(match.version).toBe(version);
});

test('saved pending selection retains its deadline and restored scheduling resolves exactly once',()=>{
 const {rooms,room,state,match,advance}=setup();state.turn=0;state.hands[0][0]={id:'seven',color:'red',kind:'number',number:7};
 rooms.command('a',{type:'game.action',roomId:room.id,version:match.version,actionId:'seven-play',action:{type:'play',id:'seven'}});
 advance(4000);
 const store=new Store();store.data.rooms=[structuredClone(room)];
 let now=14_000;
 const restored=new GameRooms(store,()=>now,undefined,{renk:gameDriver(renk)}), saved=restored.roomFor('a')!;
 expect(saved.deadline).toBe(20_000);expect(restored.nextUnoActionAt()).toBe(20_000);
 now=19_999;expect(restored.tick(true)).toBe(false);
 now=20_000;expect(restored.tick(true)).toBe(true);
 const version=saved.match!.version;expect((saved.match!.state as RenkState).swapPending).toBeNull();
 expect(restored.tick(true)).toBe(false);expect(saved.match!.version).toBe(version);
 restored.connect('a');expect((restored.view(saved,'a').board as RenkView).swapPending).toBeNull();
});

test('zero rotation receives 1600ms of presentation and never masquerades as a stock draw',()=>{
 const {state,tick,match}=setup();state.hands[1][0]={id:'zero',color:'red',kind:'number',number:0};
 tick(1000);expect(match.botAt).toBe(12_600);expect(match.move?.handTransfer?.kind).toBe('rotate');expect(match.move?.draws).toBeUndefined();
 expect(tick(1599)).toBe(false);expect(tick(1)).toBe(true);
});

test('duplicate selection requests cannot exchange twice and late choices cannot race the timeout',()=>{
 const {rooms,room,state,match,advance}=setup();state.turn=0;state.hands[0][0]={id:'seven',color:'red',kind:'number',number:7};
 rooms.command('a',{type:'game.action',roomId:room.id,version:match.version,actionId:'seven-play',action:{type:'play',id:'seven'}});
 const command={type:'game.action',roomId:room.id,version:match.version,actionId:'chosen-target',action:{type:'chooseSwap',player:room.players[1].id}} as const;
 expect(rooms.command('a',command)).toBe(true);const version=match.version, hands=structuredClone((match.state as RenkState).hands);
 expect(rooms.command('a',command)).toBe(false);expect(match.version).toBe(version);expect((match.state as RenkState).hands).toEqual(hands);
 // A fresh pending selection on the same authoritative table uses a new full deadline.
 const current=match.state as RenkState;current.turn=0;current.color='red';current.hands[0]=[{id:'seven2',color:'red',kind:'number',number:7},{id:'spare',color:'blue',kind:'number',number:2}];
 rooms.command('a',{type:'game.action',roomId:room.id,version:match.version,actionId:'seven-again',action:{type:'play',id:'seven2'}});
 advance(2_000);expect(rooms.tick(true)).toBe(true);
 expect(match.move?.penalty).toBe('uno');expect((match.state as RenkState).swapPending).toBe(0);
 advance(8_000);expect(()=>rooms.command('a',{...command,version:match.version,actionId:'too-late'})).toThrow('turn_expired');
 expect(rooms.tick(true)).toBe(true);expect((match.state as RenkState).swapPending).toBeNull();
});
