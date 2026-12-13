import {enabledReleaseFeatures,requireReleasedMode,type ReleaseFeatures} from './release-features';
import {randomInt, randomUUID} from 'node:crypto';
import {cizgiScoreTargets, defaultCizgiScoreTarget, defaultKelimeSettings, goygoyMaxPlayers, goygoyMinPlayers, lobbyCanStart, seatCount, type Command, type ChallengePreview, type QueueOptions, type PublicTable, type RoomView, type Seat, type SessionView} from '../../../packages/shared/src/index';
import {RuleError} from '../../../packages/game-core/src/index';
import type {ActiveGame} from './game-room';
import type {Store} from './store';

export type QueueEntry = QueueOptions & {since: number};

export type ChallengeMatch = {
  matchId: string;
  winners: string[];
  sharedTable: boolean;
  optedIn: string[];
  volunteers: string[];
  trackedOptIns: string[];
  skipped?: boolean;
  question?: {
    id: string;
    promptId: string;
    controller: string;
    responder: string;
    rerolls: number;
    messageId?: string;
    answered: string[];
    choices?: Record<string, number>;
  };
};

export type Room = Omit<RoomView, 'board' | 'liked' | 'socialMoments' | 'aftergameChallenge' | 'switchGames' | 'idleMinutes'> & {
  updated: number;
  settingsPinned?: true;
  challengeBy?: string;
  searchSince?: number;
  match?: ActiveGame;
  partialParticipation?:true;
  matchId?: string;
  recentGoygoySituations?: string[];
  recentGoygoyMemes?: string[];
  recentKelimeQuestions?: string[];
  kelimeForfeited?: boolean;
  interrupted?: boolean;
  spectatorConsent?: string[];
  likedBy: Record<string, string[]>;
  mutedBy: Record<string, string[]>;
  usedPrompts: number[];
  promptResponses?: Record<string, {prompt: number; state: 'completed' | 'dismissed'}>;
  challengeMatch?: ChallengeMatch;
  challengeHistory?: string[];
  recentChallengeResponders?: string[];
  revengeVotes: Record<string, string>;
  awarded: string[];
  typingUntil: Record<string, number>;
  disconnected: Record<string, number>;
};

const beginnerFallbackWait = 25_000;
const roomIdleMs = 30 * 60_000;
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const botNames = ['Ada', 'Deniz', 'Mavi', 'Ekin', 'Yağmur', 'Toprak', 'Irmak', 'Kaya', 'Yıldız'];
const botAvatars = ['panda', 'owl', 'cat', 'fox', 'bear', 'rabbit'] as const;
const seatsFor = (options: QueueOptions) => options.capacity ?? seatCount[options.mode];
const sameKelimeSettings = (first:QueueOptions, second:QueueOptions) => {
  const a=first.kelime ?? defaultKelimeSettings, b=second.kelime ?? defaultKelimeSettings;
  return (a.mode??'classic')===(b.mode??'classic') && a.lives===b.lives && a.turnSeconds===b.turnSeconds && a.difficulty===b.difficulty;
};
const lengthFor = (options: QueueOptions) => options.game === 'kelime' ? 'quick' : options.length ?? (options.game === 'goygoy' ? 'standard' : 'quick');

export class Rooms {
  readonly queue = new Map<string, QueueEntry>();
  readonly practiceSearches = new Map<string, QueueEntry>();
  releaseFeatures:ReleaseFeatures={...enabledReleaseFeatures};
  readonly rooms = new Map<string, Room>();
  readonly membership = new Map<string, string>();
  readonly connected = new Map<string, number>();

  constructor(readonly store: Store, readonly now = Date.now, readonly grace = 60_000) {
    for (const room of store.data.rooms) {
      room.typing = [];
      room.mutedBy ??= {};
      room.usedPrompts ??= [];
      room.revengeVotes ??= {};
      if (room.switchPollUntil !== undefined) room.switchPollGame ??= Object.values(room.switchVotes ?? {}).find(game => game !== room.game);
      room.typingUntil = {};
      room.disconnected ??= {};
      for (const player of room.players) {
        if (player.bot) continue;
        player.connected = false;
        room.disconnected[player.id] ??= this.now();
        this.membership.set(player.id, room.id);
      }
      if (room.game !== 'cizgi' && room.game !== 'goygoy' && room.game !== 'kelime' && !(room.game==='renk' && (room.match?.state as {swapPending?:number|null})?.swapPending != null) && room.status === 'playing' && room.deadline !== null) {
        room.deadline = Math.max(room.deadline, this.now() + 15_000);
      }
      this.rooms.set(room.id, room);
    }
  }

