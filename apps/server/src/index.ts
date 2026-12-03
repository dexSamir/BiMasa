import {randomBytes} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createServer} from './server';
import {parseModeratorAccounts} from './moderation';
import {openPostgres} from './postgres';
import {databaseCaFromEnv} from './database-ca';
import {deploymentOrigin, validateProduction} from './staging-policy';
import {performanceMetrics} from './performance-metrics';

const importsMs = performance.now();
if (existsSync('.env')) process.loadEnvFile('.env');

const production = process.env.NODE_ENV === 'production';
const dataDir = resolve(process.env.BIMASA_DATA_DIR ?? '.bimasa');
const localKey = resolve(dataDir, 'session-key');

function developmentSecret() {
  mkdirSync(dataDir, {recursive: true, mode: 0o700});
  if (!existsSync(localKey)) {
    try {
      writeFileSync(localKey, randomBytes(48).toString('hex'), {mode: 0o600, flag: 'wx'});
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
  }
  return readFileSync(localKey, 'utf8');
}

const secret = process.env.SESSION_SECRET ?? (production ? '' : developmentSecret());
if (secret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters.');
const address = process.env.SUPABASE_URL;
const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const moderatorAccounts = parseModeratorAccounts(process.env.MODERATOR_ACCOUNTS);
validateProduction(process.env, moderatorAccounts);
if (Boolean(address) !== Boolean(publicKey)) throw new Error('Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY together.');
if (publicKey && !publicKey.startsWith('sb_publishable_')) {
  let role: string | undefined;
  try {
    role = JSON.parse(Buffer.from(publicKey.split('.')[1] ?? '', 'base64url').toString()).role;
  } catch {
    // Reject malformed and secret keys before making a public config response.
  }
  if (role !== 'anon') throw new Error('SUPABASE_PUBLISHABLE_KEY must be a publishable or legacy anon key.');
}

function numberSetting(name: string, fallback: number, minimum: number, maximum: number) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < minimum || value > maximum) throw new Error(`${name} must be between ${minimum} and ${maximum}.`);
  return value;
}

const port = numberSetting('PORT', 3001, 1, 65_535);
const metrics = process.env.BIMASA_PERF_LOG === 'true' ? performanceMetrics() : undefined;
const beforeDatabase = performance.now();
const database = process.env.DATABASE_URL
  ? await openPostgres(process.env.DATABASE_URL, databaseCaFromEnv(process.env), metrics?.observe)
  : undefined;
const beforeSetup = performance.now();
const server = await createServer({
  secret,
  secure: production,
  publicOrigin: deploymentOrigin(process.env),
  storePath: resolve(dataDir, 'social.json'),
  webRoot: resolve(process.env.WEB_ROOT ?? 'dist/web'),
  trustProxy: process.env.TRUST_PROXY,
  renderEdge: production && process.env.RENDER === 'true',
  moderatorAccounts,
  betaFeedback: process.env.BETA_FEEDBACK === 'true',
  riskVerification: process.env.BETA_RISK_VERIFY === 'true',
  observe: metrics?.observe,
  database,
  supabase: address && publicKey ? {url: address, key: publicKey, google: process.env.SUPABASE_GOOGLE === 'true'} : undefined,
  grace: numberSetting('RECONNECT_GRACE_MS', 60_000, 10_000, 600_000),
  turnMs: numberSetting('TURN_MS', 45_000, 5_000, 300_000),
  goygoyLocalReview: process.env.GOYGOY_LOCAL_CONTENT_REVIEW === 'true',
  goygoyStagingTesters: process.env.GOYGOY_STAGING_TEST_MODE === 'true'
    ? process.env.GOYGOY_STAGING_TESTER_IDS?.split(',').map(id => id.trim()).filter(Boolean)
    : undefined,
  goygoyTiming: {
    selection: numberSetting('GOYGOY_SELECTION_MS', 30_000, 5_000, 120_000),
    voting: numberSetting('GOYGOY_VOTING_MS', 25_000, 5_000, 120_000),
    results: numberSetting('GOYGOY_RESULTS_MS', 10_000, 5_000, 30_000),
  },
});
const beforeListen = performance.now();
await server.listen({host: process.env.GOYGOY_LOCAL_CONTENT_REVIEW === 'true' ? '127.0.0.1' : process.env.HOST ?? (production ? '127.0.0.1' : '0.0.0.0'), port});
const listeningMs = performance.now();
console.info(`BiMasa listening on port ${port}`, {
  importsMs: Math.round(importsMs),
  ...(database && {databaseOpenAndSnapshotMs: Math.round(beforeSetup - beforeDatabase)}),
  applicationSetupMs: Math.round(beforeListen - beforeSetup),
  listenMs: Math.round(listeningMs - beforeListen),
  processToListeningMs: Math.round(listeningMs),
});
let shuttingDown = false;
for (const signal of ['SIGINT','SIGTERM'] as const) process.once(signal, () => {
  if (shuttingDown) return;
  shuttingDown = true;
  void server.close().catch(() => {
    console.error('BiMasa could not finish a graceful shutdown.');
    process.exitCode = 1;
  }).finally(() => metrics?.close());
});
