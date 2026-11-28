import type {SupabaseClient} from '@supabase/supabase-js';
import type {SessionResponse} from '@bimasa/shared';

type Config = {authMode: 'local' | 'supabase'; supabase?: {url: string; key: string; google: boolean}};
let configuration: Promise<Config> | undefined;
let client: Promise<SupabaseClient | null> | undefined;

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
    return createClient(config.supabase.url, config.supabase.key, {auth: {flowType: 'pkce', detectSessionInUrl: true}});
  }).catch(error => {
    client = undefined;
    throw error;
  });
  return client;
}

async function exchange(token?: string) {
  const headers: Record<string, string> = {'Content-Type': 'application/json'};
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch('/api/guest', {method: 'POST', headers, body: JSON.stringify({adult: true})});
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

export async function restoreGoogleSession(): Promise<SessionResponse | null> {
  if (localStorage.getItem('bimasa.adult') !== 'yes') return null;
  const supabase = await provider();
  if (!supabase) return null;
  const {data, error} = await supabase.auth.getSession();
  if (error) throw new Error('auth_failed');
  if (!data.session) return null;
  return exchange(data.session.access_token);
}

export async function googleAccount(link: boolean) {
  const config = await authConfig();
  if (!config.supabase?.google) throw new Error('auth_failed');
  const supabase = (await provider())!;
  const options = {redirectTo: new URL('/', window.location.origin).href};
  const result = link
    ? await supabase.auth.linkIdentity({provider:'google', options})
    : await supabase.auth.signInWithOAuth({provider:'google', options});
  if (result.error) throw new Error('auth_failed');
}

export async function hasLinkedGoogle() {
  const supabase = await provider();
  if (!supabase) return false;
  const {data} = await supabase.auth.getSession();
  return data.session?.user.identities?.some(identity => identity.provider === 'google') ?? false;
}

export async function forgetProviderSession(all: boolean) {
  localStorage.removeItem('bimasa.adult');
  const supabase = await provider();
  if (supabase) {
    const {error} = await supabase.auth.signOut({scope:all ? 'global' : 'local'});
    if (error) throw error;
  }
}