  roomFor(id: string) {
    return this.rooms.get(this.membership.get(id) ?? '');
  }

  members(room: Room, id: string) {
    return room.players.find(player => player.id === id);
  }

  online(id: string) {
    return (this.connected.get(id) ?? 0) > 0;
  }

  blocked(a: string, b: string) {
    const {blocks} = this.store.data;
    return (blocks[a]?.includes(b) ?? false) || (blocks[b]?.includes(a) ?? false);
  }

  connect(id: string) {
    this.connected.set(id, (this.connected.get(id) ?? 0) + 1);
    const room = this.roomFor(id);
    const seat = room && this.members(room, id);
    if (room && !(room.game==='cizgi'&&room.status==='playing') && room.disconnected[id] !== undefined && this.now() >= room.disconnected[id]! + this.grace) {
      this.leave(id);
      return;
    }
    if (seat && room) {
      seat.connected = true;
      delete room.disconnected[id];
      if (room.status === 'waiting' && !this.members(room, room.host)?.connected) room.host = id;
      if (room.status === 'ready' && !this.startUnavailable(room) && this.compatible(room) && room.players.every(player => player.ready && player.connected)) this.begin(room);
    }
  }

  disconnect(id: string) {
    const count = this.connected.get(id) ?? 0;
    if (count > 1) {
      this.connected.set(id, count - 1);
      return;
    }
    this.connected.delete(id);
    this.queue.delete(id);
    this.practiceSearches.delete(id);
    const room = this.roomFor(id);
    const seat = room && this.members(room, id);
    if (room && seat) {
      seat.connected = false;
      room.disconnected[id] = this.now();
      if (room.status === 'waiting' && room.host === id) {
        const next = room.players.find(player => !player.bot && player.connected);
        if (next) room.host = next.id;
      }
    }
  }

  session(id: string): SessionView {
    const profile = this.store.data.profiles[id]!;
    const room = this.roomFor(id);
    return {
      serverNow: this.now(),
      profile,
      online: this.connected.size,
      queue: this.queue.get(id) ?? null,
      ...(this.practiceSearches.has(id) && {practiceSearch: {available: this.practiceMatchAvailable(id)}}),
      room: room ? this.view(room, id) : null,
      ...(room?.practice && {liveTables:this.liveTables(id)}),
      friends: [],
      requests: [],
      recent: [],
      unread: {},
    };
  }

  view(room: Room, _id: string): RoomView {
    return {
      settingsRevision:room.settingsRevision ?? 0, stacking:room.stacking, circularSequences:room.circularSequences, sevenZero:room.sevenZero, id: room.id, code: room.code, capacity: room.capacity, matchmaking: room.searchSince !== undefined, host: room.host, practice: room.practice, searchSince: room.searchSince,
      beginner: room.beginner === true || undefined,
      directChallenge: room.challengeBy ? true : undefined,
      cizgiPace:room.cizgiPace,cizgiMode:room.cizgiMode,cizgiTarget:room.cizgiTarget,goygoyMode:room.goygoyMode,kelime: room.kelime, game: room.game, mode: room.mode, chat: room.chat, challenges: room.challenges === true, language: room.language, length: room.length,
      status: room.status, players: room.players.map(player => ({
        ...player,
        reconnectUntil: room.disconnected[player.id] === undefined ? undefined : room.disconnected[player.id]! + this.grace,
      })), casualRestart: room.casualRestart, canContinue: room.interrupted === true && room.players.length < room.capacity,
      groupRequeueVotes: room.groupRequeueVotes, switchVotes: room.switchVotes, switchPollUntil: room.switchPollUntil, switchPollGame: room.switchPollGame,
      ...(room.status === 'aftergame' && {idleMinutes: roomIdleMs / 60_000}),
      previousInterruption: room.previousInterruption, completedResult: room.completedResult,
      board: null, messages: room.messages,
      typing: room.typing, deadline: room.deadline, rematch: room.rematch, prompt: room.prompt,
      promptKind: room.promptKind, liked: [], awards: room.awards,
    };
  }

