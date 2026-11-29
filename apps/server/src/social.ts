import {randomInt, randomUUID} from 'node:crypto';
import {RuleError} from '../../../packages/game-core/src/index';
import type {Command, Friend, Invite, Message, RoomView, SessionView, SocialProfile} from '../../../packages/shared/src/index';
import {GameRooms} from './game-room';
import type {Room} from './rooms';

const day = 86_400_000;
const directKey = (a: string, b: string) => [a, b].sort().join(':');
const profanity = /(?<![\p{L}\p{M}])(?:siktir|amk|orospu|fuck|fucking|bitch|shit|qəhbə)(?![\p{L}\p{M}])/giu;

export function cleanMessage(input: string) {
  const text = input.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/gu, ' ').trim();
  if (!text) throw new RuleError('empty_message');
  if (/(?:[a-z]{2,}:\/\/|www\.|(?:[\p{L}\d-]+\.)+(?:[a-z]{2,})(?:\b|\/)|[^\s@]+@[^\s@]+)/iu.test(text)) throw new RuleError('message_links');
  if (/(?:\+?\d[\s.()-]*){8,}/u.test(text)) throw new RuleError('message_contact');
  return text.replace(profanity, '•••');
}

const contactCommands = new Set<Command['type']>([
  'chat.send', 'chat.typing', 'chat.react', 'dm.send', 'friend.request',
  'friend.invite', 'social.like', 'prompt.choose', 'award.send',
]);

export class SocialRooms extends GameRooms {
  riskVerification = false;
  private readonly messageTimes = new Map<string, number[]>();
  private readonly pendingInvites: Array<{to: string; invite: Invite}> = [];
  private lastPrune = 0;
  private readonly hiddenPrompts = new WeakMap<Room, Map<string, number>>();

  override command(id: string, command: Command) {
    const suspension = this.store.data.suspensions[id];
    if (suspension && (suspension.until === null || suspension.until > this.now()) && command.type !== 'room.leave') {
      throw new RuleError('suspended');
    }

    if (this.riskVerification && contactCommands.has(command.type) && !this.store.data.verifiedSocialProfiles?.[id]) {
      const since = this.now() - 30 * day;
      const sanctions = new Set(this.store.data.moderationActions.filter(action =>
        action.player === id && action.time >= since && action.action === 'suspend',
      ).map(action => action.report));
      if (sanctions.size >= 2) throw new RuleError('social_verification_required');
    }

    switch (command.type) {
      case 'room.stay': {
        const room = this.requireRoom(id);
        if (room.status !== 'aftergame' || room.practice || room.casualRestart) return;
        if (!this.store.data.analytics.some(event => event.match === room.matchId && event.name === 'aftergame_participation')) {
          this.store.track('aftergame_participation', this.now(), room.matchId);
        }
        return;
      }
      case 'chat.send': return this.sendTable(id, command.text, command.replyTo, command.prompt);
      case 'chat.typing': return this.typing(id);
      case 'chat.react': return this.react(id, command.message, command.reaction);
      case 'social.like': return this.like(id, command.player);
      case 'friend.request': return this.requestFriend(id, command.player);
      case 'friend.accept': return this.acceptFriend(id, command.player);
      case 'friend.remove': return this.removeFriend(id, command.player);
      case 'social.block': return this.block(id, command.player);
      case 'social.mute': return this.mute(id, command.player);
      case 'social.report': return this.report(id, command.player, command.reason, command.message);
      case 'dm.send': return this.sendDm(id, command.player, command.text, command.replyTo);
      case 'dm.read': return this.readDm(id, command.player);
      case 'dm.hide': return this.hideDm(id, command.player);
      case 'friend.invite': return this.invite(id, command.player);
      case 'prompt.choose': return this.prompt(id, command.kind, command.prompt);
      case 'prompt.dismiss': return this.dismiss(id);
      case 'prompt.clear': return this.clearPrompt(id);
      case 'revenge.nominate': return this.nominate(id, command.player);
      case 'award.send': return this.award(id, command.player, command.award);
      case 'analytics': return this.store.track(command.name, this.now());
      default: return super.command(id, command);
    }
  }

