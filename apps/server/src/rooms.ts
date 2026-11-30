import {randomInt, randomUUID} from 'node:crypto';
import {lobbyCanStart, seatCount, type Command, type QueueOptions, type RoomView, type Seat, type SessionView} from '../../../packages/shared/src/index';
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

export type Room = Omit<RoomView, 'board' | 'liked' | 'socialMoments' | 'aftergameChallenge'> & {
  updated: number;
  searchSince?: number;
  match?: ActiveGame;
  matchId?: string;
  interrupted?: boolean;
  spectatorConsent?: string[];
  likedBy: Record<string, string[]>;
  mutedBy: Record<string, string[]>;
  usedPrompts: number[];
  challengeMatch?: ChallengeMatch;
  challengeHistory?: string[];
  recentChallengeResponders?: string[];
  revengeVotes: Record<string, string>;
  awarded: string[];
  typingUntil: Record<string, number>;
  disconnected: Record<string, number>;
};

const roomIdleMs = 30 * 60_000;
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const botNames = ['Ada', 'Deniz', 'Mavi', 'Ekin', 'Yağmur', 'Toprak', 'Irmak', 'Kaya', 'Yıldız'];
const botAvatars = ['panda', 'owl', 'cat', 'fox', 'bear', 'rabbit'] as const;
const seatsFor = (options: QueueOptions) => options.capacity ?? seatCount[options.mode];
const lengthFor = (options: QueueOptions) => options.length ?? 'quick';

export class Rooms {
  readonly queue = new Map<string, QueueEntry>();
  readonly rooms = new Map<string, Room>();
  readonly membership = new Map<string, string>();
  readonly connected = new Map<string, number>();

  constructor(readonly store: Store, readonly now = Date.now, readonly grace = 60_000) {
    for (const room of store.data.rooms) {
      room.typing = [];
      room.mutedBy ??= {};
      room.usedPrompts ??= [];
      room.revengeVotes ??= {};
      room.typingUntil = {};
      room.disconnected ??= {};
      for (const player of room.players) {
        if (player.bot) continue;
        player.connected = false;
        room.disconnected[player.id] ??= this.now();
        this.membership.set(player.id, room.id);
      }
      if (room.status === 'playing' && room.deadline !== null) room.deadline = Math.max(room.deadline, this.now() + 15_000);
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
    if (room && room.disconnected[id] !== undefined && this.now() >= room.disconnected[id]! + this.grace) {
      this.leave(id);
      return;
    }
    if (seat && room) {
      seat.connected = true;
      delete room.disconnected[id];
      if (room.status === 'waiting' && !this.members(room, room.host)?.connected) room.host = id;
      if (room.status === 'ready' && this.compatible(room) && room.players.every(player => player.ready && player.connected)) this.begin(room);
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
      room: room ? this.view(room, id) : null,
      friends: [],
      requests: [],
      recent: [],
      unread: {},
    };
  }

  view(room: Room, _id: string): RoomView {
    return {
      id: room.id, code: room.code, capacity: room.capacity, matchmaking: room.searchSince !== undefined, host: room.host, practice: room.practice,
      game: room.game, mode: room.mode, chat: room.chat, challenges: room.challenges === true, language: room.language, length: room.length,
      status: room.status, players: room.players.map(player => ({
        ...player,
        reconnectUntil: room.disconnected[player.id] === undefined ? undefined : room.disconnected[player.id]! + this.grace,
      })), casualRestart: room.casualRestart, canContinue: room.interrupted === true && room.players.length < room.capacity,
      groupRequeueVotes: room.groupRequeueVotes, switchVotes: room.switchVotes, switchPollUntil: room.switchPollUntil,
      previousInterruption: room.previousInterruption,
      board: null, messages: room.messages,
      typing: room.typing, deadline: room.deadline, rematch: room.rematch, prompt: room.prompt,
      promptKind: room.promptKind, liked: [], awards: room.awards,
    };
  }

  command(id: string, command: Command) {
    switch (command.type) {
      case 'queue.join': return this.enqueue(id, command);
      case 'queue.cancel':
        this.queue.delete(id);
        if (this.roomFor(id)?.status === 'waiting' && this.roomFor(id)?.searchSince !== undefined) this.leave(id);
        return;
      case 'room.create': return this.createPrivate(id, command);
      case 'room.practice': return this.createPractice(id, command);
      case 'room.join': return this.join(id, command.code, command.viaLink, command.inviteRoom);
      case 'room.leave': return this.leave(id);
      case 'room.ready': return this.ready(id);
      case 'room.challenges': return this.setChallenges(id, command.enabled);
      case 'room.start': return this.startLobby(id);
      case 'room.bot.add': return this.editBots(id, false);
      case 'room.bot.fill': return this.editBots(id, true);
      case 'room.bot.remove': return this.editBots(id, false, command.bot);
      default: throw new RuleError('unavailable');
    }
  }

  private checkOptions(options: QueueOptions) {
    const capacity = seatsFor(options);
    if (!Number.isInteger(capacity) || capacity < 2 || capacity > 10 ||
        ((options.game === 'okey' || options.mode === 'teams') && capacity !== 4) ||
        (options.game === 'okey' && !['classic', 'teams'].includes(options.mode))) throw new RuleError('game_mode');
  }

  private seat(id: string): Seat {
    const {nickname, avatar} = this.store.data.profiles[id]!;
    return {id, nickname, avatar, bot: false, connected: this.online(id), ready: false};
  }

  private makeRoom(id: string, options: QueueOptions, practice: boolean, code: string | null): Room {
    const { game, mode, chat, challenges = chat, language, length = 'quick' } = options;
    const room: Room = {
      id: randomUUID(), matchId: randomUUID(), game, mode, chat: chat && !practice, language, length, code, capacity: seatsFor(options),
      challenges: challenges && chat && !practice,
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
    this.makeRoom(id, options, false, this.uniqueCode());
  }

  private createPractice(id: string, options: QueueOptions) {
    this.checkOptions(options);
    this.ensureNoRoom(id);
    const room = this.makeRoom(id, options, true, null);
    while (room.players.length < room.capacity) this.addBot(room);
    room.players[0]!.ready = true;
    this.begin(room);
  }

  private join(id: string, code: string, viaLink?: boolean, inviteRoom?: string) {
    const current = this.roomFor(id);
    if (current?.code === code && (!inviteRoom || inviteRoom === current.id)) return;
    this.ensureNoRoom(id);
    const room = inviteRoom ? this.rooms.get(inviteRoom) : [...this.rooms.values()].find(candidate => candidate.code === code);
    if (!room || room.code !== code || room.players.some(player => this.blocked(id, player.id))) {
      throw new RuleError(inviteRoom ? 'invite_unavailable' : 'room_not_found');
    }
    if (room.status !== 'waiting') throw new RuleError(inviteRoom ? 'invite_started' : 'room_not_found');
    if (this.now() - room.updated >= roomIdleMs) throw new RuleError(inviteRoom ? 'invite_unavailable' : 'room_not_found');
    if (room.players.length >= room.capacity) throw new RuleError('room_full');
    this.addSeat(room, id);
    if (viaLink || inviteRoom) this.store.track('voluntary_referral_redeemed', this.now(), room.matchId);
  }

  private addSeat(room: Room, id: string) {
    this.queue.delete(id);
    this.membership.set(id, room.id);
    room.players.push(this.seat(id));
    delete room.spectatorConsent;
    room.updated = this.now();
  }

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
      if (room.players.length >= room.capacity) throw new RuleError('room_full');
      do this.addBot(room); while (fill && room.players.length < room.capacity);
    }
    room.updated = this.now();
  }