  command(id: string, command: Command) {
    switch (command.type) {
      case 'queue.join': return this.enqueue(id, command);
      case 'queue.practice': return this.practiceFromSearch(id, command.keepSearching);
      case 'queue.resume': return this.resumeSearch(id);
      case 'queue.standard': return this.searchStandard(id);
      case 'room.public.join': return this.joinPublic(id, command.roomId);
      case 'room.settings': return this.setSettings(id,command);
      case 'queue.cancel':
        if (this.queue.delete(id) || this.practiceSearches.delete(id) ||
          (this.roomFor(id)?.status === 'waiting' && this.roomFor(id)?.searchSince !== undefined)) {
          this.store.track('matchmaking_cancelled', this.now());
        }
        if (this.roomFor(id)?.status === 'waiting' && this.roomFor(id)?.searchSince !== undefined) this.leave(id);
        return;
      case 'room.create':
        this.createPrivate(id, command);
        return;
      case 'room.challenge': {
        const room = this.createPrivate(id, command);
        room.challengeBy = id;
        return;
      }
      case 'room.practice': return this.createPractice(id, command);
      case 'room.join': return this.join(id, command.code, command.viaLink, command.inviteRoom, command.directChallenge);
      case 'room.leave': {
        const room = this.roomFor(id);
        if ((room?.status === 'waiting' && room.searchSince !== undefined) || this.practiceSearches.has(id)) {
          this.store.track('matchmaking_cancelled', this.now());
        }
        return this.leave(id);
      }
      case 'room.ready': return this.ready(id, command.ready ?? true);
      case 'room.challenges': return this.setChallenges(id, command.enabled);
      case 'room.start': return this.startLobby(id);
      case 'room.bot.add': return this.editBots(id, false);
      case 'room.bot.fill': return this.editBots(id, true);
      case 'room.bot.remove': return this.editBots(id, false, command.bot);
      default: throw new RuleError('unavailable');
    }
  }

  protected checkOptions(options: QueueOptions) {
    requireReleasedMode(this.releaseFeatures,options);
    const capacity = seatsFor(options);
    if(options.game==='cizgi' && (capacity<3||options.mode==='teams'||options.mode==='duel'||options.beginner))throw new RuleError('game_mode');
    if ((options.cizgiPace || options.cizgiMode || options.cizgiTarget!==undefined) && options.game!=='cizgi' ||
        options.cizgiMode && !['chain','score'].includes(options.cizgiMode) ||
        options.cizgiTarget!==undefined && (options.cizgiMode!=='score' || !cizgiScoreTargets.includes(options.cizgiTarget)))
      throw new RuleError('game_mode');
    if (options.game === 'kelime') {
      const config = options.kelime ?? defaultKelimeSettings;
      if ((config.mode==='party' && capacity<3) || (config.mode!==undefined && !['classic','party'].includes(config.mode)) || !Number.isInteger(config.lives) || config.lives < 1 || config.lives > 5 || ![5,10,15,20,30].includes(config.turnSeconds) || !['easy','medium','hard','mixed'].includes(config.difficulty) || options.mode === 'teams') throw new RuleError('game_mode');
    }
    if (options.goygoyMode && (options.game!=='goygoy' || !['cards','writing'].includes(options.goygoyMode))) throw new RuleError('game_mode');
    if (options.stacking !== undefined && options.game !== 'renk' || options.circularSequences !== undefined && options.game !== 'okey') throw new RuleError('game_mode');
    if (options.sevenZero && options.game !== 'renk') throw new RuleError('game_mode');
    if (!Number.isInteger(capacity) || capacity < 2 || capacity > 10 ||
        (options.game !== 'goygoy' && options.length === 'extended') ||
        (options.game === 'goygoy' && (capacity < goygoyMinPlayers || capacity > goygoyMaxPlayers ||
          !['trio','classic'].includes(options.mode) || options.beginner)) ||
        ((options.game === 'okey' || options.mode === 'teams') && capacity !== 4) ||
        (options.game === 'okey' && !['classic', 'teams'].includes(options.mode))) throw new RuleError('game_mode');
  }

  private seat(id: string): Seat {
    const {nickname, avatar, avatarStyle} = this.store.data.profiles[id]!;
    return {id, nickname, avatar, avatarStyle, bot: false, connected: this.online(id), ready: false};
  }

