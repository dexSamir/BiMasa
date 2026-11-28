import {randomUUID} from 'node:crypto';
import {describe, expect, it} from 'vitest';
import {createServer} from '../apps/server/src/server';
import type {Room} from '../apps/server/src/rooms';
import type {SocialData} from '../apps/server/src/store';
import {renk} from '../packages/game-renk/src/index';
import type {Profile} from '../packages/shared/src';

const secret = 'isolated synthetic test signing secret with adequate length';
const invite = 'isolated synthetic beta invitation for tests';
const anotherInvite = 'replacement synthetic beta invitation for tests';
const guest = {method: 'POST', url: '/api/guest', payload: {adult: true}} as const;

describe('staging beta security', () => {
  it('issues a secure invitation grant and rejects it after expiry and rotation', async () => {
    let time = 1_000_000;
    const app = await createServer({secret, betaInvite:invite, now:() => time, secure:true, publicOrigin:'https://staging.example.test'});
    const rotated = await createServer({secret, betaInvite:anotherInvite, now:() => time});
    try {
      expect((await app.inject('/api/ready')).json()).toEqual({ready:true});
      expect((await app.inject(guest)).statusCode).toBe(403);
      const accepted = await app.inject({method:'POST',url:'/api/beta/access',payload:{invite}});
      const grant = accepted.cookies[0];
      expect(grant).toMatchObject({name:'bimasa_beta',secure:true,httpOnly:true});
      const headers = {cookie:grant.name + '=' + grant.value};
      expect((await app.inject({...guest,headers})).statusCode).toBe(200);
      expect((await rotated.inject({...guest,headers})).statusCode).toBe(403);
      time += 7 * 86_400_000;
      expect((await app.inject({...guest,headers})).statusCode).toBe(403);
    } finally {
      await app.close();
      await rotated.close();
    }
  });

  it('limits repeated invalid invite attempts independently of guest identity', async () => {
    const app = await createServer({secret,betaInvite:invite});
    try {
      const request = {method:'POST',url:'/api/beta/access',payload:{invite:'wrong fixture'}} as const;
      for (let attempt = 0; attempt < 8; attempt++) expect((await app.inject(request)).statusCode).toBe(403);
      expect((await app.inject(request)).statusCode).toBe(429);
    } finally {
      await app.close();
    }
  });

  it('keeps concurrently created anonymous accounts independent', async () => {
    const app = await createServer({secret});
    try {
      const created = await Promise.all(Array.from({length:6}, () => app.inject(guest)));
      expect(created.every(item => item.statusCode === 200)).toBe(true);
      expect(new Set(created.map(item => item.json().profile.id)).size).toBe(6);
      for (const item of created) {
        const grant = item.cookies[0];
        expect((await app.inject({url:'/api/session',headers:{cookie:grant.name + '=' + grant.value}})).json().profile.id)
          .toBe(item.json().profile.id);
      }
    } finally { await app.close(); }
  });

  it('marks the process unready when the configured store rejects a write', async () => {
    const app = await createServer({
      secret, database:{load:async () => undefined,save:async () => { throw new Error('fixture unavailable'); },close:async () => {}},
    });
    try {
      expect((await app.inject('/api/ready')).statusCode).toBe(200);
      expect((await app.inject(guest)).statusCode).toBe(500);
      expect((await app.inject('/api/ready')).statusCode).toBe(503);
    } finally { await app.close(); }
  });
});

describe('aftergame beta survey', () => {
  it('validates real match membership, expires old projections and accepts one private survey', async () => {
    const now = Date.now();
    const profiles = ['One','Two','Outside'].map<Profile>(nickname => ({id:randomUUID(),nickname,avatar:'owl',language:'en'}));
    const [a,b,outsider] = profiles;
    const scores = {[a.id]:10,[b.id]:0};
    const state = {...renk.start({players:[a.id,b.id],teams:false,length:'quick'},()=>1),
      result:{winners:[a.id],scores,reason:'finish' as const}};
    const room:Room = {
      id:randomUUID(),matchId:randomUUID(),capacity:2,host:a.id,mode:'duel',language:'en',game:'renk',chat:true,
      code:null,practice:false,status:'aftergame', players:[a,b].map(profile => ({...profile,bot:false,ready:true,connected:false})),
      messages:[],typing:[],deadline:null,rematch:[],prompt:null,promptKind:null,awards:{},updated:now,
      match:{state,version:11,actionIds:{},botAt:0},likedBy:{},mutedBy:{},usedPrompts:[],revengeVotes:{},awarded:[],
      typingUntil:{},disconnected:{},
    };
    let snapshot: SocialData | undefined;
    const app = await createServer({secret,betaFeedback:true,now:()=>now,database:{
      load:async () => ({profiles:Object.fromEntries(profiles.map(profile => [profile.id,profile])),rooms:[room]}),
      save:async data => {snapshot=structuredClone(data);},close:async () => {},
    }});
    try {
      const cookie = (id: string) => 'bimasa_session=' + encodeURIComponent(app.signCookie(id + '.' + (now+10000)));
      const submit = (id: string, resultVersion: number) => app.inject({method:'POST',url:'/api/beta/feedback',
        headers:{cookie:cookie(id)},payload:{kind:'survey',roomId:room.id,resultVersion,answers:{controls:false}}});
      expect((await submit(outsider.id,11)).statusCode).toBe(403);
      expect((await submit(a.id,10)).statusCode).toBe(409);
      expect((await submit(a.id,11)).statusCode).toBe(200);
      expect((await submit(a.id,11)).json().error).toBe('survey_submitted');
      expect(snapshot?.betaFeedback).toEqual([{kind:'survey',answers:{controls:false},time:now,receipt:expect.any(String)}]);
      expect(JSON.stringify(snapshot?.betaFeedback)).not.toContain(a.id);
      expect(snapshot?.analytics).toEqual([]);
    } finally { await app.close(); }
  });
});
