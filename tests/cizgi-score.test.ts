import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { gameDriver } from '../apps/server/src/game-room';
import { registerCizgiContent } from '../apps/server/src/cizgi-content';
import { commandSchema } from '../apps/server/src/protocol';
import { SocialRooms } from '../apps/server/src/social';
import { Store } from '../apps/server/src/store';
import { cizgiGame } from '../packages/game-cizgi/src';
import { normalizeAnswer } from '../packages/game-kelime/src/normalize';
import type { CizgiAction, CizgiView, Drawing } from '../packages/shared/src';

const drawing: Drawing = {strokes:[{tool:'pencil',color:'#1976D2',size:7,points:[[.1,.2],[.3,.4]]}]};

function fixture() {
  let now=100_000;
  const store = new Store();
  const rooms = new SocialRooms(store,()=>now,60_000,{cizgi:gameDriver(cizgiGame)});
  const ids = Array.from({length:5},()=>randomUUID());
  const seats = ids.slice(0,4);
  for (const [index,id] of ids.entries()) {
    store.data.profiles[id]={id,nickname:'Player '+index,avatar:'owl',language:'tr'};
    rooms.connect(id);
  }
  rooms.command(seats[0],{type:'room.create',game:'cizgi',mode:'classic',capacity:4,language:'tr',chat:true,cizgiMode:'score',cizgiTarget:50});
  const room = rooms.roomFor(seats[0])!;
  for (const id of seats.slice(1)) rooms.command(id,{type:'room.join',code:room.code!});
  rooms.command(seats[0],{type:'room.start'});
  for (const id of seats) rooms.command(id,{type:'room.ready'});
  const view=(id:string=seats[0])=>rooms.view(room,id).board as CizgiView;
  const act=(id:string, action:CizgiAction, version=room.match!.version)=>rooms.command(id,{type:'game.action',roomId:room.id,version,actionId:randomUUID(),action});
  const expire=()=>{now=room.deadline!; rooms.tick();};
  const pass=(ms:number)=>{now+=ms;};
  function openGuess() {
    const {step,scoreGame}=view();
    const drawer=scoreGame!.drawer;
    const options=view(drawer).scoreGame!.choices!;
    expect(options).toHaveLength(2);
    expect(options[0]).not.toBe(options[1]);
    act(drawer,{type:'cizgi.choose',step,choice:0});
    const drawStep=view(drawer).step;
    act(drawer,{type:'cizgi.drawing',step:drawStep,drawing});
    return {drawer, answer:normalizeAnswer(options[0]), drawStep};
  }
  return {store,room,rooms,ids,seats,act,expire,pass,view,openGuess};
}