  private makeRoom(id: string, options: QueueOptions, practice: boolean, code: string | null): Room {
    const { game, mode, chat, challenges = chat, language } = options;
    const room: Room = {
      id: randomUUID(), matchId: randomUUID(), settingsRevision:0, cizgiPace:options.cizgiPace,cizgiMode:options.cizgiMode,cizgiTarget:options.cizgiTarget,goygoyMode:options.goygoyMode, stacking:game === 'renk' ? options.stacking !== false : undefined, circularSequences:game === 'okey' ? options.circularSequences !== false : undefined, sevenZero:game === 'renk' && options.sevenZero === true || undefined, kelime:game === 'kelime' ? {...defaultKelimeSettings,...options.kelime} : undefined, game, mode, chat: chat && !practice, language, length: lengthFor(options), code, capacity: seatsFor(options),
      challenges: challenges && chat && !practice, beginner: options.beginner === true || undefined,
      host: id, practice, status: 'waiting', players: [this.seat(id)], messages: [], typing: [],
      deadline: null, rematch: [], prompt: null, promptKind: null, awards: {},
      updated: this.now(), disconnected: {}, likedBy: {}, mutedBy: {}, usedPrompts: [], revengeVotes: {}, awarded: [], typingUntil: {},
    };
    this.rooms.set(room.id, room);
    this.queue.delete(id);
    this.membership.set(id, room.id);
    return room;
  }

  protected uniqueCode(): string {
    while (true) {
      const code = Array.from({length: 6}, () => alphabet[randomInt(alphabet.length)]!).join('');
      if (![...this.rooms.values()].some(room => room.code === code)) return code;
    }
  }

  private ensureNoRoom(id: string) {
    if (this.roomFor(id)) throw new RuleError('already_in_room');
  }

  private createPrivate(id: string, options: QueueOptions) {
    this.checkOptions(options);
    this.ensureNoRoom(id);
    return this.makeRoom(id, options, false, this.uniqueCode());
  }

  private createPractice(id: string, options: QueueOptions) {
    this.checkOptions(options);
    this.ensureNoRoom(id);
    const practiceOptions = options.cizgiMode==='score' ? {...options,cizgiMode:'chain' as const,cizgiTarget:undefined} : options;
    const room = this.makeRoom(id, practiceOptions, true, null);
    while (room.players.length < room.capacity) this.addBot(room);
    room.players[0]!.ready = true;
    this.begin(room);
  }

  private invitationTarget(id: string, code: string, inviteRoom?: string, directChallenge = false) {
    const room = inviteRoom ? this.rooms.get(inviteRoom) : [...this.rooms.values()].find(candidate => candidate.code === code);
    const unavailable = inviteRoom || directChallenge ? 'invite_unavailable' : 'room_not_found';
    if (!room || room.code !== code || (directChallenge && !room.challengeBy) ||
        room.players.some(player => this.blocked(id, player.id))) throw new RuleError(unavailable);
    if(this.startUnavailable(room))throw new RuleError('feature_disabled');
    if (room.status !== 'waiting' && !this.lateJoinable(room)) throw new RuleError(inviteRoom ? 'invite_started' : 'room_not_found');
    if (this.now() - room.updated >= roomIdleMs ||
        (room.challengeBy && (!inviteRoom || !this.members(room, room.challengeBy)))) throw new RuleError(unavailable);
    if (room.challengeBy && !this.members(room, room.challengeBy)?.connected) throw new RuleError('challengeHostAway');
    if (room.players.length >= room.capacity) throw new RuleError('room_full');
    return room;
  }

  challengePreview(id: string, code: string, roomId: string): ChallengePreview {
    const room = this.invitationTarget(id, code, roomId, true);
    return {game: room.game, openSeats: room.capacity - room.players.length};
  }

  private join(id: string, code: string, viaLink?: boolean, inviteRoom?: string, directChallenge = false) {
    const current = this.roomFor(id);
    if (current?.code === code && (!inviteRoom || inviteRoom === current.id) &&
        (!directChallenge || (inviteRoom && current.challengeBy))) return;
    this.ensureNoRoom(id);
    const room = this.invitationTarget(id, code, inviteRoom, directChallenge);
    if(this.lateJoinable(room)) this.validateLateJoin(room,id);
    this.addSeat(room, id);
    if (viaLink || inviteRoom) this.store.track('voluntary_referral_redeemed', this.now(), room.matchId);
  }

  publicTables(limit=12): PublicTable[] {
    const tables: PublicTable[] = [];
    for (const room of this.rooms.values()) {
      if (this.startUnavailable(room) || room.code || room.searchSince === undefined || room.practice || room.casualRestart ||
          room.status === 'aftergame' || this.now()-room.updated >= roomIdleMs || room.players.some(seat => seat.bot)) continue;
      const humans = room.players.filter(seat => seat.connected).length;
      if (!humans || (room.status === 'waiting' && humans !== room.players.length)) continue;
      tables.push({id: room.id, game: room.game, capacity:room.capacity, hostName:room.players.find(seat => seat.id === room.host)?.nickname, beginner: room.beginner, humans, openSeats: room.capacity - room.players.length, status: room.status});
    }
    return tables.sort((a,b) => Number(b.status === 'waiting' && b.openSeats > 0) - Number(a.status === 'waiting' && a.openSeats > 0)).slice(0,limit);
  }