  override session(id: string): SessionView {
    const view = super.session(id);
    const data = this.store.data;
    const candidate = (other: string) => other !== id && Boolean(data.profiles[other]) && !this.blocked(id, other);
    const friends = (data.friends[id] ?? []).filter(candidate).map(other => this.friend(other));
    const incoming = [...(this.store.requestSenders(id) ?? [])]
      .filter(candidate)
      .map(other => ({player: this.friend(other), incoming: true}));
    const outgoing = (data.requests[id] ?? []).filter(candidate).map(other => ({player: this.friend(other), incoming:false}));
    const unread = Object.fromEntries(friends.map(other => [
      other.id, this.direct(id, other.id).filter(message => message.author.id !== id && message.time > (data.dmRead[`${id}:${other.id}`] ?? 0)).length,
    ]));
    return {
      ...view, friends, unread, requests: [...incoming, ...outgoing],
      recent: (data.recent[id] ?? []).filter(other => candidate(other) && data.profiles[other]?.recentAllowed).map(other => this.friend(other)),
    };
  }

  override view(room: Room, id: string): RoomView {
    const view = super.view(room, id);
    const authors = new Set(room.messages.map(message => message.author.id));
    const hiddenMessageAuthors = [...authors].filter(author => this.blocked(id, author) || room.mutedBy[id]?.includes(author));
    return {
      ...view,
      promptHidden: room.prompt !== null && this.hiddenPrompts.get(room)?.get(id) === room.prompt,
      messages: this.tableMessages(room, id).slice(-40),
      ...(hiddenMessageAuthors.length > 0 && { hiddenMessageAuthors }),
      typing: Object.entries(room.typingUntil).filter(([other, until]) =>
        other !== id && until > this.now() && !this.blocked(id, other) && !room.mutedBy[id]?.includes(other)).map(([other]) => other),
      liked: room.likedBy[id] ?? [],
      connectionUnavailable: room.players.filter(seat => !seat.bot && seat.id !== id &&
        this.blocked(id, seat.id)).map(seat => seat.id),
      revengeRepresentative: room.revengeRepresentative,
      revengeVote: room.revengeVotes[id],
    };
  }

  direct(id: string, other: string) {
    this.requireFriend(id, other);
    const data = this.store.data;
    const hidden = data.dmHidden[`${id}:${other}`] ?? 0;
    return (data.dm[directKey(id, other)] ?? []).filter(message => message.time > hidden && message.time >= this.now() - 30 * day);
  }

  tableMessages(room: Room, id: string) {
    return room.messages.filter(message => !this.blocked(id, message.author.id) && !room.mutedBy[id]?.includes(message.author.id))
      .map(message => ({
        ...message,
        reactions: Object.fromEntries(Object.entries(message.reactions).map(([reaction, ids]) =>
          [reaction, ids.filter(other => !this.blocked(id, other))])),
      }));
  }

  takeInvites() { return this.pendingInvites.splice(0); }

  private friend(id: string): Friend {
    const {nickname, avatar} = this.store.data.profiles[id]!;
    return {id, nickname, avatar, connected: this.online(id)};
  }

  private requireTarget(id: string, other: string) {
    if (id === other || !this.store.data.profiles[other]) throw new RuleError('player_not_found');
    if (this.blocked(id, other)) throw new RuleError('player_not_found');
  }

  profileView(viewer: string, player: string): SocialProfile {
    if (viewer !== player) this.requireReachable(viewer, player);
    const { id, avatar, nickname } = this.store.data.profiles[player]!;
    const details = this.store.data.profileDetails?.[player];
    const canSeeDetails = viewer === player || details?.share;
    return { id, avatar, nickname, ...(canSeeDetails && { details, statistics: this.store.data.statistics?.[player] }) };
  }

  private requireFriend(id: string, other: string) {
    if (id === other || this.blocked(id, other) || !this.store.data.friends[id]?.includes(other)) throw new RuleError('friend_required');
  }

  private canReach(id: string, other: string) {
    return Boolean(this.roomFor(id)?.players.some(player => !player.bot && player.id === other)) ||
      Boolean(this.store.data.friends[id]?.includes(other)) ||
      Boolean(this.store.data.recent[id]?.includes(other) && this.store.data.profiles[other]?.recentAllowed);
  }

  private requireReachable(id: string, other: string) {
    this.requireTarget(id, other);
    if (!this.canReach(id, other)) throw new RuleError('player_not_found');
  }

