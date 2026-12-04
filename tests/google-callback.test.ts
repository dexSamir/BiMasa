import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
const {sdk, createClient} = vi.hoisted(() => ({createClient:vi.fn(),sdk:{
  getSession:vi.fn(), signInAnonymously:vi.fn(), exchangeCodeForSession:vi.fn(),
  signInWithOAuth:vi.fn(),linkIdentity:vi.fn(),signOut:vi.fn(),
}}));
vi.mock('@supabase/supabase-js', () => ({createClient}));
const config = {authMode:'supabase',supabase:{url:'https://example.supabase.co',key:'sb_publishable_fixture',google:true}};
const profile = {id:'preserved-player',nickname:'Player',avatar:'owl',language:'tr'};
let page: URL;
let fetcher: ReturnType<typeof vi.fn>;
function storage() {
  const data = new Map<string,string>();
  return {getItem:(key:string) => data.get(key) ?? null,setItem:(key:string,value:string) => { data.set(key,value); },removeItem:(key:string) => { data.delete(key); }};
}
function callback(intent:'link'|'login' = 'link') {
  page = new URL('https://bimasa.example/?code=fixture-code');
  sessionStorage.setItem('bimasa.google.pending',JSON.stringify({intent,time:Date.now()}));
}
beforeEach(() => {
  vi.resetModules();
  createClient.mockImplementation(() => ({auth:sdk}));
  page = new URL('https://bimasa.example/');
  vi.stubGlobal('window',{get location() { return page; },history:{state:null,replaceState:vi.fn((_state,_unused,url) => { page = new URL(url); })}});
  vi.stubGlobal('localStorage',storage()); vi.stubGlobal('sessionStorage',storage());
  localStorage.setItem('bimasa.adult','yes');
  fetcher = vi.fn(async (path:string) => ({ok:true,json:async () => path === '/api/config' ? config : {profile}}));
  vi.stubGlobal('fetch',fetcher);
  sdk.getSession.mockResolvedValue({data:{session:{access_token:'fixture-token'}},error:null});
  sdk.exchangeCodeForSession.mockResolvedValue({data:{session:{access_token:'verified-token'}},error:null});
  sdk.signInWithOAuth.mockResolvedValue({error:null}); sdk.linkIdentity.mockResolvedValue({error:null});
  sdk.signOut.mockResolvedValue({error:null});
  sdk.signInAnonymously.mockResolvedValue({data:{session:{access_token:'fresh-anonymous'}},error:null});
});
afterEach(() => {vi.unstubAllGlobals(); vi.clearAllMocks();});