  private publicJoinable(room:Room, id:string) {
    const suspended=(player:string)=>{const sanction=this.store.data.suspensions[player];return sanction && (sanction.until===null || sanction.until>this.now());};
    return !this.startUnavailable(room) && !suspended(id) && !room.code && !room.practice && !room.casualRestart && this.now()-room.updated<roomIdleMs &&
      room.players.length>0 && room.players.every(seat=>!seat.bot && !suspended(seat.id)) &&
      (this.matches(room,{...room,since:this.now()},[id]) || this.lateJoinable(room) && room.players.length<room.capacity && room.players.every(seat=>!this.blocked(id,seat.id)));
  }

  liveTables(id:string):PublicTable[] {
    const current=this.roomFor(id);
    if (!current?.practice || current.players.some(seat=>!seat.bot && seat.id!==id)) return [];
    return this.publicTables(Infinity).filter(table=>{const room=this.rooms.get(table.id);return room && this.publicJoinable(room,id);})
      .sort((a,b)=>Number(b.game===current.game)-Number(a.game===current.game) || b.humans-a.humans).slice(0,12);
  }

  private joinPublic(id: string, roomId: string) {
    const current=this.roomFor(id);
    if (current?.id===roomId) return;
    if (current && (!current.practice || current.players.some(seat=>!seat.bot && seat.id!==id))) throw new RuleError('already_in_room');
    const room = this.rooms.get(roomId);
    if (!room || !this.publicJoinable(room,id)) throw new RuleError('match_unavailable');
    // Validation and handoff run synchronously in the serialized command queue.
    // A failed destination check must leave the practice match entirely intact.
    if(this.lateJoinable(room)) this.validateLateJoin(room,id);
    if (current) this.leave(id);
    this.store.track('matchmaking_started', this.now());
    this.addSeat(room, id);
    this.checkSearchReady(room);
  }

  private setSettings(id:string, command:Extract<Command,{type:'room.settings'}>) {
    const room=this.roomFor(id);
    if (!room || room.host!==id) throw new RuleError('host_only');
    if (room.id!==command.roomId || (room.settingsRevision??0)!==command.revision) throw new RuleError('stale_state');
    if (room.status!=='waiting') throw new RuleError('unavailable');
    const options=command.options;
    if (options.game!==room.game) throw new RuleError('game_mode');
    this.checkOptions(options);
    const capacity=seatsFor(options);
    const humans=room.players.filter(seat=>!seat.bot);
    if (capacity<humans.length) throw new RuleError('room_full');
    Object.assign(room,{cizgiPace:options.cizgiPace,cizgiMode:options.cizgiMode,cizgiTarget:options.cizgiTarget,goygoyMode:options.goygoyMode,mode:options.mode,capacity,length:lengthFor(options),language:options.language,
      chat:options.chat,challenges:options.chat && (options.challenges??room.challenges),beginner:options.beginner===true || undefined,
      stacking:room.game==='renk' ? options.stacking !== false : undefined,
      circularSequences:room.game==='okey' ? options.circularSequences !== false : undefined,
      sevenZero:room.game==='renk' && options.sevenZero===true || undefined,
      kelime:room.game==='kelime'?{...defaultKelimeSettings,...options.kelime}:undefined});
    let botSeats=options.cizgiMode==='score'?0:capacity-humans.length;
    room.players=room.players.filter(seat=>!seat.bot || botSeats-->0);
    for (const seat of room.players) seat.ready=seat.bot;
    room.settingsRevision=(room.settingsRevision??0)+1;
    // Explicitly configured public tables keep their identity during queue consolidation.
    if (room.searchSince!==undefined) room.settingsPinned=true;
    room.updated=this.now();
    if (room.searchSince!==undefined) this.checkSearchReady(room);
  }

  private practiceFromSearch(id: string, keepSearching: boolean) {
    const room = this.roomFor(id);
    const queued = this.queue.get(id);
    const since = room?.searchSince;
    if (!queued && (!room || room.status !== 'waiting' || since === undefined)) {
      throw new RuleError('match_unavailable');
    }
    const options = queued ?? {
      game: room!.game, mode: room!.mode, capacity: room!.capacity, cizgiPace:room!.cizgiPace,cizgiMode:room!.cizgiMode,cizgiTarget:room!.cizgiTarget,goygoyMode:room!.goygoyMode, stacking:room!.stacking, circularSequences:room!.circularSequences, sevenZero:room!.sevenZero, kelime:room!.kelime, chat: room!.chat,
      language: room!.language, length: room!.length, challenges: room!.challenges, beginner: room!.beginner, since: since!,
    };
    this.leave(id);
    this.createPractice(id, options);
    if (keepSearching) this.practiceSearches.set(id, options);
    this.store.track('practice_fallback_accepted', this.now());
  }

