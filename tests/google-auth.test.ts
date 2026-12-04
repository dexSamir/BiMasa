import {afterEach, describe, expect, it, vi} from 'vitest';
import type {SocialData} from '../apps/server/src/store';
import {createServer} from '../apps/server/src/server';

const {getUser} = vi.hoisted(() => ({getUser: vi.fn()}));
vi.mock('@supabase/supabase-js', () => ({createClient: () => ({auth:{getUser}})}));
const secret = 'google-auth-fixture-signing-key-at-least-32';
const supabase = {url:'https://example.supabase.co',key:'sb_publishable_fixture',google:true};
const token = 'header.' + Buffer.from(JSON.stringify({session_id:'fixture-provider-session'})).toString('base64url') + '.signature';
const bearer = {authorization:'Bearer ' + token};
const verified = (id: string, google = true) => getUser.mockResolvedValue({data:{user:{id,is_anonymous:!google,identities:google ? [{provider:'google'}] : []}},error:null});
const apps: Array<Awaited<ReturnType<typeof createServer>>> = [];
afterEach(async () => { await Promise.all(apps.splice(0).map(app => app.close())); vi.clearAllMocks(); });

async function fixture() {
  let saved: Partial<SocialData> | undefined;
  const database = {load:async () => saved,save:async (data:SocialData) => { saved = structuredClone(data); },close:async () => {}};
  const local = await createServer({secret,database}); apps.push(local);
  const guest = await local.inject({method:'POST',url:'/api/guest',payload:{adult:true}});
  const cookie = guest.cookies[0].name + '=' + guest.cookies[0].value;
  const profile = guest.json().profile;
  saved!.statistics = {[profile.id]:{renk:{wins:7,played:9}}} as unknown as SocialData['statistics'];
  saved!.follows = {[profile.id]:{'fixture-friend':{active:true,lastNotified:0}}};
  const app = await createServer({secret,database,supabase}); apps.push(app);
  return {app,cookie,profile,state:() => saved!};
}