  private matches(target: Room, source: QueueEntry, incoming: string[]) {
    return target.status === 'waiting' && target.searchSince !== undefined &&
      target.players.length + incoming.length <= target.capacity &&
      target.game === source.game && target.capacity === seatsFor(source) &&
      (target.mode === 'teams') === (source.mode === 'teams') && target.chat === source.chat &&
      target.length === lengthFor(source) &&
      (target.language === source.language ||
        (!target.chat && this.now() - Math.min(target.searchSince, source.since) >= 25_000)) &&
      target.players.every(seat => seat.connected && incoming.every(id => !this.blocked(id, seat.id)));
  }

  private checkSearchReady(room: Room) {
    if (room.players.length === room.capacity && room.players.every(seat => !seat.bot)) {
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
        existing.game === options.game && existing.mode === options.mode && existing.capacity === seatsFor(options) &&
        existing.chat === options.chat && existing.language === options.language && existing.length === lengthFor(options)) return;
    this.ensureNoRoom(id);
    this.store.track('matchmaking_started', this.now());
    this.seatSearch(id, {...options, since: this.now()});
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
      if (!source.messages.length && source.players.every(seat => !seat.bot && seat.connected)) {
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
    room.updated = this.now();
  }

  private startLobby(id: string) {
    const room = this.roomFor(id);
    if (!room || room.host !== id) throw new RuleError('host_only');
    if (room.status !== 'waiting' || !lobbyCanStart(room) || !this.compatible(room)) throw new RuleError('need_players');
    if (room.code) this.readyLobby(room);
    else {
      for (const seat of room.players) seat.ready = true;
      this.begin(room);
      this.store.track('match_found', this.now(), room.matchId);
    }
  }

  private ready(id: string) {
    const room = this.roomFor(id);
    if (!room || room.status !== 'ready') throw new RuleError('no_ready_check');
    if (!this.compatible(room)) throw new RuleError('need_players');
    this.members(room, id)!.ready = true;
    if (room.players.every(player => player.ready && player.connected)) this.begin(room);
  }

  protected begin(room: Room) {
    room.status = 'playing';
    room.updated = this.now();
    room.deadline = null;
  }

  leave(id: string) {
    this.queue.delete(id);
    const room = this.roomFor(id);
    if (!room) return;
    const wasPlaying = room.status === 'playing';
    this.membership.delete(id);
    delete room.disconnected[id];
    room.players = room.players.filter(player => player.id !== id);
    delete room.spectatorConsent;
    room.rematch = [];
    room.groupRequeueVotes = [];
    room.switchVotes = {};
    delete room.switchPollUntil;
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
        game: room.game, mode: room.mode, capacity: room.capacity, language: room.language, chat: room.chat, challenges: room.challenges, length: room.length, since: this.now(),
      });
    }
  }

  protected deleteRoom(room: Room) {
    for (const player of room.players) this.membership.delete(player.id);
    this.rooms.delete(room.id);
  }

  tick() {
    let changed = false;
    const now = this.now();
    for (const room of this.rooms.values()) {
      for (const [id, time] of Object.entries(room.disconnected)) {
        if (now - time >= this.grace) {
          this.leave(id);
          changed = true;
        }
      }
      if (!this.rooms.has(room.id)) continue;
      if (room.switchPollUntil !== undefined && room.switchPollUntil <= now) {
        room.switchVotes = {};
        delete room.switchPollUntil;
        room.updated = now;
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
