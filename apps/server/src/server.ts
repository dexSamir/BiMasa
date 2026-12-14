import {registerCizgiContent} from './cizgi-content';
import {cizgiGame} from '../../../packages/game-cizgi/src/index';
import {indexingAllowed,missingPage,publicMetadata,publicNavigation,registerPublicContent} from './public-content';
import {releaseFeaturesFromEnv,type ReleaseFeatures} from './release-features';
import {registerPublicProfileActions} from './public-profile-actions';
import {randomInt, randomUUID} from 'node:crypto';
import {z} from 'zod';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {isIP} from 'node:net';
import {resolve} from 'node:path';
import {setImmediate as nextTurn} from 'node:timers/promises';
import Fastify, {LogController, type FastifyRequest} from 'fastify';
import cookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import {Server as SocketServer} from 'socket.io';
import {createClient} from '@supabase/supabase-js';
import {avatarCategories, earnedProfileBadges, profileBadges, type Ack, type GameView} from '../../../packages/shared/src/index';
import {RuleError, type GamePlugin} from '../../../packages/game-core/src/index';
import {challengePreviewSchema, chatThemeSchema, commandSchema, guestSchema, profileSchema, visitSchema} from './protocol';
import {activityView} from './retention';
import {gameDriver} from './game-room';
import {cleanMessage, SocialRooms} from './social';
import type {Room} from './rooms';
import {renk} from '../../../packages/game-renk/src/index';
import {okey} from '../../../packages/game-okey/src/index';
import {memeCatalog, approvedAssets} from '../../../packages/game-goygoy/src/content';
import {kelime} from '../../../packages/game-kelime/src/index';
import {goygoy, type GoygoyTiming} from '../../../packages/game-goygoy/src/index';
import {Store, type SocialData} from './store';
import {playerSessions, providerMarker, registerAccounts, sessionCookie} from './accounts';
import {registerModeration, type ModeratorAccount} from './moderation';
import {betaFeedbackInput, feedbackReceipt, surveyReceipt} from './beta-feedback';
import {recordPerformance, type PerformanceObserver, type PerformanceSample} from './performance-metrics';
import {privateImages, matchesEtag} from './private-images';
import {answerDaily, dailyView, startDaily} from './daily-kelime';
import {publicProfile, savePublicProfile, profileMetadata} from './public-profiles';
import {pushService,defaultPushPreferences,pushPreferencesSchema,pushSubscriptionSchema,type PushConfig} from './push';

const animals = ['Tilki', 'Panda', 'Kuş', 'Kedi', 'Ayı', 'Tavşan'];
const descriptors = ['Gizemli', 'Sakin', 'Neşeli', 'Uykucu', 'Kahveli', 'Meraklı', 'Gezgin', 'Nazik', 'Şanslı'];

export type ServerOptions = {
  secret: string;
  features?:Partial<ReleaseFeatures>;
  push?:PushConfig;
  publicOrigin?: string;
  storePath?: string;
  webRoot?: string;
  secure?: boolean;
  trustProxy?: string;
  renderEdge?: boolean;
  grace?: number;
  now?: () => number;
  turnMs?: number;
  goygoyTiming?: GoygoyTiming;
  goygoyGame?: typeof goygoy;
  betaFeedback?: boolean;
  riskVerification?: boolean;
  observe?: PerformanceObserver;
  supabase?: {url: string; key: string; google: boolean};
  moderatorAccounts?: ModeratorAccount[];
  database?: {load: () => Promise<Partial<SocialData> | undefined>; save: (data: SocialData) => Promise<void>; close: () => Promise<void>};
};

