import {randomUUID} from 'node:crypto';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {createModeratorCredential} from '../apps/server/src/moderation';
import {createServer} from '../apps/server/src/server';
import type {Room} from '../apps/server/src/rooms';
import type {SocialData} from '../apps/server/src/store';
import {renk} from '../packages/game-renk/src/index';
import type {Profile} from '../packages/shared/src';

const secret = 'isolated synthetic test signing secret with adequate length';
const guest = {method: 'POST', url: '/api/guest', payload: {adult: true}} as const;

it('saves standalone feedback privately, deduplicates a retry and reads the same record after restart', async () => {
  const directory = await mkdtemp(join(tmpdir(),'bimasa-feedback-'));
  const storePath = join(directory,'social.json');
  const options = {secret, betaFeedback:true, storePath};
  let app = await createServer(options);
  try {
    const session = (await app.inject(guest)).cookies[0]!;
    const cookie = `${session.name}=${session.value}`;
    const requestId = randomUUID();
    const submit = (text: string) => app.inject({method:'POST',url:'/api/beta/feedback',
      headers:{cookie},payload:{kind:'bug',text,requestId}});
    const message = 'Synthetic feedback about a crowded toolbar.';
    expect((await submit('too short')).statusCode).toBe(400);
    expect((await submit(message)).statusCode).toBe(200);
    expect((await submit(message)).statusCode).toBe(200);
    expect((await submit('A different message with the same retry ID.')).statusCode).toBe(409);
    await app.close();
    app = await createServer(options);
    expect((await submit(message)).statusCode).toBe(200);
    const snapshot = JSON.parse(await readFile(storePath, 'utf8')) as SocialData;
    expect(snapshot.betaFeedback).toEqual([{kind:'bug',text:message,time:expect.any(Number),receipt:expect.any(String)}]);
    expect(snapshot.betaFeedback?.[0].receipt).not.toBe(requestId);
    expect((await app.inject('/api/beta/feedback')).statusCode).toBe(404);
  } finally {
    await app.close();
    await rm(directory,{recursive:true,force:true});
  }
});

describe('public guest access', () => {
  it('opens without an invitation and restores the signed identity even with an obsolete cookie', async () => {
    const credential = await createModeratorCredential('independent synthetic public-access moderator');
    const app = await createServer({secret, betaFeedback:true, secure:true, publicOrigin:'https://staging.example.test',
      moderatorAccounts:[{id:'reviewer',name:'Fixture reviewer',role:'admin',credential}]});
    try {
      expect((await app.inject('/api/ready')).json()).toEqual({ready:true});
      expect((await app.inject('/api/config')).json().beta).toEqual({feedback:true});
      expect((await app.inject('/api/session')).json().profile).toBeNull();
      expect((await app.inject({...guest,payload:{adult:false}})).json().error).toBe('adult_required');
      expect((await app.inject({...guest,url:'/api/beta/access'})).statusCode).toBe(404);

      const created = await app.inject(guest);
      expect(created.statusCode).toBe(200);
      expect(created.cookies).toHaveLength(1);
      const session = created.cookies[0]!;
      expect(session).toMatchObject({name:'bimasa_session',secure:true,httpOnly:true,sameSite:'Lax'});
      const cookie = `bimasa_session=${session.value}`;
      const expired = encodeURIComponent(app.signCookie('obsolete-invite.1'));
      for (const headers of [{cookie}, {cookie:`${cookie}; bimasa_beta=${expired}`}]) {
        expect((await app.inject({url:'/api/session',headers})).json().profile.id).toBe(created.json().profile.id);
        expect((await app.inject({url:'/api/mod/reports',headers})).statusCode).toBe(401);
      }
      expect((await app.inject({url:'/api/session',headers:{cookie:`bimasa_beta=${expired}`}})).json().profile).toBeNull();
    } finally {
      await app.close();
    }
  });

  it('throttles guest creation without interrupting returning sessions', async () => {
    let time = 1_000_000;
    const app = await createServer({secret,now:() => time});
    try {
      const first = await app.inject(guest);
      expect(first.statusCode).toBe(200);
      for (let attempt = 1; attempt < 15; attempt++) expect((await app.inject(guest)).statusCode).toBe(200);
      const limited = await app.inject(guest);
      expect(limited.statusCode).toBe(429);
      expect(limited.json().error).toBe('rate_limit');
      const spoofed = await app.inject({...guest,headers:{'cf-connecting-ip':'198.51.100.1','x-forwarded-for':'198.51.100.2'}});
      expect(spoofed.statusCode).toBe(429);
      const resumed = await app.inject({...guest,headers:{cookie:`bimasa_session=${first.cookies[0]!.value}`}});
      expect(resumed.json().profile.id).toBe(first.json().profile.id);
      time += 60_000;
      expect((await app.inject(guest)).statusCode).toBe(200);
    } finally {
      await app.close();
    }
  });

  it('keeps visitor buckets distinct behind the Render public edge', async () => {
    const app = await createServer({secret,renderEdge:true});
    const visitor = (ip: string, claimedIp = '198.51.100.1') =>
      app.inject({...guest,headers:{'cf-connecting-ip':ip,'x-forwarded-for':claimedIp}});
    try {
      for (let attempt = 0; attempt < 15; attempt++) expect((await visitor('203.0.113.1')).statusCode).toBe(200);
      expect((await visitor('203.0.113.1','198.51.100.2')).statusCode).toBe(429);
      expect((await visitor('203.0.113.2')).statusCode).toBe(200);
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
      expect((await app.inject({method:'POST',url:'/api/beta/feedback',payload:{kind:'feedback',text:'Fixture feedback'}})).statusCode).toBe(401);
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