  private newMessage(id: string, text: string, messages: Message[], replyTo?: string) {
    const now = this.now();
    const content = cleanMessage(text);
    const times = (this.messageTimes.get(id) ?? []).filter(time => now - time < 10_000);
    if (times.length >= 5 || (times.length && now - times[times.length - 1]! < 500)) throw new RuleError('rate_limit');
    if (replyTo && !messages.some(message => message.id === replyTo)) throw new RuleError('message_not_found');
    const previous = messages.at(-1);
    if (previous?.author.id === id && previous.text === content && now - previous.time < 5_000) throw new RuleError('message_repeat');
    this.messageTimes.set(id, [...times, now]);
    const {nickname, avatar} = this.store.data.profiles[id]!;
    return {id: randomUUID(), text: content, time: now, author: {id, nickname, avatar}, replyTo, reactions: {}} satisfies Message;
  }

  private sendTable(id: string, text: string, replyTo?: string, prompt?: number) {
    const room = this.requireRoom(id);
    if (!room.chat) throw new RuleError('chat_disabled');
    const history = this.tableMessages(room, id);
    const message = this.newMessage(id, text, history, replyTo);
    if (prompt !== undefined && prompt === room.prompt) Object.assign(message, {prompt});
    if (!room.messages.length) this.store.track('first_message_sent', this.now(), room.matchId ?? room.id);
    room.messages = [...room.messages.slice(-199), message];
    delete room.typingUntil[id];
    room.updated = this.now();
    if (room.status === 'aftergame' && !room.practice && !room.casualRestart &&
        !this.store.data.analytics.some(event => event.match === room.matchId && event.name === 'aftergame_conversation_started')) {
      this.store.track('aftergame_conversation_started', this.now(), room.matchId);
    }
  }

  private typing(id: string) {
    const room = this.requireRoom(id);
    if (!room.chat) throw new RuleError('chat_disabled');
    room.typingUntil[id] = this.now() + 4_000;
  }

  private react(id: string, messageId: string, reaction: string) {
    const room = this.requireRoom(id);
    if (!room.chat) throw new RuleError('chat_disabled');
    if (!this.tableMessages(room, id).some(message => message.id === messageId)) throw new RuleError('message_not_found');
    const message = room.messages.find(item => item.id === messageId)!;
    const users = message.reactions[reaction] ?? [];
    if (users.includes(id)) message.reactions[reaction] = users.filter(user => user !== id);
    else message.reactions[reaction] = [...users, id];
  }

  private like(id: string, other: string) {
    this.requireTarget(id, other);
    const room = this.requireRoom(id);
    if (room.status !== 'aftergame' || !room.players.some(player => player.id === other && !player.bot)) throw new RuleError('player_not_found');
    if (room.likedBy[id]?.includes(other)) return;
    room.likedBy[id] = [...(room.likedBy[id] ?? []), other];
    if (room.likedBy[other]?.includes(id)) {
      this.addFriend(id, other);
      this.store.track('mutual_match', this.now(), room.matchId);
    }
  }

  private addFriend(id: string, other: string) {
    const {friends, requests} = this.store.data;
    friends[id] = [...new Set([...(friends[id] ?? []), other])];
    friends[other] = [...new Set([...(friends[other] ?? []), id])];
    this.store.replaceRequests(id, (requests[id] ?? []).filter(user => user !== other));
    this.store.replaceRequests(other, (requests[other] ?? []).filter(user => user !== id));
  }

  private requestFriend(id: string, other: string) {
    this.requireReachable(id, other);
    const {friends, requests} = this.store.data;
    if (friends[id]?.includes(other)) return;
    if (requests[other]?.includes(id)) return this.addFriend(id, other);
    if ((requests[id]?.length ?? 0) >= 32) throw new RuleError('rate_limit');
    this.store.replaceRequests(id, [...new Set([...(requests[id] ?? []), other])]);
  }

  private acceptFriend(id: string, other: string) {
    this.requireTarget(id, other);
    if (!this.store.data.requests[other]?.includes(id)) throw new RuleError('request_not_found');
    this.addFriend(id, other);
  }