  private practiceTarget(id: string): Room | null | undefined {
    const search = this.practiceSearches.get(id);
    if (!search || !this.roomFor(id)?.practice) return;
    const canFill = (target?: Room) => {
      const players = [id, ...(target?.players.map(seat => seat.id) ?? [])];
      const capacity = seatsFor(search);
      if (players.length === capacity) return true;
      for (const [other, available] of this.practiceSearches) {
        if (players.includes(other) || !this.sameSearch(search, available) ||
          (target && !this.sameSearch({...target, since:target.searchSince!}, available)) ||
          players.some(player => this.blocked(player, other))) continue;
        players.push(other);
        if (players.length === capacity) return true;
      }
      return false;
    };
    for (const room of this.rooms.values()) {
      if (!room.code && room.players.every(seat => !seat.bot) && this.matches(room, search, [id]) && canFill(room)) return room;
    }
    if (canFill()) return null;
  }

  practiceMatchAvailable(id: string) {
    return this.practiceTarget(id) !== undefined;
  }

  private resumeSearch(id: string) {
    const target = this.practiceTarget(id);
    const options = this.practiceSearches.get(id);
    if (target === undefined || !options) throw new RuleError('match_unavailable');
    this.leave(id);
    if (target) {
      this.addSeat(target, id);
      this.checkSearchReady(target);
    } else {
      const room = this.makeRoom(id, options, false, null);
      room.searchSince = options.since;
    }
  }

  private addSeat(room: Room, id: string) {
    this.queue.delete(id);
    this.membership.set(id, room.id);
    room.players.push({...this.seat(id),...(this.lateJoinable(room)&&{pending:true as const})});
    room.settingsRevision=(room.settingsRevision??0)+1;
    delete room.spectatorConsent;
    room.updated = this.now();
  }

  protected lateJoinable(room:Room) {
    return room.status==='playing' && !room.interrupted && !room.practice && (room.game==='goygoy' || room.game==='kelime' && room.kelime?.mode==='party') && !this.matchFinished(room);
  }

  protected validateLateJoin(_room:Room,_id:string) {}

  protected matchFinished(_room:Room) {return false;}

  private addBot(room: Room) {
    const index = botNames.findIndex(name => !room.players.some(seat => seat.bot && seat.nickname === name));
    room.players.push({
      id: randomUUID(), nickname: botNames[index]!, avatar: botAvatars[index % botAvatars.length],
      bot: true, connected: true, ready: true,
    });
  }

  private editBots(id: string, fill: boolean, bot?: string) {
    const room = this.roomFor(id);
    if (!room || room.host !== id) throw new RuleError('host_only');
    if (room.status !== 'waiting') throw new RuleError('unavailable');
    if (bot) {
      if (!room.players.some(seat => seat.bot && seat.id === bot)) throw new RuleError('player_not_found');
      room.players = room.players.filter(seat => seat.id !== bot);
    } else {
      if (room.cizgiMode==='score') throw new RuleError('game_mode');
      if (room.players.length >= room.capacity) throw new RuleError('room_full');
      do this.addBot(room); while (fill && room.players.length < room.capacity);
    }
    room.updated = this.now();
    room.settingsRevision=(room.settingsRevision??0)+1;
  }

  private sameSearch(first: QueueEntry, second: QueueEntry) {
    return (first.cizgiMode??'chain')===(second.cizgiMode??'chain') &&
      (first.cizgiTarget??defaultCizgiScoreTarget)===(second.cizgiTarget??defaultCizgiScoreTarget) &&
      (first.cizgiPace??'normal')===(second.cizgiPace??'normal') && (first.stacking !== false)===(second.stacking !== false) && (first.circularSequences !== false)===(second.circularSequences !== false) && (first.goygoyMode??'cards')===(second.goygoyMode??'cards') && Boolean(first.sevenZero)===Boolean(second.sevenZero) && (first.game !== 'kelime' || sameKelimeSettings(first,second)) && first.game === second.game && seatsFor(first) === seatsFor(second) &&
      Boolean(first.beginner) === Boolean(second.beginner) &&
      (first.mode === 'teams') === (second.mode === 'teams') && first.chat === second.chat &&
      lengthFor(first) === lengthFor(second) &&
      (first.language === second.language ||
        (!first.chat && this.now() - Math.min(first.since, second.since) >= 25_000));
  }