describe('Google PKCE callback lifecycle', () => {
  it('starts Google only with narrow identity scopes and a same-origin root callback', async () => {
    const {googleAccount} = await import('../apps/web/src/auth');
    await googleAccount(false);
    expect(sdk.signInWithOAuth).toHaveBeenCalledWith({provider:'google',options:{redirectTo:'https://bimasa.example/',scopes:'openid email profile',queryParams:{prompt:'select_account'}}});
    expect(JSON.parse(sessionStorage.getItem('bimasa.google.pending')!).intent).toBe('login');
  });

  it('replaces a conflicting browser subject before attaching another Google identity', async () => {
    fetcher.mockImplementation(async (path:string) => ({ok:true,json:async () => path === '/api/config' ? config : path === '/api/session' ? {profile} : {reuse:false}}));
    const {googleAccount} = await import('../apps/web/src/auth');
    await googleAccount(true);
    expect(fetcher).toHaveBeenCalledWith('/api/account/google/link-session',{method:'POST',headers:{Authorization:'Bearer fixture-token'}});
    expect(sdk.signOut).toHaveBeenCalledExactlyOnceWith({scope:'local'});
    expect(sdk.signInAnonymously).toHaveBeenCalledOnce();
    expect(sdk.signInAnonymously.mock.invocationCallOrder[0]).toBeLessThan(sdk.linkIdentity.mock.invocationCallOrder[0]);
  });

  it('blocks a second-tab provider swap at the actual external identity authorization request', async () => {
    fetcher.mockImplementation(async (path:string) => ({ok:true,json:async () => path === '/api/config' ? config : path === '/api/session' ? {profile} : {reuse:true}}));
    sdk.linkIdentity.mockImplementationOnce(async () => {
      const guardedFetch = createClient.mock.calls[0][2].global.fetch as typeof fetch;
      await guardedFetch('https://example.supabase.co/auth/v1/user/identities/authorize?provider=google',{headers:{Authorization:'Bearer swapped-other-player'}});
      return {error:null};
    });
    const {googleAccount} = await import('../apps/web/src/auth');
    await expect(googleAccount(true)).rejects.toThrow('auth_failed');
    expect(fetcher.mock.calls.every(([path]) => !String(path).includes('supabase.co/auth'))).toBe(true);
  });

  it('forwards the pinned guest token to the provider identity authorization request', async () => {
    fetcher.mockImplementation(async (path:string) => ({ok:true,json:async () => path === '/api/config' ? config : path === '/api/session' ? {profile} : {reuse:true}}));
    sdk.linkIdentity.mockImplementationOnce(async () => {
      const guardedFetch = createClient.mock.calls[0][2].global.fetch as typeof fetch;
      await guardedFetch('https://example.supabase.co/auth/v1/user/identities/authorize?provider=google',{headers:{Authorization:'Bearer fixture-token'}});
      return {error:null};
    });
    const {googleAccount} = await import('../apps/web/src/auth');
    await googleAccount(true);
    expect(fetcher).toHaveBeenCalledWith('https://example.supabase.co/auth/v1/user/identities/authorize?provider=google',{headers:{Authorization:'Bearer fixture-token'}});
  });

  it('preserves the authorized existing anonymous guest subject during Google linking', async () => {
    fetcher.mockImplementation(async (path:string) => ({ok:true,json:async () => path === '/api/config' ? config : path === '/api/session' ? {profile} : {reuse:true}}));
    const {googleAccount} = await import('../apps/web/src/auth');
    await googleAccount(true);
    expect(sdk.linkIdentity).toHaveBeenCalledOnce();
    expect(sdk.signOut).not.toHaveBeenCalled(); expect(sdk.signInAnonymously).not.toHaveBeenCalled();
  });

  it('never calls linkIdentity when the signed player owns another provider subject', async () => {
    fetcher.mockImplementation(async (path:string) => ({ok:path !== '/api/account/google/link-session',json:async () => path === '/api/config' ? config : path === '/api/session' ? {profile} : {error:'account_conflict'}}));
    const {googleAccount} = await import('../apps/web/src/auth');
    await expect(googleAccount(true)).rejects.toThrow('account_conflict');
    expect(sdk.linkIdentity).not.toHaveBeenCalled(); expect(sdk.signOut).not.toHaveBeenCalled();
  });

  it('exchanges a callback once across concurrent restoration and sends explicit link intent', async () => {
    callback();
    const {restoreGoogleSession} = await import('../apps/web/src/auth');
    const [first,second] = await Promise.all([restoreGoogleSession(),restoreGoogleSession()]);
    expect(first?.profile).toEqual(profile); expect(second).toEqual(first);
    expect(sdk.exchangeCodeForSession).toHaveBeenCalledExactlyOnceWith('fixture-code');
    expect(fetcher).toHaveBeenCalledWith('/api/guest',expect.objectContaining({headers:{'Content-Type':'application/json',Authorization:'Bearer verified-token'},body:JSON.stringify({adult:true,auth:'link'})}));
    expect(page.search).toBe(''); expect(sessionStorage.getItem('bimasa.google.pending')).toBeNull();
  });

  it('rejects unsolicited and expired callbacks before exchanging a code', async () => {
    page = new URL('https://bimasa.example/?code=unsolicited');
    const {restoreGoogleSession} = await import('../apps/web/src/auth');
    await expect(restoreGoogleSession()).rejects.toThrow('auth_failed');
    callback();
    sessionStorage.setItem('bimasa.google.pending',JSON.stringify({intent:'link',time:Date.now()-11*60_000}));
    await expect(restoreGoogleSession()).rejects.toThrow('auth_failed');
    expect(sdk.exchangeCodeForSession).not.toHaveBeenCalled();
    expect(fetcher.mock.calls.every(([path]) => path !== '/api/guest')).toBe(true);
  });

  it('handles cancellation and duplicate identity errors without changing the signed guest', async () => {
    const {restoreGoogleSession,isGoogleCallback} = await import('../apps/web/src/auth');
    page = new URL('https://bimasa.example/?error=access_denied&error_description=private-provider-message');
    expect(isGoogleCallback()).toBe(true);
    await expect(restoreGoogleSession()).rejects.toThrow('auth_failed');
    expect(page.search).toBe('');
    page = new URL('https://bimasa.example/?error=server_error&error_code=identity_already_exists');
    await expect(restoreGoogleSession()).rejects.toThrow('account_conflict');
    expect(fetcher.mock.calls.every(([path]) => path !== '/api/guest')).toBe(true);
    expect(localStorage.getItem('bimasa.adult')).toBe('yes');
  });

  it('shows linking status for the signed player when the provider session belongs to a conflicting account', async () => {
    sdk.getSession.mockResolvedValue({data:{session:{user:{identities:[{provider:'google'}]}}},error:null});
    fetcher.mockResolvedValue({ok:true,json:async () => ({profile,googleLinked:false})});
    const {hasLinkedGoogle} = await import('../apps/web/src/auth');
    expect(await hasLinkedGoogle()).toBe(false);
    expect(fetcher).toHaveBeenCalledExactlyOnceWith('/api/session');
    expect(sdk.getSession).not.toHaveBeenCalled();
    fetcher.mockResolvedValue({ok:true,json:async () => ({profile,googleLinked:true})});
    expect(await hasLinkedGoogle()).toBe(true);
  });

  it('cleans failed PKCE callbacks and never exchanges an unverified session with the server', async () => {
    callback('login'); sdk.exchangeCodeForSession.mockResolvedValueOnce({data:{session:null},error:{message:'invalid verifier'}});
    const {restoreGoogleSession} = await import('../apps/web/src/auth');
    await expect(restoreGoogleSession()).rejects.toThrow('auth_failed');
    expect(page.search).toBe('');
    expect(fetcher.mock.calls.every(([path]) => path !== '/api/guest')).toBe(true);
  });
});