  private removeFriend(id: string, other: string) {
    const {friends, requests} = this.store.data;
    friends[id] = (friends[id] ?? []).filter(user => user !== other);
    friends[other] = (friends[other] ?? []).filter(user => user !== id);
    this.store.replaceRequests(id, (requests[id] ?? []).filter(user => user !== other));
    this.store.replaceRequests(other, (requests[other] ?? []).filter(user => user !== id));
  }

  private block(id: string, other: string) {
    if (this.store.data.blocks[id]?.includes(other)) return;
    this.requireReachable(id, other);
    const {blocks, dm, recent} = this.store.data;
    blocks[id] = [...(blocks[id] ?? []), other];
    recent[id] = (recent[id] ?? []).filter(user => user !== other);
    recent[other] = (recent[other] ?? []).filter(user => user !== id);
    this.removeFriend(id, other);
    delete dm[directKey(id, other)];
    this.store.track('block', this.now());
  }

  private mute(id: string, other: string) {
    const room = this.requireRoom(id);
    if (other === id || !this.members(room, other)) throw new RuleError('player_not_found');
    const muted = room.mutedBy[id] ?? [];
    room.mutedBy[id] = muted.includes(other) ? muted.filter(user => user !== other) : [...muted, other];
  }

  private report(id: string, other: string, reason: string, messageId?: string) {
    if (messageId) this.requireTarget(id, other);
    else this.requireReachable(id, other);
    const room = this.roomFor(id);
    const direct = this.store.data.friends[id]?.includes(other) ? this.direct(id, other) : [];
    const table = room ? this.tableMessages(room, id) : [];
    const fromTable = table.findIndex(message => message.id === messageId && message.author.id === other);
    const conversation = fromTable >= 0 ? table : direct;
    const index = fromTable >= 0 ? fromTable : direct.findIndex(message => message.id === messageId && message.author.id === other);
    const found = conversation[index];
    if (messageId && !found) throw new RuleError('message_not_found');
    const reports = this.store.data.reports;
    if (reports.some(report => report.reporter === id && report.player === other && report.created > this.now() - 30_000)) throw new RuleError('rate_limit');
    if (reports.filter(report => report.reporter === id && report.created > this.now() - day).length >= 12) throw new RuleError('rate_limit');
    const evidence = found ? {id: found.id, text: found.text, time: found.time} : null;
    const context = index < 0 ? undefined : conversation.slice(Math.max(0,index-2),index+3)
      .filter(message => message.id !== found?.id && [id,other].includes(message.author.id))
      .map(({id,text,time}) => ({id,text,time}));
    reports.push({id: randomUUID(), reporter: id, player: other, created: this.now(), reason, evidence, context});
    this.store.track('report', this.now());
  }

  private sendDm(id: string, other: string, text: string, replyTo?: string) {
    const messages = this.direct(id, other);
    const message = this.newMessage(id, text, messages, replyTo);
    const key = directKey(id, other);
    this.store.data.dm[key] = [...(this.store.data.dm[key] ?? []).slice(-299), message];
    this.readDm(id, other);
  }

  private readDm(id: string, other: string) {
    this.requireFriend(id, other);
    this.store.data.dmRead[`${id}:${other}`] = this.now();
  }

  private hideDm(id: string, other: string) {
    this.readDm(id, other);
    this.store.data.dmHidden[`${id}:${other}`] = this.now();
  }

  private invite(id: string, other: string) {
    this.requireFriend(id, other);
    const room = this.requireRoom(id);
    if (!room.code || room.status !== 'waiting' || room.players.length >= room.capacity) throw new RuleError('private_room_required');
    if (!this.online(other)) throw new RuleError('friend_offline');
    this.pendingInvites.push({to: other, invite: {by: id, nickname: this.store.data.profiles[id]!.nickname, code: room.code}});
  }