  private matches(target: Room, source: QueueEntry, incoming: string[]) {
    return target.status === 'waiting' && target.searchSince !== undefined &&
      target.players.length + incoming.length <= target.capacity &&
      this.sameSearch({...target, since:target.searchSince}, source) &&
      target.players.every(seat => seat.connected && incoming.every(id => !this.blocked(id, seat.id)));
  }

  private checkSearchReady(room: Room) {
    if (room.status==='waiting' && room.players.length === room.capacity && room.players.every(seat => !seat.bot)) {
      this.readyLobby(room);
      this.store.track('match_found', this.now(), room.matchId);
    }
  }

  private seatSearch(id: string, options: QueueEntry) {
    const incoming = [id];
    for (const room of this.rooms.values()) {
      if (!this.matches(room, options, incoming)) continue;
      this.addSeat(room, id);
      this.checkSearchReady(room);
      return;
    }
    const room = this.makeRoom(id, options, false, null);
    room.searchSince = options.since;
  }

  private enqueue(id: string, options: QueueOptions) {
    this.checkOptions(options);
    const existing = this.roomFor(id);
    if (existing?.searchSince !== undefined &&
        existing.game === options.game && (existing.goygoyMode??'cards')===(options.goygoyMode??'cards') && existing.mode === options.mode && existing.capacity === seatsFor(options) &&
        existing.chat === options.chat && existing.language === options.language && existing.length === lengthFor(options) &&
        (existing.stacking !== false)===(options.stacking !== false) && (existing.circularSequences !== false)===(options.circularSequences !== false) && Boolean(existing.beginner) === Boolean(options.beginner) && Boolean(existing.sevenZero)===Boolean(options.sevenZero) && (options.game !== 'kelime' || sameKelimeSettings(existing,options))) return;
    this.ensureNoRoom(id);
    this.store.track('matchmaking_started', this.now());
    this.seatSearch(id, {...options, since: this.now()});
  }

  private searchStandard(id: string) {
    const room = this.roomFor(id);
    const options = this.queue.get(id) ??
      (room?.status === 'waiting' && room.searchSince !== undefined ? {...room, since: room.searchSince} : undefined);
    if (!options?.beginner || this.now() - options.since < beginnerFallbackWait) throw new RuleError('match_unavailable');
    this.leave(id);
    this.enqueue(id, {...options, beginner: false});
  }

  matchQueue() {
    let changed = false;
    for (const [id, options] of this.queue) {
      if (!this.online(id) || this.roomFor(id)) { this.queue.delete(id); continue; }
      this.seatSearch(id, options);
      changed = true;
    }
    const earlier: Room[] = [];
    const now = this.now();
    const waiting = [...this.rooms.values()].filter(room =>
      room.status === 'waiting' && room.searchSince !== undefined && !room.chat);
    for (const source of waiting) {
      const options = {...source, since: source.searchSince!};
      if (!source.settingsPinned && !source.messages.length && source.players.every(seat => !seat.bot && seat.connected)) {
        const incoming = source.players.map(seat => seat.id);
        const target = earlier.find(room => this.matches(room, options, incoming));
        if (target) {
          this.deleteRoom(source);
          for (const id of incoming) this.addSeat(target, id);
          this.checkSearchReady(target);
          changed = true;
          continue;
        }
      }
      if (now - options.since >= 25_000) earlier.push(source);
    }
    return changed;
  }

  protected compatible(room: Room) {
    return room.players.every((player, index) => room.players.slice(index + 1).every(other => !this.blocked(player.id, other.id)));
  }

  private readyLobby(room: Room) {
    room.status = 'ready';
    room.deadline = this.now() + 30_000;
  }

  private setChallenges(id: string, enabled: boolean) {
    const room = this.roomFor(id);
    if (!room || room.host !== id) throw new RuleError('host_only');
    if (!room.chat || room.practice) throw new RuleError('chat_disabled');
    if (room.status !== 'waiting' && room.status !== 'ready') throw new RuleError('unavailable');
    room.challenges = enabled;
    room.settingsRevision=(room.settingsRevision??0)+1;
    room.updated = this.now();
  }