describe('Draw & Guess over the real room driver',()=>{
  it('folds Turkish diacritics and case while keeping the entire answer significant',()=>{
    expect(normalizeAnswer('  ÇİĞ   ÖLÇÜŞÜ  ')).toBe('cig olcusu');
    expect(normalizeAnswer('DİŞ FIRÇASI')).toBe(normalizeAnswer('dis fircasi'));
    expect(normalizeAnswer('diş')).not.toBe(normalizeAnswer('diş fırçası'));
  });

  it('decodes score setup and matches only compatible modes and targets',()=>{
    const store=new Store();
    const rooms=new SocialRooms(store,()=>100_000,60_000,{cizgi:gameDriver(cizgiGame)});
    const people=Array.from({length:5},()=>randomUUID());
    for (const [index,id] of people.entries()) {
      store.data.profiles[id]={id,nickname:'Player '+index,avatar:'owl',language:'en'};
      rooms.connect(id);
    }
    const join=(id:string,mode:'chain'|'score',target?:number)=>{
      const command=commandSchema.parse({type:'queue.join',game:'cizgi',mode:'trio',capacity:3,chat:true,
        language:'en',cizgiMode:mode,cizgiTarget:target});
      rooms.command(id,command);
    };
    join(people[0],'score',100);
    join(people[1],'chain');
    join(people[2],'score',50);
    expect(rooms.roomFor(people[0])?.id).not.toBe(rooms.roomFor(people[1])?.id);
    expect(rooms.roomFor(people[0])?.id).not.toBe(rooms.roomFor(people[2])?.id);
    join(people[3],'score');
    join(people[4],'score',100);
    const match=rooms.roomFor(people[0])!;
    expect(match.cizgiMode).toBe('score');
    expect(match.players.map(seat=>seat.id).sort()).toEqual([people[0],people[3],people[4]].sort());
    expect(()=>join(randomUUID(),'score',51)).toThrow();
  });

  it('projects private prompts, skips expired turns, rotates past offline seats, and uses a saved drawing',()=>{
    const {room,rooms,seats,act,expire,view}=fixture();
    const [first,offline,next,guesser]=seats;
    const before=view(first);
    expect(before.scoreGame).toMatchObject({phase:'choose',drawer:first,target:50});
    expect(before.scoreGame!.choices).toHaveLength(2);
    expect(view(guesser).scoreGame!.choices).toBeUndefined();
    expect(()=>act(guesser,{type:'cizgi.choose',step:before.step,choice:0})).toThrow();
    rooms.disconnect(offline);
    expire();
    expect(view(next).scoreGame).toMatchObject({phase:'choose',drawer:next,last:{drawer:first,reason:'choiceExpired'}});
    expect(()=>act(next,{type:'cizgi.choose',step:before.step,choice:0})).toThrow();
    act(next,{type:'cizgi.choose',step:view(next).step,choice:1});
    expect(view(next).scoreGame!.answer).toBeTruthy();
    expect(view(guesser).scoreGame!.answer).toBeUndefined();
    const draft={type:'cizgi.draft' as const,roomId:room.id,matchId:room.matchId!,revision:1,
      action:{type:'cizgi.drawing' as const,drawing,step:view(next).step}};
    expect(rooms.command(guesser,draft)).toBe(false);
    expect(rooms.command(next,draft)).toBe(true);
    rooms.disconnect(next);
    rooms.connect(next);
    expect(view(next).draft?.action).toEqual(draft.action);
    expect(view(guesser).draft).toBeUndefined();
    expire();
    expect(view(guesser).scoreGame!.phase).toBe('guess');
    expect(view(guesser).scoreGame!.answer).toBeUndefined();
    expire();
    expect(view(guesser).scoreGame).toMatchObject({phase:'recap',last:{correct:0}});
    expect(view(guesser).scoreGame!.answer).toBeTruthy();
    expire();
    expect(view(guesser).scoreGame).toMatchObject({phase:'choose',drawer:guesser});
  });

  it('awards decreasing points, rejects duplicate and partial answers, and ends at the configured target',()=>{
    const {store,room,seats,view,act,expire,pass,openGuess}=fixture();
    const first=openGuess();
    const guessers=seats.filter(id=>id!==first.drawer);
    const step=view().step;
    const version=view().version;
    const guess=(id:string,text:string)=>act(id,{type:'cizgi.guess',step,text},version);
    expect(()=>guess(first.drawer,first.answer)).toThrow();
    expect(()=>guess(guessers[0],first.answer+'!')).toThrow();
    expect(()=>guess(guessers[0],first.answer)).toThrow();
    pass(501);
    guess(guessers[0],first.answer.toUpperCase());
    expect(()=>guess(guessers[0],first.answer)).toThrow();
    guess(guessers[1],first.answer);
    guess(guessers[2],first.answer);
    expect(view().scores).toMatchObject({[guessers[0]]:12,[guessers[1]]:10,[guessers[2]]:8,[first.drawer]:9});
    expect(view().scoreGame).toMatchObject({phase:'recap',last:{correct:3}});
    expire();
    for (let round=0;round<7 && room.status==='playing';round++) {
      const {drawer,answer}=openGuess();
      for (const id of seats.filter(id=>id!==drawer)) {
        if (view().scoreGame!.phase!=='guess') break;
        act(id,{type:'cizgi.guess',step:view().step,text:answer});
      }
      if(room.status==='playing') expire();
    }
    expect(room.status).toBe('aftergame');
    const result=view().result!;
    expect(result.reason).toBe('finish');
    expect(result.winners).toHaveLength(1);
    expect(result.scores[result.winners[0]]).toBeGreaterThanOrEqual(50);
    for (const id of seats) {
      const winner=id===result.winners[0];
      expect(store.data.statistics?.[id]?.cizgi).toMatchObject(winner?{played:1,wins:1}:{played:1,wins:0,losses:1});
      expect(store.data.matchProgress?.[id]?.summary.lastMatch.result).toBe(winner?'win':'loss');
    }
  });

  it('uses the authenticated no-store drawing boundary and rejects blocks, reports of unavailable content, and export',async()=>{
    const {store,rooms,room,ids,seats,view,act,openGuess,expire}=fixture();
    const {drawer,drawStep,answer}=openGuess();
    const other=seats.find(id=>id!==drawer)!;
    const app=Fastify();
    registerCizgiContent(app,{rooms,viewer:request=>request.headers['x-synthetic-player'] as string|undefined,read:work=>work()});
    const url='/api/cizgi/'+room.id+'/'+room.matchId+'/0/'+drawStep;
    const get=(id?:string,query='')=>app.inject({url:url+query,headers:id?{'x-synthetic-player':id}:{}});
    try {
      expect((await get()).statusCode).toBe(404);
      expect((await get(ids[4])).statusCode).toBe(404);
      const response=await get(other);
      expect(response.statusCode).toBe(200);
      expect(response.headers['cache-control']).toBe('private, no-store');
      expect(response.json()).toEqual(drawing);
      expect((await get(other,'?export=1')).statusCode).toBe(404);
      expect(JSON.stringify(view(other))).not.toContain('"strokes"');
      const report={type:'cizgi.report' as const,chain:0,step:drawStep};
      store.data.blocks[other]=[drawer];
      expect((await get(other)).statusCode).toBe(404);
      expect(view(other).legal).not.toContain('cizgi.guess');
      expect(()=>act(other,{type:'cizgi.guess',step:view(other).step,text:answer})).toThrow();
      expect(()=>rooms.command(other,report)).toThrow();
      delete store.data.blocks[other];
      expect(rooms.command(other,report)).toBe(true);
      expect(rooms.command(other,report)).toBe(false);
      expire();
      expire();
      expect((await get(other)).statusCode).toBe(404);
    } finally { await app.close(); }
  });
});
