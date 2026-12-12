import {requireReleasedMode} from './release-features';
import {publicProfile,canonicalUsername} from './public-profiles';
import {randomInt, randomUUID} from 'node:crypto';
import {RuleError} from '../../../packages/game-core/src/index';
import {challengeById, challenges} from '../../../packages/i18n/src/challenges';
import {prompts} from '../../../packages/i18n/src/prompts';
import {challengeEmojis} from '../../../packages/shared/src/index';
import type {
  AftergameChallenge, ChallengeCategory, Command, FollowNotification, Friend, GameResult, Invite, Message, PlayerIdentity, RoomView,
  SessionView, SocialMoments, SocialProfile, SpectatorView, TableReaction,
} from '../../../packages/shared/src/index';
import {GameRooms} from './game-room';
import type {ChallengeMatch, Room} from './rooms';
import {mutualFriend} from './retention';
import {isKnownKelimeAnswer,type KelimeState} from '../../../packages/game-kelime/src/index';

const day = 86_400_000;
const maxFollows = 500;
const maxFollowNotifications = 50;
const reactionLifetime = 4_000;
type ChallengeCommand = Extract<Command, {type:`challenge.${string}`;matchId: string}>;
const directKey = (a: string, b: string) => [a, b].sort().join(':');
const profanity = /(?<![\p{L}\p{M}])(?:siktir|amk|orospu|fuck|fucking|bitch|shit|qəhbə)(?![\p{L}\p{M}])/giu;

const messageGraphemes = new Intl.Segmenter(undefined, {granularity:'grapheme'});
const joinedEmoji = /^\p{Extended_Pictographic}[\p{Emoji_Modifier}\uFE0F]?(?:\u200D\p{Extended_Pictographic}[\p{Emoji_Modifier}\uFE0F]?)+$/u;

export function cleanMessage(input: string) {
  const text = [...messageGraphemes.segment(input.normalize('NFKC'))].map(({segment}) =>
    joinedEmoji.test(segment) ? segment : segment.replace(/[\p{Cc}\p{Cf}]/gu, ' '),
  ).join('').replace(/\s+/gu, ' ').trim();
  if (!text) throw new RuleError('empty_message');
  if (/(?:[a-z]{2,}:\/\/|www\.|(?:[\p{L}\d-]+\.)+(?:[a-z]{2,})(?:\b|\/)|[^\s@]+@[^\s@]+)/iu.test(text)) throw new RuleError('message_links');
  if (/(?:\+?\d[\s.()-]*){8,}/u.test(text)) throw new RuleError('message_contact');
  return text.replace(profanity, '•••');
}

const contactCommands = new Set<Command['type']>([
  'chat.send', 'chat.typing', 'chat.react', 'dm.send', 'dm.react', 'friend.request',
  'friend.invite', 'social.follow', 'social.like', 'social.react', 'prompt.choose', 'award.send',
  'challenge.select', 'challenge.reroll', 'challenge.answer',
]);

export class SocialRooms extends GameRooms {
  riskVerification = false;
  private readonly messageTimes = new Map<string, number[]>();
  private readonly pendingInvites: Array<{to: string; invite: Invite}> = [];
  private lastPrune = 0;
  private readonly tableReactions = new WeakMap<Room, TableReaction[]>();
  private readonly reactionTimes = new Map<string, number>();
  private readonly promptTimes = new Map<string, number>();

  protected override moderateAnswer(text:string) {
    const clean=cleanMessage(text);
    if(clean.includes('•••')) throw new RuleError('invalid_payload');
    return clean;
  }