  private startLobby(id: string) {
    const room = this.roomFor(id);
    if (!room || room.host !== id) throw new RuleError('host_only');
    if (room.status !== 'waiting' || !lobbyCanStart(room) || !this.compatible(room)) throw new RuleError('need_players');
    const unavailable = this.startUnavailable(room);
    if (unavailable) throw new RuleError(unavailable);
    if (room.code) this.readyLobby(room);
    else {
      for (const seat of room.players) seat.ready = true;
      this.begin(room);
      this.store.track('match_found', this.now(), room.matchId);
    }
  }

  private ready(id: string, ready: boolean) {
    const room = this.roomFor(id);
    if (!room || room.status !== 'ready') throw new RuleError('no_ready_check');
    if (!ready) { this.members(room,id)!.ready=false; return; }
    if (!this.compatible(room)) throw new RuleError('need_players');
    const unavailable = this.startUnavailable(room);
    if (unavailable) throw new RuleError(unavailable);
    this.members(room, id)!.ready = ready;
    if (room.players.every(player => player.ready && player.connected)) this.begin(room);
  }

  protected startUnavailable(room: Room): string | undefined {
    if(room.game==='kelime'&&!this.releaseFeatures.kelime || room.game==='cizgi'&&!this.releaseFeatures.cizgi)return 'feature_disabled';
    return room.game==='kelime'&&room.kelime?.mode==='party'&&!this.releaseFeatures.kelimeParty || room.game==='goygoy'&&room.goygoyMode==='writing'&&!this.releaseFeatures.goygoyWriting ? 'feature_disabled' : undefined;
  }

  protected begin(room: Room) {
    requireReleasedMode(this.releaseFeatures,room);
    room.status = 'playing';
    room.updated = this.now();
    room.deadline = null;
  }

  leave(id: string) {
    this.queue.delete(id);
    this.practiceSearches.delete(id);
    const room = this.roomFor(id);
    if (!room) return;
    const wasPlaying = room.status === 'playing' && !this.members(room,id)?.pending;
    this.membership.delete(id);
    delete room.disconnected[id];
    room.players = room.players.filter(player => player.id !== id);
    room.settingsRevision=(room.settingsRevision??0)+1;
    delete room.spectatorConsent;
    room.rematch = [];
    room.groupRequeueVotes = [];
    room.switchVotes = {};
    delete room.switchPollUntil;
    delete room.switchPollGame;
    const human = room.players.find(player => !player.bot);
    if (!human) {
      this.rooms.delete(room.id);
      return;
    }
    if (room.host === id) room.host = (room.players.find(seat => !seat.bot && seat.connected) ?? human).id;
    if (wasPlaying) this.abandon(room);
    if (room.status === 'ready') this.expireReady(room);
    room.updated = this.now();
  }

  protected abandon(room: Room) {
    room.status = 'aftergame';
    room.deadline = null;
  }

  private expireReady(room: Room) {
    room.deadline = null;
    if (room.code) {
      room.status = 'waiting';
      for (const player of room.players) player.ready = false;
      return;
    }
    this.deleteRoom(room);
    for (const player of room.players) {
      if (player.ready && player.connected) this.queue.set(player.id, {
        game: room.game, mode: room.mode, capacity: room.capacity, cizgiPace:room.cizgiPace,cizgiMode:room.cizgiMode,cizgiTarget:room.cizgiTarget,goygoyMode:room.goygoyMode, stacking:room.stacking, circularSequences:room.circularSequences, sevenZero:room.sevenZero, kelime:room.kelime, language: room.language, chat: room.chat, challenges: room.challenges, length: room.length, beginner: room.beginner, since: this.now(),
      });
    }
  }

  protected deleteRoom(room: Room) {
    for (const player of room.players) {
      this.membership.delete(player.id);
      this.practiceSearches.delete(player.id);
    }
    this.rooms.delete(room.id);
  }

  tick() {
    let changed = false;
    const now = this.now();
    for (const room of this.rooms.values()) {
      for (const [id, time] of Object.entries(room.disconnected)) {
        if (now - time >= this.grace && !(room.game==='cizgi'&&room.status==='playing')) {
          this.leave(id);
          changed = true;
        }
      }
      if (!this.rooms.has(room.id)) continue;
      if (room.switchPollUntil !== undefined && room.switchPollUntil <= now) {
        room.switchVotes = {};
        delete room.switchPollUntil;
        delete room.switchPollGame;
        changed = true;
      }
      if (room.status === 'ready' && room.deadline !== null && room.deadline <= now) {
        this.expireReady(room);
        changed = true;
      }
      if (room.status !== 'playing' && now - room.updated >= roomIdleMs) {
        this.deleteRoom(room);
        changed = true;
      }
    }
    return this.matchQueue() || changed;
  }
}