export async function createServer(options: ServerOptions) {
  function visitorAddress(request: FastifyRequest) {
    // Render's public Cloudflare ingress overwrites this header. Other deployments
    // keep Fastify's explicit proxy trust configuration.
    const edge = options.renderEdge && request.headers['cf-connecting-ip'];
    return typeof edge === 'string' && isIP(edge) ? edge : request.ip;
  }
  const app = Fastify({
    bodyLimit: 16_384,
    trustProxy: options.trustProxy ?? false,
    logController: new LogController({disableRequestLogging:true}),
    logger: options.secure ? {
      redact: ['req.headers', 'res.headers', 'req.body'],
      serializers: {err: () => ({type: 'ApplicationError', message:'Application operation failed', stack:''})},
    } : false,
  });
  await app.register(cookie, {secret: options.secret});
  const store = new Store(options.database ? undefined : options.storePath, await options.database?.load());
  const authentication = options.supabase && createClient(options.supabase.url, options.supabase.key, {
    auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false},
  });
  const authMode = authentication ? 'supabase' : 'local';
  const now = options.now ?? Date.now;
  const features={...releaseFeaturesFromEnv({NODE_ENV:options.secure?'production':'development'}),...options.features};
  const published = new Set(approvedAssets.map(card => card.id));
  const reviewCards = memeCatalog.filter(card => !published.has(card.id));
  const reviewById = new Map(reviewCards.map(card => [card.id, card]));
  const rooms: SocialRooms = new SocialRooms(store, now, options.grace,
    {cizgi:measuredGame(cizgiGame),kelime: measuredGame(kelime), renk: measuredGame(renk), okey: measuredGame(okey), goygoy: measuredGame(options.goygoyGame ?? goygoy)}, options.turnMs, options.goygoyTiming);
  rooms.releaseFeatures=features;
  rooms.riskVerification = options.riskVerification === true;
  const requests = new Map<string, {count: number; expiry: number}>();

  function allowedOrigin(origin: string | undefined, host: string | undefined) {
    if (!origin) return true;
    if (options.publicOrigin) return origin === options.publicOrigin;
    try {
      const parsed = new URL(origin);
      return parsed.host === host || (!options.secure && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) && parsed.port === '5173');
    } catch {
      return false;
    }
  }

  const sessions = playerSessions(app,store,now);
  const sessionFor = sessions.verify;
  const profileFor = (cookieValue: string | undefined) => sessionFor(cookieValue)?.profile ?? null;

  function limited(key: string, count: number, window: number) {
    let entry = requests.get(key);
    if (!entry || entry.expiry <= now()) {
      entry = {count: 0, expiry: now() + window};
      requests.set(key, entry);
    }
    entry.count++;
    return entry.count > count;
  }

  const io = new SocketServer(app.server, {
    maxHttpBufferSize: 64_000,
    allowRequest: (request, done) => done(null, allowedOrigin(request.headers.origin, request.headers.host)),
  });
  const clients = new Map<string, Set<string>>();
  let pending = Promise.resolve();
  let storageFailed = false;
  let draining = false;
  let queueDepth = 0;
  let analyticsDirty = false;
  let analyticsFlushAt = 0;
  const observe = options.observe;
  function measure(kind: PerformanceSample['kind'], started: number | undefined) {
    if (observe && started !== undefined) {
      recordPerformance(observe, {kind, ms: performance.now() - started, depth: queueDepth, rooms: rooms.rooms.size});
    }
  }
  function measuredGame<State>(plugin: GamePlugin<State, GameView> & {deckSize?: number}) {
    const driver = gameDriver(plugin);
    const project = driver.project;
    driver.project = (...args) => {
      const view = project(...args);
      if (view.kind !== 'goygoy') return view;
      const card = (item: typeof view.hand[number]) => reviewById.has(item.id)
        ? {...item,asset:`/api/goygoy-review/cards/${item.id}`} : item;
      return {...view, hand:view.hand.map(card),
        entries:view.entries.map(entry => ({...entry,meme:card(entry.meme)})),
        history:view.history.map(round => ({...round,entries:round.entries.map(entry => ({...entry,meme:card(entry.meme)}))}))};
    };
    if (!options.observe) return driver;
    return {...driver, apply(...args: Parameters<typeof driver.apply>) {
      const started = performance.now();
      try { return driver.apply(...args); }
      finally { measure('engine', started); }
    }};
  }
  function recordVisit(name: string) {
    store.track(name, now());
    analyticsDirty = true;
  }
  type GameWork = {
    entered?: number;
    run: (audience: Set<string>) => {changed:boolean; lobbyChanged:boolean};
    finish: (result: Ack) => void;
  };
  let gameBatch: GameWork[] | undefined;
  function serialize<T>(operation: () => Promise<T>) {
    // Any other queued operation is an ordering barrier for subsequent moves.
    gameBatch = undefined;
    const entered = observe && performance.now();
    queueDepth++;
    const next = pending.then(async () => {
      try {
        measure('queue', entered);
        if (storageFailed) throw new RuleError('storage_unavailable');
        return await operation();
      } finally {
        queueDepth--;
      }
    });
    pending = next.then(() => undefined, () => undefined);
    return next;
  }

  const push=pushService(store.data,features.webPush?options.push:undefined,now,(recipient,endpoint)=>{
    void serialize(async()=>{
      const data=store.data.push;if(!data)return;
      data.subscriptions[recipient]=(data.subscriptions[recipient]??[]).filter(s=>s.endpoint!==endpoint);
      await persist();
    }).catch(()=>{});
  });

  async function persist() {
    const constructing = observe && performance.now();
    store.data.rooms = [...rooms.rooms.values()];
    measure('snapshot', constructing);
    const started = observe && performance.now();
    analyticsDirty = false;
    analyticsFlushAt = now() + 30_000;
    try {
      if (options.database) await options.database.save(store.data);
      else await store.save();
    } catch (error) {
      storageFailed = true;
      app.log.error(error);
      throw new RuleError('storage_unavailable');
    } finally {
      measure('persist', started);
    }
  }
  function activeSocket(id: string) {
    const socket = io.sockets.sockets.get(id);
    if (socket && !sessions.active(socket.data.profileId,socket.data.sessionId,socket.data.expires)) {
      socket.emit('session_expired');
      socket.disconnect(true);
      return undefined;
    }
    return socket;
  }

  let lobby = rooms.publicTables();
  let lobbyStamp = JSON.stringify(lobby);
  let practiceOffers = new Set<string>();
  const discoveryStamps=new Map<string,string>();
  let sessionSequence = 0;
  const publish = (audience: Iterable<string> = clients.keys(), refreshLobby = true) => {
    const projecting = observe && performance.now();
    if (refreshLobby) {
      const nextLobby = rooms.publicTables();
      const nextStamp = JSON.stringify(nextLobby);
      const lobbyChanged=nextStamp !== lobbyStamp;
      if (lobbyChanged) {
        lobby = nextLobby;
        lobbyStamp = nextStamp;
        for (const [id, sockets] of clients) {
          if (rooms.roomFor(id) || rooms.queue.has(id)) continue;
          for (const socketId of sockets) {
            const socket = activeSocket(socketId);
            if (!socket) continue;
            socket.emit('lobby', lobby);
            socket.data.lobbyStamp = lobbyStamp;
          }
        }
      }
      const offers = new Set([...rooms.practiceSearches.keys()].filter(id => rooms.practiceMatchAvailable(id)));
      const recipients = new Set(audience);
      // Compare filtered discovery independently of the homepage's capped lobby.
      // This also catches a same-game room outside that list and block changes.
      for (const id of clients.keys()) {
        if (!rooms.roomFor(id)?.practice) {discoveryStamps.delete(id);continue;}
        const stamp=JSON.stringify(rooms.liveTables(id));
        if (discoveryStamps.get(id)!==stamp) {discoveryStamps.set(id,stamp);recipients.add(id);}
      }
      for (const id of discoveryStamps.keys()) if (!clients.has(id)) discoveryStamps.delete(id);
      for (const id of offers) if (!practiceOffers.has(id)) recipients.add(id);
      for (const id of practiceOffers) if (!offers.has(id)) recipients.add(id);
      practiceOffers = offers;
      measure('lobby', projecting);
      publishSessions(recipients);
    } else publishSessions(new Set(audience));
  };
  function publishSessions(recipients: Set<string>) {
    const started = observe && performance.now();
    const sequence = ++sessionSequence;
    for (const id of recipients) {
      const sockets = clients.get(id);
      if (!sockets?.size) continue;
      const active = [...sockets].map(activeSocket).filter(socket => socket !== undefined);
      if (!active.length) continue;
      const view = {...rooms.session(id), sequence};
      for (const socket of active) {
        if (!view.room && !view.queue) {
          if (socket.data.lobbyStamp !== lobbyStamp) socket.emit('lobby', lobby);
          socket.data.lobbyStamp = lobbyStamp;
        } else delete socket.data.lobbyStamp;
        socket.emit('session', view);
      }
    }
    scheduleUnoActions();
    measure('broadcast', started);
  }

  function queueGame(run: GameWork['run']): Promise<Ack> {
    let batch = gameBatch;
    if (!batch || batch.length >= 64) {
      const work: GameWork[] = [];
      void serialize(async () => {
        // Gather neighboring socket packets, then seal before mutating state.
        await nextTurn();
        if (gameBatch === work) gameBatch = undefined;
        const audience = new Set<string>();
        const accepted: GameWork[] = [];
        // Gameplay can change public match status, but never the room roster.
        let lobbyChanged = false;
        let changed = false;
        for (const item of work) {
          measure('action.queue', item.entered);
          const started = observe && performance.now();
          try {
            const result = item.run(audience);
            changed = result.changed || changed;
            lobbyChanged = result.lobbyChanged || lobbyChanged;
            accepted.push(item);
          } catch (error) {
            if (!(error instanceof RuleError)) app.log.error(error);
            item.finish({ok: false, error: error instanceof RuleError ? error.code : 'internal_error'});
          } finally {
            measure('mutation', started);
          }
        }
        if (accepted.length) {
          if (changed) await persist();
          publish(audience, lobbyChanged);
          for (const item of accepted) item.finish({ok: true});
        }
      }).catch(error => {
        if (gameBatch === work) gameBatch = undefined;
        const reason = error instanceof RuleError ? error.code : 'internal_error';
        if (!(error instanceof RuleError)) app.log.error(error);
        for (const item of work) item.finish({ok: false, error: reason});
      });
      gameBatch = work;
      batch = work;
    }
    const queued = batch;
    const entered = observe && performance.now();
    return new Promise(resolve => queued.push({entered, run, finish:resolve}));
  }

  let presenceTimer: ReturnType<typeof setTimeout> | undefined;
  function schedulePresence() {
    presenceTimer ??= setTimeout(() => {
      presenceTimer = undefined;
      if (!storageFailed) void serialize(async () => publish()).catch(error => app.log.error(error));
    }, 150);
    presenceTimer.unref();
  }

  io.use((socket, next) => {
    const session = sessionFor(app.parseCookie(socket.request.headers.cookie ?? '')[sessionCookie]);
    if (storageFailed) return next(new Error('storage_unavailable'));
    if (!session) return next(new Error('unauthorized'));
    socket.data.profileId = session.profile.id;
    socket.data.sessionId = session.id;
    socket.data.expires = session.expires;
    next();
  });

  io.on('connection', socket => {
    const id: string = socket.data.profileId;
    const initialized = serialize(async () => {
      if (!socket.connected) return;
      if (!activeSocket(socket.id)) return;
      const previous = rooms.roomFor(id);
      const previousPlayers = previous?.players.map(player => player.id) ?? [];
      const group = clients.get(id) ?? new Set<string>();
      group.add(socket.id);
      clients.set(id, group);
      rooms.connect(id);
      const room = rooms.roomFor(id);
      if (previous || room) await persist();
      publish(new Set([id, ...previousPlayers, ...(room?.players.map(player => player.id) ?? [])]));
      schedulePresence();
    }).catch(error => {
      app.log.error(error);
      socket.disconnect(true);
    });
    socket.on('clock', (reply: unknown) => {
      if (typeof reply === 'function' && activeSocket(socket.id) && !limited(`clock:${id}`, 8, 25_000)) reply(now());
    });
    socket.on('command', async (payload: unknown, acknowledgement: unknown) => {
      if (typeof acknowledgement !== 'function') return;
      const ack = (result: Ack) => {
        const started = observe && performance.now();
        (acknowledgement as (result: Ack) => void)(result);
        measure('ack', started);
      };
      if (!sessions.active(socket.data.profileId,socket.data.sessionId,socket.data.expires)) {
        ack({ok:false,error:'unauthorized'});
        activeSocket(socket.id);
        return;
      }
      if (limited(`socket:${id}`, 100, 10_000)) return ack({ok: false, error: 'rate_limit'});
      const validation = observe && performance.now();
      const parsed = commandSchema.safeParse(payload);
      measure('validation', validation);
      if (!parsed.success) return ack({ok: false, error: 'invalid_payload'});
      if (parsed.data.type === 'friend.invite' && limited(`friend-invite:${id}:${parsed.data.player}`, 2, 60_000)) return ack({ok:false,error:'rate_limit'});
      if ((parsed.data.type === 'room.join' || parsed.data.type === 'room.public.join') && limited(`code:${id}`, 12, 60_000)) return ack({ok: false, error: 'rate_limit'});
      try {
        await initialized;
        if (parsed.data.type === 'analytics') {
          if (!activeSocket(socket.id)) return ack({ok:false,error:'unauthorized'});
          recordVisit(parsed.data.name);
          return ack({ok: true});
        }
        function requireConnection() {
          if (!socket.connected || !sessions.active(socket.data.profileId,socket.data.sessionId,socket.data.expires) || !clients.get(id)?.has(socket.id)) throw new RuleError('offline');
        }
        const command = parsed.data;
        if (command.type === 'game.action' || command.type === 'cizgi.draft') {
          if(command.type==='cizgi.draft'&&limited(`cizgi-draft:${id}`,8,10_000))return ack({ok:false,error:'rate_limit'});
          return ack(await queueGame(audience => {
            requireConnection();
            const room = rooms.roomFor(id);
            const status = room?.status;
            const changed = rooms.command(id, command);
            if(command.type==='cizgi.draft')audience.add(id);
            else for (const player of rooms.roomFor(id)?.players ?? []) audience.add(player.id);
            return {changed:changed === true, lobbyChanged:room?.status !== status};
          }));
        }
        await serialize(async () => {
          requireConnection();
          const previousRoom = rooms.roomFor(id);
          const cohort = new Set([id, ...(previousRoom?.players.map(player => player.id) ?? [])]);
          if ('player' in command) cohort.add(command.player);
          const mutating = observe && performance.now();
          const result = rooms.command(id, command);
          measure('mutation', mutating);
          if (result === false && ['dm.read', 'dm.delivered', 'social.follow', 'social.unfollow', 'social.notification.read', 'goygoy.report'].includes(command.type)) return;
          const currentRoom = rooms.roomFor(id);
          for (const player of currentRoom?.players ?? []) cohort.add(player.id);
          if (command.type === 'room.spectators' && currentRoom) {
            for (const friend of rooms.spectatorAudience(currentRoom)) cohort.add(friend);
          }
          // Typing and avatar reactions only update ephemeral room signals.
          const notice=command.type==='social.follow'?store.data.followNotifications?.[command.player]?.findLast(n=>n.follower===id):undefined;
          const pushJobs=notice&&command.type==='social.follow'?push.prepare(command.player,id,'follows',notice.id):[];
          if (command.type !== 'chat.typing' && command.type !== 'social.react') await persist();
          push.deliver(pushJobs);
          publish(cohort);
          if (command.type === 'queue.join' && !previousRoom && rooms.roomFor(id)?.status === 'waiting') {
            for (const friend of rooms.friendActivityRecipients(id)) {
              if (limited(`friend-search:${id}:${friend}`, 1, 300_000)) continue;
              for (const socketId of clients.get(friend) ?? []) {
                activeSocket(socketId)?.emit('friendActivity', {player:id, game:command.game, expires:now() + 120_000});
              }
              const jobs=push.prepare(friend,id,'activity',`activity:${id}:${Math.floor(now()/300_000)}`);
              if(jobs.length) void serialize(async()=>{await persist();push.deliver(jobs)}).catch(()=>{});
            }
          }
          for (const {to, invite} of rooms.takeInvites()) {
            for (const socketId of clients.get(to) ?? []) activeSocket(socketId)?.emit('invite', invite);
            const jobs=push.prepare(to,id,'invites',`invite:${id}:${to}:${Math.floor(now()/60_000)}`);
            if(jobs.length) void serialize(async()=>{await persist();push.deliver(jobs)}).catch(()=>{});
          }
          if(command.type==='dm.receipts') {
            for(const peer of rooms.session(id).friends) for(const [viewer,other] of [[id,peer.id],[peer.id,id]]) {
              for(const socketId of clients.get(viewer) ?? []) activeSocket(socketId)?.emit('dmReceipt',{player:other,receipts:rooms.directReceipts(viewer,other)});
            }
          }
          if(command.type==='dm.read' || command.type==='dm.delivered') {
            for(const [viewer,other] of [[id,command.player],[command.player,id]])
              for(const socketId of clients.get(viewer) ?? []) activeSocket(socketId)?.emit('dmReceipt',{player:other,receipts:rooms.directReceipts(viewer,other)});
          }
          if (command.type === 'dm.send' || command.type === 'dm.hide' || command.type === 'dm.react') {
            const peer = command.player;
            for (const [viewer, other] of [[id, peer], [peer, id]]) {
              if (command.type === 'dm.hide' && viewer !== id) continue;
              const history = rooms.direct(viewer!, other!);
              const messages = history.slice(-40);
              // Keep an older message being reacted to live in an already paginated transcript.
              if (command.type === 'dm.react' && !messages.some(message => message.id === command.message)) {
                const reacted = history.find(message => message.id === command.message);
                if (reacted) messages.unshift(reacted);
              }
              const newest = messages.at(-1);
              const notice = command.type === 'dm.send' && viewer === peer && newest && rooms.directNoticesAllowed(peer, id)
                ? {id: newest.id, author: newest.author, text: Array.from(newest.text).slice(0, 100).join('')}
                : undefined;
              for (const socketId of clients.get(viewer!) ?? []) {
                const recipient = activeSocket(socketId);
                recipient?.emit('dm', {player: other, messages, receipts:rooms.directReceipts(viewer!,other!)});
                if (notice) recipient?.emit('dmNotice', notice);
              }
            }
          }
        });
        ack({ok: true});
      } catch (error) {
        if (!(error instanceof RuleError)) app.log.error(error);
        ack({ok: false, error: error instanceof RuleError ? error.code : 'internal_error'});
      }
    });
    socket.on('disconnect', () => {
      if (storageFailed) return;
      void serialize(async () => {
        const group = clients.get(id);
        if (!group?.delete(socket.id)) return;
        if (!group.size) clients.delete(id);
        rooms.disconnect(id);
        const room = rooms.roomFor(id);
        if (room) {
          await persist();
          publish(room.players.map(player => player.id));
        }
        schedulePresence();
      }).catch(error => app.log.error(error));
    });
  });

  app.addHook('onSend', async (_request, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'same-origin');
    reply.header('X-Frame-Options', 'DENY');
    const path = _request.url.split('?')[0]!;
    if (!indexingAllowed(options.publicOrigin) || path.startsWith('/api/') || _request.url.includes('?') || path.startsWith('/@') || ['/masa','/gunun-7si','/moderation.html'].includes(path)) reply.header('X-Robots-Tag','noindex, nofollow');
    if (options.secure) {
      reply.header('Strict-Transport-Security','max-age=86400');
      reply.header('Cross-Origin-Opener-Policy','same-origin-allow-popups');
      const endpoints = [options.publicOrigin?.replace(/^https:/, 'wss:'), options.supabase && new URL(options.supabase.url).origin].filter(Boolean).join(' ');
      reply.header('Content-Security-Policy', `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' ${endpoints}; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`);
    }
    return payload;
  });

  app.addHook('preHandler', async (request, reply) => {
    if (request.method !== 'GET' && !allowedOrigin(request.headers.origin, request.headers.host)) {
      return reply.code(403).send({error: 'invalid_origin'});
    }
  });

  app.get('/api/health', async (_request, reply) => reply.code(storageFailed ? 503 : 200).send({ok: !storageFailed}));
  app.get('/api/ready', async (_request, reply) => {
    const ready = !storageFailed && !draining;
    return reply.header('Cache-Control', 'no-store').code(ready ? 200 : 503).send({ready});
  });
  app.get('/api/config', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store');
    return {authMode, features, publicOrigin: options.publicOrigin, supabase: options.supabase, beta: {feedback: options.betaFeedback === true}};
  });
  app.post('/api/beta/feedback', async (request, reply) => {
    if (!options.betaFeedback) return reply.code(404).send({error:'not_found'});
    const profile = profileFor(request.cookies[sessionCookie]);
    if (!profile) return reply.code(401).send({error:'unauthorized'});
    if (limited(`feedback:${profile.id}`, 5, 3_600_000)) return reply.code(429).send({error:'rate_limit'});
    const input = betaFeedbackInput.safeParse(request.body);
    if (!input.success) return reply.code(400).send({error:'invalid_feedback'});
    return serialize(async () => {
      if (profileFor(request.cookies[sessionCookie])?.id !== profile.id) {
        return reply.code(403).send({error:'unauthorized'});
      }
      const time = now();
      const previousFeedback = store.data.betaFeedback;
      const prior = (previousFeedback ?? []).filter(item => item.time > time - 30 * 86_400_000);
      const data = input.data;
      if (data.kind === 'survey') {
        const room = rooms.roomFor(profile.id);
        if (!room || room.id !== data.roomId || !room.matchId || room.status !== 'aftergame' ||
            room.practice || room.casualRestart || room.interrupted) {
          return reply.code(403).send({error:'survey_unavailable'});
        }
        const board = rooms.view(room, profile.id).board;
        if (board?.version !== data.resultVersion || !board.result) return reply.code(409).send({error:'survey_stale'});
        const receipt = surveyReceipt(options.secret, room.matchId, profile.id);
        if (prior.some(item => item.kind === 'survey' && item.receipt === receipt)) {
          return reply.code(409).send({error:'survey_submitted'});
        }
        store.data.betaFeedback = [...prior.slice(-499), {kind:'survey', answers:data.answers, text:data.text, time, receipt}];
      } else {
        const receipt = data.requestId && feedbackReceipt(options.secret, profile.id, data.requestId);
        const existing = receipt && prior.find(item => item.kind !== 'survey' && item.receipt === receipt);
        if (existing) {
          if (existing.kind !== data.kind || existing.text !== data.text) return reply.code(409).send({error:'invalid_feedback'});
          return {ok:true};
        }
        store.data.betaFeedback = [...prior.slice(-499), {kind:data.kind, text:data.text, time, ...(receipt && {receipt})}];
      }
      try {
        await persist();
      } catch (error) {
        store.data.betaFeedback = previousFeedback;
        throw error;
      }
      return {ok:true};
    });
  });
  registerCizgiContent(app,{rooms,viewer:request=>profileFor(request.cookies[sessionCookie])?.id,read:serialize});
  const loadPrivateImage = privateImages();
  app.get('/api/goygoy-review/cards/:id', async (request, reply) => {
    reply.header('Cache-Control','private, no-store').header('Vary','Cookie');
    const profile = profileFor(request.cookies[sessionCookie]);
    if (!profile) return reply.code(404).send({error:'not_found'});
    const card = reviewById.get((request.params as {id:string}).id);
    if (!card) return reply.code(404).send({error:'not_found'});
    const image = await loadPrivateImage(resolve('packages/game-goygoy/review/memes',card.pack,card.localFilename));
    if(profileFor(request.cookies[sessionCookie])?.id!==profile.id)return reply.code(404).send({error:'not_found'});
    // IDs include editorial slugs, and session access can be revoked. Revalidate
    // every reuse; never allow a fresh private response to bypass authorization.
    reply.header('Cache-Control','private, no-cache, must-revalidate').header('ETag', image.etag);
    if (matchesEtag(request.headers['if-none-match'], image.etag)) return reply.code(304).send();
    return reply.type('image/webp').send(image.bytes);
  });
  const dailyInput=z.discriminatedUnion('type',[
    z.object({type:z.literal('start')}),
    z.object({type:z.literal('answer'),index:z.number().int().min(0).max(6),text:z.string().trim().max(120)}),
  ]);
  app.get('/api/kelime-daily',async(request,reply)=>{
    reply.header('Cache-Control','no-store');
    return serialize(async()=>{
      const profile=profileFor(request.cookies[sessionCookie]);
      const data=store.data.dailyKelime??{definitions:{},attempts:{}};
      if((!features.kelime||!features.dailyKelime)&&!dailyView(data,profile?.id??'',now()).started)return reply.code(404).send({error:'feature_disabled'});
      return dailyView(data,profile?.id??'',now());
    });
  });
  app.post('/api/kelime-daily',async(request,reply)=>{
    reply.header('Cache-Control','no-store');
    const profile=profileFor(request.cookies[sessionCookie]);
    if(!profile) return reply.code(401).send({error:'unauthorized'});
    const input=dailyInput.safeParse(request.body);
    if(!input.success) return reply.code(400).send({error:'invalid_payload'});
    if(limited(`daily:${profile.id}`,30,60_000)) return reply.code(429).send({error:'rate_limit'});
    try {return await serialize(async()=>{
      if(profileFor(request.cookies[sessionCookie])?.id!==profile.id) throw new RuleError('unauthorized');
      const suspension=store.data.suspensions[profile.id];
      if(suspension && (suspension.until===null || suspension.until>now())) throw new RuleError('suspended');
      const data=store.data.dailyKelime??={definitions:{},attempts:{}};
      if(input.data.type==='start'&&(!features.kelime||!features.dailyKelime)&&!dailyView(data,profile.id,now()).started)throw new RuleError('feature_disabled');
      const changed=input.data.type==='start'?startDaily(data,profile.id,now(),store.data.kelimeRarityStatistics):answerDaily(data,profile.id,now(),input.data.index,input.data.text);
      if(changed) await persist();
      return dailyView(data,profile.id,now());
    });}catch(error){return reply.code(error instanceof RuleError?409:500).send({error:error instanceof RuleError?error.code:'internal_error'});}
  });
  app.get('/api/push',async(request,reply)=>{
    reply.header('Cache-Control','no-store');
    return serialize(async()=>{
      const profile=profileFor(request.cookies[sessionCookie]);
      if(!profile)return reply.code(401).send({error:'unauthorized'});
      return {publicKey:features.webPush?options.push?.publicKey??null:null,preferences:store.data.push?.preferences[profile.id]??defaultPushPreferences};
    });
  });
  app.post('/api/push',async(request,reply)=>{
    if(!features.webPush)return reply.code(404).send({error:'feature_disabled'});
    reply.header('Cache-Control','no-store');
    const profile=profileFor(request.cookies[sessionCookie]);
    if(!profile)return reply.code(401).send({error:'unauthorized'});
    if(!options.push)return reply.code(503).send({error:'push_unavailable'});
    const input=z.object({preferences:pushPreferencesSchema,subscription:pushSubscriptionSchema.optional(),remove:z.string().max(2048).optional()}).safeParse(request.body);
    if(!input.success)return reply.code(400).send({error:'invalid_payload'});
    if(limited(`push:${profile.id}`,20,60_000))return reply.code(429).send({error:'rate_limit'});
    return serialize(async()=>{
      if(profileFor(request.cookies[sessionCookie])?.id!==profile.id)return reply.code(401).send({error:'unauthorized'});
      const data=store.data.push??={subscriptions:{},preferences:{},receipts:{}};
      const {subscription,preferences,remove}=input.data;
      data.preferences[profile.id]=preferences;
      if(subscription){
        // A shared browser's subscription belongs to the currently signed-in account.
        for(const player of Object.keys(data.subscriptions))data.subscriptions[player]=data.subscriptions[player]!.filter(s=>s.endpoint!==subscription.endpoint);
        data.subscriptions[profile.id]=[...(data.subscriptions[profile.id]??[]).slice(-4),{...subscription,created:now()}];
      }
      if(remove)data.subscriptions[profile.id]=(data.subscriptions[profile.id]??[]).filter(s=>s.endpoint!==remove);
      await persist();return {ok:true};
    });
  });
  app.get('/api/public-profile/settings',async(request,reply)=>{
    reply.header('Cache-Control','no-store');
    return serialize(async()=>{
      const profile=profileFor(request.cookies[sessionCookie]);
      if(!profile) return reply.code(401).send({error:'unauthorized'});
      return store.data.publicProfiles?.[profile.id]??{username:'',visible:false};
    });
  });
  app.post('/api/public-profile/settings',async(request,reply)=>{
    reply.header('Cache-Control','no-store');
    const profile=profileFor(request.cookies[sessionCookie]);
    if(!profile) return reply.code(401).send({error:'unauthorized'});
    const input=z.object({username:z.string().min(3).max(24),visible:z.boolean(),title:z.enum(profileBadges).optional()}).safeParse(request.body);
    if(!input.success) return reply.code(400).send({error:'invalid_payload'});
    if(limited(`handle:${profile.id}`,10,3_600_000)) return reply.code(429).send({error:'rate_limit'});
    try{return await serialize(async()=>{
      if(profileFor(request.cookies[sessionCookie])?.id!==profile.id) throw new RuleError('unauthorized');
      const suspension=store.data.suspensions[profile.id];
      if(suspension&&(suspension.until===null||suspension.until>now())) throw new RuleError('suspended');
      if(input.data.visible&&!features.publicProfiles)throw new RuleError('feature_disabled');
      const config=savePublicProfile(store.data,profile.id,input.data);await persist();return config;
    });}catch(error){return reply.code(error instanceof RuleError?409:500).send({error:error instanceof RuleError?error.code:'internal_error'});}
  });
  registerPublicProfileActions(app,{store,now,secret:options.secret,enabled:()=>features.publicProfiles,
    viewer:request=>profileFor(request.cookies[sessionCookie])?.id,address:visitorAddress,
    originAllowed:request=>allowedOrigin(request.headers.origin,request.headers.host),limited,
    commit:write=>serialize(async()=>{const result=write();await persist();return result;}),
    block:(viewer,username)=>rooms.blockPublicProfile(viewer,username),afterBlock:()=>publish()});
  app.get('/api/public-profiles/:username',async(request,reply)=>{
    reply.header('Cache-Control','private, no-store').header('Vary','Cookie');
    return serialize(async()=>{
      const viewer=profileFor(request.cookies[sessionCookie])?.id;
      const profile=features.publicProfiles?publicProfile(store.data,(request.params as {username:string}).username,now(),viewer):null;
      return profile?{...profile,canBlock:Boolean(viewer&&store.data.usernameClaims?.[profile.username]!==viewer)}:reply.code(404).send({error:'profile_unavailable'});
    });
  });
  app.get('/api/presence', async () => ({
    online: rooms.connected.size, tables:lobby,
    goygoyDeckSize:rooms.goygoyDeckSize,
  }));
  app.post('/api/visit', async (request, reply) => {
    const parsed = visitSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({error: 'invalid_payload'});
    if (!limited(`visit:${visitorAddress(request)}`, 100, 60_000)) {
      if ('event' in parsed.data) recordVisit(parsed.data.event);
      else {
        recordVisit('landing_visit');
        recordVisit(parsed.data.returning ? 'return_visit' : 'first_visit');
      }
    }
    return reply.code(204).send();
  });
  app.get('/api/session', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    return serialize(async () => {
      const profile = profileFor(request.cookies[sessionCookie]);
      return {profile: profile ? {...profile} : null, authMode, googleLinked: Boolean(profile && store.data.verifiedSocialProfiles?.[profile.id])};
    });
  });
  app.post('/api/account/google/link-session', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    if (!authentication || !options.supabase?.google) return reply.code(401).send({error:'auth_failed'});
    const cookieValue = request.cookies[sessionCookie];
    if (!profileFor(cookieValue)) return reply.code(401).send({error:'unauthorized'});
    if (limited(`google-link:${visitorAddress(request)}`, 15, 60_000)) return reply.code(429).send({error:'rate_limit'});
    const token = request.headers.authorization?.match(/^Bearer (.{1,8192})$/i)?.[1];
    let subject: string | undefined;
    let anonymous = false;
    if (token) {
      try {
        const {data, error} = await authentication.auth.getUser(token);
        if (error || !data.user) return reply.code(401).send({error:'auth_failed'});
        subject = data.user.id;
        anonymous = data.user.is_anonymous === true;
      } catch {
        return reply.code(503).send({error:'auth_failed'});
      }
    }
    return serialize(async () => {
      const current = profileFor(cookieValue);
      if (!current) return reply.code(401).send({error:'unauthorized'});
      const linked = subject && store.data.authUsers[subject];
      const ownsAnotherSubject = Object.entries(store.data.authUsers).some(([identity, player]) => player === current.id && identity !== subject);
      if (ownsAnotherSubject) return reply.code(409).send({error:'account_conflict'});
      // Never attach a new Google identity to a browser subject owned by another
      // player. An unmapped registered subject must also be replaced, since its
      // pre-existing provider identities were not authorized by this guest.
      return {reuse: linked === current.id || !linked && anonymous};
    });
  });
  app.post('/api/guest', async (request, reply) => {
    const input = guestSchema.safeParse(request.body);
    if (!input.success) return reply.code(400).send({error:'adult_required'});
    const intent = input.data.auth;
    const cookieValue = request.cookies[sessionCookie];
    const token = request.headers.authorization?.match(/^Bearer (.{1,8192})$/i)?.[1];
    if (!authentication && request.headers.authorization) return reply.code(400).send({error:'auth_failed'});
    if (intent && (!authentication || !options.supabase?.google || !token)) return reply.code(401).send({error:'auth_failed'});
    if (cookieValue && !token) {
      return serialize(async () => {
        const active = profileFor(cookieValue);
        if (!active) return reply.clearCookie(sessionCookie, {path:'/'}).code(401).send({error:'unauthorized'});
        return {profile: active, authMode};
      });
    }
    if (limited(`guest:${visitorAddress(request)}`, 15, 60_000)) return reply.code(429).send({error: 'rate_limit'});
    let providerId: string | undefined;
    let providerSession: string | undefined;
    let providerVerified = false;
    if (authentication) {
      if (!token) return reply.code(401).send({error: 'auth_failed'});
      try {
        const {data, error} = await authentication.auth.getUser(token);
        if (error || !data.user) return reply.code(401).send({error: 'auth_failed'});
        providerId = data.user.id;
        providerVerified = data.user.is_anonymous === false && (data.user.identities ?? []).some(identity => identity.provider === 'google');
        const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) as {session_id?:string};
        if (typeof claims.session_id !== 'string') return reply.code(401).send({error:'auth_failed'});
        providerSession = providerMarker(providerId + ':' + claims.session_id);
      } catch {
        return reply.code(503).send({error: 'auth_failed'});
      }
    }
    return serialize(async () => {
      if (providerSession && store.data.revokedProviderSessions[providerSession]) return reply.code(401).send({error:'unauthorized'});
      if (providerId && store.data.deletedProviderUsers[providerMarker(providerId)]) return reply.code(403).send({error:'account_deleted'});
      const linkedId = providerId && store.data.authUsers[providerId];
      const existing = profileFor(cookieValue);
      if (intent && !providerVerified) return reply.code(401).send({error:'auth_failed'});
      if (intent === 'link' && !existing) return reply.code(401).send({error:'unauthorized'});
      // Linking a previously local guest requires both the signed player session
      // and a verified Google identity. Existing provider mappings never move.
      const canLink = intent === 'link' && existing && providerVerified && !linkedId &&
        !Object.entries(store.data.authUsers).some(([id, player]) => player === existing.id && id !== providerId);
      if (existing && providerId && linkedId !== existing.id && !canLink) {
        return reply.code(409).send({error: 'account_conflict'});
      }
      let profile = linkedId ? store.data.profiles[linkedId] : existing;
      if (!profile) {
        const choice = randomInt(avatarCategories.starters.length);
        profile = {id: randomUUID(), nickname: `${descriptors[randomInt(descriptors.length)]} ${animals[choice]}`, avatar: avatarCategories.starters[choice]!, language: 'tr'};
        store.data.profiles[profile.id] = profile;
        if (providerId) store.data.authUsers[providerId] = profile.id;
      }
      if (providerId) {
        store.data.authUsers[providerId] = profile.id;
        const verified = store.data.verifiedSocialProfiles ??= {};
        if (providerVerified) verified[profile.id] = true;
        else delete verified[profile.id];
      }
      const maxAge = authentication ? 12 * 60 * 60 : 60 * 60 * 24 * 365;
      const previous = sessions.verify(cookieValue);
      const signedSession = sessions.create(profile.id,maxAge,providerSession);
      // Rotate the app cookie without revoking the provider session it still uses.
      if (previous) {
        if (previous.id === 'legacy') store.data.legacySessionsDisabled[profile.id] = true;
        else delete store.data.playerSessions[previous.id];
      }
      await persist();
      reply.setCookie(sessionCookie, signedSession, {
        path: '/', httpOnly: true, secure: options.secure, signed: true, sameSite: 'lax', maxAge,
      }).header('Cache-Control', 'no-store');
      return {profile, authMode};
    });
  });
  app.post('/api/challenge/preview', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const viewer = profileFor(request.cookies[sessionCookie]);
    if (!viewer) return reply.code(401).send({error:'unauthorized'});
    if (limited(`challenge-preview:${viewer.id}`, 30, 60_000)) return reply.code(429).send({error:'rate_limit'});
    const input = challengePreviewSchema.safeParse(request.body);
    if (!input.success) return reply.code(404).send({error:'invite_invalid'});
    return serialize(async () => {
      if (profileFor(request.cookies[sessionCookie])?.id !== viewer.id) return reply.code(401).send({error:'unauthorized'});
      try {
        return rooms.challengePreview(viewer.id, input.data.code, input.data.roomId);
      } catch (error) {
        if (!(error instanceof RuleError)) throw error;
        return reply.code(409).send({error:error.code});
      }
    });
  });
  app.get('/api/activity', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    return serialize(async () => activityView(store.data, now(), profileFor(request.cookies[sessionCookie])?.id));
  });
  app.get<{Params: {player: string}}>('/api/watch/:player', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const viewer = profileFor(request.cookies[sessionCookie]);
    if (!viewer) return reply.code(401).send({error:'unauthorized'});
    if (limited(`watch:${viewer.id}`, 36, 60_000)) return reply.code(429).send({error:'rate_limit'});
    const target = z.string().uuid().safeParse(request.params.player);
    if (!target.success) return reply.code(404).send({error:'watchUnavailable'});
    return serialize(async () => {
      if (profileFor(request.cookies[sessionCookie])?.id !== viewer.id) return reply.code(401).send({error:'unauthorized'});
      const view = rooms.spectatorView(viewer.id, target.data);
      return view ?? reply.code(404).send({error:'watchUnavailable'});
    });
  });
  app.get('/api/following', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    return serialize(async () => {
      const viewer = profileFor(request.cookies[sessionCookie]);
      if (!viewer) return reply.code(401).send({error:'unauthorized'});
      return {players:rooms.followingProfiles(viewer.id)};
    });
  });
  app.get<{Params: {player: string}}>('/api/profile/:player', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    return serialize(async () => {
      const viewer = profileFor(request.cookies[sessionCookie]);
      if (!viewer) return reply.code(401).send({error: 'unauthorized'});
      try {
        return rooms.profileView(viewer.id, request.params.player === 'me' ? viewer.id : request.params.player);
      } catch (error) {
        if (error instanceof RuleError) return reply.code(404).send({error: 'player_not_found'});
        throw error;
      }
    });
  });
  app.post('/api/profile/chat-theme', async (request, reply) => {
    const profile = profileFor(request.cookies[sessionCookie]);
    if (!profile) return reply.code(401).send({error:'unauthorized'});
    const parsed = chatThemeSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({error:'invalid_profile'});
    if (limited(`chat-theme:${profile.id}`, 20, 60_000)) return reply.code(429).send({error:'rate_limit'});
    return serialize(async () => {
      if (profileFor(request.cookies[sessionCookie])?.id !== profile.id) return reply.code(401).send({error:'unauthorized'});
      profile.chatTheme = parsed.data;
      await persist();
      publish([profile.id]);
      reply.header('Cache-Control', 'no-store');
      return {profile, authMode};
    });
  });
  app.post('/api/profile', async (request, reply) => {
    const profile = profileFor(request.cookies[sessionCookie]);
    if (!profile) return reply.code(401).send({error: 'unauthorized'});
    const parsed = profileSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({error: 'invalid_profile'});
    const { details, ...identity } = parsed.data;
    let cleaned = details;
    if (details) {
      try {
        cleaned = {
          ...details,
          bio: details.bio ? cleanMessage(details.bio) : '',
          interests: [...new Set(details.interests.map(cleanMessage))],
          preferredLanguages: [...new Set(details.preferredLanguages)],
          favorites: [...new Set(details.favorites)],
          ...(details.weeklyRanking !== undefined && {weeklyRanking:details.share && details.weeklyRanking}),
        };
      } catch (error) {
        if (error instanceof RuleError) return reply.code(400).send({error: error.code});
        throw error;
      }
      if (cleaned.bio.length > 160 || cleaned.interests.some(interest => interest.length > 24)) {
        return reply.code(400).send({error: 'invalid_profile'});
      }
    }
    return serialize(async () => {
      if (profileFor(request.cookies[sessionCookie])?.id !== profile.id) return reply.code(401).send({error:'unauthorized'});
      if (cleaned?.badge && !earnedProfileBadges(store.data.statistics?.[profile.id]).includes(cleaned.badge)) {
        return reply.code(400).send({error:'invalid_profile'});
      }
      Object.assign(profile, identity);
      if (cleaned) (store.data.profileDetails ??= {})[profile.id] = cleaned;
      const room = rooms.roomFor(profile.id);
      const seat = room && rooms.members(room, profile.id);
      if (seat) Object.assign(seat, {nickname: profile.nickname, avatar: profile.avatar, avatarStyle: profile.avatarStyle});
      await persist();
      publish();
      reply.header('Cache-Control', 'no-store');
      return {profile, authMode};
    });
  });

  function page<T extends {id: string}>(items: T[], before: string | undefined) {
    const end = before ? items.findIndex(item => item.id === before) : items.length;
    if (end < 0) return {messages: [], before: null};
    const start = Math.max(0, end - 40);
    return {messages: items.slice(start, end), before: start > 0 ? items[start]!.id : null};
  }

  app.get<{Params: {player: string}; Querystring: {before?: string}}>('/api/dm/:player', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const profile = profileFor(request.cookies[sessionCookie]);
    if (!profile) return reply.code(401).send({error: 'unauthorized'});
    try {
      return await serialize(async () => {
        if (!profileFor(request.cookies[sessionCookie])) return reply.code(401).send({error:'unauthorized'});
        return {...page(rooms.direct(profile.id, request.params.player), request.query.before), receipts:rooms.directReceipts(profile.id,request.params.player)};
      });
    } catch {
      return reply.code(403).send({error: 'friend_required'});
    }
  });

  app.get<{Querystring: {before?: string}}>('/api/chat', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const profile = profileFor(request.cookies[sessionCookie]);
    if (!profile) return reply.code(401).send({error: 'unauthorized'});
    return serialize(async () => {
      if (!profileFor(request.cookies[sessionCookie])) return reply.code(401).send({error:'unauthorized'});
      const room = rooms.roomFor(profile.id);
      if (!room?.chat) return reply.code(403).send({error: 'chat_disabled'});
      return page(rooms.tableMessages(room, profile.id), request.query.before);
    });
  });

  registerAccounts(app, {
    store, sessions, now, secure:options.secure,
    commit: write => serialize(async () => {const result = write(); await persist(); publish(); return result;}),
    disconnect: player => {for (const id of clients.get(player) ?? []) activeSocket(id);},
    leave: player => rooms.leave(player),
    eraseRoomPlayerData: player => {
      for (const room of rooms.rooms.values()) {
        room.messages = room.messages.filter(message => message.author.id !== player).map(message => ({
          ...message, reactions:Object.fromEntries(Object.entries(message.reactions)
            .map(([reaction, ids]) => [reaction,ids.filter(id => id !== player)])),
        }));
        if (room.completedResult) {
          room.completedResult.players = room.completedResult.players.map(identity =>
            identity.id === player ? {id:player,nickname:'—',avatar:'owl'} : identity);
        }
        for (const mapping of [room.likedBy,room.mutedBy]) {
          delete mapping[player];
          for (const [owner, ids] of Object.entries(mapping)) mapping[owner] = ids.filter(id => id !== player);
        }
        delete room.typingUntil[player];
        delete room.revengeVotes[player];
        for (const [owner,id] of Object.entries(room.revengeVotes)) if (id === player) delete room.revengeVotes[owner];
        if (room.revengeRepresentative === player) delete room.revengeRepresentative;
        rooms.eraseChallengePlayer(room, player);
      }
    },
  });

  if (options.moderatorAccounts?.length) {
    registerModeration(app, {
      operators: options.moderatorAccounts,
      secure: options.secure,
      store, now,
      removePlayer: id => rooms.leave(id),
      commit: write => serialize(async () => {
        const result = write();
        await persist();
        publish();
        return result;
      }),
    });
  }

  if (options.webRoot && existsSync(options.webRoot)) {
    const root = resolve(options.webRoot);
    const origin = options.publicOrigin ?? 'http://localhost:5173';
    registerPublicContent(app,origin,features);
    app.get('/index.html',async(_request,reply)=>reply.redirect('/',301));
    app.get('/',async(_request,reply)=>{
      const html=publicMetadata(await readFile(resolve(root,'index.html'),'utf8'),origin);
      return reply.header('Cache-Control','no-cache').type('text/html').send(html.replace('</body>',`${publicNavigation(features)}</body>`));
    });
    app.get('/@:username',async(request,reply)=>{
      return serialize(async()=>{
        const profile=features.publicProfiles?publicProfile(store.data,(request.params as {username:string}).username,now(),profileFor(request.cookies[sessionCookie])?.id):null;
        const html=await readFile(resolve(root,'index.html'),'utf8');
        const preview=profileMetadata(html,profile,options.publicOrigin??'http://localhost:5173');
        // Cookie variance preserves blocking; revalidate profile edits and privacy immediately.
        reply.header('Cache-Control','private, no-cache, must-revalidate').header('Vary','Cookie').header('ETag',preview.etag);
        return reply.code(profile?200:404).type('text/html').send(preview.html);
      });
    });
    await app.register(fastifyStatic, {
      root,
      preCompressed: true,
      setHeaders: (reply, file) => {
        if (file.startsWith(resolve(root, 'assets') + '/') || file.startsWith(resolve(root, 'goygoy', 'v1') + '/')) {
          reply.header('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (file === resolve(root, 'sw.js') || file === resolve(root, 'index.html')) {
          reply.header('Cache-Control', 'no-cache');
        }
      },
    });
    app.setNotFoundHandler((request, reply) => {
      if (request.method === 'GET' && request.headers.accept?.includes('text/html') && !request.url.startsWith('/api/') && !request.url.startsWith('/assets/') && !request.url.startsWith('/goygoy/') && ['/masa','/gunun-7si'].includes(request.url.split('?')[0]!)) {
        return reply.header('Cache-Control', 'no-cache').sendFile('index.html', {cacheControl: false});
      }
      if (request.method === 'GET' && request.headers.accept?.includes('text/html') &&
          !/^\/(api|assets|goygoy|socket\.io)(?:[/?]|$)/.test(request.url)) {
        return reply.code(404).type('text/html').header('Cache-Control', 'no-store')
          .header('X-Robots-Tag', 'noindex, nofollow').header('Vary', 'Accept, Accept-Language')
          .send(missingPage(request.headers['accept-language']));
      }
      return reply.code(404).send({error: 'not_found'});
    });
  }

  const roomStamp = (room: Room) => [
    room.status, room.match?.version, room.deadline, room.players.length, room.switchPollUntil,
    room.updated, Object.keys(room.typingUntil).length,
  ].join(':');
  const lobbyShape = (room:Room) => [room.status,room.game,room.capacity,room.host,room.code,room.searchSince,room.practice,room.casualRestart,
    ...room.players.flatMap(player=>[player.id,player.nickname,player.bot,player.connected,player.pending])].join(':');

  let ticking = false;
  let unoTimer: ReturnType<typeof setTimeout> | undefined;
  let scheduledUnoAt = Infinity;
  function scheduleUnoActions() {
    if (draining || storageFailed || ticking) return;
    const deadline = rooms.nextUnoActionAt();
    if (deadline === scheduledUnoAt) return;
    clearTimeout(unoTimer);
    scheduledUnoAt = deadline;
    if (!Number.isFinite(deadline)) return;
    unoTimer = setTimeout(() => {
      scheduledUnoAt = Infinity;
      runTick(true);
    }, Math.max(0, deadline - now()));
    unoTimer.unref();
  }

  function runTick(onlyUnoActions = false) {
    if (ticking || storageFailed || draining) return;
    ticking = true;
    void serialize(async () => {
      const before = new Map([...rooms.rooms.values()].map(room => [
        room.id, {stamp: roomStamp(room), lobby:lobbyShape(room), players: room.players.map(player => player.id)},
      ]));
      const queued = new Set(rooms.queue.keys());
      const changed = rooms.tick(onlyUnoActions);
      if (changed || (!onlyUnoActions && analyticsDirty && now() >= analyticsFlushAt)) await persist();
      if (!changed) return;
      const audience = new Set<string>();
      let lobbyChanged=false;
      for (const room of rooms.rooms.values()) {
        if(before.get(room.id)?.lobby!==lobbyShape(room))lobbyChanged=true;
        if (before.get(room.id)?.stamp !== roomStamp(room)) {
          for (const player of room.players) audience.add(player.id);
          for (const player of before.get(room.id)?.players ?? []) audience.add(player);
        }
        before.delete(room.id);
      }
      if(before.size)lobbyChanged=true;
      for (const room of before.values()) for (const player of room.players) audience.add(player);
      for (const player of queued) if (!rooms.queue.has(player)) audience.add(player);
      for (const player of rooms.queue.keys()) if (!queued.has(player)) audience.add(player);
      if (audience.size) publish(audience,lobbyChanged);
    }).catch(error => app.log.error(error)).finally(() => {
      ticking = false;
      scheduleUnoActions();
    });
  }

  const timer = setInterval(() => {
    for (const id of io.sockets.sockets.keys()) activeSocket(id);
    runTick();
    for (const [key, value] of requests) {
      if (value.expiry <= now()) requests.delete(key);
    }
  }, 500);
  timer.unref();

  app.addHook('preClose', async () => {
    draining = true;
    push.close();
    clearInterval(timer);
    clearTimeout(unoTimer);
    if (presenceTimer) clearTimeout(presenceTimer);
    io.disconnectSockets(true);
    io.engine.close();
    await pending;
    if (analyticsDirty && !storageFailed) await persist();
    await options.database?.close();
  });
  return app;
}
