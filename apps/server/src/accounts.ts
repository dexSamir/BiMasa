import {createHash, randomUUID} from 'node:crypto';
import type {FastifyInstance, FastifyRequest} from 'fastify';
import {z} from 'zod';
import type {Profile} from '../../../packages/shared/src/index';
import type {Store} from './store';

export const sessionCookie = 'bimasa_session';
export const providerMarker = (id: string) => createHash('sha256').update(id).digest('hex');

export function playerSessions(app: FastifyInstance, store: Store, now: () => number) {
  function active(player: string, id: string, expires: number) {
    if (!player || !Number.isFinite(expires) || expires <= now() || !store.data.profiles[player]) return false;
    if (id === 'legacy') return !store.data.legacySessionsDisabled[player];
    const session = store.data.playerSessions[id];
    return session?.player === player && session.expires === expires &&
      (!session.providerSession || !store.data.revokedProviderSessions[session.providerSession]);
  }

  function verify(value?: string): {profile:Profile; expires:number; id:string} | null {
    if (!value) return null;
    const verified = app.unsignCookie(value);
    if (!verified.valid || !verified.value) return null;
    const [player, expiry, id = 'legacy', extra] = verified.value.split('.');
    const expires = Number(expiry);
    if (extra || !active(player,id,expires)) return null;
    return {profile:store.data.profiles[player]!, expires, id};
  }

  function create(player: string, maxAge: number, providerSession?: string) {
    const created = now();
    const expires = created + maxAge * 1000;
    for (const [id, session] of Object.entries(store.data.playerSessions)) {
      if (session.expires <= created) delete store.data.playerSessions[id];
    }
    const previous = Object.entries(store.data.playerSessions).filter(([,session]) => session.player === player);
    previous.sort((a,b) => b[1].created-a[1].created);
    for (const [id] of previous.slice(19)) delete store.data.playerSessions[id];
    const id = randomUUID();
    store.data.playerSessions[id] = {player, created, expires, providerSession};
    return `${player}.${expires}.${id}`;
  }

  function revoke(player: string, id: string) {
    if (id === 'legacy') store.data.legacySessionsDisabled[player] = true;
    else if (store.data.playerSessions[id]?.player === player) {
      const marker = store.data.playerSessions[id].providerSession;
      if (marker) store.data.revokedProviderSessions[marker] = true;
      delete store.data.playerSessions[id];
    }
    else return false;
    return true;
  }

  function revokeAll(player: string) {
    store.data.legacySessionsDisabled[player] = true;
    for (const [id,session] of Object.entries(store.data.playerSessions)) {
      if (session.player === player) revoke(player,id);
    }
  }

  return {active,verify,create,revoke,revokeAll};
}

const revokeInput = z.object({id:z.union([z.string().uuid(),z.literal('legacy')])});
const deletion = z.object({confirm:z.literal(true)});

export function registerAccounts(app: FastifyInstance, options: {
  store: Store;
  sessions: ReturnType<typeof playerSessions>;
  secure?: boolean;
  now: () => number;
  commit: <T>(write: () => T) => Promise<T>;
  disconnect: (player: string) => void;
  leave: (player: string) => void;
  eraseRoomPlayerData: (player: string) => void;
}) {
  const {store,sessions,now,commit,disconnect,leave,eraseRoomPlayerData} = options;
  const auth = (request: FastifyRequest) => sessions.verify(request.cookies[sessionCookie]);
  const clear = {path:'/',secure:options.secure,httpOnly:true,sameSite:'lax' as const};
  app.get('/api/account/sessions', async (request, reply) => {
    reply.header('Cache-Control','no-store');
    const current = auth(request);
    if (!current) return reply.code(401).send({error:'unauthorized'});
    const entries: Array<{id:string;created:number|null;expires:number;current:boolean}> = Object.entries(store.data.playerSessions)
      .filter(([,session]) => session.player === current.profile.id && session.expires > now())
      .map(([id,{created,expires}]) => ({id,created,expires,current:id === current.id}));
    if (current.id === 'legacy') entries.push({id:'legacy',created:null,expires:current.expires,current:true});
    return {sessions:entries};
  });

  for (const mode of ['sign-out','sign-out-all','sessions/revoke','delete'] as const) {
    app.post('/api/account/' + mode, async (request, reply) => {
      reply.header('Cache-Control','no-store');
      const current = auth(request);
      if (!current) return reply.code(401).send({error:'unauthorized'});
      const parsed = mode === 'sessions/revoke' ? revokeInput.safeParse(request.body) : undefined;
      if (parsed && !parsed.success || mode === 'delete' && !deletion.safeParse(request.body).success) return reply.code(400).send({error:'invalid_payload'});
      const id = parsed?.data.id ?? current.id;
      const {profile:{id:player}} = current;
      const changed = await commit(() => {
        if (!auth(request)) return false;
        if (mode === 'sign-out' || mode === 'sessions/revoke') return sessions.revoke(player,id);
        sessions.revokeAll(player);
        if (mode === 'delete') {
          leave(player);
          eraseRoomPlayerData(player);
          deleteProfile(store,player);
        }
        return true;
      });
      if (!changed) return reply.code(404).send({error:'session_not_found'});
      disconnect(player);
      if (mode === 'delete' || mode === 'sign-out-all' || id === current.id) reply.clearCookie(sessionCookie,clear);
      return {ok:true};
    });
  }
}

function deleteProfile(store:Store, player:string) {
  const data = store.data;
  delete data.profiles[player];
  if (data.dailyKelime) delete data.dailyKelime.attempts[player];
  if (data.publicProfiles) delete data.publicProfiles[player];
  if(data.push){delete data.push.subscriptions[player];delete data.push.preferences[player];delete data.push.receipts[player];}
  for (const [name,owner] of Object.entries(data.usernameClaims??{})) if(owner===player) data.usernameClaims![name]=null;
  if (data.friendActivity) delete data.friendActivity[player];
  if (data.profileDetails) delete data.profileDetails[player];
  if (data.statistics) delete data.statistics[player];
  if (data.matchProgress) delete data.matchProgress[player];
  if (data.verifiedSocialProfiles) delete data.verifiedSocialProfiles[player];
  if (data.lastHumanPlayDay) delete data.lastHumanPlayDay[player];
  delete data.legacySessionsDisabled[player];
  for (const [provider,id] of Object.entries(data.authUsers)) if (id === player) {
    data.deletedProviderUsers[providerMarker(provider)] = true;
    delete data.authUsers[provider];
  }
  delete data.dmReceiptsDisabled?.[player];
  store.clearRequests(player);
  store.clearFollows(player);
  for (const entries of [data.friends,data.recent,data.blocks]) {
    delete entries[player];
    for (const [id, values] of Object.entries(entries)) entries[id] = values.filter(value => value !== player);
  }
  for (const key of Object.keys(data.dm)) if (key.split(':').includes(player)) delete data.dm[key];
  for (const cursors of [data.dmRead, data.dmHidden, data.dmMuted ?? {}, data.dmDelivered ?? {}, data.dmReadReceipts ?? {}]) {
    for (const key of Object.keys(cursors)) if (key.split(':').includes(player)) delete cursors[key];
  }
  // Reports, bans and attributed evidence retain their existing operational purpose.
}
