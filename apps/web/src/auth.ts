import type {SupabaseClient} from '@supabase/supabase-js';
import type {SessionResponse} from '@bimasa/shared';

type Config = {authMode: 'local' | 'supabase'; supabase?: {url: string; key: string; google: boolean}};
let configuration: Promise<Config> | undefined;
let client: Promise<SupabaseClient | null> | undefined;
let linkingToken: string | undefined;

export function authConfig() {
  configuration ??= fetch('/api/config').then(async response => {
    if (!response.ok) throw new Error('error');
    return response.json() as Promise<Config>;
  }).catch(error => {
    configuration = undefined;
    throw error;
  });
  return configuration;
}

async function provider() {
  client ??= authConfig().then(async config => {
    if (!config.supabase) return null;
    const {createClient} = await import('@supabase/supabase-js');
    return createClient(config.supabase.url, config.supabase.key, {
      auth: {flowType: 'pkce', detectSessionInUrl: false},
      global: {fetch: async (input, init) => {
        const address = new URL(input instanceof Request ? input.url : String(input));
        if (address.origin === new URL(config.supabase!.url).origin && address.pathname.endsWith('/user/identities/authorize')) {
          const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
          // linkIdentity reads shared browser storage again. A second tab must
          // not swap the authorized subject between preflight and this request.
          if (!linkingToken || headers.get('Authorization') !== `Bearer ${linkingToken}`) throw new Error('auth_failed');
        }
        return fetch(input, init);
      }},
    });
  }).catch(error => {
    client = undefined;
    throw error;
  });
  return client;
}

async function exchange(token?: string, auth?: 'link' | 'login') {
  const headers: Record<string, string> = {'Content-Type': 'application/json'};
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch('/api/guest', {method: 'POST', headers, body: JSON.stringify({adult: true, auth})});
  const body = await response.json() as SessionResponse & {error?: string};
  if (!response.ok) throw new Error(body.error ?? 'error');
  return body;
}

export async function createGuestSession() {
  const supabase = await provider();
  if (!supabase) return exchange();
  const current = await supabase.auth.getSession();
  if (current.data.session) return exchange(current.data.session.access_token);
  const {data, error} = await supabase.auth.signInAnonymously();
  if (error || !data.session) throw new Error('auth_failed');
  return exchange(data.session.access_token);
}

const pendingKey = 'bimasa.google.pending';
let restoring: Promise<SessionResponse | null> | undefined;

export function isGoogleCallback() {
  const query = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.slice(1));
  return query.has('code') || query.has('error') || query.has('error_code') || hash.has('error');
}

function clearCallback() {
  const url = new URL(window.location.href);
  for (const key of ['code', 'error', 'error_code', 'error_description']) url.searchParams.delete(key);
  if (new URLSearchParams(url.hash.slice(1)).has('error')) url.hash = '';
  window.history.replaceState(window.history.state, '', url);
  sessionStorage.removeItem(pendingKey);
}

export function restoreGoogleSession(): Promise<SessionResponse | null> {
  // React can request restoration twice while the single-use PKCE code is pending.
  if (restoring) return restoring;
  restoring = restore().finally(() => { restoring = undefined; });
  return restoring;
}

async function restore(): Promise<SessionResponse | null> {
  const callback = isGoogleCallback();
  try {
    if (localStorage.getItem('bimasa.adult') !== 'yes') {
      if (callback) throw new Error('adult_required');
      return null;
    }
    const supabase = await provider();
    if (!supabase) {
      if (callback) throw new Error('auth_failed');
      return null;
    }
    if (callback) {
      const query = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const oauthError = query.get('error_code') ?? query.get('error') ?? hash.get('error');
      if (oauthError) throw new Error(['identity_already_exists', 'identity_already_linked'].includes(oauthError) ? 'account_conflict' : 'auth_failed');
      let pending: {intent?: string; time?: number} = {};
      try { pending = JSON.parse(sessionStorage.getItem(pendingKey) ?? '{}'); } catch { /* Invalid local intent. */ }
      if (!['link', 'login'].includes(pending.intent ?? '') || typeof pending.time !== 'number' ||
        Date.now() - pending.time > 10 * 60_000 || pending.time > Date.now()) throw new Error('auth_failed');
      const code = query.get('code');
      if (!code || code.length > 4096) throw new Error('auth_failed');
      // The SDK verifies the locally stored PKCE verifier; Supabase validates OAuth state.
      const {data, error} = await supabase.auth.exchangeCodeForSession(code);
      if (error || !data.session) throw new Error('auth_failed');
      return await exchange(data.session.access_token, pending.intent as 'link' | 'login');
    }
    const {data, error} = await supabase.auth.getSession();
    if (error) throw new Error('auth_failed');
    if (!data.session) return null;
    return exchange(data.session.access_token);
  } finally {
    if (callback) clearCallback();
  }
}

export async function googleAccount(link: boolean) {
  const config = await authConfig();
  if (!config.supabase?.google) throw new Error('auth_failed');
  const supabase = (await provider())!;
  let approvedToken: string | undefined;
  if (link) {
    // The server must still recognize the signed guest at callback time.
    const response = await fetch('/api/session');
    if (!response.ok || !(await response.json() as SessionResponse).profile) throw new Error('unauthorized');
    const {data, error} = await supabase.auth.getSession();
    if (error) throw new Error('auth_failed');
    const headers: Record<string, string> = {};
    if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
    const ownership = await fetch('/api/account/google/link-session', {method:'POST', headers});
    const approved = await ownership.json() as {reuse?: boolean; error?: string};
    if (!ownership.ok) throw new Error(approved.error ?? 'auth_failed');
    approvedToken = data.session?.access_token;
    if (!approved.reuse) {
      if (data.session) {
        const signedOut = await supabase.auth.signOut({scope:'local'});
        if (signedOut.error) throw new Error('auth_failed');
      }
      const anonymous = await supabase.auth.signInAnonymously();
      if (anonymous.error || !anonymous.data.session) throw new Error('auth_failed');
      approvedToken = anonymous.data.session.access_token;
    }
    if (!approvedToken) throw new Error('auth_failed');
  }
  sessionStorage.setItem(pendingKey, JSON.stringify({intent: link ? 'link' : 'login', time: Date.now()}));
  const options = {redirectTo: new URL('/', window.location.origin).href, scopes: 'openid email profile', queryParams: {prompt: 'select_account'}};
  try {
    linkingToken = approvedToken;
    const result = link
      ? await supabase.auth.linkIdentity({provider:'google', options})
      : await supabase.auth.signInWithOAuth({provider:'google', options});
    if (result.error) throw new Error('auth_failed');
  } catch (error) {
    sessionStorage.removeItem(pendingKey);
    throw error;
  } finally {
    linkingToken = undefined;
  }
}

export async function hasLinkedGoogle() {
  // The provider's browser session may belong to another player after a refused
  // account link. Only the current signed app session identifies this profile.
  const response = await fetch('/api/session');
  if (!response.ok) throw new Error('auth_failed');
  const session = await response.json() as SessionResponse;
  return Boolean(session.profile && session.googleLinked);
}

export async function forgetProviderSession(all: boolean) {
  localStorage.removeItem('bimasa.adult');
  const supabase = await provider();
  if (supabase) {
    const {error} = await supabase.auth.signOut({scope:all ? 'global' : 'local'});
    if (error) throw error;
  }
}
