import {randomInt, randomUUID} from 'node:crypto';
import {seatCount, type Command, type QueueOptions, type RoomView, type Seat, type SessionView} from '../../../packages/shared/src/index';
import {RuleError} from '../../../packages/game-core/src/index';
import type {ActiveGame} from './game-room';
import type {Store} from './store';

export type QueueEntry = QueueOptions & {since: number};

export type Room = Omit<RoomView, 'board' | 'liked'> & {
  updated: number;
  match?: ActiveGame;
  matchId?: string;
  interrupted?: boolean;
  likedBy: Record<string, string[]>;
  mutedBy: Record<string, string[]>;
  usedPrompts: number[];
  revengeVotes: Record<string, string>;
  awarded: string[];
  typingUntil: Record<string, number>;
  disconnected: Record<string, number>;
};

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const languagesDiffer = (a: QueueEntry, b: QueueEntry, time: number) =>
  a.language !== b.language && (a.chat || time - Math.min(a.since, b.since) < 25_000);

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
      id: room.id, code: room.code, capacity: room.capacity, host: room.host, practice: room.practice,
      game: room.game, mode: room.mode, chat: room.chat, language: room.language, length: room.length,
      status: room.status, players: room.players.map(player => ({
        ...player,
        reconnectUntil: room.disconnected[player.id] === undefined ? undefined : room.disconnected[player.id]! + this.grace,
      })), casualRestart: room.casualRestart, canContinue: room.interrupted === true && room.players.length < room.capacity,
      groupRequeueVotes: room.groupRequeueVotes, switchVotes: room.switchVotes, previousInterruption: room.previousInterruption,
      board: null, messages: room.messages,
      typing: room.typing, deadline: room.deadline, rematch: room.rematch, prompt: room.prompt,
      promptKind: room.promptKind, liked: [], awards: room.awards,
    };
  }

  command(id: string, command: Command) {
    switch (command.type) {
      case 'queue.join': return this.enqueue(id, command);
      case 'queue.cancel': this.queue.delete(id); return;
      case 'room.create': return this.createPrivate(id, command);
      case 'room.practice': return this.createPractice(id, command);
      case 'room.join': return this.join(id, command.code, command.viaLink);
      case 'room.leave': return this.leave(id);
      case 'room.ready': return this.ready(id);
      case 'room.start': return this.startPrivate(id);
      default: throw new RuleError('unavailable');
    }
  }

  private checkOptions(options: QueueOptions) {
    if (options.game === 'okey' && !['classic', 'teams'].includes(options.mode)) throw new RuleError('game_mode');
  }

  private seat(id: string): Seat {
    const {nickname, avatar} = this.store.data.profiles[id]!;
    return {id, nickname, avatar, bot: false, connected: this.online(id), ready: false};
  }

  private makeRoom(id: string, options: QueueOptions, practice: boolean, code: string | null): Room {
    const { game, mode, chat, language, length = 'quick' } = options;
    const room: Room = {
      id: randomUUID(), matchId: randomUUID(), game, mode, chat: chat && !practice, language, length, code, capacity: seatCount[mode],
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
    const names = ['Ada', 'Deniz', 'Mavi'];
    const avatars = ['panda', 'owl', 'cat'] as const;
    for (let index = 0; index < room.capacity - 1; index++) {
      room.players.push({id: randomUUID(), nickname: names[index]!, avatar: avatars[index]!, bot: true, connected: true, ready: true});
    }
    room.players[0]!.ready = true;
    this.begin(room);
  }

  private join(id: string, code: string, viaLink?: boolean) {
    if (this.roomFor(id)?.code === code) return;
    this.ensureNoRoom(id);
    const room = [...this.rooms.values()].find(candidate => candidate.code === code);
    if (!room || room.status !== 'waiting' || room.players.some(player => this.blocked(id, player.id))) throw new RuleError('room_not_found');
    if (room.players.length >= room.capacity) throw new RuleError('room_full');
    this.addSeat(room, id);
    if (viaLink) this.store.track('voluntary_referral_redeemed', this.now(), room.matchId);
  }

  private addSeat(room: Room, id: string) {
    this.queue.delete(id);
    this.membership.set(id, room.id);
    room.players.push(this.seat(id));
    room.updated = this.now();
  }

  private enqueue(id: string, options: QueueOptions) {
    this.checkOptions(options);
    this.ensureNoRoom(id);
    const {game, mode, language, chat, length = 'quick'} = options;
    const current = this.queue.get(id);
    const unchanged = current?.game === game && current.mode === mode && current.language === language && current.chat === chat && current.length === length;
    if (!unchanged) {
      this.queue.set(id, {game, mode, chat, language, length, since: this.now()});
      this.store.track('matchmaking_started', this.now());
    }
    this.matchQueue();
  }

  matchQueue() {
    let changed = false;
    const now = this.now();
    for (const [host, options] of [...this.queue]) {
      if (!this.queue.has(host)) continue;
      const group = [host];
      for (const [id, other] of this.queue) {
        if (id === host || other.game !== options.game || other.mode !== options.mode ||
          other.chat !== options.chat || other.length !== options.length || languagesDiffer(options, other, now) ||
          group.some(member => this.blocked(member, id))) continue;
        group.push(id);
        if (group.length >= seatCount[options.mode]) break;
      }
      if (group.length !== seatCount[options.mode]) continue;
      const room = this.makeRoom(host, options, false, null);
      for (const player of group.slice(1)) this.addSeat(room, player);
      room.status = 'ready';
      room.deadline = now + 30_000;
      this.store.track('match_found', now, room.matchId);
      changed = true;
    }
    return changed;
  }

  protected compatible(room: Room) {
    return room.players.every((player, index) => room.players.slice(index + 1).every(other => !this.blocked(player.id, other.id)));
  }

  private startPrivate(id: string) {
    const room = this.roomFor(id);
    if (!room || room.host !== id) throw new RuleError('host_only');
    if (room.status !== 'waiting' || room.players.length !== room.capacity || !this.compatible(room) || room.players.some(player => !player.connected)) throw new RuleError('need_players');
    room.status = 'ready';
    room.deadline = this.now() + 30_000;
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
    room.rematch = [];
    room.groupRequeueVotes = [];
    room.switchVotes = {};
    const human = room.players.find(player => !player.bot);
    if (!human) {
      this.rooms.delete(room.id);
      return;
    }
    if (room.host === id) room.host = human.id;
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
        game: room.game, mode: room.mode, language: room.language, chat: room.chat, length: room.length, since: this.now(),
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
      if (room.status === 'ready' && room.deadline !== null && room.deadline <= now) {
        this.expireReady(room);
        changed = true;
      }
      if (room.status !== 'playing' && now - room.updated >= 30 * 60_000) {
        this.deleteRoom(room);
        changed = true;
      }
    }
    return this.matchQueue() || changed;
  }
}