  private prompt(id: string, kind: 'icebreaker' | 'winner' | 'revenge', prompt: number) {
    const room = this.requireRoom(id);
    if (!room.chat || room.practice) throw new RuleError('chat_disabled');
    const board = this.view(room, id).board;
    const result = board?.result;
    if (kind !== 'icebreaker' && (!result?.winners.length || room.status !== 'aftergame' ||
      (kind === 'winner') !== result.winners.includes(id))) throw new RuleError('prompt_unavailable');
    if (kind === 'revenge' && room.revengeRepresentative && room.revengeRepresentative !== id) throw new RuleError('prompt_unavailable');
    if (kind === 'icebreaker' && room.status === 'playing' && !board?.roundResult) throw new RuleError('prompt_unavailable');
    if (room.usedPrompts.includes(prompt)) {
      const choices = Array.from({length:150}, (_, index) => index).filter(index => !room.usedPrompts.includes(index));
      if (!choices.length) room.usedPrompts = [];
      else prompt = choices[randomInt(choices.length)]!;
    }
    this.hiddenPrompts.delete(room);
    room.usedPrompts.push(prompt);
    room.prompt = prompt;
    room.promptKind = kind;
  }

  private dismiss(id: string) {
    const room = this.requireRoom(id);
    if (room.prompt === null) return;
    const hidden = this.hiddenPrompts.get(room) ?? new Map<string, number>();
    hidden.set(id, room.prompt);
    this.hiddenPrompts.set(room, hidden);
  }

  private clearPrompt(id: string) {
    const room = this.requireRoom(id);
    if (room.host !== id) throw new RuleError('forbidden');
    this.hiddenPrompts.delete(room);
    room.prompt = null;
    room.promptKind = null;
  }

  private nominate(id: string, other: string) {
    const room = this.requireRoom(id);
    const result = this.view(room, id).board?.result;
    if (!room.chat || room.mode !== 'teams' || room.status !== 'aftergame' || !result?.winners.length) {
      throw new RuleError('prompt_unavailable');
    }
    const losingTeam = room.players.filter(player => !player.bot && !result.winners.includes(player.id)).map(player => player.id);
    if (losingTeam.length !== 2 || !losingTeam.includes(id) || !losingTeam.includes(other) || this.blocked(id, other)) {
      throw new RuleError('prompt_unavailable');
    }
    room.revengeVotes[id] = other;
    room.revengeRepresentative = losingTeam.every(player => room.revengeVotes[player] === other) ? other : undefined;
  }

  private award(id: string, other: string, award: number) {
    this.requireTarget(id, other);
    const room = this.requireRoom(id);
    if (room.status !== 'aftergame' || !room.players.some(player => player.id === other && !player.bot)) throw new RuleError('player_not_found');
    const ballot = `${id}:${award}`;
    if (room.awarded.includes(ballot)) throw new RuleError('award_sent');
    room.awarded.push(ballot);
    const key = `${other}:${award}`;
    room.awards[key] = (room.awards[key] ?? 0) + 1;
  }

  override tick(onlyUnoBots = false) {
    if (onlyUnoBots) return super.tick(true);
    let changed = super.tick();
    const now = this.now();
    for (const room of this.rooms.values()) {
      for (const [id, until] of Object.entries(room.typingUntil)) {
        if (until <= now) {
          delete room.typingUntil[id];
          changed = true;
        }
      }
    }
    if (now - this.lastPrune >= 60_000) {
      this.lastPrune = now;
      const data = this.store.data;
      const playCutoff = Math.floor(now / day) - 45;
      for (const [id, last] of Object.entries(data.lastHumanPlayDay ?? {})) {
        if (last < playCutoff) {
          delete data.lastHumanPlayDay![id];
          changed = true;
        }
      }
      const keptFeedback = data.betaFeedback?.filter(item => item.time >= now - 30 * day);
      if (keptFeedback && keptFeedback.length !== data.betaFeedback?.length) {
        data.betaFeedback = keptFeedback;
        changed = true;
      }
      for (const [id, times] of this.messageTimes) if (times.at(-1)! < now - 10_000) this.messageTimes.delete(id);
      for (const [key, messages] of Object.entries(data.dm)) {
        const current = messages.filter(message => message.time >= now - 30 * day);
        if (current.length !== messages.length) {
          if (current.length) data.dm[key] = current;
          else delete data.dm[key];
          changed = true;
        }
      }
      const actions = data.moderationActions.filter(action => action.time >= now - 90 * day);
      if (actions.length !== data.moderationActions.length) {
        data.moderationActions = actions;
        changed = true;
      }
      const reports = data.reports.filter(report => report.created >= now - 90 * day);
      if (reports.length !== data.reports.length) {
        data.reports = reports;
        changed = true;
      }
    }
    return changed;
  }
}
