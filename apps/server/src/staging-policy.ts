import type {ModeratorAccount} from './moderation';

export function deploymentOrigin(env: NodeJS.ProcessEnv) {
  return env.PUBLIC_ORIGIN ?? (env.RENDER === 'true' ? env.RENDER_EXTERNAL_URL : undefined);
}

function httpsAddress(value: string | undefined, originOnly: boolean) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password &&
      !url.search && !url.hash && (!originOnly || value === url.origin);
  } catch {
    return false;
  }
}

export function validateProduction(
  env: NodeJS.ProcessEnv, moderators: ReadonlyArray<ModeratorAccount>,
) {
  if (env.NODE_ENV !== 'production') return;
  if (!httpsAddress(deploymentOrigin(env), true)) {
    throw new Error('Production requires an exact HTTPS PUBLIC_ORIGIN without a path or trailing slash.');
  }
  if ((env.BETA_INVITE?.trim().length ?? 0) < 24 || (env.BETA_INVITE?.trim().length ?? 0) > 256) {
    throw new Error('Production requires BETA_INVITE with 24–256 characters.');
  }
  if (!moderators.some(({role}) => role === 'admin')) {
    throw new Error('Production requires a named moderator admin.');
  }
  if (!env.DATABASE_URL) throw new Error('Production requires DATABASE_URL.');
  if (env.RENDER === 'true' && !env.DATABASE_CA_CERT?.trim() && !env.DATABASE_CA_CERT_BASE64?.trim()) {
    throw new Error('Render requires DATABASE_CA_CERT or DATABASE_CA_CERT_BASE64 for verified database TLS.');
  }
  if (env.SUPABASE_URL && !httpsAddress(env.SUPABASE_URL, true)) {
    throw new Error('Production requires an HTTPS Supabase origin.');
  }
  if (env.SUPABASE_GOOGLE === 'true' && (!env.SUPABASE_URL || env.GOOGLE_OAUTH_VERIFIED !== 'true')) {
    throw new Error('Enable Google only after hosted verification and set GOOGLE_OAUTH_VERIFIED=true.');
  }
  if (env.BETA_RISK_VERIFY === 'true' && env.SUPABASE_GOOGLE !== 'true') {
    throw new Error('BETA_RISK_VERIFY requires verified Google account linking.');
  }
}
