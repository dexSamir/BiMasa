import {createHash, randomBytes, randomUUID, scrypt, timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import type {FastifyInstance, FastifyRequest} from 'fastify';
import {z} from 'zod';
import type {Report, Store} from './store';

const derive = promisify(scrypt);
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
function reportTargetsPlayer(report:Pick<Report,'player'|'contentId'>) {
  // Editorial image reports use a synthetic target; captions target real authors.
  // This also recognizes caption reports saved before match-scoped content IDs.
  return !report.contentId || !report.player.startsWith('goygoy:');
}
const moderatorId = z.string().regex(/^[a-z0-9][a-z0-9_-]{1,39}$/);
const credentialFormat = /^[a-f0-9]{32}:[a-f0-9]{64}$/;
const accountSchema = z.object({
  id: moderatorId,
  name: z.string().trim().min(2).max(80),
  role: z.enum(['triage','reviewer','admin']),
  credential: z.string().regex(credentialFormat),
});
export type ModeratorAccount = z.infer<typeof accountSchema>;

export function parseModeratorAccounts(raw?: string): ModeratorAccount[] {
  if (!raw) return [];
  let accounts: ModeratorAccount[];
  try {
    accounts = z.array(accountSchema).max(50).parse(JSON.parse(raw));
  } catch {
    throw new Error('MODERATOR_ACCOUNTS must be a JSON array of valid moderator entries.');
  }
  if (new Set(accounts.map(account => account.id)).size !== accounts.length) throw new Error('Moderator IDs must be unique.');
  return accounts;
}

export async function createModeratorCredential(password: string) {
  if (password.length < 20 || password.length > 256) throw new Error('Use a 20–256 character moderator password.');
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(password, salt, 32) as Buffer;
  return salt + ':' + hash.toString('hex');
}

const login = z.object({id: moderatorId, password: z.string().min(20).max(256)});
const operatorAction = z.object({
  report: z.string().uuid(),
  action: z.enum(['assign','escalate','resolve','suspend','ban','restore']),
  hours: z.number().int().min(1).max(720).optional(),
  severity: z.enum(['standard','high','urgent']).optional(),
  note: z.string().trim().max(500).optional(),
});
const paging = z.object({limit: z.coerce.number().int().min(1).max(50).default(25), cursor: z.string().regex(/^[A-Za-z0-9_-]{1,140}$/).optional()});
const uuid = z.object({id:z.string().uuid()});
const cookieName = 'bimasa_mod';
const fourHours = 4 * 3600_000;
const cursorShape = z.object({resolved:z.boolean(),created:z.number().finite(),id:z.string().uuid()});
type ReportPosition = z.infer<typeof cursorShape>;
const positionOf = (report: Report): ReportPosition => ({resolved:Boolean(report.resolved),created:report.created,id:report.id});
const compare = (a: ReportPosition,b: ReportPosition) =>
  Number(a.resolved)-Number(b.resolved) || b.created-a.created || a.id.localeCompare(b.id);

const dummyCredential = '0'.repeat(32) + ':' + '0'.repeat(64);

export function registerModeration(app: FastifyInstance, options: {
  operators: ModeratorAccount[];
  secure?: boolean;
  store: Store;
  now: () => number;
  removePlayer: (id: string) => void;
  commit: <T>(write: () => T) => Promise<T>;
}) {
  const {store, now, removePlayer, commit} = options;
  const accounts = new Map(options.operators.map(account => [account.id, account]));
  const fingerprints = new Map(options.operators.map(account => [account.id, digest(account.credential + account.role)]));
  const attempts = new Map<string, {count:number; until:number}>();
  const cookie = {path:'/api/mod', httpOnly:true, sameSite:'strict' as const, secure:options.secure};

  function authenticate(request: FastifyRequest) {
    const token = request.cookies[cookieName];
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
    const key = digest(token);
    const session = store.data.moderatorSessions[key];
    if (!session || session.expires <= now() || session.fingerprint !== fingerprints.get(session.operator)) return null;
    const operator = accounts.get(session.operator);
    return operator ? {operator, key} : null;
  }

  app.post('/api/mod/login', async (request, reply) => {
    reply.header('Cache-Control','no-store');
    const parsed = login.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({error:'invalid_payload'});
    const time = now();
    for (const [key, value] of attempts) if (value.until <= time) attempts.delete(key);
    const key = request.ip;
    const limit = attempts.get(key) ?? {count:0, until:time + 60_000};
    if (attempts.size >= 4096 && !attempts.has(key)) return reply.code(429).send({error:'rate_limit'});
    if (++limit.count > 6) return reply.code(429).send({error:'rate_limit'});
    attempts.set(key, limit);
    const account = accounts.get(parsed.data.id);
    const [salt, expected] = (account?.credential ?? dummyCredential).split(':');
    const hash = await derive(parsed.data.password, salt, 32) as Buffer;
    if (!timingSafeEqual(hash, Buffer.from(expected,'hex')) || !account) return reply.code(401).send({error:'unauthorized'});
    const token = randomBytes(32).toString('hex');
    await commit(() => {
      for (const [key, session] of Object.entries(store.data.moderatorSessions)) {
        if (session.expires <= time || session.fingerprint !== fingerprints.get(session.operator)) delete store.data.moderatorSessions[key];
      }
      const own = Object.entries(store.data.moderatorSessions).filter(([, session]) => session.operator === account.id).sort((a,b) => b[1].created-a[1].created);
      for (const [key] of own.slice(4)) delete store.data.moderatorSessions[key];
      store.data.moderatorSessions[digest(token)] = {id:randomUUID(), operator:account.id, created:time, expires:time+fourHours, fingerprint:fingerprints.get(account.id)!};
    });
    reply.setCookie(cookieName, token, {...cookie,maxAge:fourHours / 1000});
    return {operator:{id:account.id,name:account.name,role:account.role}};
  });

  app.post('/api/mod/logout', async (request, reply) => {
    reply.header('Cache-Control','no-store');
    const auth = authenticate(request);
    if (auth) await commit(() => { delete store.data.moderatorSessions[auth.key]; });
    reply.clearCookie(cookieName,cookie);
    return {ok:true};
  });

  app.get('/api/mod/sessions', async (request, reply) => {
    reply.header('Cache-Control','no-store');
    const auth = authenticate(request);
    if (!auth) return reply.code(401).send({error:'unauthorized'});
    return {sessions:Object.entries(store.data.moderatorSessions)
      .filter(([, session]) => session.expires > now() && session.fingerprint === fingerprints.get(session.operator) && (auth.operator.role === 'admin' || auth.operator.id === session.operator))
      .map(([key,{id,operator,created,expires}]) => ({id,operator,created,expires, current:key === auth.key}))};
  });

  app.post('/api/mod/sessions/revoke', async (request, reply) => {
    reply.header('Cache-Control','no-store');
    const auth = authenticate(request);
    if (!auth) return reply.code(401).send({error:'unauthorized'});
    const parsed = uuid.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({error:'invalid_payload'});
    const removed = await commit(() => {
      if (!authenticate(request)) return false;
      const target = Object.entries(store.data.moderatorSessions).find(([, session]) => session.id === parsed.data.id);
      if (!target || (auth.operator.role !== 'admin' && auth.operator.id !== target[1].operator)) return false;
      delete store.data.moderatorSessions[target[0]];
      return true;
    });
    return removed ? {ok:true} : reply.code(404).send({error:'session_not_found'});
  });

  app.get('/api/mod/reports', async (request, reply) => {
    reply.header('Cache-Control','no-store');
    const auth = authenticate(request);
    if (!auth) return reply.code(401).send({error:'unauthorized'});
    const parsed = paging.safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({error:'invalid_payload'});
    const {limit,cursor} = parsed.data;
    const {reports, profiles, suspensions} = store.data;
    let anchor: ReportPosition | undefined;
    if (cursor) {
      const decoded = (() => {
        try { return cursorShape.safeParse(JSON.parse(Buffer.from(cursor,'base64url').toString())); }
        catch { return null; }
      })();
      if (!decoded?.success) return reply.code(400).send({error:'invalid_cursor'});
      anchor = decoded.data;
    }
    const ordered = [...reports].sort((a,b) => compare(positionOf(a), positionOf(b)));
    const candidates = anchor ? ordered.filter(report => compare(positionOf(report),anchor) > 0) : ordered;
    const page = candidates.slice(0,limit);
    return {
      operator:{id:auth.operator.id,name:auth.operator.name,role:auth.operator.role},
      nextCursor:candidates.length > limit ? Buffer.from(JSON.stringify(positionOf(page.at(-1)!))).toString('base64url') : null,
      reports:page.map(report => ({
        id:report.id, reason:report.reason, created:report.created, resolved:report.resolved,
        ageMs:Math.max(0,now()-report.created), assigned:report.assigned,
        status:report.resolved ? 'resolved' : report.escalated ? 'escalated' : 'open',
        severity:report.severity ?? 'standard',
        nickname:!reportTargetsPlayer(report) ? `Goygoy · ${report.contentId}` : profiles[report.player]?.nickname ?? '—',
        contentId:report.contentId,
        actionablePlayer:reportTargetsPlayer(report),
        suspension:suspensions[report.player] ?? null,
      })),
    };
  });

  app.get('/api/mod/reports/:id', async (request, reply) => {
    reply.header('Cache-Control','no-store');
    const auth = authenticate(request);
    if (!auth) return reply.code(401).send({error:'unauthorized'});
    if (auth.operator.role === 'triage') return reply.code(403).send({error:'forbidden'});
    const parsed = uuid.safeParse(request.params);
    if (!parsed.success) return reply.code(400).send({error:'invalid_payload'});
    const detail = await commit(() => {
      if (!authenticate(request)) return null;
      const report = store.data.reports.find(item => item.id === parsed.data.id);
      if (!report) return null;
      const previous = store.data.moderationActions.filter(action => action.player === report.player && action.action !== 'evidence_view').slice(-20);
      store.data.moderationActions.push({report:report.id,player:report.player,action:'evidence_view',time:now(),operator:auth.operator.id});
      return {evidence:report.evidence, context:report.context ?? [], previous};
    });
    return detail ?? reply.code(404).send({error:'report_not_found'});
  });

  app.post('/api/mod/action', async (request, reply) => {
    reply.header('Cache-Control','no-store');
    const auth = authenticate(request);
    if (!auth) return reply.code(401).send({error:'unauthorized'});
    const parsed = operatorAction.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({error:'invalid_payload'});
    const {action,hours,report:reportId,note,severity} = parsed.data;
    if ((['ban','restore'].includes(action) && auth.operator.role !== 'admin') ||
        (['resolve','suspend'].includes(action) && auth.operator.role === 'triage')) return reply.code(403).send({error:'forbidden'});
    if (!note && !['assign'].includes(action)) return reply.code(400).send({error:'note_required'});
    const changed = await commit(() => {
      if (!authenticate(request)) return false;
      const report = store.data.reports.find(item => item.id === reportId);
      if (!report) return false;
      if (!reportTargetsPlayer(report) && ['suspend','ban','restore'].includes(action)) return 'content_report' as const;
      const time = now();
      const prior = store.data.suspensions[report.player];
      const temporaryUntil = time + (hours ?? 24) * 3600_000;
      if (action === 'suspend' && prior && (prior.until === null || prior.until > temporaryUntil)) return 'stronger_sanction' as const;
      if (action === 'assign') report.assigned = auth.operator.id;
      if (action === 'escalate') {
        report.escalated = true;
        delete report.resolved;
      }
      if (severity) report.severity = severity;
      if (action === 'suspend' || action === 'ban') {
        const until = action === 'ban' ? null : temporaryUntil;
        store.data.suspensions[report.player] = {until,created:time,reason:report.reason};
        removePlayer(report.player);
      }
      if (action === 'restore') delete store.data.suspensions[report.player];
      if (['resolve','suspend','ban','restore'].includes(action)) report.resolved = time;
      store.data.moderationActions.push({report:reportId,player:report.player,action,time,operator:auth.operator.id,note});
      return true;
    });
    if (changed === 'stronger_sanction') return reply.code(409).send({error:'stronger_sanction'});
    if (changed === 'content_report') return reply.code(400).send({error:'invalid_action'});
    return changed ? {ok:true} : reply.code(404).send({error:'report_not_found'});
  });
}