  override command(id: string, command: Command) {
    if(['room.start','room.rematch'].includes(command.type) && !('ready' in command && command.ready===false)){const current=this.roomFor(id);if(current)requireReleasedMode(this.releaseFeatures,current);}
    const suspension = this.store.data.suspensions[id];
    const withdraws = command.type === 'room.leave' || (command.type === 'challenge.opt' && !command.participating);
    if (suspension && (suspension.until === null || suspension.until > this.now()) && !withdraws) {
      throw new RuleError('suspended');
    }

    const room=command.type==='game.action'?this.roomFor(id):undefined;
    const gameText=command.type==='game.action' && (command.action.type==='goygoy.caption' ||
      command.action.type==='kelime.answer' && room?.kelime?.mode==='party' && room.match &&
      !isKnownKelimeAnswer((room.match.state as KelimeState).questionId,command.action.text));
    const contact = contactCommands.has(command.type) || gameText || (command.type === 'challenge.opt' && command.participating);
    if (this.riskVerification && contact && !this.store.data.verifiedSocialProfiles?.[id]) {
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
      case 'room.spectators': return this.setSpectators(id, command.roomId, command.enabled);
      case 'chat.send': return this.sendTable(id, command.text, command.replyTo, command.prompt);
      case 'chat.typing': return this.typing(id);
      case 'chat.react': return this.react(id, command.message, command.reaction);
      case 'social.react': return this.reactToPlayer(id, command.player, command.reaction);
      case 'social.like': return this.like(id, command.player);
      case 'friend.request': return this.requestFriend(id, command.player);
      case 'friend.accept': return this.acceptFriend(id, command.player);
      case 'friend.remove': return this.removeFriend(id, command.player);
      case 'social.follow': return this.changeFollow(id, command.player, true);
      case 'social.unfollow': return this.changeFollow(id, command.player, false);
      case 'social.notification.read': return this.readFollowNotification(id, command.notification);
      case 'social.block': return this.block(id, command.player);
      case 'social.mute': return this.mute(id, command.player);
      case 'social.report': return this.report(id, command.player, command.reason, command.message);
      case 'dm.send': return this.sendDm(id, command.player, command.text, command.replyTo);
      case 'dm.react': return this.reactDm(id, command.player, command.message, command.reaction);
      case 'dm.receipts': {
        const settings=this.store.data.dmReceiptsDisabled ??= {};
        if(command.enabled) delete settings[id]; else settings[id]=true;
        return;
      }
      case 'dm.delivered': return this.deliveredDm(id, command.player, command.message);
      case 'dm.read': return this.readDm(id, command.player, command.message);
      case 'dm.mute': return this.muteDm(id, command.player, command.muted);
      case 'dm.hide': return this.hideDm(id, command.player);
      case 'friend.invite': return this.invite(id, command.player);
      case 'friend.activity': {
        const preferences = this.store.data.friendActivity ??= {};
        if (command.enabled && !preferences[id]) {
          preferences[id] = true;
          this.store.track('friend_activity_opt_in', this.now());
        } else if (!command.enabled) delete preferences[id];
        return;
      }
      case 'prompt.choose': return this.prompt(id, command.kind, command.prompt);
      case 'prompt.dismiss': return this.dismiss(id);
      case 'prompt.clear': return this.clearPrompt(id);
      case 'challenge.opt': case 'challenge.select': case 'challenge.reroll': case 'challenge.skip': case 'challenge.answer':
        return this.challenge(id, command);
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
    const friends = (data.friends[id] ?? []).filter(other => candidate(other) && data.friends[other]?.includes(id)).map(other => this.friend(other));
    const incoming = [...(this.store.requestSenders(id) ?? [])]
      .filter(candidate)
      .map(other => ({player: this.friend(other), incoming: true}));
    const outgoing = (data.requests[id] ?? []).filter(candidate).map(other => ({player: this.friend(other), incoming:false}));
    const unread = Object.fromEntries(friends.map(other => [
      other.id, this.direct(id, other.id).filter(message => message.author.id !== id && message.time > (data.dmRead[`${id}:${other.id}`] ?? 0)).length,
    ]));
    const publicWatches = this.watchablePublicTables(id, friends);
    const followNotifications = (data.followNotifications?.[id] ?? []).flatMap((notice): FollowNotification[] => {
      const other = notice.follower;
      if (!candidate(other) || !this.canSocialize(other)) return [];
      const {nickname, avatar, avatarStyle} = data.profiles[other]!;
      return [{...notice, follower:{id:other, nickname, avatar, avatarStyle},
        following:this.isFollowing(id, other), canFollow:this.canFollow(id, other)}];
    });
    return {
      ...view, friends, unread, readReceiptsEnabled: !data.dmReceiptsDisabled?.[id],
      directPreviews:Object.fromEntries(friends.flatMap(friend => {const last=this.direct(id,friend.id).at(-1);return last?[[friend.id,{text:last.text,time:last.time}]]:[]})), ...(Object.keys(publicWatches).length > 0 && {publicWatches}), friendActivityEnabled: data.friendActivity?.[id] === true, requests: [...incoming, ...outgoing],
      ...(followNotifications.length > 0 && {followNotifications}),
      mutedDirect: friends.filter(other => data.dmMuted?.[`${id}:${other.id}`]).map(other => other.id),
      recent: (data.recent[id] ?? []).filter(other => candidate(other) && data.profiles[other]?.recentAllowed).map(other => this.friend(other)),
    };
  }

  override view(room: Room, id: string): RoomView {
    const view = super.view(room, id);
    const socialMoments = this.socialMoments(room, id);
    const aftergameChallenge = this.challengeView(room, id);
    const authors = new Set(room.players.map(player => player.id));
    for (const message of room.messages) {
      authors.add(message.author.id);
      if (message.challenge?.prediction) authors.add(message.challenge.prediction.peer);
    }
    const hiddenMessageAuthors = [...authors].filter(author => this.blocked(id, author) || room.mutedBy[id]?.includes(author));
    return {
      ...view,
      ...(room.chat && !room.practice && !room.interrupted && ['playing', 'aftergame'].includes(room.status) && {
        spectatorsAllowedByYou: Boolean(room.spectatorConsent?.includes(id)),
      }),
      ...(socialMoments && {socialMoments}),
      ...(aftergameChallenge && {aftergameChallenge}),
      ...(!socialMoments && {prompt:null, promptKind:null}),
      promptHidden: room.prompt !== null && room.promptResponses?.[id]?.prompt === room.prompt,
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

  directReceipts(id: string, other: string) {
    this.requireFriend(id, other);
    const data=this.store.data, key=`${other}:${id}`;
    return {delivered:data.dmDelivered?.[key] ?? 0,
      read:data.dmReceiptsDisabled?.[other] || data.dmReceiptsDisabled?.[id] ? 0 : data.dmReadReceipts?.[key] ?? 0};
  }

  private deliveredDm(id: string, other: string, messageId: string) {
    const message=this.direct(id,other).find(message=>message.id===messageId);
    const watermarks=this.store.data.dmDelivered ??= {}, key=`${id}:${other}`;
    if(!message || message.time <= (watermarks[key] ?? 0)) return false;
    watermarks[key]=message.time;
    return true;
  }

  directNoticesAllowed(viewer: string, sender: string) {
    return !this.store.data.dmMuted?.[`${viewer}:${sender}`] && !this.roomFor(viewer)?.mutedBy[viewer]?.includes(sender);
  }

  tableMessages(room: Room, id: string) {
    const visible = (author: string) => !this.blocked(id, author) && !room.mutedBy[id]?.includes(author);
    return room.messages.filter(message => visible(message.author.id) && (!message.challenge?.prediction || visible(message.challenge.prediction.peer)))
      .map(message => ({
        ...message,
        reactions: Object.fromEntries(Object.entries(message.reactions).map(([reaction, ids]) =>
          [reaction, ids.filter(other => !this.blocked(id, other) && !room.mutedBy[id]?.includes(other))])),
      }));
  }

  private canSocialize(id: string) {
    const {profiles, suspensions} = this.store.data;
    const suspension = suspensions[id];
    return Boolean(profiles[id]) && !(suspension && (suspension.until === null || suspension.until > this.now()));
  }

  private socialPeers(a: string, b: string, room: Room) {
    return a !== b && !this.blocked(a, b) && !room.mutedBy[a]?.includes(b) && !room.mutedBy[b]?.includes(a);
  }

  private humanTargets(room: Room, id: string) {
    const seat = this.members(room, id);
    if (!room.chat || room.practice || !seat || seat.bot || !this.canSocialize(id)) return [];
    return room.players.filter(seat => !seat.bot && seat.connected && this.canSocialize(seat.id) && this.socialPeers(id, seat.id, room));
  }

  private socialMoments(room: Room, id: string): SocialMoments | undefined {
    const targets = this.humanTargets(room, id).map(seat => seat.id);
    if (!targets.length) return;
    const details = this.store.data.profileDetails ?? {};
    const own = details[id];
    const normalize = (value: string) => value.normalize('NFKC').trim().toLocaleLowerCase(room.language);
    let commonGround: SocialMoments['commonGround'];
    if (own?.share) {
      for (const player of targets) {
        const other = details[player];
        if (!other?.share) continue;
        const interest = own.interests.find(value => other.interests.some(known => normalize(known) === normalize(value)));
        const language = own.preferredLanguages.find(value => other.preferredLanguages.includes(value));
        const game = own.favorites.find(value => other.favorites.includes(value));
        if (interest) commonGround = {player, kind:'interest', value:interest};
        else if (language) commonGround = {player, kind:'language', value:language};
        else if (game) commonGround = {player, kind:'game', value:game};
        if (commonGround) break;
      }
    }
    const visible = new Set([id, ...targets]);
    const now = this.now();
    return {
      targets, commonGround,
      reactions: (this.tableReactions.get(room) ?? []).filter(event =>
        event.time > now - reactionLifetime && visible.has(event.from) && visible.has(event.to) &&
        this.socialPeers(event.from, event.to, room)),
    };
  }

  private restrictFrequency(times: Map<string, number>, id: string, minimum: number) {
    const now = this.now();
    if (now - (times.get(id) ?? -Infinity) < minimum) throw new RuleError('rate_limit');
    times.set(id, now);
  }

  private reactToPlayer(id: string, target: string, reaction: TableReaction['reaction']) {
    const room = this.requireRoom(id);
    if (!room.chat || room.practice) throw new RuleError('chat_disabled');
    if (!this.humanTargets(room, id).some(seat => seat.id === target)) throw new RuleError('player_not_found');
    this.restrictFrequency(this.reactionTimes, id, 1_500);
    const now = this.now();
    const events = (this.tableReactions.get(room) ?? []).filter(event => event.time > now - reactionLifetime);
    this.tableReactions.set(room, [...events.slice(-19), {id:randomUUID(), from:id, to:target, reaction, time:now}]);
  }

  takeInvites() { return this.pendingInvites.splice(0); }

  followingProfiles(viewer: string): PlayerIdentity[] {
    return Object.entries(this.store.data.follows?.[viewer] ?? {}).flatMap(([id, follow]) => {
      const player = this.store.data.profiles[id];
      if (!follow.active || !player || this.blocked(viewer, id)) return [];
      const {nickname, avatar, avatarStyle} = player;
      return [{id, nickname, avatar, avatarStyle}];
    });
  }

  private friend(id: string): Friend {
    const {nickname, avatar, avatarStyle} = this.store.data.profiles[id]!;
    return {id, nickname, avatar, avatarStyle, connected: this.online(id)};
  }

  private requireTarget(id: string, other: string) {
    if (id === other || !this.store.data.profiles[other]) throw new RuleError('player_not_found');
    if (this.blocked(id, other)) throw new RuleError('player_not_found');
  }

  profileView(viewer: string, player: string): SocialProfile {
    if (viewer !== player) this.requireProfileAccess(viewer, player);
    const { id, avatar, avatarStyle, nickname } = this.store.data.profiles[player]!;
    const details = this.store.data.profileDetails?.[player];
    const canSeeDetails = viewer === player || (details?.share && this.canReach(viewer, player));
    const canSeeRecent = viewer === player || mutualFriend(this.store.data, viewer, player);
    return {id, avatar, avatarStyle, nickname,
      ...((viewer===player||this.store.data.publicProfiles?.[player]?.visible)&&{username:this.store.data.publicProfiles?.[player]?.username}),
      ...(canSeeDetails && {
        details: details && {...details, ...(viewer !== player && {weeklyRanking:undefined})},
        statistics: this.store.data.statistics?.[player],
        ...(canSeeRecent && {recentStats: this.store.data.matchProgress?.[player]?.summary}),
      }),
      ...((viewer === player || details?.showFollowCounts) && {followCounts:{
        followers:this.store.followerCount(player),
        following:Object.values(this.store.data.follows?.[player] ?? {}).filter(follow => follow.active).length,
      }}),
      ...(viewer !== player && {relationship:{
        following:this.isFollowing(viewer, player),
        canFollow:this.canFollow(viewer, player),
        canRequestFriend:this.canReach(viewer, player),
      }}),
      ...(this.watchableRoom(viewer, player) && {watchable:true}),
    };
  }

  private setSpectators(id: string, roomId: string, enabled: boolean) {
    const room = this.requireRoom(id);
    if (room.id !== roomId) throw new RuleError('stale_state');
    if (!room.chat || room.practice || room.interrupted || !['playing', 'aftergame'].includes(room.status)) {
      throw new RuleError('watchUnavailable');
    }
    const consent = room.spectatorConsent ?? [];
    room.spectatorConsent = enabled ? [...new Set([...consent, id])] : consent.filter(player => player !== id);
  }

  private watchableRoom(viewer: string, player: string) {
    if (this.roomFor(viewer) || this.queue.has(viewer) || !this.canSocialize(viewer) ||
        !mutualFriend(this.store.data, viewer, player)) return;
    const room = this.roomFor(player);
    if (room?.game==='cizgi' || !room?.chat || room.practice || room.interrupted || !this.members(room, player)?.connected ||
        !['playing', 'aftergame'].includes(room.status)) return;
    if (room.players.some(seat => !seat.bot && (!room.spectatorConsent?.includes(seat.id) ||
        this.blocked(viewer, seat.id) || room.mutedBy[seat.id]?.includes(viewer) || !this.canSocialize(seat.id)))) return;
    return room;
  }

  private watchablePublicTables(viewer: string, friends: readonly {id: string}[]) {
    const watchable: Record<string, string> = {};
    if (this.roomFor(viewer) || this.queue.has(viewer)) return watchable;
    for (const friend of friends) {
      const room = this.watchableRoom(viewer, friend.id);
      if (room && !room.code && room.searchSince !== undefined) watchable[room.id] = friend.id;
    }
    return watchable;
  }

  spectatorAudience(room: Room) {
    return room.players.flatMap(seat => this.store.data.friends[seat.id] ?? [])
      .filter(id => this.online(id) && !this.roomFor(id) && !this.queue.has(id));
  }

  spectatorView(viewer: string, player: string): SpectatorView | undefined {
    const room = this.watchableRoom(viewer, player);
    const board = room && this.board(room, player);
    if (!room || !board || board.kind==='cizgi') return;
    const result = board.result;
    return {
      game:board.kind,
      players:room.players.map(({id, nickname, avatar, avatarStyle, bot}) => ({id,nickname,avatar,avatarStyle,bot})),
      turn:board.kind !== 'goygoy' && room.status === 'playing' && !board.roundResult ? board.turn : null,
      ...(board.roundResult && !result && {roundComplete:true}),
      result:result ? {winners:result.winners, reason:result.reason} : null,
      board:board.kind === 'kelime' ? {question:board.question.text,cycle:board.cycle,lives:board.lives,used:board.used.map(a=>a.text)} : board.kind === 'goygoy' ? {situation:board.situation.text, phase:board.phase} :
        board.kind === 'renk' ? {top:{kind:board.top.kind, color:board.top.color, number:board.top.number}} : {
        indicator:{color:board.indicator.color, number:board.indicator.number},
        discards:Object.fromEntries(Object.entries(board.discards).flatMap(([id, pile]) => {
          const tile = pile.at(-1);
          return tile ? [[id, {color:tile.color, number:tile.number}]] : [];
        })),
      },
      ...(board.move?.actor && {lastMove:{actor:board.move.actor, action:board.move.action}}),
    };
  }

  private requireFriend(id: string, other: string) {
    const {friends} = this.store.data;
    if (id === other || this.blocked(id, other) || !friends[id]?.includes(other) || !friends[other]?.includes(id)) throw new RuleError('friend_required');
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

  private requireProfileAccess(id: string, other: string) {
    this.requireTarget(id, other);
    if (this.canReach(id, other) || this.hasFollowNotification(id, other) || this.isFollowing(id, other)) return;
    if (this.store.requestSenders(id)?.has(other) || this.store.data.requests[id]?.includes(other)) return;
    const room = this.roomFor(id);
    if (!room || !this.tableMessages(room, id).some(message => message.author.id === other)) throw new RuleError('player_not_found');
  }

  private hasFollowNotification(id: string, other: string) {
    return this.canSocialize(other) && Boolean(this.store.data.followNotifications?.[id]?.some(notice => notice.follower === other));
  }

  private isFollowing(id: string, other: string) {
    return this.store.data.follows?.[id]?.[other]?.active === true;
  }

  private canFollow(id: string, other: string) {
    return this.canSocialize(id) && this.canSocialize(other) && !this.blocked(id, other) &&
      (this.canReach(id, other) || this.isFollowing(other, id));
  }

  private changeFollow(id: string, other: string, active: boolean) {
    this.requireTarget(id, other);
    const data = this.store.data;
    const previous = data.follows?.[id]?.[other];
    if ((previous?.active ?? false) === active) return false;
    if (!active) {
      this.store.setFollow(id, other, {...previous!, active:false});
      return true;
    }
    if (!this.canFollow(id, other)) throw new RuleError('player_not_found');
    const now = this.now();
    const records = Object.entries(data.follows?.[id] ?? {});
    const retained = records.filter(([, follow]) => follow.active || follow.lastNotified > now - day);
    if (!(previous && previous.lastNotified > now - day) && retained.length >= maxFollows) throw new RuleError('rate_limit');
    for (const [target, follow] of records) {
      if (target !== other && !follow.active && follow.lastNotified <= now - day) this.store.setFollow(id, target);
    }
    const notify = !previous || previous.lastNotified <= now - day;
    this.store.setFollow(id, other, {active:true, lastNotified:notify ? now : previous.lastNotified});
    if (notify) {
      const notifications = data.followNotifications ??= {};
      const notices = (notifications[other] ?? []).filter(notice => notice.follower !== id);
      notifications[other] = [{id:randomUUID(), follower:id, time:now, read:false}, ...notices.slice(0, maxFollowNotifications - 1)];
    }
    return true;
  }

  private readFollowNotification(id: string, notification: string) {
    const notice = this.store.data.followNotifications?.[id]?.find(item => item.id === notification);
    if (!notice || notice.read) return false;
    notice.read = true;
    return true;
  }

  private newMessage(id: string, text: string, messages: Message[], replyTo?: string): Message {
    const now = this.now();
    const content = cleanMessage(text);
    const times = (this.messageTimes.get(id) ?? []).filter(time => now - time < 10_000);
    if (times.length >= 5 || (times.length && now - times[times.length - 1]! < 500)) throw new RuleError('rate_limit');
    if (replyTo && !messages.some(message => message.id === replyTo)) throw new RuleError('message_not_found');
    const previous = messages.at(-1);
    if (previous?.author.id === id && previous.text === content && now - previous.time < 5_000) throw new RuleError('message_repeat');
    this.messageTimes.set(id, [...times, now]);
    return this.authoredMessage(id, content, now, replyTo);
  }

  private authoredMessage(id: string, text: string, now: number, replyTo?: string): Message {
    const {nickname, avatar, avatarStyle} = this.store.data.profiles[id]!;
    return {id: randomUUID(), text, time: now, author: {id, nickname, avatar, avatarStyle}, replyTo, reactions: {}};
  }

  private sendTable(id: string, text: string, replyTo?: string, prompt?: number) {
    const room = this.requireRoom(id);
    if (!room.chat) throw new RuleError('chat_disabled');
    const history = this.tableMessages(room, id);
    const message = this.newMessage(id, text, history, replyTo);
    if (prompt !== undefined && prompt === room.prompt && this.humanTargets(room, id).length) message.prompt = prompt;
    this.appendTable(room, message);
    if (message.prompt !== undefined) (room.promptResponses ??= {})[id] = {prompt:message.prompt, state:'completed'};
    const replied = replyTo && history.find(item => item.id === replyTo);
    if (room.status === 'aftergame' && replied && replied.author.id !== id && replied.challenge &&
        replied.challenge.id === room.challengeMatch?.question?.id && room.challengeMatch?.matchId === room.matchId) {
      this.trackMatchOnce('aftergame_challenge_followup', room);
    }
  }

  private appendTable(room: Room, message: Message) {
    if (!room.messages.length) this.store.track('first_message_sent', this.now(), room.matchId ?? room.id);
    room.messages = [...room.messages.slice(-199), message];
    delete room.typingUntil[message.author.id];
    room.updated = this.now();
    if (room.status === 'aftergame' && !room.practice && !room.casualRestart) this.trackMatchOnce('aftergame_conversation_started', room);
  }

  private trackMatchOnce(name: string, room: Room) {
    if (room.matchId && !this.store.data.analytics.some(event => event.match === room.matchId && event.name === name)) {
      this.store.track(name, this.now(), room.matchId);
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
    if (!friends[id]?.includes(other) || !friends[other]?.includes(id)) this.store.track('friendship_formed', this.now());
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

  blockPublicProfile(id:string,username:string) {
    if(!this.canSocialize(id)||!publicProfile(this.store.data,username,this.now(),id)) throw new RuleError('player_not_found');
    const target=this.store.data.usernameClaims![canonicalUsername(username)]!;
    this.block(id,target,true);
  }

  private block(id: string, other: string, publicAccess=false) {
    if (this.store.data.blocks[id]?.includes(other)) return;
    if(publicAccess)this.requireTarget(id,other);else this.requireProfileAccess(id, other);
    const {blocks, dm, recent} = this.store.data;
    blocks[id] = [...(blocks[id] ?? []), other];
    recent[id] = (recent[id] ?? []).filter(user => user !== other);
    recent[other] = (recent[other] ?? []).filter(user => user !== id);
    this.removeFriend(id, other);
    this.store.setFollow(id, other);
    this.store.setFollow(other, id);
    const notices = this.store.data.followNotifications;
    if (notices) {
      for (const [recipient, follower] of [[id, other], [other, id]] as const) {
        const remaining = notices[recipient]?.filter(notice => notice.follower !== follower);
        if (remaining?.length) notices[recipient] = remaining;
        else delete notices[recipient];
      }
    }
    delete dm[directKey(id, other)];
    for(const key of [`${id}:${other}`,`${other}:${id}`]) {
      delete this.store.data.dmDelivered?.[key]; delete this.store.data.dmReadReceipts?.[key];
    }
    const room = this.roomFor(id);
    if (room) this.reconcileChallenge(room);
    this.store.track('block', this.now());
  }

  private mute(id: string, other: string) {
    const room = this.requireRoom(id);
    if (other === id || !this.members(room, other)) throw new RuleError('player_not_found');
    const muted = room.mutedBy[id] ?? [];
    room.mutedBy[id] = muted.includes(other) ? muted.filter(user => user !== other) : [...muted, other];
    this.reconcileChallenge(room);
  }

  private report(id: string, other: string, reason: string, messageId?: string) {
    if (messageId) this.requireTarget(id, other);
    else this.requireProfileAccess(id, other);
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
    const history = this.store.data.dm[key] ?? [];
    const {dmRead, dmHidden} = this.store.data;
    message.time = Math.max(message.time, 1 + Math.max(history.at(-1)?.time ?? 0,
      dmHidden[`${id}:${other}`] ?? 0, dmHidden[`${other}:${id}`] ?? 0,
      dmRead[`${id}:${other}`] ?? 0, dmRead[`${other}:${id}`] ?? 0));
    this.store.data.dm[key] = [...history.slice(-299), message];
  }

  private reactDm(id: string, other: string, messageId: string, reaction: string) {
    const message = this.direct(id, other).find(message => message.id === messageId);
    if (!message) throw new RuleError('message_not_found');
    const users = message.reactions[reaction] ?? [];
    message.reactions[reaction] = users.includes(id) ? users.filter(user => user !== id) : [...users, id];
  }

  private readDm(id: string, other: string, messageId: string) {
    const message = this.direct(id, other).find(message => message.id === messageId);
    const key = `${id}:${other}`;
    if (!message || message.time <= (this.store.data.dmRead[key] ?? 0)) return false;
    this.store.data.dmRead[key] = message.time;
    this.deliveredDm(id,other,messageId);
    if (!this.store.data.dmReceiptsDisabled?.[id]) (this.store.data.dmReadReceipts ??= {})[key] = message.time;
    return true;
  }

  private muteDm(id: string, other: string, muted: boolean) {
    this.requireFriend(id, other);
    const settings = this.store.data.dmMuted ??= {};
    const key = `${id}:${other}`;
    if (muted) settings[key] = true;
    else delete settings[key];
  }

  private hideDm(id: string, other: string) {
    const last = this.direct(id, other).at(-1);
    if (last) this.store.data.dmHidden[`${id}:${other}`] = last.time;
  }

  friendActivityRecipients(id: string) {
    const data = this.store.data;
    if (!data.friendActivity?.[id] || !this.canSocialize(id)) return [];
    return (data.friends[id] ?? []).filter(other => data.friendActivity?.[other] === true &&
      !this.roomFor(other) && !this.queue.has(other) && this.online(other) && this.canSocialize(other) && mutualFriend(data, id, other));
  }

  private invite(id: string, other: string) {
    this.requireFriend(id, other);
    const room = this.requireRoom(id);
    if (!room.code || room.status !== 'waiting' || room.players.length >= room.capacity) throw new RuleError('private_room_required');
    if (!this.online(other)) throw new RuleError('friend_offline');
    this.pendingInvites.push({to: other, invite: {by: id, nickname: this.store.data.profiles[id]!.nickname, code: room.code, roomId: room.id}});
  }

  protected override begin(room: Room) {
    super.begin(room);
    delete room.challengeMatch;
  }

  protected override matchCompleted(room: Room, result: GameResult) {
    if (!room.chat || room.practice || !room.matchId || result.reason !== 'finish' || !result.winners.length) return;
    const botFinishedOnWinningSide = result.roundWinner && result.winners.includes(result.roundWinner) &&
      this.members(room, result.roundWinner)?.bot;
    const sharedTable = Boolean(botFinishedOnWinningSide) || result.winners.every(winner => this.members(room, winner)?.bot);
    if (!this.hasChallengePair(room, result.winners, sharedTable)) return;
    this.trackMatchOnce('aftergame_challenge_eligible', room);
    if (!room.challenges) return;
    room.challengeMatch = {matchId:room.matchId, winners:[...result.winners], sharedTable, optedIn:[], volunteers:[], trackedOptIns:[]};
  }

  override leave(id: string) {
    const room = this.roomFor(id);
    super.leave(id);
    if (!room) return;
    const match = room.challengeMatch;
    if (match) {
      match.optedIn = match.optedIn.filter(player => player !== id);
      match.volunteers = match.volunteers.filter(player => player !== id);
      this.reconcileChallenge(room);
    }
    const reactions = this.tableReactions.get(room);
    if (reactions) this.tableReactions.set(room, reactions.filter(event => event.from !== id && event.to !== id));
  }

  eraseChallengePlayer(room: Room, id: string) {
    room.messages = room.messages.filter(message => message.challenge?.prediction?.peer !== id);
    room.recentChallengeResponders = room.recentChallengeResponders?.filter(player => player !== id);
    const match = room.challengeMatch;
    if (!match) return;
    match.winners = match.winners.filter(player => player !== id);
    match.optedIn = match.optedIn.filter(player => player !== id);
    match.volunteers = match.volunteers.filter(player => player !== id);
    match.trackedOptIns = match.trackedOptIns.filter(player => player !== id);
    const {question} = match;
    if (question?.responder === id || question?.controller === id) {
      delete match.question;
      match.skipped = true;
    } else if (question) {
      question.answered = question.answered.filter(player => player !== id);
      if (question.choices) delete question.choices[id];
    }
  }

  private challengeHumans(room: Room) {
    return room.players.filter(seat => !seat.bot && this.canSocialize(seat.id)).map(seat => seat.id);
  }

  private hasChallengePair(room: Room, winners: string[], sharedTable: boolean) {
    const humans = this.challengeHumans(room);
    return humans.some(id => (sharedTable || winners.includes(id)) &&
      humans.some(other => (sharedTable || !winners.includes(other)) && this.socialPeers(id, other, room)));
  }

  private activeChallengeMatch(room: Room) {
    const match = room.challengeMatch;
    return room.status === 'aftergame' && room.chat && room.challenges && !room.practice && !room.interrupted &&
      match?.matchId === room.matchId ? match : undefined;
  }

  private challengePair(room: Room, match: ChallengeMatch) {
    const history = room.recentChallengeResponders ?? [];
    const willing = this.challengeHumans(room).filter(id => match.optedIn.includes(id) && this.members(room, id)?.connected);
    const winnerAvailable = match.winners.some(id => this.members(room, id)?.connected && this.canSocialize(id));
    const shared = match.sharedTable || !winnerAvailable;
    const responders = willing.filter(id => shared || !match.winners.includes(id)).sort((a, b) =>
      Number(match.volunteers.includes(b)) - Number(match.volunteers.includes(a)) ||
      history.indexOf(a) - history.indexOf(b));
    for (const controller of willing) {
      if (!shared && !match.winners.includes(controller)) continue;
      const responder = responders.find(id => this.socialPeers(controller, id, room));
      if (responder) return {controller, responder};
    }
    return undefined;
  }

  private reconcileChallenge(room: Room) {
    const match = this.activeChallengeMatch(room);
    const question = match?.question;
    if (!match || !question || question.messageId) return;
    const humans = this.challengeHumans(room);
    if (![question.controller, question.responder].every(id => humans.includes(id) && match.optedIn.includes(id)) ||
        !this.socialPeers(question.controller, question.responder, room)) {
      match.skipped = true;
      delete match.question;
    }
  }

  private challengeView(room: Room, id: string): AftergameChallenge | undefined {
    const match = this.activeChallengeMatch(room);
    if (!match) return;
    const humans = this.challengeHumans(room);
    if (!humans.includes(id) || !humans.some(other => this.socialPeers(id, other, room))) return;
    const {question, matchId, sharedTable} = match;
    const optedIn = match.optedIn.includes(id);
    const peersWith = (other: string) => id === other || this.socialPeers(id, other, room);
    const pair = optedIn && (!question || question.messageId) ? this.challengePair(room, match) : undefined;
    const nextController = pair && peersWith(pair.controller) && peersWith(pair.responder) ? pair.controller : undefined;
    const base = {matchId, sharedTable, optedIn, volunteered:match.volunteers.includes(id), canAnswer:false,
      nextController, canVolunteer:!question && (sharedTable || !match.winners.includes(id)),
      participants:optedIn ? humans.filter(other => match.optedIn.includes(other) && peersWith(other)) : undefined};
    if (!question) {
      return {...base, stage:match.skipped ? 'skipped' : 'available', controller:nextController};
    }
    const prompt = challengeById[question.promptId];
    const prediction = prompt?.format === 'prediction';
    const dilemma = prompt?.format === 'either-or';
    const canSee = optedIn && peersWith(question.responder) && (peersWith(question.controller) || (!prediction && question.messageId));
    if (!canSee) return {...base, stage:'available'};
    const submitted = question.answered.includes(id);
    const assigned = id === question.responder || (prediction && id === question.controller);
    const guess = question.choices?.[question.controller];
    const preference = question.choices?.[question.responder];
    const reveal = prediction && question.messageId && guess !== undefined && preference !== undefined ? {guess, preference} : undefined;
    const choiceCounts = dilemma ? prompt?.quickAnswers?.[room.language].map((_, index) =>
      Object.entries(question.choices ?? {}).filter(([player, choice]) => choice === index && peersWith(player)).length) : undefined;
    return {
      ...base, stage:question.messageId ? 'shared' : 'active',
      controller:peersWith(question.controller) ? question.controller : undefined, responder:question.responder,
      challengeId:question.id, promptId:question.promptId, messageId:question.messageId,
      canAnswer:!submitted && (prediction ? assigned : dilemma || assigned || question.messageId !== undefined),
      canSkip:assigned && !question.messageId,
      canReroll:id === question.responder && !question.messageId && !question.answered.length && question.rerolls < 3,
      submitted, reveal, choiceCounts,
    };
  }

  private challenge(id: string, command: ChallengeCommand) {
    const room = this.requireRoom(id);
    if (room.matchId !== command.matchId) throw new RuleError('stale_state');
    this.reconcileChallenge(room);
    const match = this.activeChallengeMatch(room);
    if (!match) throw new RuleError('challenge_unavailable');
    if (command.type === 'challenge.opt' && !command.participating) {
      match.optedIn = match.optedIn.filter(player => player !== id);
      match.volunteers = match.volunteers.filter(player => player !== id);
      this.reconcileChallenge(room);
      return;
    }
    const view = this.challengeView(room, id);
    if (!view) throw new RuleError('challenge_unavailable');
    if (command.type === 'challenge.opt') {
      if (!view.optedIn) match.optedIn.push(id);
      match.volunteers = match.volunteers.filter(player => player !== id);
      if (view.canVolunteer && command.volunteer) match.volunteers.push(id);
      if (!match.trackedOptIns.includes(id)) {
        match.trackedOptIns.push(id);
        this.store.track('aftergame_challenge_opt_in', this.now(), room.matchId);
      }
      return;
    }
    if (command.type === 'challenge.select') {
      const pair = this.challengePair(room, match);
      if (!pair || (match.question && !match.question.messageId)) throw new RuleError('challenge_unavailable');
      if (view.challengeId !== command.after) throw new RuleError('stale_state');
      if (pair.controller !== id) throw new RuleError('forbidden');
      const category = command.category === 'confession' || command.category === 'thoughtful' ? 'get-to-know' : command.category;
      const chosen = this.selectChallenge(room, category, match.question?.promptId);
      delete match.skipped;
      match.question = {...pair, id:randomUUID(), promptId:chosen.id, answered:[], rerolls:0};
      room.recentChallengeResponders = [...(room.recentChallengeResponders ?? []).filter(player => player !== pair.responder), pair.responder].slice(-16);
      this.store.track('aftergame_challenge_started', this.now(), room.matchId);
      return;
    }
    const {question} = match;
    if (!question) throw new RuleError('challenge_unavailable');
    if (question.id !== command.challengeId) throw new RuleError('stale_state');
    if (view.challengeId !== question.id) throw new RuleError('forbidden');
    if (command.type === 'challenge.answer') return this.answerChallenge(room, question, view, id, command);
    if (question.messageId) throw new RuleError('challenge_unavailable');
    if (command.type === 'challenge.skip') {
      if (!view.canSkip) throw new RuleError('forbidden');
      match.skipped = true;
      delete match.question;
      return;
    }
    if (!view.canReroll) throw new RuleError('forbidden');
    const category = challengeById[question.promptId]?.category ?? 'get-to-know';
    const chosen = this.selectChallenge(room, category, question.promptId);
    const updated = {...question, id:randomUUID(), promptId:chosen.id, rerolls:question.rerolls + 1};
    match.question = updated;
  }

  private answerChallenge(room: Room, question: NonNullable<ChallengeMatch['question']>, view: AftergameChallenge, id: string,
    command: Extract<ChallengeCommand, {type: 'challenge.answer'}>) {
    if (question.answered.includes(id)) throw new RuleError('challenge_unavailable');
    if (!view.canAnswer) throw new RuleError('forbidden');
    const prompt = challengeById[question.promptId];
    if (!prompt) throw new RuleError('challenge_unavailable');
    const choice = 'choice' in command ? command.choice : undefined;
    const options = prompt.quickAnswers?.[room.language];
    let text: string | undefined;
    if (prompt.format === 'text' || prompt.format === 'creative') text = 'text' in command ? command.text : undefined;
    else if (prompt.format === 'emoji') {
      if ('emojis' in command && command.emojis.length === 3 && command.emojis.every(emoji => challengeEmojis.includes(emoji))) {
        text = command.emojis.join(' ');
      }
    } else if (choice !== undefined && Number.isInteger(choice) && choice >= 0) text = options?.[choice];
    if (!text) throw new RuleError('invalid_payload');
    const history = this.tableMessages(room, id);
    const reply = history.find(message => message.id === question.messageId);
    const message = this.newMessage(id, text, history, reply?.id);
    question.answered.push(id);
    if (choice !== undefined) (question.choices ??= {})[id] = choice;
    if (prompt.format === 'prediction') {
      const guess = question.choices?.[question.controller];
      const preference = question.choices?.[question.responder];
      if (guess === undefined || preference === undefined) return;
      const guessed = this.authoredMessage(question.controller, options![guess]!, message.time);
      const actual = this.authoredMessage(question.responder, options![preference]!, message.time, guessed.id);
      guessed.challenge = {id:question.id, promptId:prompt.id, choice:guess, prediction:{peer:question.responder, role:'guess'}};
      actual.challenge = {id:question.id, promptId:prompt.id, choice:preference, prediction:{peer:question.controller, role:'preference'}};
      this.appendTable(room, guessed);
      this.appendTable(room, actual);
      question.messageId = guessed.id;
    } else {
      message.challenge = {id:question.id, promptId:prompt.id, ...(choice !== undefined && {choice})};
      this.appendTable(room, message);
      question.messageId ??= message.id;
    }
    this.store.track('aftergame_challenge_answer_shared', this.now(), room.matchId);
  }

  private selectChallenge(room: Room, category: ChallengeCategory | 'surprise', exclude?: string) {
    const history = room.challengeHistory ?? [];
    const eligible = challenges.filter(item => (category === 'surprise' || category === item.category) && item.id !== exclude);
    const unseen = eligible.filter(item => !history.includes(item.id));
    const challenge = unseen.length ? unseen[randomInt(unseen.length)]! :
      eligible.reduce((oldest, item) => history.indexOf(item.id) < history.indexOf(oldest.id) ? item : oldest);
    room.challengeHistory = [...history.filter(id => id !== challenge.id), challenge.id].slice(-32);
    return challenge;
  }

  private prompt(id: string, kind: 'icebreaker' | 'winner' | 'revenge', prompt: number) {
    const room = this.requireRoom(id);
    if (!room.chat || room.practice) throw new RuleError('chat_disabled');
    if (!prompts[prompt] || !this.humanTargets(room, id).length) throw new RuleError('prompt_unavailable');
    const board = this.view(room, id).board;
    const result = board?.result;
    if (kind !== 'icebreaker' && (!result?.winners.length || room.status !== 'aftergame' ||
      (kind === 'winner') !== result.winners.includes(id))) throw new RuleError('prompt_unavailable');
    if (kind === 'revenge' && room.revengeRepresentative && room.revengeRepresentative !== id) throw new RuleError('prompt_unavailable');
    if (kind === 'icebreaker' && room.status === 'playing' && !board?.roundResult && board?.turn === id) throw new RuleError('prompt_unavailable');
    this.restrictFrequency(this.promptTimes, id, 1_500);
    if (room.usedPrompts.includes(prompt)) {
      const choices = prompts.filter(item => item.id !== room.prompt && !room.usedPrompts.includes(item.id));
      if (choices.length) prompt = choices[randomInt(choices.length)]!.id;
      else {
        const fresh = prompts.filter(item => item.id !== room.prompt);
        room.usedPrompts = [];
        prompt = fresh.find(item => item.id === prompt)?.id ?? fresh[randomInt(fresh.length)]!.id;
      }
    }
    delete room.promptResponses;
    room.usedPrompts.push(prompt);
    room.prompt = prompt;
    room.promptKind = kind;
  }

  private dismiss(id: string) {
    const room = this.requireRoom(id);
    if (room.prompt === null) return;
    if (room.promptResponses?.[id]?.prompt === room.prompt) return;
    (room.promptResponses ??= {})[id] = {prompt:room.prompt, state:'dismissed'};
  }

  private clearPrompt(id: string) {
    const room = this.requireRoom(id);
    if (room.host !== id) throw new RuleError('forbidden');
    delete room.promptResponses;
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
      const reactions = this.tableReactions.get(room);
      if (reactions?.some(event => event.time <= now - reactionLifetime)) {
        this.tableReactions.set(room, reactions.filter(event => event.time > now - reactionLifetime));
        room.updated = now;
        changed = true;
      }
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
      for (const times of [this.reactionTimes, this.promptTimes]) {
        for (const [id, time] of times) if (time < now - 10_000) times.delete(id);
      }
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