describe('verified Google identity exchange', () => {
  it('links a signed local guest without replacing profile or social data, and rotates its cookie', async () => {
    const {app,cookie,profile,state} = await fixture(); verified('google-user');
    const response = await app.inject({method:'POST',url:'/api/guest',headers:{...bearer,cookie},payload:{adult:true,auth:'link'}});
    expect(response.statusCode).toBe(200);
    expect(response.json().profile).toEqual(profile);
    expect(state().authUsers?.['google-user']).toBe(profile.id);
    expect(state().statistics?.[profile.id]).toEqual({renk:{wins:7,played:9}});
    expect(state().follows?.[profile.id]).toEqual({'fixture-friend':{active:true,lastNotified:0}});
    expect((await app.inject({url:'/api/session',headers:{cookie}})).json().profile).toBeNull();
    const fresh = response.cookies[0].name + '=' + response.cookies[0].value;
    const linkedSession = (await app.inject({url:'/api/session',headers:{cookie:fresh}})).json();
    expect(linkedSession.profile.id).toBe(profile.id);
    expect(linkedSession.googleLinked).toBe(true);
    // The same verified provider identity recovers the exact player without a guest cookie.
    const restored = await app.inject({method:'POST',url:'/api/guest',headers:bearer,payload:{adult:true,auth:'login'}});
    expect(restored.json().profile.id).toBe(profile.id);
    expect(Object.keys(state().profiles!)).toHaveLength(1);
  });

  it('requires explicit linking, a valid signed guest and a verified Google identity', async () => {
    const {app,cookie,profile,state} = await fixture(); verified('google-user');
    for (const headers of [bearer,{...bearer,cookie:'bimasa_session=tampered'}]) {
      expect((await app.inject({method:'POST',url:'/api/guest',headers,payload:{adult:true,auth:'link'}})).statusCode).toBe(401);
    }
    expect((await app.inject({method:'POST',url:'/api/guest',headers:{...bearer,cookie},payload:{adult:true}})).statusCode).toBe(409);
    verified('anonymous-user',false);
    expect((await app.inject({method:'POST',url:'/api/guest',headers:{...bearer,cookie},payload:{adult:true,auth:'link'}})).statusCode).toBe(401);
    expect(state().authUsers).toEqual({});
    expect((await app.inject({url:'/api/session',headers:{cookie}})).json().profile.id).toBe(profile.id);
  });

  it('rejects a Google identity already owned by a different player and preserves both accounts', async () => {
    const {app,cookie,profile,state} = await fixture(); verified('existing-google');
    const registered = await app.inject({method:'POST',url:'/api/guest',headers:bearer,payload:{adult:true,auth:'login'}});
    expect(registered.statusCode).toBe(200);
    const owner = registered.json().profile.id;
    expect(owner).not.toBe(profile.id);
    const conflict = await app.inject({method:'POST',url:'/api/guest',headers:{...bearer,cookie},payload:{adult:true,auth:'link'}});
    expect(conflict.statusCode).toBe(409);
    expect(conflict.json().error).toBe('account_conflict');
    expect(state().authUsers?.['existing-google']).toBe(owner);
    expect(Object.keys(state().profiles!)).toHaveLength(2);
    const preserved = (await app.inject({url:'/api/session',headers:{cookie}})).json();
    expect(preserved.profile.id).toBe(profile.id);
    expect(preserved.googleLinked).toBe(false);
    const registeredCookie = registered.cookies[0].name + '=' + registered.cookies[0].value;
    expect((await app.inject({url:'/api/session',headers:{cookie:registeredCookie}})).json().googleLinked).toBe(true);
  });

  it('preserves existing Supabase anonymous identity when Google is linked to that subject', async () => {
    const {app} = await fixture(); verified('anonymous-subject',false);
    const guest = await app.inject({method:'POST',url:'/api/guest',headers:bearer,payload:{adult:true}});
    expect(guest.statusCode).toBe(200);
    const cookie = guest.cookies[0].name + '=' + guest.cookies[0].value;
    verified('anonymous-subject');
    const linked = await app.inject({method:'POST',url:'/api/guest',headers:{...bearer,cookie},payload:{adult:true,auth:'link'}});
    expect(linked.statusCode).toBe(200);
    expect(linked.json().profile).toEqual(guest.json().profile);
  });

  it('keeps cookie-based guest access working while hosted identity is configured', async () => {
    const {app,cookie,profile} = await fixture();
    const guest = await app.inject({method:'POST',url:'/api/guest',headers:{cookie},payload:{adult:true}});
    expect(guest.statusCode).toBe(200); expect(guest.json().profile).toEqual(profile);
    expect(getUser).not.toHaveBeenCalled();
  });

  it('authorizes provider subject reuse before any external Google linking', async () => {
    const {app,cookie} = await fixture();
    const prepare = () => app.inject({method:'POST',url:'/api/account/google/link-session',headers:{...bearer,cookie}});
    verified('unmapped-anonymous',false);
    expect((await prepare()).json()).toEqual({reuse:true});
    verified('unmapped-registered');
    expect((await prepare()).json()).toEqual({reuse:false});
    verified('another-player');
    const other = await app.inject({method:'POST',url:'/api/guest',headers:bearer,payload:{adult:true,auth:'login'}});
    expect(other.statusCode).toBe(200);
    expect((await prepare()).json()).toEqual({reuse:false});
    verified('guest-google');
    expect((await app.inject({method:'POST',url:'/api/guest',headers:{...bearer,cookie},payload:{adult:true,auth:'link'}})).statusCode).toBe(200);
    const recovery = await app.inject({method:'POST',url:'/api/guest',headers:bearer,payload:{adult:true,auth:'login'}});
    const freshCookie = recovery.cookies[0].name + '=' + recovery.cookies[0].value;
    const owned = await app.inject({method:'POST',url:'/api/account/google/link-session',headers:{...bearer,cookie:freshCookie}});
    expect(owned.json()).toEqual({reuse:true});
    verified('another-player');
    expect((await app.inject({method:'POST',url:'/api/account/google/link-session',headers:{...bearer,cookie:freshCookie}})).statusCode).toBe(409);
    expect((await app.inject({method:'POST',url:'/api/account/google/link-session',headers:bearer})).statusCode).toBe(401);
  });

  it('rejects unverifiable tokens and cross-origin exchanges without changing the guest', async () => {
    const {app,cookie,profile} = await fixture();
    getUser.mockResolvedValue({data:{user:null},error:{message:'fixture invalid token'}});
    expect((await app.inject({method:'POST',url:'/api/guest',headers:{...bearer,cookie},payload:{adult:true,auth:'link'}})).statusCode).toBe(401);
    verified('google-user');
    expect((await app.inject({method:'POST',url:'/api/guest',headers:{...bearer,cookie,origin:'https://other.example'},payload:{adult:true,auth:'link'}})).statusCode).toBe(403);
    expect((await app.inject({url:'/api/session',headers:{cookie}})).json().profile.id).toBe(profile.id);
  });
});
